package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createCollectionsAndQueryExecutions(ctx context.Context) error {
	if err := schema.Create(ctx, "collections", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Text("description").Nullable()
		table.String("color").Nullable()
		table.Timestamps()

		table.Index("user_id", "name")
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "queries", func(table *schema.Blueprint) {
		table.ForeignID("collection_id").Nullable().Constrained().NullOnDelete()
		table.Boolean("is_favorite").Default(false)
	}); err != nil {
		return err
	}

	if err := schema.Alter(ctx, "dashboards", func(table *schema.Blueprint) {
		table.ForeignID("collection_id").Nullable().Constrained().NullOnDelete()
		table.Boolean("is_favorite").Default(false)
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "query_executions", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.ForeignID("connection_id").Constrained().CascadeOnDelete()
		table.ForeignID("query_id").Nullable().Constrained().NullOnDelete()
		table.ForeignID("dashboard_id").Nullable().Constrained().NullOnDelete()
		table.String("source")
		table.Text("sql_text")
		table.String("status")
		table.Integer("row_count")
		table.Integer("duration_ms")
		table.Text("error_message").Nullable()
		table.Timestamp("executed_at")

		table.Index("user_id", "executed_at")
	})
}

