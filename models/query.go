package models

import (
	"context"
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/db"
)

const (
	PARAM_TYPE_TEXT    = "text"
	PARAM_TYPE_NUMBER  = "number"
	PARAM_TYPE_DATE    = "date"
	PARAM_TYPE_BOOLEAN = "boolean"
)

type QueryParameter struct {
	Name         string `json:"name"`
	Label        string `json:"label"`
	Type         string `json:"type"`
	DefaultValue string `json:"defaultValue,omitempty"`
}

type Query struct {
	ID                int64                      `json:"id"`
	UserID            int64                      `json:"user_id"`
	ConnectionID      int64                      `json:"connection_id"`
	CollectionID      *int64                     `json:"collection_id"`
	Name              string                     `json:"name"`
	Description       *string                    `json:"description"`
	SQLText           string                     `json:"sql_text" db:"sql_text"`
	Parameters        *db.JSON[[]QueryParameter] `json:"parameters"`
	IsFavorite        bool                       `json:"is_favorite" db:",default"`
	LastRunAt         *time.Time                 `json:"last_run_at"`
	LastRunDurationMs *int                       `json:"last_run_duration_ms"`
	LastRowCount      *int                       `json:"last_row_count"`
	CreatedAt         time.Time                  `json:"created_at"`
	UpdatedAt         time.Time                  `json:"updated_at"`

	User       *User       `json:"user,omitzero" model:"belongs_to"`
	Connection *Connection `json:"connection,omitzero" model:"belongs_to"`
	Collection *Collection `json:"collection,omitzero" model:"belongs_to"`
}

func (q Query) ParameterDefs() []QueryParameter {
	if q.Parameters == nil {
		return []QueryParameter{}
	}

	return q.Parameters.V
}

func (Query) TableName() string {
	return "queries"
}

func ViewQuery(query *Query) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeQueryOwner(user, query)
	}
}

func UpdateQuery(query *Query) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeQueryOwner(user, query)
	}
}

func DeleteQuery(query *Query) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeQueryOwner(user, query)
	}
}

func authorizeQueryOwner(user *User, query *Query) error {
	if user == nil || query == nil || user.ID != query.UserID {
		return auth.DenyAsNotFound()
	}

	return nil
}
