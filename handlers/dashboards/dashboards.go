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
	Dashboards   []models.Dashboard  `json:"dashboards"`
	Collections  []models.Collection `json:"collections"`
	QueriesCount int                 `json:"queriesCount"`
}

func (IndexPage) Component() string {
	return "Dashboards/Index"
}

type CreatePage struct {
	Collections []models.Collection `json:"collections"`
}

func (CreatePage) Component() string {
	return "Dashboards/Create"
}

type ShowPage struct {
	Dashboard    models.Dashboard `json:"dashboard"`
	SavedQueries []models.Query   `json:"savedQueries"`
}

func (ShowPage) Component() string {
	return "Dashboards/Show"
}

type EditPage struct {
	Dashboard   models.Dashboard    `json:"dashboard"`
	Collections []models.Collection `json:"collections"`
}

func (EditPage) Component() string {
	return "Dashboards/Edit"
}

type StoreDashboard struct {
	Name         string  `json:"name"`
	Description  *string `json:"description"`
	CollectionID *int64  `json:"collection_id"`
}

func (f *StoreDashboard) Rules() validation.Rules {
	return validation.For(f, dashboardValidationRules(&f.Name, &f.Description, &f.CollectionID)...)
}

type UpdateDashboard struct {
	Name         string  `json:"name"`
	Description  *string `json:"description"`
	CollectionID *int64  `json:"collection_id"`
}

func (f *UpdateDashboard) Rules() validation.Rules {
	return validation.For(f, dashboardValidationRules(&f.Name, &f.Description, &f.CollectionID)...)
}

func dashboardValidationRules(name *string, description **string, collectionID **int64) []validation.FieldRules {
	return []validation.FieldRules{
		rule.Field(name, rule.Required, rule.Max(MAX_DASHBOARD_NAME_LENGTH)),
		rule.Field(description, rule.Max(MAX_DASHBOARD_DESCRIPTION_LENGTH)),
		rule.Field(collectionID, rule.When(*collectionID != nil, rule.Min(1))),
	}
}

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	items, err := model.Query[models.Dashboard]().
		With("collection").
		WithCount("cards").
		WhereEq("user_id", user.ID).
		OrderByDesc("is_favorite").
		OrderByDesc("updated_at").
		OrderByDesc("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	userCollections, err := listUserCollections(r, user.ID)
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
		Collections:  userCollections,
		QueriesCount: queriesCount,
	})
}

func Create(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	userCollections, err := listUserCollections(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(CreatePage{
		Collections: userCollections,
	})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreDashboard]()
	if err != nil {
		return web.Fail(err)
	}

	collectionID, err := authorizeOptionalCollection(r, form.CollectionID)
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	dash := models.Dashboard{
		UserID:       user.ID,
		CollectionID: collectionID,
		Name:         strings.TrimSpace(form.Name),
		Description:  normalizeOptionalText(form.Description),
	}

	if err := model.Create(r, &dash); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Dashboard created.")

	return web.RedirectRoute("dashboards.show", "dashboard", dash.ID)
}

func Show(r *web.Request) *web.Response {
	dash, err := model.Query[models.Dashboard]().
		With("collection").
		WithQuery("cards", func(q *model.Builder[models.DashboardCard]) *model.Builder[models.DashboardCard] {
			return q.With("query.connection").OrderBy("position").OrderBy("id")
		}).
		WithQuery("schedules", func(q *model.Builder[models.DashboardSchedule]) *model.Builder[models.DashboardSchedule] {
			return q.OrderByDesc("id")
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

	user := models.CurrentUser(r)
	userCollections, err := listUserCollections(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(EditPage{
		Dashboard:   dash,
		Collections: userCollections,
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

	collectionID, err := authorizeOptionalCollection(r, form.CollectionID)
	if err != nil {
		return web.Fail(err)
	}

	dash.Name = strings.TrimSpace(form.Name)
	dash.Description = normalizeOptionalText(form.Description)
	dash.CollectionID = collectionID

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

func listUserCollections(r *web.Request, userID int64) ([]models.Collection, error) {
	return model.Query[models.Collection]().
		WhereEq("user_id", userID).
		OrderBy("name").
		OrderBy("id").
		Get(r)
}

func authorizeOptionalCollection(r *web.Request, rawID *int64) (*int64, error) {
	if rawID == nil || *rawID <= 0 {
		return nil, nil
	}

	collection, err := model.Find[models.Collection](r, *rawID)
	if err != nil {
		return nil, err
	}
	if err := auth.Authorize(r, models.ViewCollection(&collection)); err != nil {
		return nil, err
	}

	id := collection.ID

	return &id, nil
}
