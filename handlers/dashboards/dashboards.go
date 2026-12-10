package dashboards

import (
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

const (
	MAX_DASHBOARD_NAME_LENGTH        = 120
	MAX_DASHBOARD_DESCRIPTION_LENGTH = 1000
)

type IndexPage struct {
	Dashboards   []models.Dashboard `json:"dashboards"`
	QueriesCount int                `json:"queriesCount"`
}

func (IndexPage) Component() string {
	return "Dashboards/Index"
}

type ShowPage struct {
	Dashboard    models.Dashboard `json:"dashboard"`
	SavedQueries []models.Query   `json:"savedQueries"`
}

func (ShowPage) Component() string {
	return "Dashboards/Show"
}

type EditPage struct {
	Dashboard models.Dashboard `json:"dashboard"`
}

func (EditPage) Component() string {
	return "Dashboards/Edit"
}

type StoreDashboard struct {
	Name        string  `json:"name"`
	Description *string `json:"description"`
}

func (f *StoreDashboard) Rules() validation.Rules {
	return validation.For(f, dashboardValidationRules(&f.Name, &f.Description)...)
}

type UpdateDashboard struct {
	Name        string  `json:"name"`
	Description *string `json:"description"`
}

func (f *UpdateDashboard) Rules() validation.Rules {
	return validation.For(f, dashboardValidationRules(&f.Name, &f.Description)...)
}

func dashboardValidationRules(name *string, description **string) []validation.FieldRules {
	return []validation.FieldRules{
		rule.Field(name, rule.Required, rule.Max(MAX_DASHBOARD_NAME_LENGTH)),
		rule.Field(description, rule.Max(MAX_DASHBOARD_DESCRIPTION_LENGTH)),
	}
}

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	items, err := model.Query[models.Dashboard]().
		WithCount("cards").
		WhereEq("user_id", user.ID).
		OrderByDesc("updated_at").
		OrderByDesc("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	queriesCount, err := model.Query[models.Query]().
		WhereEq("user_id", user.ID).
		Count(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(IndexPage{
		Dashboards:   items,
		QueriesCount: queriesCount,
	})
}

func Create(_ *web.Request) *web.Response {
	return inertia.Render("Dashboards/Create")
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreDashboard]()
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	dash := models.Dashboard{
		UserID:      user.ID,
		Name:        strings.TrimSpace(form.Name),
		Description: normalizeOptionalText(form.Description),
	}

	if err := model.Create(r, &dash); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Dashboard created.")

	return web.RedirectRoute("dashboards.show", "dashboard", dash.ID)
}

func Show(r *web.Request) *web.Response {
	dash, err := model.Query[models.Dashboard]().
		WithQuery("cards", func(q *model.Builder[models.DashboardCard]) *model.Builder[models.DashboardCard] {
			return q.With("query.connection").OrderBy("position").OrderBy("id")
		}).
		FromRoute(r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ViewDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	savedQueries, err := model.Query[models.Query]().
		With("connection").
		WhereEq("user_id", user.ID).
		OrderBy("name").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(ShowPage{
		Dashboard:    dash,
		SavedQueries: savedQueries,
	})
}

func Edit(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(EditPage{
		Dashboard: dash,
	})
}

func Update(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateDashboard]()
	if err != nil {
		return web.Fail(err)
	}

	dash.Name = strings.TrimSpace(form.Name)
	dash.Description = normalizeOptionalText(form.Description)

	if err := model.Save(r, &dash); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Dashboard updated.")

	return web.RedirectRoute("dashboards.show", "dashboard", dash.ID)
}

func Destroy(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.DeleteDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &dash); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Dashboard deleted.")

	return web.RedirectRoute("dashboards.index")
}

func normalizeOptionalText(value *string) *string {
	if value == nil {
		return nil
	}

	trimmed := strings.TrimSpace(*value)
	if trimmed == "" {
		return nil
	}

	return &trimmed
}

