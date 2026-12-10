package commands

import (
	"context"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/queue"
	"go.laravel.com/schedule"

	"app/jobs"
	"app/models"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Call("dispatch-due-dashboard-reports", DispatchDueDashboardReports).EveryMinute()
}

// DispatchDueDashboardReports finds active schedules whose next_run_at is due
// and enqueues one SendDashboardReport job per due schedule.
func DispatchDueDashboardReports(ctx context.Context) error {
	now := time.Now().UTC()

	dueSchedules, err := db.Select[models.DashboardSchedule](
		ctx,
		"select * from dashboard_schedules where is_active = ? and (next_run_at is null or next_run_at <= ?) order by id asc",
		true,
		now,
	)
	if err != nil {
		return err
	}

	for i := range dueSchedules {
		sched := dueSchedules[i]
		nextRun := sched.ComputeNextRun(now)
		sched.NextRunAt = &nextRun
		if err := model.Save(ctx, &sched); err != nil {
			return err
		}

		if _, err := queue.Dispatch(ctx, jobs.SendDashboardReport{ScheduleID: sched.ID}); err != nil {
			return err
		}
	}

	return nil
}
