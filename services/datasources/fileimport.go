package datasources

import (
	"bufio"
	"bytes"
	"crypto/rand"
	"database/sql"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"unicode"

	"github.com/xuri/excelize/v2"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"

	"app/models"
)

const (
	MANAGED_DATASOURCES_DIR = "storage/datasources"
	MAX_FILE_IMPORT_ROWS    = 100000
	MAX_FILE_IMPORT_BYTES   = 25 * 1024 * 1024
	TYPE_INFER_SAMPLE_ROWS  = 500
)

type importedTable struct {
	Name    string
	Columns []string
	Rows    [][]string
}

type fileParserFunc func(filename string, reader io.Reader) ([]importedTable, error)

var DRIVER_FILE_EXTENSIONS = map[string]map[string]bool{
	models.DRIVER_CSV:   {".csv": true, ".txt": true},
	models.DRIVER_EXCEL: {".xlsx": true},
	models.DRIVER_JSON:  {".json": true, ".ndjson": true, ".jsonl": true},
}

var FILE_PARSERS = map[string]fileParserFunc{
	models.DRIVER_CSV:   parseCSVFile,
	models.DRIVER_EXCEL: parseExcelFile,
	models.DRIVER_JSON:  parseJSONFile,
}

func MatchesFileExtension(driver string, filename string) bool {
	allowed, ok := DRIVER_FILE_EXTENSIONS[driver]
	if !ok {
		return false
	}

	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(filename)))

	return allowed[ext]
}

func (m *Manager) ImportFile(driver string, filename string, reader io.Reader) (string, []string, error) {
	parser, ok := FILE_PARSERS[driver]
	if !ok {
		return "", nil, fmt.Errorf("unsupported file driver: %s", driver)
	}

	tables, err := parser(filename, reader)
	if err != nil {
		return "", nil, err
	}
	if len(tables) == 0 {
		return "", nil, errors.New("uploaded file contains no tables or header rows")
	}

	dirPath := filepath.Join(m.basePath, filepath.FromSlash(MANAGED_DATASOURCES_DIR))
	if err := os.MkdirAll(dirPath, 0o750); err != nil {
		return "", nil, fmt.Errorf("create managed datasources directory: %w", err)
	}

	fileHex, err := randomHexToken(16)
	if err != nil {
		return "", nil, fmt.Errorf("generate datasource filename: %w", err)
	}

	relPath := filepath.ToSlash(filepath.Join(MANAGED_DATASOURCES_DIR, fileHex+".sqlite"))
	fullPath := filepath.Join(m.basePath, filepath.FromSlash(relPath))

	tableNames, err := writeTablesToSQLite(fullPath, tables)
	if err != nil {
		_ = os.Remove(fullPath)
		return "", nil, err
	}

	return relPath, tableNames, nil
}

func (m *Manager) RemoveManagedFile(relPath string) {
	clean := filepath.ToSlash(strings.TrimSpace(relPath))
	if !strings.HasPrefix(clean, MANAGED_DATASOURCES_DIR+"/") || strings.Contains(clean, "..") {
		return
	}

	fullPath := filepath.Join(m.basePath, filepath.FromSlash(clean))
	_ = os.Remove(fullPath)
}

func readBoundedUpload(reader io.Reader) ([]byte, error) {
	raw, err := io.ReadAll(io.LimitReader(reader, MAX_FILE_IMPORT_BYTES+1))
	if err != nil {
		return nil, err
	}
	if len(raw) > MAX_FILE_IMPORT_BYTES {
		return nil, errors.New("uploaded file exceeds maximum size limit of 25 MB")
	}

	return bytes.TrimPrefix(raw, []byte("\xef\xbb\xbf")), nil
}

