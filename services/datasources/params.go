package datasources

import (
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode"

	"app/models"
)

const NO_FILTER_MAPPING = "__none__"

var validParamNamePattern = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)

type paramCoercer func(raw string) (any, error)

var PARAM_VALUE_COERCERS = map[string]paramCoercer{
	models.PARAM_TYPE_TEXT: func(raw string) (any, error) {
		return raw, nil
	},
	models.PARAM_TYPE_NUMBER: func(raw string) (any, error) {
		trimmed := strings.TrimSpace(raw)
		if intVal, err := strconv.ParseInt(trimmed, 10, 64); err == nil {
			return intVal, nil
		}
		floatVal, err := strconv.ParseFloat(trimmed, 64)
		if err != nil {
			return nil, fmt.Errorf("expected numeric value, got %q", raw)
		}

		return floatVal, nil
	},
	models.PARAM_TYPE_DATE: func(raw string) (any, error) {
		trimmed := strings.TrimSpace(raw)
		if _, err := time.Parse("2006-01-02", trimmed); err != nil {
			return nil, fmt.Errorf("expected YYYY-MM-DD date, got %q", raw)
		}

		return trimmed, nil
	},
	models.PARAM_TYPE_BOOLEAN: func(raw string) (any, error) {
		switch strings.ToLower(strings.TrimSpace(raw)) {
		case "true", "1", "yes":
			return true, nil
		case "false", "0", "no":
			return false, nil
		default:
			return nil, fmt.Errorf("expected boolean value (true/false), got %q", raw)
		}
	},
}

func IsValidParameterName(name string) bool {
	return validParamNamePattern.MatchString(name)
}

func ExtractSQLParameters(rawSQL string) []string {
	runes := []rune(rawSQL)
	n := len(runes)
	seen := make(map[string]bool)
	ordered := make([]string, 0)

	i := 0
	for i < n {
		nextIdx, skipped := skipSQLCommentOrQuote(runes, i)
		if skipped {
			i = nextIdx
			continue
		}

		if runes[i] == '{' && i+1 < n && runes[i+1] == '{' {
			name, endIdx, ok := readPlaceholderName(runes, i)
			if ok {
				if !seen[name] {
					seen[name] = true
					ordered = append(ordered, name)
				}
				i = endIdx
				continue
			}
		}

		i++
	}

	return ordered
}

func ResolveCardParameters(
	paramDefs []models.QueryParameter,
	rawSQL string,
	mappings map[string]string,
	dashboardFilters []models.DashboardFilter,
	runtimeFilters map[string]string,
) map[string]string {
	filterByKey := make(map[string]models.DashboardFilter, len(dashboardFilters))
	for _, f := range dashboardFilters {
		filterByKey[f.Key] = f
	}

	defByName := make(map[string]models.QueryParameter, len(paramDefs))
	orderedNames := make([]string, 0, len(paramDefs))
	for _, def := range paramDefs {
		if _, exists := defByName[def.Name]; !exists {
			orderedNames = append(orderedNames, def.Name)
		}
		defByName[def.Name] = def
	}

	for _, extracted := range ExtractSQLParameters(rawSQL) {
		if _, exists := defByName[extracted]; !exists {
			orderedNames = append(orderedNames, extracted)
		}
	}

	resolved := make(map[string]string, len(orderedNames))
	for _, paramName := range orderedNames {
		def := defByName[paramName]
		mappedKey := strings.TrimSpace(mappings[paramName])
		if mappedKey == NO_FILTER_MAPPING {
			resolved[paramName] = def.DefaultValue
			continue
		}

		targetFilterKey := paramName
		if mappedKey != "" {
			targetFilterKey = mappedKey
		}

		filterDef, hasFilter := filterByKey[targetFilterKey]
		if runtimeFilters != nil {
			if runtimeVal, provided := runtimeFilters[targetFilterKey]; provided {
				resolved[paramName] = runtimeVal
				continue
			}
		}

		if hasFilter {
			resolved[paramName] = filterDef.DefaultValue
			continue
		}

		resolved[paramName] = def.DefaultValue
	}

	return resolved
}

func CompileParameterizedSQL(
	driver string,
	rawSQL string,
	paramDefs []models.QueryParameter,
	runtimeValues map[string]string,
) (string, []any, error) {
	defMap := make(map[string]models.QueryParameter, len(paramDefs))
	for _, def := range paramDefs {
		defMap[def.Name] = def
	}

	resolvedOptionalSQL, err := resolveOptionalClauses(rawSQL, defMap, runtimeValues)
	if err != nil {
		return "", nil, err
	}

	runes := []rune(resolvedOptionalSQL)
	n := len(runes)
	var out strings.Builder
	args := make([]any, 0)

	i := 0
	for i < n {
		nextIdx, skipped := skipSQLCommentOrQuote(runes, i)
		if skipped {
			out.WriteString(string(runes[i:nextIdx]))
			i = nextIdx
			continue
		}

		if runes[i] == '{' && i+1 < n && runes[i+1] == '{' {
			name, endIdx, ok := readPlaceholderName(runes, i)
			if ok {
				rawVal, hasVal := lookupParameterValue(name, defMap, runtimeValues)
				if !hasVal {
					return "", nil, fmt.Errorf("missing value for SQL parameter %q", name)
				}

				paramDef := defMap[name]
				coerced, err := coerceParameterValue(paramDef.Type, rawVal)
				if err != nil {
					return "", nil, fmt.Errorf("invalid value for parameter %q: %w", name, err)
				}

				out.WriteString(bindPlaceholder(driver, len(args)+1))
				args = append(args, coerced)
				i = endIdx
				continue
			}
		}

		out.WriteRune(runes[i])
		i++
	}

	return out.String(), args, nil
}

