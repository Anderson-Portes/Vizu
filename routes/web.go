package routes

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/middleware"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/collections"
	"app/handlers/connectionfiles"
	"app/handlers/connectionprobes"
	"app/handlers/connections"
	"app/handlers/connectionschemas"
	"app/handlers/connectiontests"
	"app/handlers/dashboard"
	"app/handlers/dashboardcards"
	"app/handlers/dashboardexecutions"
	"app/handlers/dashboardfavorites"
	"app/handlers/dashboardfilters"
	"app/handlers/dashboards"
	"app/handlers/dashboardscheduleruns"
	"app/handlers/dashboardschedules"
	"app/handlers/dashboardsettings"
	"app/handlers/dashboardshares"
	"app/handlers/home"
	"app/handlers/passwordresetlinks"
	"app/handlers/passwordresets"
	"app/handlers/publicdashboards"
	"app/handlers/queries"
	"app/handlers/queryfavorites"
	"app/handlers/queryhistory"
	"app/handlers/queryruns"
	"app/handlers/registrations"
	"app/handlers/sessions"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", home.Show).Name("home")
	route.Get("/share/{token}", publicdashboards.Show).Name("dashboards.public.show")
	route.Post("/share/{token}/execute", publicdashboards.Execute).
		Name("dashboards.public.execute").
		Middleware(middleware.ThrottlePerMinute(30).WithBucket("public-dashboard-execute"))

	route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
		route.Get("/login", sessions.Create).Name("login")
		route.Post("/login", sessions.Store)

		route.Get("/register", registrations.Create).Name("register")
		route.Post("/register", registrations.Store).
			Middleware(middleware.ThrottlePerMinute(10).WithBucket("register"))

		route.Get("/forgot-password", passwordresetlinks.Create).Name("password.request")
		route.Post("/forgot-password", passwordresetlinks.Store).
			Middleware(middleware.ThrottlePerMinute(5).WithBucket("password-email"))

		route.Get("/reset-password/{token}", passwordresets.Create).Name("password.reset")
		route.Post("/reset-password", passwordresets.Store).
			Middleware(middleware.ThrottlePerMinute(5).WithBucket("password-reset"))
	})

	route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Post("/logout", sessions.Destroy).Name("logout")
		route.Get("/dashboard", dashboard.Show).Name("dashboard")

		route.Get("/connections", connections.Index).Name("connections.index")
		route.Get("/connections/create", connections.Create).Name("connections.create")
		route.Post("/connections", connections.Store).Name("connections.store")
		route.Post("/connections/probe", connectionprobes.Store).
			Name("connections.probe").
			Middleware(middleware.ThrottlePerMinute(20).WithBucket("connection-probe"))
		route.Get("/connections/{connection}", connections.Show).Name("connections.show")
		route.Get("/connections/{connection}/schema", connectionschemas.Show).Name("connections.schema")
		route.Get("/connections/{connection}/edit", connections.Edit).Name("connections.edit")
		route.Put("/connections/{connection}", connections.Update).Name("connections.update")
		route.Post("/connections/{connection}/file", connectionfiles.Store).Name("connections.file")
		route.Delete("/connections/{connection}", connections.Destroy).Name("connections.destroy")
		route.Post("/connections/{connection}/test", connectiontests.Store).
			Name("connections.test").
			Middleware(middleware.ThrottlePerMinute(20).WithBucket("connection-test"))

		route.Get("/queries", queries.Index).Name("queries.index")
		route.Get("/queries/create", queries.Create).Name("queries.create")
		route.Post("/queries", queries.Store).Name("queries.store")
		route.Post("/queries/run", queryruns.Store).
			Name("queries.run").
			Middleware(middleware.ThrottlePerMinute(30).WithBucket("query-run"))
		route.Get("/queries/{query}", queries.Show).Name("queries.show")
		route.Get("/queries/{query}/edit", queries.Edit).Name("queries.edit")
		route.Put("/queries/{query}", queries.Update).Name("queries.update")
		route.Put("/queries/{query}/favorite", queryfavorites.Update).Name("queries.favorite")
		route.Delete("/queries/{query}", queries.Destroy).Name("queries.destroy")

		route.Get("/dashboards", dashboards.Index).Name("dashboards.index")
		route.Get("/dashboards/create", dashboards.Create).Name("dashboards.create")
		route.Post("/dashboards", dashboards.Store).Name("dashboards.store")
		route.Get("/dashboards/{dashboard}", dashboards.Show).Name("dashboards.show")
		route.Get("/dashboards/{dashboard}/edit", dashboards.Edit).Name("dashboards.edit")
		route.Put("/dashboards/{dashboard}", dashboards.Update).Name("dashboards.update")
		route.Put("/dashboards/{dashboard}/favorite", dashboardfavorites.Update).Name("dashboards.favorite")
		route.Delete("/dashboards/{dashboard}", dashboards.Destroy).Name("dashboards.destroy")

		route.Get("/collections", collections.Index).Name("collections.index")
		route.Post("/collections", collections.Store).Name("collections.store")
		route.Put("/collections/{collection}", collections.Update).Name("collections.update")
		route.Delete("/collections/{collection}", collections.Destroy).Name("collections.destroy")

		route.Get("/history", queryhistory.Index).Name("history.index")
		route.Put("/dashboards/{dashboard}/filters", dashboardfilters.Update).Name("dashboards.filters.update")

		route.Post("/dashboards/{dashboard}/cards", dashboardcards.Store).Name("dashboards.cards.store")
		route.Put("/dashboards/{dashboard}/cards/{card}", dashboardcards.Update).Name("dashboards.cards.update")
		route.Delete("/dashboards/{dashboard}/cards/{card}", dashboardcards.Destroy).Name("dashboards.cards.destroy")
		route.Post("/dashboards/{dashboard}/execute", dashboardexecutions.Store).
			Name("dashboards.execute").
			Middleware(middleware.ThrottlePerMinute(30).WithBucket("dashboard-execute"))
		route.Post("/dashboards/{dashboard}/share", dashboardshares.Store).Name("dashboards.share.store")
		route.Delete("/dashboards/{dashboard}/share", dashboardshares.Destroy).Name("dashboards.share.destroy")
		route.Put("/dashboards/{dashboard}/settings", dashboardsettings.Update).Name("dashboards.settings.update")
		route.Post("/dashboards/{dashboard}/schedules", dashboardschedules.Store).Name("dashboards.schedules.store")
		route.Delete("/dashboards/{dashboard}/schedules/{schedule}", dashboardschedules.Destroy).Name("dashboards.schedules.destroy")
		route.Post("/dashboards/{dashboard}/schedules/{schedule}/run", dashboardscheduleruns.Store).Name("dashboards.schedules.run")
	})

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
