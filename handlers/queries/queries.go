package queries

import (
	"context"
	"fmt"
	"regexp"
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
	MAX_QUERY_NAME_LENGTH        = 120
	MAX_QUERY_DESCRIPTION_LENGTH = 1000
	MAX_QUERY_SQL_LENGTH         = 50000
	MAX_QUERY_PARAMETERS         = 30
	MAX_PARAM_NAME_LENGTH        = 64
	MAX_PARAM_LABEL_LENGTH       = 120
	MAX_PARAM_DEFAULT_LENGTH     = 255
)

var safeTableIdentifierPattern = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_.$]*$`)

type IndexPage struct {
	Queries          []models.Query      `json:"queries"`
	Collections      []models.Collection `json:"collections"`
	ConnectionsCount int                 `json:"connectionsCount"`
}

func (IndexPage) Component() string {
	return "Queries/Index"
}

type CreatePage struct {
	Connections         []models.Connection `json:"connections"`
	Collections         []models.Collection `json:"collections"`
	InitialConnectionID *int64              `json:"initialConnectionId"`
	InitialSQL          string              `json:"initialSql"`
}

func (CreatePage) Component() string {
	return "Queries/Create"
}

type ShowPage struct {
	Query       models.Query        `json:"query"`
	Connections []models.Connection `json:"connections"`
	Collections []models.Collection `json:"collections"`
}

func (ShowPage) Component() string {
	return "Queries/Show"
}

type EditPage struct {
	Query       models.Query        `json:"query"`
	Connections []models.Connection `json:"connections"`
	Collections []models.Collection `json:"collections"`
}

func (EditPage) Component() string {
	return "Queries/Edit"
}

type CreateQuery struct {
	ConnectionID int64  `json:"connection_id"`
	Table        string `json:"table"`
	SQL          string `json:"sql"`
}

type QueryParameterInput struct {
	Name         string  `json:"name"`
	Label        string  `json:"label"`
	Type         string  `json:"type"`
	DefaultValue *string `json:"defaultValue"`
}

func (p *QueryParameterInput) Rules() validation.Rules {
	return validation.For(p,
		rule.Field(&p.Name,
			rule.Required,
			rule.Max(MAX_PARAM_NAME_LENGTH),
			rule.Func(func(_ context.Context, field validation.Field) error {
				if !datasources.IsValidParameterName(strings.TrimSpace(p.Name)) {
					return field.Fail("Parameter name must contain only letters, digits, and underscores.")
				}

				return nil
			}),
		),
		rule.Field(&p.Label, rule.Required, rule.Max(MAX_PARAM_LABEL_LENGTH)),
		rule.Field(&p.Type, rule.Required, rule.In(
			models.PARAM_TYPE_TEXT,
			models.PARAM_TYPE_NUMBER,
			models.PARAM_TYPE_DATE,
			models.PARAM_TYPE_BOOLEAN,
		)),
		rule.Field(&p.DefaultValue, rule.Max(MAX_PARAM_DEFAULT_LENGTH)),
	)
}

type StoreQuery struct {
	Name         string                `json:"name"`
	Description  *string               `json:"description"`
	ConnectionID int64                 `json:"connection_id"`
	CollectionID *int64                `json:"collection_id"`
	SQLText      string                `json:"sql_text"`
	Parameters   []QueryParameterInput `json:"parameters"`
}

func (f *StoreQuery) Rules() validation.Rules {
	return validation.For(f,
		queryValidationRules(&f.Name, &f.Description, &f.ConnectionID, &f.CollectionID, &f.SQLText, &f.Parameters)...,
	)
}

type UpdateQuery struct {
	Name         string                `json:"name"`
	Description  *string               `json:"description"`
	ConnectionID int64                 `json:"connection_id"`
	CollectionID *int64                `json:"collection_id"`
	SQLText      string                `json:"sql_text"`
	Parameters   []QueryParameterInput `json:"parameters"`
}

func (f *UpdateQuery) Rules() validation.Rules {
	return validation.For(f,
		queryValidationRules(&f.Name, &f.Description, &f.ConnectionID, &f.CollectionID, &f.SQLText, &f.Parameters)...,
	)
}

func queryValidationRules(
	name *string,
	description **string,
	connectionID *int64,
	collectionID **int64,
	sqlText *string,
	parameters *[]QueryParameterInput,
) []validation.FieldRules {
	return []validation.FieldRules{
		rule.Field(name, rule.Required, rule.Max(MAX_QUERY_NAME_LENGTH)),
		rule.Field(description, rule.Max(MAX_QUERY_DESCRIPTION_LENGTH)),
		rule.Field(connectionID, rule.Required, rule.Min(1)),
		rule.Field(collectionID, rule.When(*collectionID != nil, rule.Min(1))),
		rule.Field(
			sqlText,
			rule.Required,
			rule.Max(MAX_QUERY_SQL_LENGTH),
			rule.Func(func(_ context.Context, field validation.Field) error {
				if err := datasources.ValidateReadOnlySQL(*sqlText); err != nil {
					return field.Fail(err.Error())
				}

				return nil
			}),
		),
		rule.Field(
			parameters,
			rule.Max(MAX_QUERY_PARAMETERS),
			rule.Func(func(_ context.Context, field validation.Field) error {
				seen := make(map[string]bool, len(*parameters))
				for _, item := range *parameters {
					key := strings.TrimSpace(item.Name)
					if seen[key] {
						return field.Fail(fmt.Sprintf("Duplicate parameter name %q.", key))
					}
					seen[key] = true
				}

				return nil
			}),
		),
	}
}

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	items, err := model.Query[models.Query]().
		With("connection", "collection").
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

	connectionsCount, err := model.Query[models.Connection]().
		WhereEq("user_id", user.ID).
		Count(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(IndexPage{
		Queries:          items,
		Collections:      userCollections,
		ConnectionsCount: connectionsCount,
	})
}

func Create(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	connections, err := listUserConnections(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	userCollections, err := listUserCollections(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	queryParams, err := r.Query[CreateQuery]()
	if err != nil {
		return web.Fail(err)
	}

	initialConnectionID := pickInitialConnectionID(connections, queryParams.ConnectionID)
	initialSQL := buildInitialSQL(queryParams.Table, queryParams.SQL)

	return inertia.RenderPage(CreatePage{
		Connections:         connections,
		Collections:         userCollections,
		InitialConnectionID: initialConnectionID,
		InitialSQL:          initialSQL,
	})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreQuery]()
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

	collectionID, err := authorizeOptionalCollection(r, form.CollectionID)
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	params := toModelParameters(form.Parameters)
	saved := models.Query{
		UserID:       user.ID,
		ConnectionID: conn.ID,
		CollectionID: collectionID,
		Name:         strings.TrimSpace(form.Name),
		Description:  normalizeOptionalText(form.Description),
		SQLText:      strings.TrimSpace(form.SQLText),
		Parameters:   new(db.NewJSON(params)),
	}

	if err := model.Create(r, &saved); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Query saved.")

	return web.RedirectRoute("queries.show", "query", saved.ID)
}

func Show(r *web.Request) *web.Response {
	saved, err := model.Query[models.Query]().
		With("connection", "collection").
		FromRoute(r, "query")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ViewQuery(&saved)); err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	connections, err := listUserConnections(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	userCollections, err := listUserCollections(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(ShowPage{
		Query:       saved,
		Connections: connections,
		Collections: userCollections,
	})
}

func Edit(r *web.Request) *web.Response {
	saved, err := model.Query[models.Query]().
		With("connection", "collection").
		FromRoute(r, "query")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateQuery(&saved)); err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	connections, err := listUserConnections(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	userCollections, err := listUserCollections(r, user.ID)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(EditPage{
		Query:       saved,
		Connections: connections,
		Collections: userCollections,
	})
}

func Update(r *web.Request) *web.Response {
	saved, err := model.FromRoute[models.Query](r, "query")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateQuery(&saved)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateQuery]()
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

	collectionID, err := authorizeOptionalCollection(r, form.CollectionID)
	if err != nil {
		return web.Fail(err)
	}

	params := toModelParameters(form.Parameters)
	saved.Name = strings.TrimSpace(form.Name)
	saved.Description = normalizeOptionalText(form.Description)
	saved.ConnectionID = conn.ID
	saved.CollectionID = collectionID
	saved.SQLText = strings.TrimSpace(form.SQLText)
	saved.Parameters = new(db.NewJSON(params))

	if err := model.Save(r, &saved); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Query updated.")

	return web.RedirectRoute("queries.show", "query", saved.ID)
}

func Destroy(r *web.Request) *web.Response {
	saved, err := model.FromRoute[models.Query](r, "query")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.DeleteQuery(&saved)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &saved); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Query deleted.")

	return web.RedirectRoute("queries.index")
}

func listUserConnections(r *web.Request, userID int64) ([]models.Connection, error) {
	return model.Query[models.Connection]().
		WhereEq("user_id", userID).
		OrderBy("name").
		OrderBy("id").
		Get(r)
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

func pickInitialConnectionID(connections []models.Connection, requested int64) *int64 {
	if len(connections) == 0 {
		return nil
	}

	if requested > 0 {
		for i := range connections {
			if connections[i].ID == requested {
				id := connections[i].ID

				return &id
			}
		}
	}

	id := connections[0].ID

	return &id
}

func buildInitialSQL(rawTable string, rawSQL string) string {
	trimmedSQL := strings.TrimSpace(rawSQL)
	if trimmedSQL != "" && datasources.ValidateReadOnlySQL(trimmedSQL) == nil {
		return trimmedSQL
	}

	table := strings.TrimSpace(rawTable)
	if table != "" && safeTableIdentifierPattern.MatchString(table) {
		return fmt.Sprintf("SELECT * FROM %s LIMIT 50;", table)
	}

	return "SELECT 1 AS status;"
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

func toModelParameters(inputs []QueryParameterInput) []models.QueryParameter {
	out := make([]models.QueryParameter, 0, len(inputs))
	for _, item := range inputs {
		defaultVal := ""
		if item.DefaultValue != nil {
			defaultVal = strings.TrimSpace(*item.DefaultValue)
		}
		out = append(out, models.QueryParameter{
			Name:         strings.TrimSpace(item.Name),
			Label:        strings.TrimSpace(item.Label),
			Type:         strings.TrimSpace(item.Type),
			DefaultValue: defaultVal,
		})
	}

	return out
}
