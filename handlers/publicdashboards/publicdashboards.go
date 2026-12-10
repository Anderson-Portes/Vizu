package publicdashboards

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"

	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
	"app/services/datasources"
)

type PublicDashboardPage struct {
	Dashboard  models.Dashboard `json:"dashboard"`
	ShareToken string           `json:"shareToken"`
}

func (PublicDashboardPage) Component() string {
	return "Dashboards/PublicShow"
}

type ExecutePublicInput struct {
	Filters map[string]string `json:"filters"`
	Refresh bool              `json:"refresh"`
}

func Show(r *web.Request) *web.Response {
	token := strings.TrimSpace(r.PathValue("token"))
	dash, ok, err := findByToken(r, token)
	if err != nil {
		return web.Fail(err)
	}
	if !ok {
		return web.Abort(http.StatusNotFound)
	}

	// Never expose connection metadata or credentials to unauthenticated visitors.
	for i := range dash.Cards {
		if dash.Cards[i].Query != nil {
			dash.Cards[i].Query.Connection = nil
		}
	}

	return inertia.RenderPage(PublicDashboardPage{
		Dashboard:  dash,
		ShareToken: token,
	})
}

func Execute(r *web.Request) *web.Response {
	token := strings.TrimSpace(r.PathValue("token"))
	dash, ok, err := findByToken(r, token)
	if err != nil {
		return web.Fail(err)
	}
	if !ok {
		return web.Abort(http.StatusNotFound)
	}

	var input ExecutePublicInput
	if r.Body != nil {
		if decodeErr := json.NewDecoder(r.Body).Decode(&input); decodeErr != nil && !errors.Is(decodeErr, io.EOF) {
			return web.Fail(decodeErr)
		}
	}

	result := datasources.ExecuteDashboard(
		r,
		services.From(r).DataSources,
		dash,
		input.Filters,
		models.EXEC_SOURCE_PUBLIC,
		input.Refresh,
	)

	return web.JSON(result)
}

func findByToken(ctx context.Context, token string) (models.Dashboard, bool, error) {
	if token == "" {
		return models.Dashboard{}, false, nil
	}

	items, err := model.Query[models.Dashboard]().
		WithQuery("cards", func(q *model.Builder[models.DashboardCard]) *model.Builder[models.DashboardCard] {
			return q.With("query.connection").OrderBy("position").OrderBy("id")
		}).
		WhereEq("share_token", token).
		Limit(1).
		Get(ctx)
	if err != nil {
		return models.Dashboard{}, false, err
	}
	if len(items) == 0 {
		return models.Dashboard{}, false, nil
	}

	return items[0], true, nil
}
