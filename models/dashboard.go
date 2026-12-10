package models

import (
	"context"
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/db"
)

const (
	VIZ_TABLE = "table"
	VIZ_KPI   = "kpi"
	VIZ_BAR   = "bar"
	VIZ_LINE  = "line"
	VIZ_AREA  = "area"
	VIZ_PIE   = "pie"
)

var VALID_COL_SPANS = map[int]bool{
	4:  true,
	6:  true,
	8:  true,
	12: true,
}

type CardVisualizationConfig struct {
	LabelColumn  string   `json:"labelColumn,omitempty"`
	ValueColumn  string   `json:"valueColumn,omitempty"`
	ValueColumns []string `json:"valueColumns,omitempty"`
	Stacked      bool     `json:"stacked,omitempty"`
	ValuePrefix  string   `json:"valuePrefix,omitempty"`
	ValueSuffix  string   `json:"valueSuffix,omitempty"`
	Colors       []string `json:"colors,omitempty"`
}

type DashboardFilter struct {
	Key          string `json:"key"`
	Label        string `json:"label"`
	Type         string `json:"type"`
	DefaultValue string `json:"defaultValue,omitempty"`
}

type Dashboard struct {
	ID                 int64                       `json:"id"`
	UserID             int64                       `json:"user_id"`
	CollectionID       *int64                      `json:"collection_id"`
	Name               string                      `json:"name"`
	Description        *string                     `json:"description"`
	Filters            *db.JSON[[]DashboardFilter] `json:"filters"`
	IsFavorite         bool                        `json:"is_favorite" db:",default"`
	ShareToken         *string                     `json:"share_token"`
	CacheTTLSeconds    int                         `json:"cache_ttl_seconds" db:",default"`
	AutoRefreshSeconds int                         `json:"auto_refresh_seconds" db:",default"`
	CreatedAt          time.Time                   `json:"created_at"`
	UpdatedAt          time.Time                   `json:"updated_at"`

	User       *User               `json:"user,omitzero" model:"belongs_to"`
	Collection *Collection         `json:"collection,omitzero" model:"belongs_to"`
	Cards      []DashboardCard     `json:"cards,omitzero" model:"has_many"`
	Schedules  []DashboardSchedule `json:"schedules,omitzero" model:"has_many"`
	CardsCount *int                `json:"cards_count,omitzero" model:"count"`
}

func (d Dashboard) FilterDefs() []DashboardFilter {
	if d.Filters == nil {
		return []DashboardFilter{}
	}

	return d.Filters.V
}

func (Dashboard) TableName() string {
	return "dashboards"
}

type DashboardCard struct {
	ID                  int64                            `json:"id"`
	DashboardID         int64                            `json:"dashboard_id"`
	QueryID             int64                            `json:"query_id"`
	Title               string                           `json:"title"`
	VisualizationType   string                           `json:"visualization_type"`
	VisualizationConfig db.JSON[CardVisualizationConfig] `json:"visualization_config"`
	FilterMappings      *db.JSON[map[string]string]      `json:"filter_mappings"`
	Position            int                              `json:"position"`
	ColSpan             int                              `json:"col_span"`
	CreatedAt           time.Time                        `json:"created_at"`
	UpdatedAt           time.Time                        `json:"updated_at"`

	Dashboard *Dashboard `json:"dashboard,omitzero" model:"belongs_to"`
	Query     *Query     `json:"query,omitzero" model:"belongs_to"`
}

func (c DashboardCard) ParamFilterMappings() map[string]string {
	if c.FilterMappings == nil {
		return map[string]string{}
	}

	return c.FilterMappings.V
}

func (DashboardCard) TableName() string {
	return "dashboard_cards"
}

func ViewDashboard(dashboard *Dashboard) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeDashboardOwner(user, dashboard)
	}
}

func UpdateDashboard(dashboard *Dashboard) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeDashboardOwner(user, dashboard)
	}
}

func DeleteDashboard(dashboard *Dashboard) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return authorizeDashboardOwner(user, dashboard)
	}
}

func ManageDashboardCard(dashboard *Dashboard, card *DashboardCard) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		if err := authorizeDashboardOwner(user, dashboard); err != nil {
			return err
		}
		if card == nil || card.DashboardID != dashboard.ID {
			return auth.DenyAsNotFound()
		}

		return nil
	}
}

func authorizeDashboardOwner(user *User, dashboard *Dashboard) error {
	if user == nil || dashboard == nil || user.ID != dashboard.UserID {
		return auth.DenyAsNotFound()
	}

	return nil
}
