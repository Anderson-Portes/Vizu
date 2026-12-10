package dashboardscheduleruns

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/queue"
	"go.laravel.com/web"

	"app/jobs"
	"app/models"
)

func Store(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	sched, err := model.FromRoute[models.DashboardSchedule](r, "schedule")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboardSchedule(&sched)); err != nil {
		return web.Fail(err)
	}
	if sched.DashboardID != dash.ID {
		return web.Abort(http.StatusNotFound)
	}

	if _, err := queue.Dispatch(r, jobs.SendDashboardReport{ScheduleID: sched.ID}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

