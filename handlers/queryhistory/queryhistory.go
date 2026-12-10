package queryhistory

import (
	"strings"

	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

const MAX_HISTORY_RECORDS = 100

type IndexPage struct {
	Executions []models.QueryExecution `json:"executions"`
	Filters    HistoryFilters          `json:"filters"`
}

type HistoryFilters struct {
	Status string `json:"status"`
	Source string `json:"source"`
}

func (IndexPage) Component() string {
	return "History/Index"
}

type HistoryQuery struct {
	Status string `json:"status"`
	Source string `json:"source"`
}

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	params, err := r.Query[HistoryQuery]()
	if err != nil {
		return web.Fail(err)
	}

	statusFilter := strings.TrimSpace(params.Status)
	sourceFilter := strings.TrimSpace(params.Source)

	builder := model.Query[models.QueryExecution]().
		With("connection", "query", "dashboard").
		WhereEq("user_id", user.ID)

	if statusFilter == models.EXEC_STATUS_OK || statusFilter == models.EXEC_STATUS_ERROR {
		builder = builder.WhereEq("status", statusFilter)
	} else {
		statusFilter = ""
	}

	if sourceFilter == models.EXEC_SOURCE_WORKBENCH ||
		sourceFilter == models.EXEC_SOURCE_DASHBOARD ||
		sourceFilter == models.EXEC_SOURCE_PUBLIC ||
		sourceFilter == models.EXEC_SOURCE_SCHEDULE {
		builder = builder.WhereEq("source", sourceFilter)
	} else {
		sourceFilter = ""
	}

	executions, err := builder.
		OrderByDesc("executed_at").
		OrderByDesc("id").
		Limit(MAX_HISTORY_RECORDS).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(IndexPage{
		Executions: executions,
		Filters: HistoryFilters{
			Status: statusFilter,
			Source: sourceFilter,
		},
	})
}

