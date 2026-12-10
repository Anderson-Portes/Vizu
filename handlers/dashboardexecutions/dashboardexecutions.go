package dashboardexecutions

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
	"app/services/datasources"
)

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

	requests := make([]datasources.BatchQueryRequest, 0, len(dash.Cards))
	for _, card := range dash.Cards {
		var conn *models.Connection
		sqlText := ""
		if card.Query != nil {
			conn = card.Query.Connection
			sqlText = card.Query.SQLText
		}

		requests = append(requests, datasources.BatchQueryRequest{
			CardID:     card.ID,
			Connection: conn,
			SQLText:    sqlText,
		})
	}

	result := services.From(r).DataSources.ExecuteBatchReadOnly(r, requests)

	return web.JSON(result)
}

