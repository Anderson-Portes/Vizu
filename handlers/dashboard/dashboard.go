package dashboard

import (
	"go.laravel.com/inertia"
	"go.laravel.com/web"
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
	return inertia.RenderPage(OverviewPage{
		Stats: Stats{},
	})
}

