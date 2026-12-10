package dashboardschedules

import (
	"net/http"
	"strings"
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

const MAX_SCHEDULE_NAME_LENGTH = 120

type StoreDashboardSchedule struct {
	Name           string `json:"name"`
	RecipientEmail string `json:"recipient_email"`
	Frequency      string `json:"frequency"`
	RunAtHour      int    `json:"run_at_hour"`
	DayOfWeek      int    `json:"day_of_week"`
}

func (f *StoreDashboardSchedule) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(MAX_SCHEDULE_NAME_LENGTH)),
		rule.Field(&f.RecipientEmail, rule.Required, rule.Email, rule.Max(255)),
		rule.Field(&f.Frequency, rule.Required, rule.In(
			models.SCHEDULE_FREQ_HOURLY,
			models.SCHEDULE_FREQ_DAILY,
			models.SCHEDULE_FREQ_WEEKLY,
		)),
		rule.Field(&f.RunAtHour, rule.Min(0), rule.Max(23)),
		rule.Field(&f.DayOfWeek, rule.Min(0), rule.Max(6)),
	)
}

func Store(r *web.Request) *web.Response {
	dash, err := model.FromRoute[models.Dashboard](r, "dashboard")
	if err != nil {
		return web.Fail(err)
	}
	if err := auth.Authorize(r, models.UpdateDashboard(&dash)); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreDashboardSchedule]()
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	now := time.Now().UTC()
	sched := models.DashboardSchedule{
		DashboardID:    dash.ID,
		UserID:         user.ID,
		Name:           strings.TrimSpace(form.Name),
		RecipientEmail: strings.TrimSpace(form.RecipientEmail),
		Frequency:      form.Frequency,
		RunAtHour:      form.RunAtHour,
		DayOfWeek:      form.DayOfWeek,
		IsActive:       true,
	}
	nextRun := sched.ComputeNextRun(now)
	sched.NextRunAt = &nextRun

	if err := model.Create(r, &sched); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

func Destroy(r *web.Request) *web.Response {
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
	if err := auth.Authorize(r, models.DeleteDashboardSchedule(&sched)); err != nil {
		return web.Fail(err)
	}
	if sched.DashboardID != dash.ID {
		return web.Abort(http.StatusNotFound)
	}

	if err := model.Delete(r, &sched); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}

