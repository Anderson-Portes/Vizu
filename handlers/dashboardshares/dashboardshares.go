package dashboardshares

import (
	"crypto/rand"
	"encoding/hex"

	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	raw := make([]byte, 24)
	if _, err := rand.Read(raw); err != nil {
		return web.Fail(err)
	}

	token := hex.EncodeToString(raw)
	dash.ShareToken = &token
	if err := model.Save(r, &dash); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	dash.ShareToken = nil
	if err := model.Save(r, &dash); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

