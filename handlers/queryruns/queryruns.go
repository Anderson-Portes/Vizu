package queryruns

import (
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/services"
)

const MAX_SQL_LENGTH = 50000

type RunQueryInput struct {
	ConnectionID int64  `json:"connection_id"`
	SQLText      string `json:"sql_text"`
	QueryID      *int64 `json:"query_id"`
}

func (f *RunQueryInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.ConnectionID, rule.Required, rule.Min(1)),
		rule.Field(&f.SQLText, rule.Required, rule.Max(MAX_SQL_LENGTH)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[RunQueryInput]()
	if err != nil {
		return web.Fail(err)
	}

	conn, err := model.Find[models.Connection](r, form.ConnectionID)
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ViewConnection(&conn)); err != nil {
		return web.Fail(err)
	}

	result := services.From(r).DataSources.ExecuteReadOnly(r, &conn, form.SQLText)

	if result.OK && form.QueryID != nil && *form.QueryID > 0 {
		saved, findErr := model.Find[models.Query](r, *form.QueryID)
		if findErr == nil && auth.Authorize(r, models.UpdateQuery(&saved)) == nil {
			now := time.Now().UTC()
			durationMs := int(result.DurationMs)
			rowCount := result.RowCount
			saved.LastRunAt = &now
			saved.LastRunDurationMs = &durationMs
			saved.LastRowCount = &rowCount
			_ = model.Save(r, &saved)
		}
	}

	return web.JSON(result)
}

