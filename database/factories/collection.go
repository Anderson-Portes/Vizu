package factories

import (
	"go.laravel.com/factory"

	"app/models"
)

var Collection = factory.New(func(fake *factory.Faker) models.Collection {
	color := "#2563eb"

	return models.Collection{
		Name:  fake.Words(2),
		Color: &color,
	}
}).For("user", User)
