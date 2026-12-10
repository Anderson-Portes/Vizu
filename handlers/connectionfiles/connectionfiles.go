package connectionfiles

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
	"app/services"
	"app/services/datasources"
)

const MAX_DATA_FILE_KB = 20480

type ReplaceConnectionFile struct {
	DataFile *web.Upload `json:"data_file"`
}

func Store(r *web.Request) *web.Response {
	conn, err := model.FromRoute[models.Connection](r, "connection")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateConnection(&conn)); err != nil {
		return web.Fail(err)
	}

	if !models.IsFileDriver(conn.Driver) {
		inertia.Flash(r, "error", "Only CSV, Excel, or JSON connections support replacing the source file.")

		return web.RedirectRoute("connections.edit", "connection", conn.ID)
	}

	var input ReplaceConnectionFile
	if err := r.ValidateInto(&input,
		rule.Field(
			&input.DataFile,
			rule.Required,
			rule.File,
			rule.Max(MAX_DATA_FILE_KB),
			rule.Func(func(_ context.Context, field validation.Field) error {
				if input.DataFile == nil {
					return nil
				}
				if !datasources.MatchesFileExtension(conn.Driver, input.DataFile.Name) {
					return field.Fail(fmt.Sprintf("The uploaded file extension does not match driver %q.", conn.Driver))
				}

				return nil
			}),
		),
	); err != nil {
		return web.Fail(err)
	}

	file, err := input.DataFile.Open()
	if err != nil {
		return web.Fail(&web.InputError{
			Fields: validation.Errors{{Field: "data_file", Messages: []string{"Unable to read uploaded file."}}},
		})
	}
	defer func() {
		_ = file.Close()
	}()

	dataSources := services.From(r).DataSources
	newRelPath, _, err := dataSources.ImportFile(conn.Driver, input.DataFile.Name, file)
	if err != nil {
		return web.Fail(&web.InputError{
			Fields: validation.Errors{{Field: "data_file", Messages: []string{err.Error()}}},
		})
	}

	oldRelPath := conn.DatabaseName
	sourceName := input.DataFile.Name
	now := time.Now().UTC()
	okStatus := models.TEST_STATUS_OK

	conn.DatabaseName = newRelPath
	conn.SourceFilename = &sourceName
	conn.LastTestedAt = &now
	conn.LastTestStatus = &okStatus
	conn.LastTestError = nil

	if err := model.Save(r, &conn); err != nil {
		dataSources.RemoveManagedFile(newRelPath)

		return web.Fail(err)
	}

	dataSources.Evict(conn.ID)
	if oldRelPath != "" && oldRelPath != newRelPath {
		dataSources.RemoveManagedFile(oldRelPath)
	}

	inertia.Flash(r, "status", "Data file refreshed.")

	return web.RedirectRoute("connections.show", "connection", conn.ID)
}
