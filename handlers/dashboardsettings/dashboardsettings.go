package dashboardsettings

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type UpdateDashboardSettings struct {
	CacheTTLSeconds    int `json:"cache_ttl_seconds"`
	AutoRefreshSeconds int `json:"auto_refresh_seconds"`
}

func (f *UpdateDashboardSettings) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CacheTTLSeconds, rule.Min(0), rule.Max(3600)),
		rule.Field(&f.AutoRefreshSeconds, rule.In(0, 30, 60, 300)),
	)
}

func Update(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateDashboardSettings]()
	if err != nil {
		return web.Fail(err)
	}

	dash.CacheTTLSeconds = form.CacheTTLSeconds
	dash.AutoRefreshSeconds = form.AutoRefreshSeconds

	if err := model.Save(r, &dash); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

