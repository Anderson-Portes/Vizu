package connections

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/crypt"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/services"
	"app/services/datasources"
)

const (
	MAX_NAME_LENGTH          = 120
	MAX_HOST_LENGTH          = 255
	MAX_DATABASE_NAME_LENGTH = 255
	MAX_USERNAME_LENGTH      = 255
	MAX_SSL_MODE_LENGTH      = 50
	MAX_DATA_FILE_KB         = 20480
)

type IndexPage struct {
	Connections []models.Connection `json:"connections"`
}

func (IndexPage) Component() string {
	return "Connections/Index"
}

type ShowPage struct {
	Connection models.Connection          `json:"connection"`
	Schema     datasources.SchemaOverview `json:"schema"`
}

func (ShowPage) Component() string {
	return "Connections/Show"
}

type EditPage struct {
	Connection  models.Connection `json:"connection"`
	HasPassword bool              `json:"hasPassword"`
}

func (EditPage) Component() string {
	return "Connections/Edit"
}

type ShowQuery struct {
	Table string `json:"table"`
}

type StoreConnection struct {
	Name         string      `json:"name"`
	Driver       string      `json:"driver"`
	Host         *string     `json:"host"`
	Port         *int        `json:"port"`
	DatabaseName string      `json:"database_name"`
	Username     *string     `json:"username"`
	Password     *string     `json:"password"`
	SSLMode      *string     `json:"ssl_mode"`
	DataFile     *web.Upload `json:"data_file"`
}

func (f *StoreConnection) Rules() validation.Rules {
	isNetwork := models.IsNetworkDriver(f.Driver)
	isFile := models.IsFileDriver(f.Driver)

	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(MAX_NAME_LENGTH)),
		rule.Field(&f.Driver, rule.Required, rule.In(
			models.DRIVER_POSTGRES,
			models.DRIVER_MYSQL,
			models.DRIVER_MARIADB,
			models.DRIVER_SQLITE,
			models.DRIVER_CSV,
			models.DRIVER_EXCEL,
			models.DRIVER_JSON,
		)),
		rule.Field(&f.Host, rule.When(isNetwork, rule.Required), rule.Max(MAX_HOST_LENGTH)),
		rule.Field(&f.Port, rule.When(isNetwork, rule.Required), rule.When(f.Port != nil, rule.Between(1, 65535))),
		rule.Field(&f.DatabaseName, rule.When(!isFile, rule.Required), rule.Max(MAX_DATABASE_NAME_LENGTH)),
		rule.Field(&f.Username, rule.When(isNetwork, rule.Required), rule.Max(MAX_USERNAME_LENGTH)),
		rule.Field(&f.SSLMode, rule.Max(MAX_SSL_MODE_LENGTH)),
		rule.Field(
			&f.DataFile,
			rule.When(isFile, rule.Required),
			rule.File,
			rule.Max(MAX_DATA_FILE_KB),
			rule.Func(func(_ context.Context, field validation.Field) error {
				if !isFile || f.DataFile == nil {
					return nil
				}
				if !datasources.MatchesFileExtension(f.Driver, f.DataFile.Name) {
					return field.Fail(fmt.Sprintf("The uploaded file extension does not match driver %q.", f.Driver))
				}

				return nil
			}),
		),
	)
}

type UpdateConnection struct {
	Name          string  `json:"name"`
	Driver        string  `json:"driver"`
	Host          *string `json:"host"`
	Port          *int    `json:"port"`
	DatabaseName  string  `json:"database_name"`
	Username      *string `json:"username"`
	Password      *string `json:"password"`
	ClearPassword bool    `json:"clear_password"`
	SSLMode       *string `json:"ssl_mode"`
}

func (f *UpdateConnection) Rules() validation.Rules {
	isNetwork := models.IsNetworkDriver(f.Driver)
	isFile := models.IsFileDriver(f.Driver)

	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(MAX_NAME_LENGTH)),
		rule.Field(&f.Driver, rule.Required, rule.In(
			models.DRIVER_POSTGRES,
			models.DRIVER_MYSQL,
			models.DRIVER_MARIADB,
			models.DRIVER_SQLITE,
			models.DRIVER_CSV,
			models.DRIVER_EXCEL,
			models.DRIVER_JSON,
		)),
		rule.Field(&f.Host, rule.When(isNetwork, rule.Required), rule.Max(MAX_HOST_LENGTH)),
		rule.Field(&f.Port, rule.When(isNetwork, rule.Required), rule.When(f.Port != nil, rule.Between(1, 65535))),
		rule.Field(&f.DatabaseName, rule.When(!isFile, rule.Required), rule.Max(MAX_DATABASE_NAME_LENGTH)),
		rule.Field(&f.Username, rule.When(isNetwork, rule.Required), rule.Max(MAX_USERNAME_LENGTH)),
		rule.Field(&f.SSLMode, rule.Max(MAX_SSL_MODE_LENGTH)),
	)
}

