package models

import (
	"context"
	"time"

	"go.laravel.com/model"
)

const (
	EXEC_SOURCE_WORKBENCH = "workbench"
	EXEC_SOURCE_DASHBOARD = "dashboard"
	EXEC_SOURCE_PUBLIC    = "public"
	EXEC_SOURCE_SCHEDULE  = "schedule"

	EXEC_STATUS_OK    = "ok"
	EXEC_STATUS_ERROR = "error"
)

type QueryExecution struct {
	ID           int64     `json:"id"`
	UserID       int64     `json:"user_id"`
	ConnectionID int64     `json:"connection_id"`
	QueryID      *int64    `json:"query_id"`
	DashboardID  *int64    `json:"dashboard_id"`
	Source       string    `json:"source"`
	SQLText      string    `json:"sql_text" db:"sql_text"`
	Status       string    `json:"status"`
	RowCount     int       `json:"row_count"`
	DurationMs   int       `json:"duration_ms"`
	ErrorMessage *string   `json:"error_message"`
	ExecutedAt   time.Time `json:"executed_at"`

	User       *User       `json:"user,omitzero" model:"belongs_to"`
	Connection *Connection `json:"connection,omitzero" model:"belongs_to"`
	Query      *Query      `json:"query,omitzero" model:"belongs_to"`
	Dashboard  *Dashboard  `json:"dashboard,omitzero" model:"belongs_to"`
}

func (QueryExecution) TableName() string {
	return "query_executions"
}

func RecordQueryExecution(ctx context.Context, exec QueryExecution) {
	if exec.ExecutedAt.IsZero() {
		exec.ExecutedAt = time.Now().UTC()
	}
	_ = model.Create(ctx, &exec)
}

