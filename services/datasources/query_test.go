package datasources_test

import (
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"

	"app/models"
	"app/services/datasources"
)

func TestValidateReadOnlySQL(t *testing.T) {
	allowed := []string{
		"SELECT 1",
		"  select * from orders limit 10;  ",
		"-- header comment\n/* block comment */\nWITH recent AS (SELECT id FROM orders) SELECT * FROM recent",
		"EXPLAIN QUERY PLAN SELECT * FROM users",
		"SHOW TABLES",
		"DESCRIBE users",
		"PRAGMA table_info(users)",
		"SELECT 'DROP TABLE users; DELETE FROM accounts;' AS safe_text",
		`SELECT "delete" FROM "drop_log"`,
	}

	for _, sqlText := range allowed {
		if err := datasources.ValidateReadOnlySQL(sqlText); err != nil {
			t.Errorf("expected query %q to be allowed, got error: %v", sqlText, err)
		}
	}

	disallowed := []struct {
		name string
		sql  string
	}{
		{"empty", "   -- just a comment\n  "},
		{"insert", "INSERT INTO users (name) VALUES ('a')"},
		{"update", "UPDATE users SET name = 'x' WHERE id = 1"},
		{"delete", "DELETE FROM users WHERE id = 1"},
		{"drop", "DROP TABLE users"},
		{"alter", "ALTER TABLE users ADD COLUMN age INT"},
		{"truncate", "TRUNCATE TABLE users"},
		{"create", "CREATE TABLE hack (id INT)"},
		{"cte delete", "WITH removed AS (DELETE FROM users RETURNING id) SELECT * FROM removed"},
		{"multi statement", "SELECT 1; DROP TABLE users"},
		{"mutating pragma", "PRAGMA journal_mode = WAL"},
		{"set statement", "SET search_path TO public"},
		{"unterminated string", "SELECT 'unterminated"},
		{"unterminated comment", "/* never closed SELECT 1"},
	}

	for _, tc := range disallowed {
		if err := datasources.ValidateReadOnlySQL(tc.sql); err == nil {
			t.Errorf("expected %s query %q to be rejected", tc.name, tc.sql)
		}
	}
}

func TestExecuteReadOnlyAgainstSQLite(t *testing.T) {
	tmpDir := t.TempDir()
	dbFile := filepath.Join(tmpDir, "queries.sqlite")

	seedPool, err := db.Open(db.Config{
		URL: "sqlite://" + dbFile,
	}, sqlite.Driver)
	if err != nil {
		t.Fatalf("failed to open temp sqlite db: %v", err)
	}

	_, err = seedPool.Pool().Exec(`
		CREATE TABLE metrics (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			label TEXT NOT NULL,
			total REAL,
			notes TEXT
		);
		INSERT INTO metrics (label, total, notes) VALUES
			('signups', 42.5, 'weekly'),
			('revenue', 199.9, NULL);
	`)
	_ = seedPool.Close()
	if err != nil {
		t.Fatalf("failed to seed sqlite table: %v", err)
	}

	manager := datasources.New(tmpDir)
	conn := &models.Connection{
		ID:           99,
		Driver:       models.DRIVER_SQLITE,
		DatabaseName: dbFile,
		UpdatedAt:    time.Now(),
	}
	defer manager.Evict(conn.ID)

	result := manager.ExecuteReadOnly(context.Background(), conn, "SELECT id, label, total, notes FROM metrics ORDER BY id ASC")
	if !result.OK {
		t.Fatalf("expected OK result, got error: %s", result.Error)
	}
	if result.Truncated {
		t.Fatalf("expected Truncated=false for 2 rows")
	}
	if result.RowCount != 2 {
		t.Fatalf("expected RowCount=2, got %d", result.RowCount)
	}
	if len(result.Columns) != 4 {
		t.Fatalf("expected 4 columns, got %d", len(result.Columns))
	}
	if result.Columns[1].Name != "label" {
		t.Fatalf("expected column 1 to be label, got %q", result.Columns[1].Name)
	}
	if result.Rows[0][1] != "signups" {
		t.Fatalf("expected first row label 'signups', got %v", result.Rows[0][1])
	}
	if result.Rows[1][3] != nil {
		t.Fatalf("expected NULL notes in second row, got %v", result.Rows[1][3])
	}

	blocked := manager.ExecuteReadOnly(context.Background(), conn, "DELETE FROM metrics WHERE id = 1")
	if blocked.OK {
		t.Fatalf("expected mutating query to fail")
	}
	if !strings.Contains(strings.ToUpper(blocked.Error), "DELETE") && !strings.Contains(strings.ToLower(blocked.Error), "read-only") {
		t.Fatalf("unexpected blocked error message: %s", blocked.Error)
	}

	afterBlocked := manager.ExecuteReadOnly(context.Background(), conn, "SELECT COUNT(*) AS cnt FROM metrics")
	if !afterBlocked.OK || afterBlocked.Rows[0][0] != int64(2) {
		t.Fatalf("expected table row count to stay 2, got ok=%v rows=%v err=%s", afterBlocked.OK, afterBlocked.Rows, afterBlocked.Error)
	}
}

