package dashboardcards

import (
	"context"
	"fmt"
	"regexp"
	"slices"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

const (
	MAX_CARD_TITLE_LENGTH  = 120
	MAX_COLUMN_NAME_LENGTH = 120
	MAX_AFFIX_LENGTH       = 24
	MAX_CHART_COLORS       = 12
	MAX_SERIES_COLUMNS     = 8
)

var hexColorPattern = regexp.MustCompile(`^#[0-9A-Fa-f]{6}$`)

type StoreCard struct {
	QueryID           int64              `json:"query_id"`
	Title             string             `json:"title"`
	VisualizationType string             `json:"visualization_type"`
	ColSpan           int                `json:"col_span"`
	LabelColumn       string             `json:"label_column"`
	ValueColumn       string             `json:"value_column"`
	ValueColumns      []string           `json:"value_columns"`
	Stacked           bool               `json:"stacked"`
	ValuePrefix       string             `json:"value_prefix"`
	ValueSuffix       string             `json:"value_suffix"`
	Colors            []string           `json:"colors"`
	FilterMappings    map[string]*string `json:"filter_mappings"`
}

func (f *StoreCard) Rules() validation.Rules {
	return validation.For(
		f,
		cardValidationRules(
			&f.QueryID,
			&f.Title,
			&f.VisualizationType,
			&f.ColSpan,
			&f.LabelColumn,
			&f.ValueColumn,
			&f.ValueColumns,
			&f.ValuePrefix,
			&f.ValueSuffix,
			&f.Colors,
		)...,
	)
}

type UpdateCard struct {
	QueryID           int64              `json:"query_id"`
	Title             string             `json:"title"`
	VisualizationType string             `json:"visualization_type"`
	ColSpan           int                `json:"col_span"`
	Position          *int               `json:"position"`
	LabelColumn       string             `json:"label_column"`
	ValueColumn       string             `json:"value_column"`
	ValueColumns      []string           `json:"value_columns"`
	Stacked           bool               `json:"stacked"`
	ValuePrefix       string             `json:"value_prefix"`
	ValueSuffix       string             `json:"value_suffix"`
	Colors            []string           `json:"colors"`
	FilterMappings    map[string]*string `json:"filter_mappings"`
}

func (f *UpdateCard) Rules() validation.Rules {
	rules := cardValidationRules(
		&f.QueryID,
		&f.Title,
		&f.VisualizationType,
		&f.ColSpan,
		&f.LabelColumn,
		&f.ValueColumn,
		&f.ValueColumns,
		&f.ValuePrefix,
		&f.ValueSuffix,
		&f.Colors,
	)
	rules = append(rules, rule.Field(&f.Position, rule.When(f.Position != nil, rule.Min(0))))

	return validation.For(f, rules...)
}

func cardValidationRules(
	queryID *int64,
	title *string,
	vizType *string,
	colSpan *int,
	labelCol *string,
	valueCol *string,
	valueCols *[]string,
	prefix *string,
	suffix *string,
	colors *[]string,
) []validation.FieldRules {
	return []validation.FieldRules{
		rule.Field(queryID, rule.Required, rule.Min(1)),
		rule.Field(title, rule.Required, rule.Max(MAX_CARD_TITLE_LENGTH)),
		rule.Field(vizType, rule.Required, rule.In(
			models.VIZ_TABLE,
			models.VIZ_KPI,
			models.VIZ_BAR,
			models.VIZ_LINE,
			models.VIZ_AREA,
			models.VIZ_PIE,
		)),
		rule.Field(colSpan, rule.Required, rule.In(4, 6, 8, 12)),
		rule.Field(labelCol, rule.Max(MAX_COLUMN_NAME_LENGTH)),
		rule.Field(valueCol, rule.Max(MAX_COLUMN_NAME_LENGTH)),
		rule.Field(valueCols, rule.Max(MAX_SERIES_COLUMNS), rule.Each(rule.Required, rule.Max(MAX_COLUMN_NAME_LENGTH))),
		rule.Field(prefix, rule.Max(MAX_AFFIX_LENGTH)),
		rule.Field(suffix, rule.Max(MAX_AFFIX_LENGTH)),
		rule.Field(
			colors,
			rule.Max(MAX_CHART_COLORS),
			rule.Func(func(_ context.Context, field validation.Field) error {
				for _, color := range *colors {
					trimmed := strings.TrimSpace(color)
					if !hexColorPattern.MatchString(trimmed) {
						return field.Fail(fmt.Sprintf("Invalid hex color %q. Expected format #RRGGBB.", color))
					}
				}

				return nil
			}),
		),
	}
}

func Store(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreCard]()
	if err != nil {
		return web.Fail(err)
	}

	savedQuery, err := model.Find[models.Query](r, form.QueryID)
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ViewQuery(&savedQuery)); err != nil {
		return web.Fail(err)
	}

	nextPosition, err := nextCardPosition(r, dash.ID)
	if err != nil {
		return web.Fail(err)
	}

	mappings := normalizeFilterMappings(form.FilterMappings)
	card := models.DashboardCard{
		DashboardID:       dash.ID,
		QueryID:           savedQuery.ID,
		Title:             strings.TrimSpace(form.Title),
		VisualizationType: form.VisualizationType,
		VisualizationConfig: db.NewJSON(models.CardVisualizationConfig{
			LabelColumn:  strings.TrimSpace(form.LabelColumn),
			ValueColumn:  strings.TrimSpace(form.ValueColumn),
			ValueColumns: normalizeSeriesColumns(form.ValueColumns),
			Stacked:      form.Stacked,
			ValuePrefix:  strings.TrimSpace(form.ValuePrefix),
			ValueSuffix:  strings.TrimSpace(form.ValueSuffix),
			Colors:       normalizeChartColors(form.Colors),
		}),
		FilterMappings: new(db.NewJSON(mappings)),
		Position:       nextPosition,
		ColSpan:        form.ColSpan,
	}

	if err := model.Create(r, &card); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Widget added to dashboard.")

	return web.RedirectRoute("dashboards.show", "dashboard", dash.ID)
}

