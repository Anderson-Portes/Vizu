package queryfavorites

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Update(r *web.Request) *web.Response {
	saved, err := model.FromRoute[models.Query](r, "query")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateQuery(&saved)); err != nil {
		return web.Fail(err)
	}

	saved.IsFavorite = !saved.IsFavorite
	if err := model.Save(r, &saved); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

