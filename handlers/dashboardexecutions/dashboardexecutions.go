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
	Refresh bool              `json:"refresh"`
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

	result := datasources.ExecuteDashboard(
		r,
		services.From(r).DataSources,
		dash,
		input.Filters,
		models.EXEC_SOURCE_DASHBOARD,
		input.Refresh,
	)

	return web.JSON(result)
}
