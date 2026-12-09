package home

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/web"
)

type HomePage struct {
	IsAuthenticated  bool     `json:"isAuthenticated"`
	SupportedDrivers []string `json:"supportedDrivers"`
}

func (HomePage) Component() string {
	return "Home"
}

func Show(r *web.Request) *web.Response {
	return inertia.RenderPage(HomePage{
		IsAuthenticated: auth.Check(r),
		SupportedDrivers: []string{
			"PostgreSQL",
			"MySQL",
			"MariaDB",
			"SQLite",
			"ClickHouse",
			"SQL Server",
		},
	})
}

