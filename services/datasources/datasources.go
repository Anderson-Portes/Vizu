package datasources

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"net"
	"net/url"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/db/mysql"
	"go.laravel.com/db/postgres"
	"go.laravel.com/db/sqlite"

	"app/models"
)

const (
	CONNECTION_TEST_TIMEOUT = 5 * time.Second
	SCHEMA_INSPECT_TIMEOUT  = 10 * time.Second
	POOL_MAX_CONNECTIONS    = 5
	POOL_IDLE_TIMEOUT       = 2 * time.Minute
)

var MYSQL_TLS_MODE_MAP = map[string]string{
	"disable":     "false",
	"prefer":      "preferred",
	"require":     "true",
	"verify-full": "true",
}

type ConnectionParams struct {
	Driver       string
	Host         string
	Port         int
	DatabaseName string
	Username     string
	Password     string
	SSLMode      string
}

type TestResult struct {
	OK        bool   `json:"ok"`
	LatencyMs int64  `json:"latencyMs"`
	Error     string `json:"error,omitempty"`
}

type TableSummary struct {
	Name   string `json:"name"`
	Schema string `json:"schema"`
}

type ViewSummary struct {
	Name   string `json:"name"`
	Schema string `json:"schema"`
}

type ColumnDetails struct {
	Name          string  `json:"name"`
	Type          string  `json:"type"`
	Nullable      bool    `json:"nullable"`
	Default       *string `json:"default"`
	AutoIncrement bool    `json:"autoIncrement"`
	Comment       string  `json:"comment"`
}

type IndexDetails struct {
	Name    string   `json:"name"`
	Columns []string `json:"columns"`
	Unique  bool     `json:"unique"`
	Primary bool     `json:"primary"`
}

type ForeignKeyDetails struct {
	Name           string   `json:"name"`
	Columns        []string `json:"columns"`
	ForeignSchema  string   `json:"foreignSchema"`
	ForeignTable   string   `json:"foreignTable"`
	ForeignColumns []string `json:"foreignColumns"`
	OnUpdate       string   `json:"onUpdate"`
	OnDelete       string   `json:"onDelete"`
}

type TableDetails struct {
	Name        string              `json:"name"`
	Schema      string              `json:"schema"`
	Columns     []ColumnDetails     `json:"columns"`
	Indexes     []IndexDetails      `json:"indexes"`
	ForeignKeys []ForeignKeyDetails `json:"foreignKeys"`
}

type SchemaOverview struct {
	Tables        []TableSummary `json:"tables"`
	Views         []ViewSummary  `json:"views"`
	SelectedTable *TableDetails  `json:"selectedTable,omitempty"`
	Error         string         `json:"error,omitempty"`
}

type cachedPool struct {
	fingerprint string
	db          *db.DB
}

type Manager struct {
	basePath string
	drivers  []db.Driver
	mu       sync.RWMutex
	pools    map[int64]cachedPool
}

func New(basePath string) *Manager {
	return &Manager{
		basePath: basePath,
		drivers:  []db.Driver{postgres.Driver, mysql.Driver, sqlite.Driver},
		pools:    make(map[int64]cachedPool),
	}
}

func ParamsFromModel(conn *models.Connection) ConnectionParams {
	return ConnectionParams{
		Driver:       conn.Driver,
		Host:         derefString(conn.Host),
		Port:         derefInt(conn.Port, models.DefaultPort(conn.Driver)),
		DatabaseName: conn.DatabaseName,
		Username:     derefString(conn.Username),
		Password:     conn.PlainPassword(),
		SSLMode:      derefString(conn.SSLMode),
	}
}