func Update(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	card, err := model.FromRoute[models.DashboardCard](r, "card")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ManageDashboardCard(&dash, &card)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateCard]()
	if err != nil {
		return web.Fail(err)
	}

	savedQuery, err := model.Find[models.Query](r, form.QueryID)
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ViewQuery(&savedQuery)); err != nil {
		return web.Fail(err)
	}

	card.QueryID = savedQuery.ID
	card.Title = strings.TrimSpace(form.Title)
	card.VisualizationType = form.VisualizationType
	card.ColSpan = form.ColSpan
	card.VisualizationConfig = db.NewJSON(models.CardVisualizationConfig{
		LabelColumn:  strings.TrimSpace(form.LabelColumn),
		ValueColumn:  strings.TrimSpace(form.ValueColumn),
		ValueColumns: normalizeSeriesColumns(form.ValueColumns),
		Stacked:      form.Stacked,
		ValuePrefix:  strings.TrimSpace(form.ValuePrefix),
		ValueSuffix:  strings.TrimSpace(form.ValueSuffix),
		Colors:       normalizeChartColors(form.Colors),
	})
	card.FilterMappings = new(db.NewJSON(normalizeFilterMappings(form.FilterMappings)))

	if err := model.Save(r, &card); err != nil {
		return web.Fail(err)
	}

	if form.Position != nil {
		if err := reorderDashboardCards(r, dash.ID, card.ID, *form.Position); err != nil {
			return web.Fail(err)
		}
	}

	inertia.Flash(r, "status", "Widget updated.")

	return web.RedirectRoute("dashboards.show", "dashboard", dash.ID)
}

func Destroy(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	card, err := model.FromRoute[models.DashboardCard](r, "card")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ManageDashboardCard(&dash, &card)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &card); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Widget removed.")

	return web.RedirectRoute("dashboards.show", "dashboard", dash.ID)
}

func nextCardPosition(r *web.Request, dashboardID int64) (int, error) {
	latest, err := model.Query[models.DashboardCard]().
		WhereEq("dashboard_id", dashboardID).
		OrderByDesc("position").
		OrderByDesc("id").
		Limit(1).
		Get(r)
	if err != nil {
		return 0, err
	}
	if len(latest) == 0 {
		return 0, nil
	}

	return latest[0].Position + 1, nil
}

func reorderDashboardCards(r *web.Request, dashboardID int64, targetCardID int64, targetIndex int) error {
	cards, err := model.Query[models.DashboardCard]().
		WhereEq("dashboard_id", dashboardID).
		OrderBy("position").
		OrderBy("id").
		Get(r)
	if err != nil {
		return err
	}

	currentIndex := -1
	for i := range cards {
		if cards[i].ID == targetCardID {
			currentIndex = i
			break
		}
	}
	if currentIndex < 0 {
		return nil
	}

	clampedIndex := min(max(targetIndex, 0), len(cards)-1)
	if currentIndex != clampedIndex {
		target := cards[currentIndex]
		cards = slices.Delete(cards, currentIndex, currentIndex+1)
		cards = slices.Insert(cards, clampedIndex, target)
	}

	for idx := range cards {
		if cards[idx].Position == idx {
			continue
		}
		cards[idx].Position = idx
		if err := model.Save(r, &cards[idx]); err != nil {
			return err
		}
	}

	return nil
}

func normalizeFilterMappings(raw map[string]*string) map[string]string {
	out := make(map[string]string, len(raw))
	for k, v := range raw {
		paramName := strings.TrimSpace(k)
		if v == nil {
			continue
		}
		filterKey := strings.TrimSpace(*v)
		if paramName == "" || filterKey == "" {
			continue
		}
		out[paramName] = filterKey
	}

	return out
}

func normalizeChartColors(raw []string) []string {
	if len(raw) == 0 {
		return nil
	}

	out := make([]string, 0, len(raw))
	for _, color := range raw {
		normalized := strings.ToLower(strings.TrimSpace(color))
		if hexColorPattern.MatchString(normalized) {
			out = append(out, normalized)
		}
	}

	return out
}

func normalizeSeriesColumns(raw []string) []string {
	if len(raw) == 0 {
		return nil
	}

	seen := make(map[string]bool, len(raw))
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		trimmed := strings.TrimSpace(item)
		if trimmed == "" || seen[trimmed] {
			continue
		}
		seen[trimmed] = true
		out = append(out, trimmed)
	}

	return out
}
