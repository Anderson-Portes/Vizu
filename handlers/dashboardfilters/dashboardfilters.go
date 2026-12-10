package dashboardfilters

import (
	"context"
	"fmt"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/services/datasources"
)

const (
	MAX_DASHBOARD_FILTERS   = 20
	MAX_FILTER_KEY_LENGTH   = 64
	MAX_FILTER_LABEL_LENGTH = 120
	MAX_FILTER_VALUE_LENGTH = 255
)

type DashboardFilterInput struct {
	Key          string  `json:"key"`
	Label        string  `json:"label"`
	Type         string  `json:"type"`
	DefaultValue *string `json:"defaultValue"`
}

func (f *DashboardFilterInput) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Key,
			rule.Required,
			rule.Max(MAX_FILTER_KEY_LENGTH),
			rule.Func(func(_ context.Context, field validation.Field) error {
				if !datasources.IsValidParameterName(strings.TrimSpace(f.Key)) {
					return field.Fail("Filter key must contain only letters, digits, and underscores.")
				}

				return nil
			}),
		),
		rule.Field(&f.Label, rule.Required, rule.Max(MAX_FILTER_LABEL_LENGTH)),
		rule.Field(&f.Type, rule.Required, rule.In(
			models.PARAM_TYPE_TEXT,
			models.PARAM_TYPE_NUMBER,
			models.PARAM_TYPE_DATE,
			models.PARAM_TYPE_BOOLEAN,
		)),
		rule.Field(&f.DefaultValue, rule.Max(MAX_FILTER_VALUE_LENGTH)),
	)
}

type UpdateDashboardFilters struct {
	Filters []DashboardFilterInput `json:"filters"`
}

func (f *UpdateDashboardFilters) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Filters,
			rule.Max(MAX_DASHBOARD_FILTERS),
			rule.Func(func(_ context.Context, field validation.Field) error {
				seen := make(map[string]bool, len(f.Filters))
				for _, item := range f.Filters {
					key := strings.TrimSpace(item.Key)
					if seen[key] {
						return field.Fail(fmt.Sprintf("Duplicate filter key %q.", key))
					}
					seen[key] = true
				}

				return nil
			}),
		),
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

	form, err := r.Validate[UpdateDashboardFilters]()
	if err != nil {
		return web.Fail(err)
	}

	filters := make([]models.DashboardFilter, 0, len(form.Filters))
	for _, item := range form.Filters {
		defaultVal := ""
		if item.DefaultValue != nil {
			defaultVal = strings.TrimSpace(*item.DefaultValue)
		}
		filters = append(filters, models.DashboardFilter{
			Key:          strings.TrimSpace(item.Key),
			Label:        strings.TrimSpace(item.Label),
			Type:         strings.TrimSpace(item.Type),
			DefaultValue: defaultVal,
		})
	}

	dash.Filters = new(db.NewJSON(filters))
	if err := model.Save(r, &dash); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Dashboard filters updated.")

	return web.RedirectRoute("dashboards.show", "dashboard", dash.ID)
}
