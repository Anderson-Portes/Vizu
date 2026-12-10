package collections

import (
	"context"
	"regexp"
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
	MAX_COLLECTION_NAME_LENGTH        = 120
	MAX_COLLECTION_DESCRIPTION_LENGTH = 500
)

var hexColorPattern = regexp.MustCompile(`^#[0-9A-Fa-f]{6}$`)

type IndexPage struct {
	Collections []models.Collection `json:"collections"`
}

func (IndexPage) Component() string {
	return "Collections/Index"
}

type CollectionForm struct {
	Name        string  `json:"name"`
	Description *string `json:"description"`
	Color       *string `json:"color"`
}

func (f *CollectionForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(MAX_COLLECTION_NAME_LENGTH)),
		rule.Field(&f.Description, rule.Max(MAX_COLLECTION_DESCRIPTION_LENGTH)),
		rule.Field(
			&f.Color,
			rule.Func(func(_ context.Context, field validation.Field) error {
				if f.Color == nil || strings.TrimSpace(*f.Color) == "" {
					return nil
				}
				if !hexColorPattern.MatchString(strings.TrimSpace(*f.Color)) {
					return field.Fail("Color must be a valid #RRGGBB hex value.")
				}

				return nil
			}),
		),
	)
}

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	items, err := model.Query[models.Collection]().
		WithCount("queries", "dashboards").
		WhereEq("user_id", user.ID).
		OrderBy("name").
		OrderBy("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(IndexPage{
		Collections: items,
	})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[CollectionForm]()
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	collection := models.Collection{
		UserID:      user.ID,
		Name:        strings.TrimSpace(form.Name),
		Description: normalizeOptionalText(form.Description),
		Color:       normalizeOptionalHexColor(form.Color),
	}

	if err := model.Create(r, &collection); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Collection created.")

	return web.RedirectRoute("collections.index")
}

func Update(r *web.Request) *web.Response {
	collection, err := model.FromRoute[models.Collection](r, "collection")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateCollection(&collection)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[CollectionForm]()
	if err != nil {
		return web.Fail(err)
	}

	collection.Name = strings.TrimSpace(form.Name)
	collection.Description = normalizeOptionalText(form.Description)
	collection.Color = normalizeOptionalHexColor(form.Color)

	if err := model.Save(r, &collection); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Collection updated.")

	return web.RedirectRoute("collections.index")
}

func Destroy(r *web.Request) *web.Response {
	collection, err := model.FromRoute[models.Collection](r, "collection")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.DeleteCollection(&collection)); err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &collection); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Collection deleted.")

	return web.RedirectRoute("collections.index")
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

func normalizeOptionalHexColor(value *string) *string {
	if value == nil {
		return nil
	}

	trimmed := strings.ToLower(strings.TrimSpace(*value))
	if trimmed == "" {
		return nil
	}

	return &trimmed
}

