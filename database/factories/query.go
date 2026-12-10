package factories

import (
	"go.laravel.com/factory"

	"app/models"
)

var SavedQuery = factory.New(func(fake *factory.Faker) models.Query {
	return models.Query{
		Name:    fake.Words(2),
		SQLText: "SELECT 1 AS value",
	}
}).For("user", User).For("connection", Connection)