func TestExecuteReadOnlyTruncatesAtMaxRows(t *testing.T) {
	tmpDir := t.TempDir()
	dbFile := filepath.Join(tmpDir, "many.sqlite")

	seedPool, err := db.Open(db.Config{
		URL: "sqlite://" + dbFile,
	}, sqlite.Driver)
	if err != nil {
		t.Fatalf("failed to open temp sqlite db: %v", err)
	}

	_, err = seedPool.Pool().Exec(`CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL);`)
	if err != nil {
		_ = seedPool.Close()
		t.Fatalf("failed to create table: %v", err)
	}

	totalToInsert := datasources.MAX_RESULT_ROWS + 25
	tx, err := seedPool.Pool().Begin()
	if err != nil {
		_ = seedPool.Close()
		t.Fatalf("failed to begin seed tx: %v", err)
	}
	for i := 1; i <= totalToInsert; i++ {
		if _, err := tx.Exec(`INSERT INTO events (name) VALUES (?)`, fmt.Sprintf("evt-%d", i)); err != nil {
			_ = tx.Rollback()
			_ = seedPool.Close()
			t.Fatalf("failed to insert row %d: %v", i, err)
		}
	}
	if err := tx.Commit(); err != nil {
		_ = seedPool.Close()
		t.Fatalf("failed to commit seed tx: %v", err)
	}
	_ = seedPool.Close()

	manager := datasources.New(tmpDir)
	conn := &models.Connection{
		ID:           100,
		Driver:       models.DRIVER_SQLITE,
		DatabaseName: dbFile,
		UpdatedAt:    time.Now(),
	}
	defer manager.Evict(conn.ID)

	result := manager.ExecuteReadOnly(context.Background(), conn, "SELECT id, name FROM events ORDER BY id ASC")
	if !result.OK {
		t.Fatalf("expected OK result, got error: %s", result.Error)
	}
	if !result.Truncated {
		t.Fatalf("expected Truncated=true when %d rows exist", totalToInsert)
	}
	if result.RowCount != datasources.MAX_RESULT_ROWS {
		t.Fatalf("expected RowCount=%d, got %d", datasources.MAX_RESULT_ROWS, result.RowCount)
	}
}

func TestShouldFallbackFromReadOnlyTx(t *testing.T) {
	cases := []struct {
		name   string
		driver string
		err    error
		want   bool
	}{
		{
			name:   "nil error",
			driver: models.DRIVER_MARIADB,
			err:    nil,
			want:   false,
		},
		{
			name:   "mariadb syntax error near READ ONLY",
			driver: models.DRIVER_MARIADB,
			err:    errors.New("Error 1064 (42000): You have an error in your SQL syntax; check the manual that corresponds to your MariaDB server version for the right syntax to use near 'READ ONLY' at line 1"),
			want:   true,
		},
		{
			name:   "mysql unsupported READ ONLY",
			driver: models.DRIVER_MYSQL,
			err:    errors.New("Error 1064 (42000): near 'READ ONLY'"),
			want:   true,
		},
		{
			name:   "sqlite fallback",
			driver: models.DRIVER_SQLITE,
			err:    errors.New("read-only transactions unsupported"),
			want:   true,
		},
		{
			name:   "mariadb network error does not fallback",
			driver: models.DRIVER_MARIADB,
			err:    errors.New("dial tcp 127.0.0.1:3306: connect: connection refused"),
			want:   false,
		},
		{
			name:   "postgres error does not fallback",
			driver: models.DRIVER_POSTGRES,
			err:    errors.New("syntax error near READ ONLY"),
			want:   false,
		},
	}

	for _, tc := range cases {
		got := datasources.ShouldFallbackFromReadOnlyTx(tc.driver, tc.err)
		if got != tc.want {
			t.Errorf("%s: expected %v, got %v", tc.name, tc.want, got)
		}
	}
}
