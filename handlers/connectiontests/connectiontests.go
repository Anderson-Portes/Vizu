package connectiontests

import (
	"fmt"

	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
	"app/services/datasources"
)

func Store(r *web.Request) *web.Response {
	conn, err := model.FromRoute[models.Connection](r, "connection")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ViewConnection(&conn)); err != nil {
		return web.Fail(err)
	}

	result := services.From(r).DataSources.Test(r, datasources.ParamsFromModel(&conn))
	testedAt := date.Now(r)

	status := models.TEST_STATUS_OK
	var lastErr *string
	if !result.OK {
		status = models.TEST_STATUS_FAIL
		lastErr = &result.Error
	}

	if err := model.Update(r, &conn, db.Values{
		"last_tested_at":   testedAt,
		"last_test_status": status,
		"last_test_error":  lastErr,
	}); err != nil {
		return web.Fail(err)
	}

	if !result.OK {
		inertia.Flash(r, "error", fmt.Sprintf("Connection test failed: %s", result.Error))

		return web.Back()
	}

	inertia.Flash(r, "status", fmt.Sprintf("Connection succeeded (%d ms).", result.LatencyMs))

	return web.Back()
}

