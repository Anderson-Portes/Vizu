package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addDashboardSharingAndSchedules(ctx context.Context) error {
	if err := schema.Alter(ctx, "dashboards", func(table *schema.Blueprint) {
		table.String("share_token").Nullable().Unique()
		table.Integer("cache_ttl_seconds").Default(0)
		table.Integer("auto_refresh_seconds").Default(0)
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "dashboard_schedules", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("dashboard_id").Constrained().CascadeOnDelete()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.String("recipient_email")
		table.String("frequency")
		table.Integer("run_at_hour").Default(8)
		table.Integer("day_of_week").Default(1)
		table.Boolean("is_active").Default(true)
		table.Timestamp("last_run_at").Nullable()
		table.Timestamp("next_run_at").Nullable()
		table.Text("last_error").Nullable()
		table.Timestamps()

		table.Index("is_active", "next_run_at")
	})
}

