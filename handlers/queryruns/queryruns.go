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

type RunQueryParamDef struct {
	Name         string  `json:"name"`
	Label        string  `json:"label"`
	Type         string  `json:"type"`
	DefaultValue *string `json:"defaultValue"`
}

func (p *RunQueryParamDef) Rules() validation.Rules {
	return validation.For(p,
		rule.Field(&p.Name, rule.Required, rule.Max(64)),
		rule.Field(&p.Label, rule.Max(120)),
		rule.Field(&p.Type, rule.Max(32)),
		rule.Field(&p.DefaultValue, rule.Max(255)),
	)
}

type RunQueryInput struct {
	ConnectionID int64              `json:"connection_id"`
	SQLText      string             `json:"sql_text"`
	QueryID      *int64             `json:"query_id"`
	Parameters   []RunQueryParamDef `json:"parameters"`
	ParamValues  map[string]*string `json:"param_values"`
}

func (f *RunQueryInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.ConnectionID, rule.Required, rule.Min(1)),
		rule.Field(&f.SQLText, rule.Required, rule.Max(MAX_SQL_LENGTH)),
		rule.Field(&f.Parameters, rule.Max(30)),
		rule.Field(&f.ParamValues, rule.Max(30), rule.Each(rule.Max(1000))),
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

	var savedQuery *models.Query
	if form.QueryID != nil && *form.QueryID > 0 {
		loaded, findErr := model.Find[models.Query](r, *form.QueryID)
		if findErr == nil && auth.Authorize(r, models.ViewQuery(&loaded)) == nil {
			savedQuery = &loaded
		}
	}

	paramDefs := toQueryParameterDefs(form.Parameters)
	if len(paramDefs) == 0 && savedQuery != nil {
		paramDefs = savedQuery.ParameterDefs()
	}

	result := services.From(r).DataSources.ExecuteReadOnlyWithParams(
		r,
		&conn,
		form.SQLText,
		paramDefs,
		normalizeParamValues(form.ParamValues),
	)

	user := models.CurrentUser(r)
	var queryIDPtr *int64
	if savedQuery != nil {
		queryIDPtr = &savedQuery.ID
	}

	status := models.EXEC_STATUS_ERROR
	var errorMsg *string
	if result.OK {
		status = models.EXEC_STATUS_OK
	} else if result.Error != "" {
		msg := result.Error
		errorMsg = &msg
	}

	models.RecordQueryExecution(r, models.QueryExecution{
		UserID:       user.ID,
		ConnectionID: conn.ID,
		QueryID:      queryIDPtr,
		Source:       models.EXEC_SOURCE_WORKBENCH,
		SQLText:      form.SQLText,
		Status:       status,
		RowCount:     result.RowCount,
		DurationMs:   int(result.DurationMs),
		ErrorMessage: errorMsg,
	})

	if result.OK && savedQuery != nil && auth.Authorize(r, models.UpdateQuery(savedQuery)) == nil {
		now := time.Now().UTC()
		durationMs := int(result.DurationMs)
		rowCount := result.RowCount
		savedQuery.LastRunAt = &now
		savedQuery.LastRunDurationMs = &durationMs
		savedQuery.LastRowCount = &rowCount
		_ = model.Save(r, savedQuery)
	}

	return web.JSON(result)
}

func toQueryParameterDefs(inputs []RunQueryParamDef) []models.QueryParameter {
	out := make([]models.QueryParameter, 0, len(inputs))
	for _, item := range inputs {
		defVal := ""
		if item.DefaultValue != nil {
			defVal = *item.DefaultValue
		}
		out = append(out, models.QueryParameter{
			Name:         item.Name,
			Label:        item.Label,
			Type:         item.Type,
			DefaultValue: defVal,
		})
	}

	return out
}

func normalizeParamValues(raw map[string]*string) map[string]string {
	if raw == nil {
		return nil
	}

	out := make(map[string]string, len(raw))
	for key, val := range raw {
		if val == nil {
			out[key] = ""
			continue
		}
		out[key] = *val
	}

	return out
}
