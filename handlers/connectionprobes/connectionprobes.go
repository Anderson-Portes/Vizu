package connectionprobes

import (
	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/services"
	"app/services/datasources"
)

const (
	MAX_HOST_LENGTH          = 255
	MAX_DATABASE_NAME_LENGTH = 255
	MAX_USERNAME_LENGTH      = 255
	MAX_SSL_MODE_LENGTH      = 50
)

type ProbeConnection struct {
	ConnectionID  *int64  `json:"connection_id"`
	Driver        string  `json:"driver"`
	Host          *string `json:"host"`
	Port          *int    `json:"port"`
	DatabaseName  string  `json:"database_name"`
	Username      *string `json:"username"`
	Password      *string `json:"password"`
	ClearPassword bool    `json:"clear_password"`
	SSLMode       *string `json:"ssl_mode"`
}

func (f *ProbeConnection) Rules() validation.Rules {
	isNetwork := models.IsNetworkDriver(f.Driver)

	return validation.For(f,
		rule.Field(&f.Driver, rule.Required, rule.In(
			models.DRIVER_POSTGRES,
			models.DRIVER_MYSQL,
			models.DRIVER_MARIADB,
			models.DRIVER_SQLITE,
		)),
		rule.Field(&f.Host, rule.When(isNetwork, rule.Required), rule.Max(MAX_HOST_LENGTH)),
		rule.Field(&f.Port, rule.When(isNetwork, rule.Required), rule.When(f.Port != nil, rule.Between(1, 65535))),
		rule.Field(&f.DatabaseName, rule.Required, rule.Max(MAX_DATABASE_NAME_LENGTH)),
		rule.Field(&f.Username, rule.When(isNetwork, rule.Required), rule.Max(MAX_USERNAME_LENGTH)),
		rule.Field(&f.SSLMode, rule.Max(MAX_SSL_MODE_LENGTH)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[ProbeConnection]()
	if err != nil {
		return web.Fail(err)
	}

	password := ""
	if form.Password != nil {
		password = *form.Password
	}

	if password == "" && !form.ClearPassword && form.ConnectionID != nil {
		existing, err := model.Find[models.Connection](r, *form.ConnectionID)
		if err != nil {
			return web.Fail(err)
		}
		if err := auth.Authorize(r, models.ViewConnection(&existing)); err != nil {
			return web.Fail(err)
		}

		password = existing.PlainPassword()
	}

	params := datasources.ConnectionParams{
		Driver:       form.Driver,
		Host:         derefString(form.Host),
		Port:         derefInt(form.Port, models.DefaultPort(form.Driver)),
		DatabaseName: form.DatabaseName,
		Username:     derefString(form.Username),
		Password:     password,
		SSLMode:      derefString(form.SSLMode),
	}

	result := services.From(r).DataSources.Test(r, params)

	return web.JSON(result)
}

func derefString(v *string) string {
	if v == nil {
		return ""
	}

	return *v
}

func derefInt(v *int, fallback int) int {
	if v == nil {
		return fallback
	}

	return *v
}