func parseCSVFile(filename string, reader io.Reader) ([]importedTable, error) {
	data, err := readBoundedUpload(reader)
	if err != nil {
		return nil, err
	}

	trimmed := bytes.TrimSpace(data)
	if len(trimmed) == 0 {
		return nil, errors.New("CSV file is empty")
	}

	delimiter := detectCSVDelimiter(string(trimmed))
	csvReader := csv.NewReader(bytes.NewReader(trimmed))
	csvReader.Comma = delimiter
	csvReader.FieldsPerRecord = -1

	records, err := csvReader.ReadAll()
	if err != nil {
		return nil, fmt.Errorf("parse CSV file: %w", err)
	}
	if len(records) == 0 || len(records[0]) == 0 {
		return nil, errors.New("CSV file has no header row")
	}

	tableName := baseNameWithoutExt(filename, "csv_data")

	return []importedTable{
		{
			Name:    tableName,
			Columns: records[0],
			Rows:    capImportedRows(records[1:]),
		},
	}, nil
}

func detectCSVDelimiter(content string) rune {
	firstLine, _, _ := strings.Cut(content, "\n")
	semicolons := strings.Count(firstLine, ";")
	commas := strings.Count(firstLine, ",")
	tabs := strings.Count(firstLine, "\t")

	if tabs > semicolons && tabs > commas {
		return '\t'
	}
	if semicolons > commas {
		return ';'
	}

	return ','
}

func parseExcelFile(_ string, reader io.Reader) ([]importedTable, error) {
	data, err := readBoundedUpload(reader)
	if err != nil {
		return nil, err
	}

	wb, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("open Excel workbook: %w", err)
	}
	defer func() {
		_ = wb.Close()
	}()

	sheets := wb.GetSheetList()
	tables := make([]importedTable, 0, len(sheets))

	for _, sheet := range sheets {
		rows, rowErr := wb.GetRows(sheet)
		if rowErr != nil {
			return nil, fmt.Errorf("read sheet %q: %w", sheet, rowErr)
		}
		if len(rows) == 0 || len(rows[0]) == 0 {
			continue
		}

		tables = append(tables, importedTable{
			Name:    sheet,
			Columns: rows[0],
			Rows:    capImportedRows(rows[1:]),
		})
	}

	if len(tables) == 0 {
		return nil, errors.New("workbook has no populated sheets")
	}

	return tables, nil
}

func parseJSONFile(filename string, reader io.Reader) ([]importedTable, error) {
	data, err := readBoundedUpload(reader)
	if err != nil {
		return nil, err
	}

	trimmed := bytes.TrimSpace(data)
	if len(trimmed) == 0 {
		return nil, errors.New("JSON file is empty")
	}

	objects, err := decodeJSONObjects(trimmed)
	if err != nil {
		return nil, err
	}
	if len(objects) == 0 {
		return nil, errors.New("JSON file contains no records")
	}

	if len(objects) > MAX_FILE_IMPORT_ROWS {
		objects = objects[:MAX_FILE_IMPORT_ROWS]
	}

	keys := collectSortedJSONKeys(objects)
	if len(keys) == 0 {
		return nil, errors.New("JSON records contain no fields")
	}

	rows := make([][]string, 0, len(objects))
	for _, obj := range objects {
		row := make([]string, len(keys))
		for idx, key := range keys {
			row[idx] = formatJSONCellValue(obj[key])
		}
		rows = append(rows, row)
	}

	tableName := baseNameWithoutExt(filename, "json_data")

	return []importedTable{
		{
			Name:    tableName,
			Columns: keys,
			Rows:    rows,
		},
	}, nil
}

func decodeJSONObjects(trimmed []byte) ([]map[string]any, error) {
	if trimmed[0] == '[' {
		var list []map[string]any
		if err := json.Unmarshal(trimmed, &list); err != nil {
			return nil, fmt.Errorf("parse JSON array: %w", err)
		}

		return list, nil
	}

	var list []map[string]any
	scanner := bufio.NewScanner(bytes.NewReader(trimmed))
	scanner.Buffer(make([]byte, 0, 64*1024), 4*1024*1024)

	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" {
			continue
		}

		var obj map[string]any
		if err := json.Unmarshal([]byte(line), &obj); err != nil {
			return nil, fmt.Errorf("parse JSON/NDJSON line: %w", err)
		}
		list = append(list, obj)
		if len(list) >= MAX_FILE_IMPORT_ROWS {
			break
		}
	}

	if err := scanner.Err(); err != nil {
		return nil, fmt.Errorf("scan JSON/NDJSON content: %w", err)
	}

	return list, nil
}

