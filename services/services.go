package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/services/datasources"
)

type Services struct {
	DataSources *datasources.Manager
}

func New(_ *config.Env, app *laravel.App) Services {
	return Services{
		DataSources: datasources.New(app.Config().App.BasePath),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