func (m *Manager) BuildURL(params ConnectionParams) (string, error) {
	driver := strings.TrimSpace(params.Driver)
	dbName := strings.TrimSpace(params.DatabaseName)
	if dbName == "" {
		return "", errors.New("database name is required")
	}

	if driver == models.DRIVER_SQLITE || models.IsFileDriver(driver) {
		return buildSQLiteURL(dbName)
	}

	if !models.IsNetworkDriver(driver) {
		return "", fmt.Errorf("unsupported database driver: %s", driver)
	}

	host := strings.TrimSpace(params.Host)
	if host == "" {
		return "", errors.New("host is required for network database drivers")
	}

	port := params.Port
	if port <= 0 {
		port = models.DefaultPort(driver)
	}

	u := &url.URL{
		Scheme: driver,
		Host:   net.JoinHostPort(host, strconv.Itoa(port)),
		Path:   "/" + strings.TrimPrefix(dbName, "/"),
	}

	username := strings.TrimSpace(params.Username)
	if username != "" {
		if params.Password != "" {
			u.User = url.UserPassword(username, params.Password)
		} else {
			u.User = url.User(username)
		}
	}

	query := url.Values{}
	sslMode := strings.TrimSpace(params.SSLMode)
	if driver == models.DRIVER_POSTGRES && sslMode != "" {
		query.Set("sslmode", sslMode)
	}
	if (driver == models.DRIVER_MYSQL || driver == models.DRIVER_MARIADB) && sslMode != "" {
		if tlsValue, ok := MYSQL_TLS_MODE_MAP[sslMode]; ok {
			query.Set("tls", tlsValue)
		}
	}
	u.RawQuery = query.Encode()

	return u.String(), nil
}

func SanitizeError(err error, password string) string {
	if err == nil {
		return ""
	}

	msg := err.Error()
	if password == "" {
		return msg
	}

	return strings.ReplaceAll(msg, password, "[redacted]")
}

func (m *Manager) Test(ctx context.Context, params ConnectionParams) TestResult {
	dsn, err := m.BuildURL(params)
	if err != nil {
		return TestResult{OK: false, Error: err.Error()}
	}

	pool, err := db.Open(db.Config{
		URL:            dsn,
		BasePath:       m.basePath,
		MaxConnections: 1,
	}, m.drivers...)
	if err != nil {
		return TestResult{OK: false, Error: SanitizeError(err, params.Password)}
	}
	defer func() {
		_ = pool.Close()
	}()

	timeoutCtx, cancel := context.WithTimeout(ctx, CONNECTION_TEST_TIMEOUT)
	defer cancel()

	startedAt := time.Now()
	if err := pool.Pool().PingContext(timeoutCtx); err != nil {
		return TestResult{
			OK:        false,
			LatencyMs: time.Since(startedAt).Milliseconds(),
			Error:     SanitizeError(err, params.Password),
		}
	}

	return TestResult{
		OK:        true,
		LatencyMs: time.Since(startedAt).Milliseconds(),
	}
}

func (m *Manager) PoolFor(conn *models.Connection) (*db.DB, error) {
	params := ParamsFromModel(conn)
	dsn, err := m.BuildURL(params)
	if err != nil {
		return nil, err
	}

	fingerprint := buildFingerprint(conn.UpdatedAt, dsn)

	m.mu.RLock()
	existing, found := m.pools[conn.ID]
	m.mu.RUnlock()
	if found && existing.fingerprint == fingerprint {
		return existing.db, nil
	}

	pool, err := db.Open(db.Config{
		URL:            dsn,
		BasePath:       m.basePath,
		MaxConnections: POOL_MAX_CONNECTIONS,
		IdleTimeout:    POOL_IDLE_TIMEOUT,
		Name:           fmt.Sprintf("datasource:%d", conn.ID),
	}, m.drivers...)
	if err != nil {
		return nil, errors.New(SanitizeError(err, params.Password))
	}

	m.mu.Lock()
	previous, hadPrevious := m.pools[conn.ID]
	if hadPrevious && previous.fingerprint == fingerprint {
		m.mu.Unlock()
		_ = pool.Close()

		return previous.db, nil
	}
	m.pools[conn.ID] = cachedPool{
		fingerprint: fingerprint,
		db:          pool,
	}
	m.mu.Unlock()

	if hadPrevious {
		_ = previous.db.Close()
	}

	return pool, nil
}

func (m *Manager) Evict(connectionID int64) {
	m.mu.Lock()
	existing, ok := m.pools[connectionID]
	if ok {
		delete(m.pools, connectionID)
	}
	m.mu.Unlock()

	if ok {
		_ = existing.db.Close()
	}
}