func collectSortedJSONKeys(objects []map[string]any) []string {
	keySet := make(map[string]bool)
	for _, obj := range objects {
		for k := range obj {
			keySet[k] = true
		}
	}

	keys := make([]string, 0, len(keySet))
	for k := range keySet {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	return keys
}

func formatJSONCellValue(value any) string {
	if value == nil {
		return ""
	}

	switch typed := value.(type) {
	case string:
		return typed
	case bool:
		return strconv.FormatBool(typed)
	case float64:
		if typed == float64(int64(typed)) {
			return strconv.FormatInt(int64(typed), 10)
		}
		return strconv.FormatFloat(typed, 'f', -1, 64)
	default:
		encoded, err := json.Marshal(typed)
		if err != nil {
			return fmt.Sprint(typed)
		}
		return string(encoded)
	}
}

func writeTablesToSQLite(fullPath string, rawTables []importedTable) ([]string, error) {
	pool, err := db.Open(db.Config{
		URL:            "sqlite://" + fullPath,
		MaxConnections: 1,
	}, sqlite.Driver)
	if err != nil {
		return nil, fmt.Errorf("open SQLite cache database: %w", err)
	}
	defer func() {
		_ = pool.Close()
	}()

	tx, err := pool.Pool().Begin()
	if err != nil {
		return nil, fmt.Errorf("start import transaction: %w", err)
	}
	defer func() {
		_ = tx.Rollback()
	}()

	rawNames := make([]string, len(rawTables))
	for i, tbl := range rawTables {
		rawNames[i] = tbl.Name
	}
	uniqueTableNames := deduplicateIdentifiers(rawNames, "sheet", "table")

	for idx, tbl := range rawTables {
		if err := writeSingleSQLiteTable(tx, uniqueTableNames[idx], tbl); err != nil {
			return nil, err
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit imported data: %w", err)
	}

	return uniqueTableNames, nil
}

func writeSingleSQLiteTable(tx *sql.Tx, tableName string, tbl importedTable) error {
	colNames := deduplicateIdentifiers(tbl.Columns, "col", "column")
	if len(colNames) == 0 {
		return nil
	}

	colTypes := inferSQLiteColumnTypes(len(colNames), tbl.Rows)
	columnDefs := make([]string, len(colNames))
	placeholders := make([]string, len(colNames))
	quotedCols := make([]string, len(colNames))

	for i, colName := range colNames {
		quoted := `"` + colName + `"`
		quotedCols[i] = quoted
		columnDefs[i] = fmt.Sprintf("%s %s", quoted, colTypes[i])
		placeholders[i] = "?"
	}

	createSQL := fmt.Sprintf(`CREATE TABLE "%s" (%s);`, tableName, strings.Join(columnDefs, ", "))
	if _, err := tx.Exec(createSQL); err != nil {
		return fmt.Errorf("create table %q: %w", tableName, err)
	}

	if len(tbl.Rows) == 0 {
		return nil
	}

	insertSQL := fmt.Sprintf(
		`INSERT INTO "%s" (%s) VALUES (%s);`,
		tableName,
		strings.Join(quotedCols, ", "),
		strings.Join(placeholders, ", "),
	)
	stmt, err := tx.Prepare(insertSQL)
	if err != nil {
		return fmt.Errorf("prepare insert into %q: %w", tableName, err)
	}
	defer func() {
		_ = stmt.Close()
	}()

	args := make([]any, len(colNames))
	for _, row := range tbl.Rows {
		for colIdx, colType := range colTypes {
			rawVal := ""
			if colIdx < len(row) {
				rawVal = row[colIdx]
			}
			args[colIdx] = coerceImportedCell(colType, rawVal)
		}

		if _, err := stmt.Exec(args...); err != nil {
			return fmt.Errorf("insert row into %q: %w", tableName, err)
		}
	}

	return nil
}

func inferSQLiteColumnTypes(colCount int, rows [][]string) []string {
	sampleLimit := min(len(rows), TYPE_INFER_SAMPLE_ROWS)
	types := make([]string, colCount)

	for colIdx := range colCount {
		allInt := true
		allReal := true
		hasValue := false

		for rowIdx := range sampleLimit {
			if colIdx >= len(rows[rowIdx]) {
				continue
			}

			cell := strings.TrimSpace(rows[rowIdx][colIdx])
			if cell == "" {
				continue
			}
			hasValue = true

			if _, err := strconv.ParseInt(cell, 10, 64); err != nil {
				allInt = false
			}
			if _, err := strconv.ParseFloat(cell, 64); err != nil {
				allReal = false
			}
			if !allInt && !allReal {
				break
			}
		}

		switch {
		case hasValue && allInt:
			types[colIdx] = "INTEGER"
		case hasValue && allReal:
			types[colIdx] = "REAL"
		default:
			types[colIdx] = "TEXT"
		}
	}

	return types
}

func coerceImportedCell(colType string, raw string) any {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return nil
	}

	if colType == "INTEGER" {
		if intVal, err := strconv.ParseInt(trimmed, 10, 64); err == nil {
			return intVal
		}
	}

	if colType == "REAL" {
		if floatVal, err := strconv.ParseFloat(trimmed, 64); err == nil {
			return floatVal
		}
	}

	return raw
}

func deduplicateIdentifiers(rawNames []string, digitPrefix string, fallback string) []string {
	seen := make(map[string]int, len(rawNames))
	out := make([]string, 0, len(rawNames))

	for idx, raw := range rawNames {
		base := sanitizeSQLIdentifier(raw, digitPrefix, fmt.Sprintf("%s_%d", fallback, idx+1))
		lower := strings.ToLower(base)
		count := seen[lower]
		if count == 0 {
			seen[lower] = 1
			out = append(out, base)
			continue
		}

		count++
		for seen[fmt.Sprintf("%s_%d", lower, count)] > 0 {
			count++
		}
		seen[lower] = count
		unique := fmt.Sprintf("%s_%d", base, count)
		seen[strings.ToLower(unique)] = 1
		out = append(out, unique)
	}

	return out
}

func sanitizeSQLIdentifier(raw string, digitPrefix string, fallback string) string {
	trimmed := strings.TrimSpace(raw)
	var b strings.Builder

	for _, r := range trimmed {
		if unicode.IsLetter(r) || unicode.IsDigit(r) || r == '_' {
			if r < unicode.MaxASCII {
				b.WriteRune(unicode.ToLower(r))
			} else {
				b.WriteRune('_')
			}
			continue
		}
		if unicode.IsSpace(r) || r == '-' || r == '.' || r == '/' {
			b.WriteRune('_')
		}
	}

	cleaned := strings.Trim(b.String(), "_")
	for strings.Contains(cleaned, "__") {
		cleaned = strings.ReplaceAll(cleaned, "__", "_")
	}
	if cleaned == "" {
		return fallback
	}

	first := rune(cleaned[0])
	if unicode.IsDigit(first) {
		return digitPrefix + "_" + cleaned
	}

	return cleaned
}

func baseNameWithoutExt(filename string, fallback string) string {
	base := filepath.Base(strings.TrimSpace(filename))
	ext := filepath.Ext(base)
	name := strings.TrimSuffix(base, ext)
	if strings.TrimSpace(name) == "" {
		return fallback
	}

	return name
}

func capImportedRows(rows [][]string) [][]string {
	if len(rows) > MAX_FILE_IMPORT_ROWS {
		return rows[:MAX_FILE_IMPORT_ROWS]
	}

	return rows
}

func randomHexToken(numBytes int) (string, error) {
	buf := make([]byte, numBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}

	return hex.EncodeToString(buf), nil
}
