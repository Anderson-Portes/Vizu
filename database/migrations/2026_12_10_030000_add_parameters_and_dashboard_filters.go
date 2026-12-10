package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addParametersAndDashboardFilters(ctx context.Context) error {
	if err := schema.Alter(ctx, "queries", func(table *schema.Blueprint) {
		table.JSON("parameters").Nullable()
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "dashboards", func(table *schema.Blueprint) {
		table.JSON("filters").Nullable()
	}); err != nil {
		return err
	}

	return schema.Alter(ctx, "dashboard_cards", func(table *schema.Blueprint) {
		table.JSON("filter_mappings").Nullable()
	})
}

