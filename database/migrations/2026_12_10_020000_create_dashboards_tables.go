package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createDashboardsTables(ctx context.Context) error {
	if err := schema.Create(ctx, "dashboards", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Text("description").Nullable()
		table.Timestamps()

		table.Index("user_id", "updated_at")
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "dashboard_cards", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("dashboard_id").Constrained().CascadeOnDelete()
		table.ForeignID("query_id").Constrained().CascadeOnDelete()
		table.String("title")
		table.String("visualization_type")
		table.JSON("visualization_config")
		table.Integer("position")
		table.Integer("col_span")
		table.Timestamps()

		table.Index("dashboard_id", "position")
	})
}

