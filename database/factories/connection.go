package factories

import (
	"go.laravel.com/crypt"
	"go.laravel.com/factory"

	"app/models"
)

var Connection = factory.New(func(fake *factory.Faker) models.Connection {
	host := "127.0.0.1"
	port := 5432
	username := "postgres"
	sslMode := "disable"

	return models.Connection{
		Name:         fake.Words(2),
		Driver:       models.DRIVER_POSTGRES,
		Host:         &host,
		Port:         &port,
		DatabaseName: "analytics",
		Username:     &username,
		Password:     new(crypt.NewEncrypted("secret-db-pass")),
		SSLMode:      &sslMode,
	}
}).For("user", User)

func SQLite(path string) func(*factory.Faker, *models.Connection) {
	return func(_ *factory.Faker, conn *models.Connection) {
		conn.Driver = models.DRIVER_SQLITE
		conn.Host = nil
		conn.Port = nil
		conn.DatabaseName = path
		conn.Username = nil
		conn.Password = nil
		conn.SSLMode = nil
	}
}
