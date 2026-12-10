package datasources

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"sort"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/cache"

	"app/models"
)

// ExecuteDashboard runs every card in a dashboard, optionally reading/populating
// the configured cache store when CacheTTLSeconds > 0 and bypassCache is false.
func ExecuteDashboard(
	ctx context.Context,
	mgr *Manager,
	dash models.Dashboard,
	filters map[string]string,
	source string,
	bypassCache bool,
) BatchExecutionResponse {
	dashboardFilters := dash.FilterDefs()
	requests := make([]BatchQueryRequest, 0, len(dash.Cards))

	for _, card := range dash.Cards {
		var conn *models.Connection
		sqlText := ""
		var paramDefs []models.QueryParameter

		if card.Query != nil {
			conn = card.Query.Connection
			sqlText = card.Query.SQLText
			paramDefs = card.Query.ParameterDefs()
		}

		paramValues := ResolveCardParameters(
			paramDefs,
			sqlText,
			card.ParamFilterMappings(),
			dashboardFilters,
			filters,
		)

		requests = append(requests, BatchQueryRequest{
			CardID:      card.ID,
			Connection:  conn,
			SQLText:     sqlText,
			ParamDefs:   paramDefs,
			ParamValues: paramValues,
		})
	}

	runAndRecord := func() BatchExecutionResponse {
		res := mgr.ExecuteBatchReadOnly(ctx, requests)
		recordDashboardCardExecutions(ctx, dash, res, source)

		return res
	}

	if dash.CacheTTLSeconds <= 0 || bypassCache {
		return runAndRecord()
	}

	key := buildDashboardCacheKey(dash, filters)
	ttl := time.Duration(dash.CacheTTLSeconds) * time.Second
	fresh := false

	cachedRes, err := cache.Remember[BatchExecutionResponse](
		ctx,
		key,
		ttl,
		func(_ context.Context) (BatchExecutionResponse, error) {
			fresh = true

			return runAndRecord(), nil
		},
	)
	if err != nil {
		// Fall back to live execution if cache backend is temporarily unavailable.
		return runAndRecord()
	}

	cachedRes.Cached = !fresh

	return cachedRes
}

func buildDashboardCacheKey(dash models.Dashboard, filters map[string]string) string {
	var b strings.Builder
	fmt.Fprintf(&b, "dash:%d:", dash.ID)

	for _, card := range dash.Cards {
		var connID int64
		sqlText := ""
		if card.Query != nil {
			connID = card.Query.ConnectionID
			sqlText = card.Query.SQLText
		}
		fmt.Fprintf(&b, "c=%d,q=%d,conn=%d,sql=%s;", card.ID, card.QueryID, connID, sqlText)
	}

	if len(filters) > 0 {
		keys := make([]string, 0, len(filters))
		for k := range filters {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			fmt.Fprintf(&b, "f=%s:%s;", k, filters[k])
		}
	}

	sum := sha256.Sum256([]byte(b.String()))

	return fmt.Sprintf("vizu:dash:%d:%s", dash.ID, hex.EncodeToString(sum[:12]))
}

func recordDashboardCardExecutions(ctx context.Context, dash models.Dashboard, res BatchExecutionResponse, source string) {
	for _, card := range dash.Cards {
		if card.Query == nil || card.Query.Connection == nil {
			continue
		}

		cardRes := res.Results[strconv.FormatInt(card.ID, 10)]
		status := models.EXEC_STATUS_ERROR
		var errMsg *string
		if cardRes.OK {
			status = models.EXEC_STATUS_OK
		} else if cardRes.Error != "" {
			msg := cardRes.Error
			errMsg = &msg
		}

		qID := card.QueryID
		dID := dash.ID
		models.RecordQueryExecution(ctx, models.QueryExecution{
			UserID:       dash.UserID,
			ConnectionID: card.Query.Connection.ID,
			QueryID:      &qID,
			DashboardID:  &dID,
			Source:       source,
			SQLText:      card.Query.SQLText,
			Status:       status,
			RowCount:     cardRes.RowCount,
			DurationMs:   int(cardRes.DurationMs),
			ErrorMessage: errMsg,
		})
	}
}

