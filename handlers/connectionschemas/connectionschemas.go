package connectionschemas

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
)

type SchemaQuery struct {
	Table string `json:"table"`
}

func Show(r *web.Request) *web.Response {
	conn, err := model.FromRoute[models.Connection](r, "connection")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ViewConnection(&conn)); err != nil {
		return web.Fail(err)
	}

	query, err := r.Query[SchemaQuery]()
	if err != nil {
		return web.Fail(err)
	}

	overview := services.From(r).DataSources.InspectSchema(r, &conn, query.Table)

	return web.JSON(overview)
}

