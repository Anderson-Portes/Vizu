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

func TestExtractSQLParameters(t *testing.T) {
	raw := `
		SELECT * FROM orders
		WHERE status = {{status}}
		-- ignored {{in_line_comment}}
		/* ignored {{in_block_comment}} */
		AND note != '{{in_string_literal}}'
		AND created_at >= {{start_date}}
		AND region = {{ status }}
	`

	got := datasources.ExtractSQLParameters(raw)
	want := []string{"status", "start_date"}

	if len(got) != len(want) {
		t.Fatalf("expected %v, got %v", want, got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("index %d: expected %q, got %q", i, want[i], got[i])
		}
	}
}

func TestCompileParameterizedSQL(t *testing.T) {
	defs := []models.QueryParameter{
		{Name: "status", Type: models.PARAM_TYPE_TEXT},
		{Name: "min_total", Type: models.PARAM_TYPE_NUMBER},
		{Name: "created_after", Type: models.PARAM_TYPE_DATE, DefaultValue: "2026-01-01"},
		{Name: "vip", Type: models.PARAM_TYPE_BOOLEAN},
	}

	raw := `SELECT * FROM orders WHERE status = {{status}} [[AND total >= {{min_total}}]] [[AND created_at >= {{created_after}}]] [[AND is_vip = {{vip}}]]`

	pgSQL, pgArgs, err := datasources.CompileParameterizedSQL(
		models.DRIVER_POSTGRES,
		raw,
		defs,
		map[string]string{
			"status": "paid",
			"vip":    "true",
		},
	)
	if err != nil {
		t.Fatalf("unexpected compile error: %v", err)
	}

	wantPgSQL := `SELECT * FROM orders WHERE status = $1  AND created_at >= $2 AND is_vip = $3`
	if pgSQL != wantPgSQL {
		t.Fatalf("expected postgres SQL %q, got %q", wantPgSQL, pgSQL)
	}
	if len(pgArgs) != 3 || pgArgs[0] != "paid" || pgArgs[1] != "2026-01-01" || pgArgs[2] != true {
		t.Fatalf("unexpected postgres args: %#v", pgArgs)
	}

	mariaSQL, mariaArgs, err := datasources.CompileParameterizedSQL(
		models.DRIVER_MARIADB,
		"SELECT * FROM orders WHERE total >= {{min_total}} AND status = {{status}}",
		defs,
		map[string]string{
			"min_total": "150",
			"status":    "' OR 1=1 --",
		},
	)
	if err != nil {
		t.Fatalf("unexpected compile error: %v", err)
	}
	if mariaSQL != "SELECT * FROM orders WHERE total >= ? AND status = ?" {
		t.Fatalf("unexpected mariadb SQL: %q", mariaSQL)
	}
	if len(mariaArgs) != 2 || mariaArgs[0] != int64(150) || mariaArgs[1] != "' OR 1=1 --" {
		t.Fatalf("unexpected mariadb args: %#v", mariaArgs)
	}

	if _, _, err := datasources.CompileParameterizedSQL(models.DRIVER_SQLITE, "SELECT * FROM orders WHERE status = {{status}}", defs, map[string]string{}); err == nil {
		t.Fatalf("expected missing required parameter error")
	}

	if _, _, err := datasources.CompileParameterizedSQL(models.DRIVER_SQLITE, "SELECT * FROM orders WHERE total >= {{min_total}}", defs, map[string]string{"min_total": "not-a-number"}); err == nil {
		t.Fatalf("expected invalid number error")
	}

	if _, _, err := datasources.CompileParameterizedSQL(models.DRIVER_SQLITE, "SELECT * FROM orders WHERE d >= {{created_after}}", defs, map[string]string{"created_after": "2026/01/01"}); err == nil {
		t.Fatalf("expected invalid date error")
	}
}