func (m *Manager) InspectSchema(ctx context.Context, conn *models.Connection, selectedTable string) SchemaOverview {
	overview := SchemaOverview{
		Tables: []TableSummary{},
		Views:  []ViewSummary{},
	}

	pool, err := m.PoolFor(conn)
	if err != nil {
		overview.Error = err.Error()

		return overview
	}

	timeoutCtx, cancel := context.WithTimeout(ctx, SCHEMA_INSPECT_TIMEOUT)
	defer cancel()

	schemaBuilder := pool.Schema()
	rawTables, err := schemaBuilder.Tables(timeoutCtx)
	if err != nil {
		overview.Error = SanitizeError(err, conn.PlainPassword())

		return overview
	}

	for _, t := range rawTables {
		overview.Tables = append(overview.Tables, TableSummary{
			Name:   t.Name,
			Schema: t.Schema,
		})
	}

	rawViews, err := schemaBuilder.Views(timeoutCtx)
	if err == nil {
		for _, v := range rawViews {
			overview.Views = append(overview.Views, ViewSummary{
				Name:   v.Name,
				Schema: v.Schema,
			})
		}
	}

	target := findSelectedTable(overview.Tables, selectedTable)
	if target == nil {
		return overview
	}

	details, err := inspectTableDetails(timeoutCtx, schemaBuilder, *target)
	if err != nil {
		overview.Error = SanitizeError(err, conn.PlainPassword())

		return overview
	}

	overview.SelectedTable = details

	return overview
}

func inspectTableDetails(ctx context.Context, schemaBuilder *db.SchemaBuilder, target TableSummary) (*TableDetails, error) {
	rawColumns, err := schemaBuilder.Columns(ctx, target.Name)
	if err != nil {
		return nil, fmt.Errorf("loading columns for %s: %w", target.Name, err)
	}

	rawIndexes, err := schemaBuilder.Indexes(ctx, target.Name)
	if err != nil {
		return nil, fmt.Errorf("loading indexes for %s: %w", target.Name, err)
	}

	rawForeignKeys, err := schemaBuilder.ForeignKeys(ctx, target.Name)
	if err != nil {
		return nil, fmt.Errorf("loading foreign keys for %s: %w", target.Name, err)
	}

	columns := make([]ColumnDetails, 0, len(rawColumns))
	for _, col := range rawColumns {
		columns = append(columns, ColumnDetails{
			Name:          col.Name,
			Type:          col.Type,
			Nullable:      col.Nullable,
			Default:       col.Default,
			AutoIncrement: col.AutoIncrement,
			Comment:       col.Comment,
		})
	}

	indexes := make([]IndexDetails, 0, len(rawIndexes))
	for _, idx := range rawIndexes {
		indexes = append(indexes, IndexDetails{
			Name:    idx.Name,
			Columns: idx.Columns,
			Unique:  idx.Unique,
			Primary: idx.Primary,
		})
	}

	foreignKeys := make([]ForeignKeyDetails, 0, len(rawForeignKeys))
	for _, fk := range rawForeignKeys {
		foreignKeys = append(foreignKeys, ForeignKeyDetails{
			Name:           fk.Name,
			Columns:        fk.Columns,
			ForeignSchema:  fk.ForeignSchema,
			ForeignTable:   fk.ForeignTable,
			ForeignColumns: fk.ForeignColumns,
			OnUpdate:       fk.OnUpdate,
			OnDelete:       fk.OnDelete,
		})
	}

	return &TableDetails{
		Name:        target.Name,
		Schema:      target.Schema,
		Columns:     columns,
		Indexes:     indexes,
		ForeignKeys: foreignKeys,
	}, nil
}

func findSelectedTable(tables []TableSummary, requested string) *TableSummary {
	if len(tables) == 0 {
		return nil
	}

	trimmed := strings.TrimSpace(requested)
	if trimmed == "" {
		return &tables[0]
	}

	for i := range tables {
		if tables[i].Name == trimmed {
			return &tables[i]
		}
	}

	return &tables[0]
}

func buildSQLiteURL(dbName string) (string, error) {
	if dbName == ":memory:" {
		return "sqlite::memory:", nil
	}

	segments := strings.Split(filepath.ToSlash(dbName), "/")
	if slices.Contains(segments, "..") {
		return "", errors.New("sqlite database path must not contain '..'")
	}

	if strings.HasPrefix(dbName, "/") {
		return "sqlite://" + dbName, nil
	}

	return "sqlite:" + dbName, nil
}

func buildFingerprint(updatedAt time.Time, dsn string) string {
	sum := sha256.Sum256([]byte(dsn))

	return fmt.Sprintf("%d:%s", updatedAt.UnixNano(), hex.EncodeToString(sum[:]))
}

func derefString(v *string) string {
	if v == nil {
		return ""
	}

	return *v
}

func derefInt(v *int, fallback int) int {
	if v == nil {
		return fallback
	}

	return *v
}
