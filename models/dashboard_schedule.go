package models

import (
	"context"
	"time"

	"go.laravel.com/auth"
)

const (
	SCHEDULE_FREQ_HOURLY = "hourly"
	SCHEDULE_FREQ_DAILY  = "daily"
	SCHEDULE_FREQ_WEEKLY = "weekly"
)

type DashboardSchedule struct {
	ID             int64      `json:"id"`
	DashboardID    int64      `json:"dashboard_id"`
	UserID         int64      `json:"user_id"`
	Name           string     `json:"name"`
	RecipientEmail string     `json:"recipient_email"`
	Frequency      string     `json:"frequency"`
	RunAtHour      int        `json:"run_at_hour" db:",default"`
	DayOfWeek      int        `json:"day_of_week" db:",default"`
	IsActive       bool       `json:"is_active" db:",default"`
	LastRunAt      *time.Time `json:"last_run_at"`
	NextRunAt      *time.Time `json:"next_run_at"`
	LastError      *string    `json:"last_error"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`

	Dashboard *Dashboard `json:"dashboard,omitzero" model:"belongs_to"`
	User      *User      `json:"user,omitzero" model:"belongs_to"`
}

func (DashboardSchedule) TableName() string {
	return "dashboard_schedules"
}

func (s DashboardSchedule) ComputeNextRun(from time.Time) time.Time {
	base := from.UTC()
	hour := s.RunAtHour
	if hour < 0 || hour > 23 {
		hour = 8
	}

	if s.Frequency == SCHEDULE_FREQ_HOURLY {
		return time.Date(base.Year(), base.Month(), base.Day(), base.Hour(), 0, 0, 0, time.UTC).Add(time.Hour)
	}

	if s.Frequency == SCHEDULE_FREQ_WEEKLY {
		targetDay := time.Weekday(s.DayOfWeek)
		if targetDay < time.Sunday || targetDay > time.Saturday {
			targetDay = time.Monday
		}
		candidate := time.Date(base.Year(), base.Month(), base.Day(), hour, 0, 0, 0, time.UTC)
		daysUntil := (int(targetDay) - int(base.Weekday()) + 7) % 7
		candidate = candidate.AddDate(0, 0, daysUntil)
		if !candidate.After(base) {
			candidate = candidate.AddDate(0, 0, 7)
		}

		return candidate
	}

	candidate := time.Date(base.Year(), base.Month(), base.Day(), hour, 0, 0, 0, time.UTC)
	if !candidate.After(base) {
		candidate = candidate.AddDate(0, 0, 1)
	}

	return candidate
}

func UpdateDashboardSchedule(s *DashboardSchedule) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		if user == nil || s == nil || user.ID != s.UserID {
			return auth.DenyAsNotFound()
		}

		return nil
	}
}

func DeleteDashboardSchedule(s *DashboardSchedule) auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		if user == nil || s == nil || user.ID != s.UserID {
			return auth.DenyAsNotFound()
		}

		return nil
	}
}
