package dashboard

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type Stats struct {
	ConnectionsCount int `json:"connectionsCount"`
	QueriesCount     int `json:"queriesCount"`
	DashboardsCount  int `json:"dashboardsCount"`
}

type OverviewPage struct {
	Stats Stats `json:"stats"`
}

func (OverviewPage) Component() string {
	return "Dashboard"
}

func Show(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	connectionsCount, err := model.Query[models.Connection]().
		WhereEq("user_id", user.ID).
		Count(r)
	if err != nil {
		return web.Fail(err)
	}

	queriesCount, err := model.Query[models.Query]().
		WhereEq("user_id", user.ID).
		Count(r)
	if err != nil {
		return web.Fail(err)
	}

	dashboardsCount, err := model.Query[models.Dashboard]().
		WhereEq("user_id", user.ID).
		Count(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(OverviewPage{
		Stats: Stats{
			ConnectionsCount: connectionsCount,
			QueriesCount:     queriesCount,
			DashboardsCount:  dashboardsCount,
		},
	})
}
