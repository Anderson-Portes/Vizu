package datasources_test

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/xuri/excelize/v2"

	"app/models"
	"app/services/datasources"
)

func TestImportCSVWithSemicolonsAndAggregations(t *testing.T) {
	tmpDir := t.TempDir()
	manager := datasources.New(tmpDir)

	csvContent := "\xef\xbb\xbfregion;category;units;revenue\nlatam;cloud;10;1500.50\nlatam;bi;5;500.00\neu;cloud;8;1200.25\n"
	relPath, tableNames, err := manager.ImportFile(models.DRIVER_CSV, "Quarterly Sales.csv", strings.NewReader(csvContent))
	if err != nil {
		t.Fatalf("unexpected CSV import error: %v", err)
	}
	if len(tableNames) != 1 || tableNames[0] != "quarterly_sales" {
		t.Fatalf("expected table [quarterly_sales], got %v", tableNames)
	}

	conn := &models.Connection{
		ID:           401,
		Driver:       models.DRIVER_CSV,
		DatabaseName: relPath,
		UpdatedAt:    time.Now(),
	}

	res := manager.ExecuteReadOnly(context.Background(), conn, "SELECT region, SUM(units) AS total_units, SUM(revenue) AS total_rev FROM quarterly_sales GROUP BY region ORDER BY total_units DESC")
	if !res.OK || res.RowCount != 2 {
		t.Fatalf("expected OK 2 grouped rows, got ok=%v rows=%d err=%s", res.OK, res.RowCount, res.Error)
	}
	if res.Rows[0][0] != "latam" || res.Rows[0][1] != int64(15) {
		t.Fatalf("unexpected first grouped row: %#v", res.Rows[0])
	}

	manager.Evict(conn.ID)
	manager.RemoveManagedFile(relPath)

	fullPath := filepath.Join(tmpDir, filepath.FromSlash(relPath))
	if _, statErr := os.Stat(fullPath); !os.IsNotExist(statErr) {
		t.Fatalf("expected managed sqlite file %s to be deleted", fullPath)
	}
}

func TestImportMultiSheetExcelWorkbook(t *testing.T) {
	tmpDir := t.TempDir()
	manager := datasources.New(tmpDir)

	wb := excelize.NewFile()
	defer func() {
		_ = wb.Close()
	}()

	_ = wb.SetSheetName("Sheet1", "Orders")
	_ = wb.SetSheetRow("Orders", "A1", &[]any{"id", "status", "total"})
	_ = wb.SetSheetRow("Orders", "A2", &[]any{1, "paid", 120})
	_ = wb.SetSheetRow("Orders", "A3", &[]any{2, "open", 80})

	_, _ = wb.NewSheet("Targets")
	_ = wb.SetSheetRow("Targets", "A1", &[]any{"month", "goal"})
	_ = wb.SetSheetRow("Targets", "A2", &[]any{"2026-12", 500})

	var buf bytes.Buffer
	if err := wb.Write(&buf); err != nil {
		t.Fatalf("write xlsx buffer: %v", err)
	}

	relPath, tableNames, err := manager.ImportFile(models.DRIVER_EXCEL, "metrics.xlsx", bytes.NewReader(buf.Bytes()))
	if err != nil {
		t.Fatalf("unexpected Excel import error: %v", err)
	}
	if len(tableNames) != 2 || tableNames[0] != "orders" || tableNames[1] != "targets" {
		t.Fatalf("expected tables [orders targets], got %v", tableNames)
	}

	conn := &models.Connection{
		ID:           402,
		Driver:       models.DRIVER_EXCEL,
		DatabaseName: relPath,
		UpdatedAt:    time.Now(),
	}
	defer manager.Evict(conn.ID)

	res := manager.ExecuteReadOnly(context.Background(), conn, "SELECT COUNT(*) AS cnt, SUM(total) AS sum_total FROM orders")
	if !res.OK || res.Rows[0][0] != int64(2) || res.Rows[0][1] != int64(200) {
		t.Fatalf("unexpected excel query result: %+v", res)
	}
}

func TestImportJSONArrayAndNDJSON(t *testing.T) {
	tmpDir := t.TempDir()
	manager := datasources.New(tmpDir)

	jsonArray := `[{"name":"Alice","score":95},{"name":"Bob","score":80,"city":"SP"}]`
	relPath, tableNames, err := manager.ImportFile(models.DRIVER_JSON, "leaderboard.json", strings.NewReader(jsonArray))
	if err != nil {
		t.Fatalf("unexpected JSON import error: %v", err)
	}
	if len(tableNames) != 1 || tableNames[0] != "leaderboard" {
		t.Fatalf("unexpected table names: %v", tableNames)
	}

	conn := &models.Connection{
		ID:           403,
		Driver:       models.DRIVER_JSON,
		DatabaseName: relPath,
		UpdatedAt:    time.Now(),
	}
	defer manager.Evict(conn.ID)

	res := manager.ExecuteReadOnly(context.Background(), conn, "SELECT name, score, city FROM leaderboard ORDER BY score DESC")
	if !res.OK || res.RowCount != 2 {
		t.Fatalf("unexpected json query result: %+v", res)
	}
	if res.Rows[0][0] != "Alice" || res.Rows[0][2] != nil || res.Rows[1][2] != "SP" {
		t.Fatalf("unexpected json rows: %#v", res.Rows)
	}

	ndjson := "{\"event\":\"click\",\"count\":3}\n{\"event\":\"signup\",\"count\":2}\n"
	relPathND, tableNamesND, err := manager.ImportFile(models.DRIVER_JSON, "events.json", strings.NewReader(ndjson))
	if err != nil {
		t.Fatalf("unexpected NDJSON import error: %v", err)
	}
	if len(tableNamesND) != 1 || tableNamesND[0] != "events" {
		t.Fatalf("unexpected NDJSON table names: %v", tableNamesND)
	}
	manager.RemoveManagedFile(relPathND)
}

