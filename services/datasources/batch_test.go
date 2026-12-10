package datasources_test

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"

	"app/models"
	"app/services/datasources"
)

func TestExecuteBatchReadOnlyRunsCardsConcurrentlyAndIsolatesFailures(t *testing.T) {
	tmpDir := t.TempDir()
	dbFile := filepath.Join(tmpDir, "batch.sqlite")

	seedPool, err := db.Open(db.Config{
		URL: "sqlite://" + dbFile,
	}, sqlite.Driver)
	if err != nil {
		t.Fatalf("failed to open sqlite db: %v", err)
	}

	_, err = seedPool.Pool().Exec(`
		CREATE TABLE orders (id INTEGER PRIMARY KEY AUTOINCREMENT, status TEXT NOT NULL, amount INTEGER NOT NULL);
		INSERT INTO orders (status, amount) VALUES ('paid', 100), ('paid', 250), ('pending', 50);
	`)
	_ = seedPool.Close()
	if err != nil {
		t.Fatalf("failed to seed orders table: %v", err)
	}

	manager := datasources.New(tmpDir)
	conn := &models.Connection{
		ID:           201,
		Driver:       models.DRIVER_SQLITE,
		DatabaseName: dbFile,
		UpdatedAt:    time.Now(),
	}
	defer manager.Evict(conn.ID)

	resp := manager.ExecuteBatchReadOnly(context.Background(), []datasources.BatchQueryRequest{
		{
			CardID:     11,
			Connection: conn,
			SQLText:    "SELECT COUNT(*) AS total FROM orders",
		},
		{
			CardID:     12,
			Connection: conn,
			SQLText:    "SELECT status, SUM(amount) AS total_amount FROM orders GROUP BY status ORDER BY status ASC",
		},
		{
			CardID:     13,
			Connection: conn,
			SQLText:    "DROP TABLE orders",
		},
		{
			CardID:     14,
			Connection: nil,
			SQLText:    "SELECT 1",
		},
	})

	if len(resp.Results) != 4 {
		t.Fatalf("expected 4 results, got %d", len(resp.Results))
	}

	card11 := resp.Results["11"]
	if !card11.OK || card11.RowCount != 1 || card11.Rows[0][0] != int64(3) {
		t.Fatalf("unexpected card 11 result: %+v", card11)
	}

	card12 := resp.Results["12"]
	if !card12.OK || card12.RowCount != 2 {
		t.Fatalf("unexpected card 12 result: %+v", card12)
	}

	card13 := resp.Results["13"]
	if card13.OK || card13.Error == "" {
		t.Fatalf("expected card 13 blocked query to fail cleanly, got %+v", card13)
	}

	card14 := resp.Results["14"]
	if card14.OK || card14.Error == "" {
		t.Fatalf("expected card 14 missing connection to fail cleanly, got %+v", card14)
	}
}