func resolveOptionalClauses(
	rawSQL string,
	defMap map[string]models.QueryParameter,
	runtimeValues map[string]string,
) (string, error) {
	runes := []rune(rawSQL)
	n := len(runes)
	var out strings.Builder

	i := 0
	for i < n {
		nextIdx, skipped := skipSQLCommentOrQuote(runes, i)
		if skipped {
			out.WriteString(string(runes[i:nextIdx]))
			i = nextIdx
			continue
		}

		if runes[i] == ']' && i+1 < n && runes[i+1] == ']' {
			return "", errors.New("unexpected closing optional clause ']]'")
		}

		if runes[i] == '[' && i+1 < n && runes[i+1] == '[' {
			blockStart := i + 2
			blockEnd, err := findOptionalClauseEnd(runes, blockStart)
			if err != nil {
				return "", err
			}

			blockSQL := string(runes[blockStart:blockEnd])
			if shouldIncludeOptionalBlock(blockSQL, defMap, runtimeValues) {
				out.WriteString(blockSQL)
			}
			i = blockEnd + 2
			continue
		}

		out.WriteRune(runes[i])
		i++
	}

	return out.String(), nil
}

func findOptionalClauseEnd(runes []rune, start int) (int, error) {
	n := len(runes)
	i := start
	for i < n {
		nextIdx, skipped := skipSQLCommentOrQuote(runes, i)
		if skipped {
			i = nextIdx
			continue
		}

		if runes[i] == '[' && i+1 < n && runes[i+1] == '[' {
			return -1, errors.New("nested optional clauses '[[' are not supported")
		}

		if runes[i] == ']' && i+1 < n && runes[i+1] == ']' {
			return i, nil
		}

		i++
	}

	return -1, errors.New("unterminated optional clause '[['")
}

func shouldIncludeOptionalBlock(
	blockSQL string,
	defMap map[string]models.QueryParameter,
	runtimeValues map[string]string,
) bool {
	params := ExtractSQLParameters(blockSQL)
	if len(params) == 0 {
		return false
	}

	for _, name := range params {
		if _, ok := lookupParameterValue(name, defMap, runtimeValues); !ok {
			return false
		}
	}

	return true
}

func lookupParameterValue(
	name string,
	defMap map[string]models.QueryParameter,
	runtimeValues map[string]string,
) (string, bool) {
	if runtimeValues != nil {
		if val, provided := runtimeValues[name]; provided {
			if strings.TrimSpace(val) == "" {
				return "", false
			}

			return val, true
		}
	}

	def, hasDef := defMap[name]
	if hasDef && strings.TrimSpace(def.DefaultValue) != "" {
		return def.DefaultValue, true
	}

	return "", false
}

func coerceParameterValue(paramType string, raw string) (any, error) {
	normalized := strings.ToLower(strings.TrimSpace(paramType))
	if normalized == "" {
		normalized = models.PARAM_TYPE_TEXT
	}

	coercer, ok := PARAM_VALUE_COERCERS[normalized]
	if !ok {
		return nil, fmt.Errorf("unsupported parameter type %q", paramType)
	}

	return coercer(raw)
}

func bindPlaceholder(driver string, index int) string {
	if driver == models.DRIVER_POSTGRES {
		return fmt.Sprintf("$%d", index)
	}

	return "?"
}

func skipSQLCommentOrQuote(runes []rune, start int) (int, bool) {
	n := len(runes)
	ch := runes[start]

	if ch == '-' && start+1 < n && runes[start+1] == '-' {
		i := start + 2
		for i < n && runes[i] != '\n' {
			i++
		}

		return i, true
	}

	if ch == '/' && start+1 < n && runes[start+1] == '*' {
		endIdx := skipBlockComment(runes, start+2)
		if endIdx < 0 {
			return n, true
		}

		return endIdx, true
	}

	if ch == '\'' || ch == '"' || ch == '`' {
		endIdx := skipQuotedLiteral(runes, start+1, ch)
		if endIdx < 0 {
			return n, true
		}

		return endIdx, true
	}

	return start, false
}

func readPlaceholderName(runes []rune, start int) (string, int, bool) {
	n := len(runes)
	if start+1 >= n || runes[start] != '{' || runes[start+1] != '{' {
		return "", start, false
	}

	closeIdx := -1
	for i := start + 2; i+1 < n; i++ {
		if runes[i] == '}' && runes[i+1] == '}' {
			closeIdx = i
			break
		}
		if unicode.IsSpace(runes[i]) && runes[i] != ' ' {
			return "", start, false
		}
	}
	if closeIdx < 0 {
		return "", start, false
	}

	name := strings.TrimSpace(string(runes[start+2 : closeIdx]))
	if !IsValidParameterName(name) {
		return "", start, false
	}

	return name, closeIdx + 2, true
}

