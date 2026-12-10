package datasources

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode"

	"app/models"
)

const (
	QUERY_EXECUTION_TIMEOUT = 15 * time.Second
	MAX_RESULT_ROWS         = 500
)

var ALLOWED_READ_ONLY_STARTERS = map[string]bool{
	"SELECT":   true,
	"WITH":     true,
	"EXPLAIN":  true,
	"SHOW":     true,
	"DESCRIBE": true,
	"DESC":     true,
	"PRAGMA":   true,
}

var DISALLOWED_SQL_KEYWORDS = map[string]bool{
	"INSERT":    true,
	"UPDATE":    true,
	"DELETE":    true,
	"DROP":      true,
	"ALTER":     true,
	"TRUNCATE":  true,
	"CREATE":    true,
	"REPLACE":   true,
	"MERGE":     true,
	"GRANT":     true,
	"REVOKE":    true,
	"COMMIT":    true,
	"ROLLBACK":  true,
	"SAVEPOINT": true,
	"COPY":      true,
	"ATTACH":    true,
	"DETACH":    true,
	"VACUUM":    true,
	"CALL":      true,
	"DO":        true,
	"LOCK":      true,
	"SET":       true,
	"EXEC":      true,
	"EXECUTE":   true,
	"REINDEX":   true,
	"ANALYZE":   true,
}

type ResultColumn struct {
	Name string `json:"name"`
	Type string `json:"type"`
}

type QueryResult struct {
	OK         bool           `json:"ok"`
	Columns    []ResultColumn `json:"columns"`
	Rows       [][]any        `json:"rows"`
	RowCount   int            `json:"rowCount"`
	DurationMs int64          `json:"durationMs"`
	Truncated  bool           `json:"truncated"`
	Error      string         `json:"error,omitempty"`
}

type sqlTokenKind int

const (
	tokenWord sqlTokenKind = iota
	tokenOther
	tokenSemicolon
	tokenEquals
)

type sqlToken struct {
	kind  sqlTokenKind
	upper string
}

func ValidateReadOnlySQL(rawSQL string) error {
	tokens, err := tokenizeSQL(rawSQL)
	if err != nil {
		return err
	}

	if len(tokens) == 0 {
		return errors.New("SQL query cannot be empty")
	}

	starter := tokens[0]
	if starter.kind != tokenWord || !ALLOWED_READ_ONLY_STARTERS[starter.upper] {
		return errors.New("only read-only SQL queries (SELECT, WITH, EXPLAIN, SHOW, DESCRIBE, PRAGMA) are allowed")
	}

	sawSemicolon := false
	isPragma := starter.upper == "PRAGMA"

	for _, tok := range tokens {
		if sawSemicolon {
			return errors.New("only a single read-only SQL statement is allowed")
		}
		if tok.kind == tokenSemicolon {
			sawSemicolon = true
			continue
		}
		if isPragma && tok.kind == tokenEquals {
			return errors.New("mutating PRAGMA statements are not allowed")
		}
		if tok.kind == tokenWord && DISALLOWED_SQL_KEYWORDS[tok.upper] {
			return fmt.Errorf("keyword %s is not allowed in read-only queries", tok.upper)
		}
	}

	return nil
}

func (m *Manager) ExecuteReadOnly(ctx context.Context, conn *models.Connection, rawSQL string) QueryResult {
	return m.ExecuteReadOnlyWithParams(ctx, conn, rawSQL, nil, nil)
}

func (m *Manager) ExecuteReadOnlyWithParams(
	ctx context.Context,
	conn *models.Connection,
	rawSQL string,
	paramDefs []models.QueryParameter,
	runtimeValues map[string]string,
) QueryResult {
	result := QueryResult{
		Columns: []ResultColumn{},
		Rows:    [][]any{},
	}

	compiledSQL, args, err := CompileParameterizedSQL(conn.Driver, rawSQL, paramDefs, runtimeValues)
	if err != nil {
		result.Error = err.Error()

		return result
	}

	if err := ValidateReadOnlySQL(compiledSQL); err != nil {
		result.Error = err.Error()

		return result
	}

	pool, err := m.PoolFor(conn)
	if err != nil {
		result.Error = err.Error()

		return result
	}

	timeoutCtx, cancel := context.WithTimeout(ctx, QUERY_EXECUTION_TIMEOUT)
	defer cancel()

	tx, err := beginReadOnlyTx(timeoutCtx, pool.Pool(), conn.Driver)
	if err != nil {
		result.Error = SanitizeError(err, conn.PlainPassword())

		return result
	}
	defer func() {
		_ = tx.Rollback()
	}()

	startedAt := time.Now()
	rows, err := tx.QueryContext(timeoutCtx, compiledSQL, args...)
	if err != nil {
		result.DurationMs = time.Since(startedAt).Milliseconds()
		result.Error = SanitizeError(err, conn.PlainPassword())

		return result
	}
	defer func() {
		_ = rows.Close()
	}()

	columns, err := extractResultColumns(rows)
	if err != nil {
		result.DurationMs = time.Since(startedAt).Milliseconds()
		result.Error = SanitizeError(err, conn.PlainPassword())

		return result
	}
	result.Columns = columns

	scannedRows, truncated, err := scanResultRows(rows, len(columns), MAX_RESULT_ROWS)
	if err != nil {
		result.DurationMs = time.Since(startedAt).Milliseconds()
		result.Error = SanitizeError(err, conn.PlainPassword())

		return result
	}

	result.OK = true
	result.Rows = scannedRows
	result.RowCount = len(scannedRows)
	result.Truncated = truncated
	result.DurationMs = time.Since(startedAt).Milliseconds()

	return result
}

