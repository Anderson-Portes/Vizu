package datasources_test

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"

	"app/models"
	"app/services/datasources"
)

func TestBuildURLHandlesSupportedDriversAndValidation(t *testing.T) {
	manager := datasources.New(t.TempDir())

	pgURL, err := manager.BuildURL(datasources.ConnectionParams{
		Driver:       models.DRIVER_POSTGRES,
		Host:         "db.internal",
		Port:         5433,
		DatabaseName: "analytics",
		Username:     "vizu",
		Password:     "p@ss:word/1",
		SSLMode:      "require",
	})
	if err != nil {
		t.Fatalf("unexpected postgres error: %v", err)
	}
	if !strings.HasPrefix(pgURL, "postgres://vizu:p%40ss%3Aword%2F1@db.internal:5433/analytics") {
		t.Fatalf("unexpected postgres URL: %s", pgURL)
	}
	if !strings.Contains(pgURL, "sslmode=require") {
		t.Fatalf("expected sslmode query in postgres URL: %s", pgURL)
	}

	mysqlURL, err := manager.BuildURL(datasources.ConnectionParams{
		Driver:       models.DRIVER_MARIADB,
		Host:         "127.0.0.1",
		Port:         3306,
		DatabaseName: "warehouse",
		Username:     "reader",
		Password:     "secret",
		SSLMode:      "require",
	})
	if err != nil {
		t.Fatalf("unexpected mariadb error: %v", err)
	}
	if !strings.Contains(mysqlURL, "mariadb://reader:secret@127.0.0.1:3306/warehouse") || !strings.Contains(mysqlURL, "tls=true") {
		t.Fatalf("unexpected mariadb URL: %s", mysqlURL)
	}

	sqliteURL, err := manager.BuildURL(datasources.ConnectionParams{
		Driver:       models.DRIVER_SQLITE,
		DatabaseName: "/tmp/sample.sqlite",
	})
	if err != nil || sqliteURL != "sqlite:///tmp/sample.sqlite" {
		t.Fatalf("unexpected sqlite URL=%q err=%v", sqliteURL, err)
	}

	if _, err := manager.BuildURL(datasources.ConnectionParams{
		Driver:       models.DRIVER_SQLITE,
		DatabaseName: "../secret.sqlite",
	}); err == nil {
		t.Fatal("expected traversal path error for sqlite")
	}

	if _, err := manager.BuildURL(datasources.ConnectionParams{
		Driver:       "oracle",
		Host:         "localhost",
		DatabaseName: "db",
	}); err == nil {
		t.Fatal("expected unsupported driver error")
	}
}

func TestSanitizeErrorRedactsPassword(t *testing.T) {
	err := context.DeadlineExceeded
	if got := datasources.SanitizeError(err, ""); got == "" {
		t.Fatal("expected non-empty error string")
	}

	masked := datasources.SanitizeError(errWithText("dial postgres://u:SuperSecret99@127.0.0.1 failed"), "SuperSecret99")
	if strings.Contains(masked, "SuperSecret99") || !strings.Contains(masked, "[redacted]") {
		t.Fatalf("expected password to be redacted, got %q", masked)
	}
}

func TestSQLiteConnectionTestAndSchemaInspection(t *testing.T) {
	tempDir := t.TempDir()
	dbPath := filepath.Join(tempDir, "bi.sqlite")

	seedPool, err := db.Open(db.Config{URL: "sqlite://" + dbPath}, sqlite.Driver)
	if err != nil {
		t.Fatalf("open sqlite seed db: %v", err)
	}

	ctx := context.Background()
	_, err = seedPool.Exec(ctx, `
		CREATE TABLE customers (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			email TEXT NOT NULL UNIQUE
		);
		CREATE TABLE orders (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
			total_cents INTEGER NOT NULL DEFAULT 0
		);
		CREATE INDEX idx_orders_customer_id ON orders(customer_id);
		CREATE VIEW active_orders AS SELECT id, customer_id, total_cents FROM orders;
	`)
	if err != nil {
		_ = seedPool.Close()
		t.Fatalf("seed sqlite schema: %v", err)
	}
	_ = seedPool.Close()

	manager := datasources.New(tempDir)
	result := manager.Test(ctx, datasources.ConnectionParams{
		Driver:       models.DRIVER_SQLITE,
		DatabaseName: dbPath,
	})
	if !result.OK {
		t.Fatalf("expected live sqlite test to succeed, got error: %s", result.Error)
	}

	conn := &models.Connection{
		ID:           42,
		Driver:       models.DRIVER_SQLITE,
		DatabaseName: dbPath,
		UpdatedAt:    time.Now(),
	}
	defer manager.Evict(conn.ID)

	overview := manager.InspectSchema(ctx, conn, "orders")
	if overview.Error != "" {
		t.Fatalf("unexpected schema inspect error: %s", overview.Error)
	}
	if len(overview.Tables) != 2 {
		t.Fatalf("expected 2 tables, got %d (%+v)", len(overview.Tables), overview.Tables)
	}
	if len(overview.Views) != 1 || overview.Views[0].Name != "active_orders" {
		t.Fatalf("expected 1 view 'active_orders', got %+v", overview.Views)
	}
	if overview.SelectedTable == nil || overview.SelectedTable.Name != "orders" {
		t.Fatalf("expected selected table 'orders', got %+v", overview.SelectedTable)
	}
	if len(overview.SelectedTable.Columns) != 3 {
		t.Fatalf("expected 3 columns on orders, got %d", len(overview.SelectedTable.Columns))
	}
	if len(overview.SelectedTable.ForeignKeys) != 1 || overview.SelectedTable.ForeignKeys[0].ForeignTable != "customers" {
		t.Fatalf("expected foreign key to customers, got %+v", overview.SelectedTable.ForeignKeys)
	}
	if len(overview.SelectedTable.Indexes) < 1 {
		t.Fatalf("expected at least 1 index on orders, got %+v", overview.SelectedTable.Indexes)
	}
}

type errWithText string

func (e errWithText) Error() string {
	return string(e)
}