func TestResolveCardParameters(t *testing.T) {
	defs := []models.QueryParameter{
		{Name: "status", Type: models.PARAM_TYPE_TEXT, DefaultValue: "open"},
		{Name: "region", Type: models.PARAM_TYPE_TEXT, DefaultValue: "all"},
		{Name: "limit_val", Type: models.PARAM_TYPE_NUMBER, DefaultValue: "10"},
	}
	dashFilters := []models.DashboardFilter{
		{Key: "status", Label: "Status", Type: models.PARAM_TYPE_TEXT, DefaultValue: "paid"},
		{Key: "area", Label: "Area", Type: models.PARAM_TYPE_TEXT, DefaultValue: "latam"},
	}
	mappings := map[string]string{
		"region":    "area",
		"limit_val": datasources.NO_FILTER_MAPPING,
	}

	resolved := datasources.ResolveCardParameters(
		defs,
		"SELECT * FROM t WHERE status = {{status}} AND region = {{region}} LIMIT {{limit_val}}",
		mappings,
		dashFilters,
		map[string]string{"area": "eu"},
	)

	if resolved["status"] != "paid" || resolved["region"] != "eu" || resolved["limit_val"] != "10" {
		t.Fatalf("unexpected resolved card params: %#v", resolved)
	}
}

func TestExecuteReadOnlyWithParamsAgainstSQLite(t *testing.T) {
	tmpDir := t.TempDir()
	dbFile := filepath.Join(tmpDir, "params.sqlite")

	seedPool, err := db.Open(db.Config{
		URL: "sqlite://" + dbFile,
	}, sqlite.Driver)
	if err != nil {
		t.Fatal(err)
	}

	_, err = seedPool.Pool().Exec(`
		CREATE TABLE transactions (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			status TEXT NOT NULL,
			amount INTEGER NOT NULL
		);
		INSERT INTO transactions (status, amount) VALUES
			('paid', 100),
			('paid', 300),
			('pending', 50);
	`)
	_ = seedPool.Close()
	if err != nil {
		t.Fatal(err)
	}

	manager := datasources.New(tmpDir)
	conn := &models.Connection{
		ID:           301,
		Driver:       models.DRIVER_SQLITE,
		DatabaseName: dbFile,
		UpdatedAt:    time.Now(),
	}
	defer manager.Evict(conn.ID)

	defs := []models.QueryParameter{
		{Name: "status", Type: models.PARAM_TYPE_TEXT},
		{Name: "min_amount", Type: models.PARAM_TYPE_NUMBER},
	}
	sqlTemplate := `SELECT id, status, amount FROM transactions WHERE status = {{status}} [[AND amount >= {{min_amount}}]] ORDER BY id ASC`

	resAllPaid := manager.ExecuteReadOnlyWithParams(context.Background(), conn, sqlTemplate, defs, map[string]string{
		"status": "paid",
	})
	if !resAllPaid.OK || resAllPaid.RowCount != 2 {
		t.Fatalf("expected 2 paid rows, got ok=%v rows=%d err=%s", resAllPaid.OK, resAllPaid.RowCount, resAllPaid.Error)
	}

	resFiltered := manager.ExecuteReadOnlyWithParams(context.Background(), conn, sqlTemplate, defs, map[string]string{
		"status":     "paid",
		"min_amount": "200",
	})
	if !resFiltered.OK || resFiltered.RowCount != 1 || resFiltered.Rows[0][2] != int64(300) {
		t.Fatalf("expected 1 row with amount 300, got %+v", resFiltered)
	}

	injectionAttempt := manager.ExecuteReadOnlyWithParams(context.Background(), conn, sqlTemplate, defs, map[string]string{
		"status": "' OR '1'='1",
	})
	if !injectionAttempt.OK || injectionAttempt.RowCount != 0 {
		t.Fatalf("expected safe bound injection string to return 0 rows, got ok=%v rows=%d err=%s", injectionAttempt.OK, injectionAttempt.RowCount, injectionAttempt.Error)
	}

	if err := datasources.ValidateReadOnlySQL(sqlTemplate); err != nil {
		t.Fatalf("expected template SQL %q to pass ValidateReadOnlySQL: %v", sqlTemplate, err)
	}
	if strings.Contains(resFiltered.Error, "DROP") {
		t.Fatalf("unexpected error: %s", resFiltered.Error)
	}
}