func Index(r *web.Request) *web.Response {
	user := models.CurrentUser(r)

	items, err := model.Query[models.Connection]().
		WhereEq("user_id", user.ID).
		OrderByDesc("created_at").
		OrderByDesc("id").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(IndexPage{Connections: items})
}

func Create(r *web.Request) *web.Response {
	return inertia.Render("Connections/Create")
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreConnection]()
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	dataSources := services.From(r).DataSources
	conn := models.Connection{
		UserID:       user.ID,
		Name:         form.Name,
		Driver:       form.Driver,
		DatabaseName: form.DatabaseName,
	}

	var managedFilePath string
	if models.IsFileDriver(form.Driver) && form.DataFile != nil {
		file, openErr := form.DataFile.Open()
		if openErr != nil {
			return web.Fail(&web.InputError{
				Fields: validation.Errors{{Field: "data_file", Messages: []string{"Unable to read uploaded file."}}},
			})
		}
		defer func() {
			_ = file.Close()
		}()

		relPath, _, importErr := dataSources.ImportFile(form.Driver, form.DataFile.Name, file)
		if importErr != nil {
			return web.Fail(&web.InputError{
				Fields: validation.Errors{{Field: "data_file", Messages: []string{importErr.Error()}}},
			})
		}

		managedFilePath = relPath
		sourceName := form.DataFile.Name
		now := time.Now().UTC()
		okStatus := models.TEST_STATUS_OK
		conn.DatabaseName = relPath
		conn.SourceFilename = &sourceName
		conn.LastTestedAt = &now
		conn.LastTestStatus = &okStatus
	} else if models.IsNetworkDriver(form.Driver) {
		conn.Host = form.Host
		conn.Port = form.Port
		conn.Username = form.Username
		conn.SSLMode = form.SSLMode
		if form.Password != nil && *form.Password != "" {
			conn.Password = new(crypt.NewEncrypted(*form.Password))
		}
	}

	if err := model.Create(r, &conn); err != nil {
		if managedFilePath != "" {
			dataSources.RemoveManagedFile(managedFilePath)
		}

		return web.Fail(err)
	}

	inertia.Flash(r, "status", "Connection created.")

	return web.RedirectRoute("connections.show", "connection", conn.ID)
}

func Show(r *web.Request) *web.Response {
	conn, err := model.FromRoute[models.Connection](r, "connection")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.ViewConnection(&conn)); err != nil {
		return web.Fail(err)
	}

	query, err := r.Query[ShowQuery]()
	if err != nil {
		return web.Fail(err)
	}

	schema := services.From(r).DataSources.InspectSchema(r, &conn, query.Table)

	return inertia.RenderPage(ShowPage{
		Connection: conn,
		Schema:     schema,
	})
}

func Edit(r *web.Request) *web.Response {
	conn, err := model.FromRoute[models.Connection](r, "connection")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateConnection(&conn)); err != nil {
		return web.Fail(err)
	}

	return inertia.RenderPage(EditPage{
		Connection:  conn,
		HasPassword: conn.Password != nil,
	})
}

func Update(r *web.Request) *web.Response {
	conn, err := model.FromRoute[models.Connection](r, "connection")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateConnection(&conn)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateConnection]()
	if err != nil {
		return web.Fail(err)
	}

	if models.IsFileDriver(conn.Driver) {
		conn.Name = form.Name
	} else {
		conn.Name = form.Name
		conn.Driver = form.Driver
		conn.DatabaseName = form.DatabaseName
		conn.SourceFilename = nil

		if models.IsNetworkDriver(form.Driver) {
			conn.Host = form.Host
			conn.Port = form.Port
			conn.Username = form.Username
			conn.SSLMode = form.SSLMode
			if form.ClearPassword {
				conn.Password = nil
			} else if form.Password != nil && *form.Password != "" {
				conn.Password = new(crypt.NewEncrypted(*form.Password))
			}
		} else {
			conn.Host = nil
			conn.Port = nil
			conn.Username = nil
			conn.Password = nil
			conn.SSLMode = nil
		}
	}

	if err := model.Save(r, &conn); err != nil {
		return web.Fail(err)
	}

	services.From(r).DataSources.Evict(conn.ID)
	inertia.Flash(r, "status", "Connection updated.")

	return web.RedirectRoute("connections.show", "connection", conn.ID)
}

func Destroy(r *web.Request) *web.Response {
	conn, err := model.FromRoute[models.Connection](r, "connection")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.DeleteConnection(&conn)); err != nil {
		return web.Fail(err)
	}

	dataSources := services.From(r).DataSources
	dataSources.Evict(conn.ID)

	managedPath := ""
	if models.IsFileDriver(conn.Driver) {
		managedPath = conn.DatabaseName
	}

	if err := model.Delete(r, &conn); err != nil {
		return web.Fail(err)
	}

	if managedPath != "" {
		dataSources.RemoveManagedFile(managedPath)
	}

	inertia.Flash(r, "status", "Connection deleted.")

	return web.RedirectRoute("connections.index")
}
