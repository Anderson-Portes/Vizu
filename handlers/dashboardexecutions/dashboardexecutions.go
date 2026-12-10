package dashboardexecutions

import (
	"encoding/json"
	"errors"
	"io"

	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
	"app/services/datasources"
)

type ExecuteDashboardInput struct {
	Filters map[string]string `json:"filters"`
}

func Store(r *web.Request) *web.Response {
	dash, err := model.Query[models.Dashboard]().
		WithQuery("cards", func(q *model.Builder[models.DashboardCard]) *model.Builder[models.DashboardCard] {
			return q.With("query.connection").OrderBy("position").OrderBy("id")
		}).
		FromRoute(r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ViewDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	var input ExecuteDashboardInput
	if r.Body != nil {
		if decodeErr := json.NewDecoder(r.Body).Decode(&input); decodeErr != nil && !errors.Is(decodeErr, io.EOF) {
			return web.Fail(decodeErr)
		}
	}

	dashboardFilters := dash.FilterDefs()
	requests := make([]datasources.BatchQueryRequest, 0, len(dash.Cards))

	for _, card := range dash.Cards {
		var conn *models.Connection
		sqlText := ""
		var paramDefs []models.QueryParameter

		if card.Query != nil {
			conn = card.Query.Connection
			sqlText = card.Query.SQLText
			paramDefs = card.Query.ParameterDefs()
		}

		paramValues := datasources.ResolveCardParameters(
			paramDefs,
			sqlText,
			card.ParamFilterMappings(),
			dashboardFilters,
			input.Filters,
		)

		requests = append(requests, datasources.BatchQueryRequest{
			CardID:      card.ID,
			Connection:  conn,
			SQLText:     sqlText,
			ParamDefs:   paramDefs,
			ParamValues: paramValues,
		})
	}

	result := services.From(r).DataSources.ExecuteBatchReadOnly(r, requests)

	return web.JSON(result)
}