func ShouldFallbackFromReadOnlyTx(driver string, err error) bool {
	if err == nil {
		return false
	}

	if driver == models.DRIVER_SQLITE || models.IsFileDriver(driver) {
		return true
	}

	if driver == models.DRIVER_MARIADB || driver == models.DRIVER_MYSQL {
		upper := strings.ToUpper(err.Error())

		return strings.Contains(upper, "READ ONLY") || strings.Contains(upper, "1064")
	}

	return false
}

func beginReadOnlyTx(ctx context.Context, sqlDB *sql.DB, driver string) (*sql.Tx, error) {
	tx, err := sqlDB.BeginTx(ctx, &sql.TxOptions{ReadOnly: true})
	if ShouldFallbackFromReadOnlyTx(driver, err) {
		return sqlDB.BeginTx(ctx, nil)
	}

	return tx, err
}

func extractResultColumns(rows *sql.Rows) ([]ResultColumn, error) {
	names, err := rows.Columns()
	if err != nil {
		return nil, err
	}

	colTypes, typeErr := rows.ColumnTypes()
	columns := make([]ResultColumn, len(names))

	for i, name := range names {
		typeName := ""
		if typeErr == nil && i < len(colTypes) {
			typeName = colTypes[i].DatabaseTypeName()
		}
		columns[i] = ResultColumn{
			Name: name,
			Type: typeName,
		}
	}

	return columns, nil
}

func scanResultRows(rows *sql.Rows, columnCount int, maxRows int) ([][]any, bool, error) {
	collected := make([][]any, 0)
	truncated := false

	for rows.Next() {
		if len(collected) >= maxRows {
			truncated = true
			break
		}

		values := make([]any, columnCount)
		scanArgs := make([]any, columnCount)
		for i := range values {
			scanArgs[i] = &values[i]
		}

		if err := rows.Scan(scanArgs...); err != nil {
			return nil, false, err
		}

		row := make([]any, columnCount)
		for i, v := range values {
			row[i] = normalizeCellValue(v)
		}
		collected = append(collected, row)
	}

	if err := rows.Err(); err != nil {
		return nil, false, err
	}

	return collected, truncated, nil
}

func normalizeCellValue(value any) any {
	if value == nil {
		return nil
	}

	switch typed := value.(type) {
	case []byte:
		return string(typed)
	case time.Time:
		return typed.Format(time.RFC3339)
	case int64, int32, int, float64, float32, bool, string:
		return typed
	default:
		return fmt.Sprint(typed)
	}
}

func tokenizeSQL(input string) ([]sqlToken, error) {
	runes := []rune(input)
	n := len(runes)
	tokens := make([]sqlToken, 0)

	i := 0
	for i < n {
		ch := runes[i]

		if unicode.IsSpace(ch) {
			i++
			continue
		}

		if ch == '-' && i+1 < n && runes[i+1] == '-' {
			i += 2
			for i < n && runes[i] != '\n' {
				i++
			}
			continue
		}

		if ch == '/' && i+1 < n && runes[i+1] == '*' {
			endIdx := skipBlockComment(runes, i+2)
			if endIdx < 0 {
				return nil, errors.New("unterminated block comment in SQL query")
			}
			i = endIdx
			continue
		}

		if ch == '\'' || ch == '"' || ch == '`' {
			endIdx := skipQuotedLiteral(runes, i+1, ch)
			if endIdx < 0 {
				return nil, errors.New("unterminated quoted string or identifier in SQL query")
			}
			tokens = append(tokens, sqlToken{kind: tokenOther})
			i = endIdx
			continue
		}

		if ch == ';' {
			tokens = append(tokens, sqlToken{kind: tokenSemicolon})
			i++
			continue
		}

		if ch == '=' {
			tokens = append(tokens, sqlToken{kind: tokenEquals})
			i++
			continue
		}

		if ch == '{' && i+1 < n && runes[i+1] == '{' {
			if _, endIdx, ok := readPlaceholderName(runes, i); ok {
				tokens = append(tokens, sqlToken{kind: tokenOther})
				i = endIdx
				continue
			}
		}

		if (ch == '[' && i+1 < n && runes[i+1] == '[') || (ch == ']' && i+1 < n && runes[i+1] == ']') {
			tokens = append(tokens, sqlToken{kind: tokenOther})
			i += 2
			continue
		}

		if isWordStart(ch) {
			start := i
			i++
			for i < n && isWordContinue(runes[i]) {
				i++
			}
			word := strings.ToUpper(string(runes[start:i]))
			tokens = append(tokens, sqlToken{kind: tokenWord, upper: word})
			continue
		}

		tokens = append(tokens, sqlToken{kind: tokenOther})
		i++
	}

	return tokens, nil
}

func skipBlockComment(runes []rune, start int) int {
	n := len(runes)
	for i := start; i+1 < n; i++ {
		if runes[i] == '*' && runes[i+1] == '/' {
			return i + 2
		}
	}

	return -1
}

func skipQuotedLiteral(runes []rune, start int, quote rune) int {
	n := len(runes)
	for i := start; i < n; i++ {
		if runes[i] != quote {
			continue
		}
		if i+1 < n && runes[i+1] == quote {
			i++
			continue
		}

		return i + 1
	}

	return -1
}

func isWordStart(ch rune) bool {
	return unicode.IsLetter(ch) || ch == '_'
}

func isWordContinue(ch rune) bool {
	return unicode.IsLetter(ch) || unicode.IsDigit(ch) || ch == '_'
}
