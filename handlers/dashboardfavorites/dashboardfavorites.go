package dashboardfavorites

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Update(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	dash.IsFavorite = !dash.IsFavorite
	if err := model.Save(r, &dash); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

