package factories

import (
	"go.laravel.com/db"
	"go.laravel.com/factory"

	"app/models"
)

var Dashboard = factory.New(func(fake *factory.Faker) models.Dashboard {
	return models.Dashboard{
		Name: fake.Words(2),
	}
}).For("user", User)

var DashboardCard = factory.New(func(fake *factory.Faker) models.DashboardCard {
	return models.DashboardCard{
		Title:               fake.Words(2),
		VisualizationType:   models.VIZ_BAR,
		VisualizationConfig: db.NewJSON(models.CardVisualizationConfig{}),
		Position:            0,
		ColSpan:             6,
	}
}).For("dashboard", Dashboard).For("query", SavedQuery)

