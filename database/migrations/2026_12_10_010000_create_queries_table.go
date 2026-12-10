package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createQueriesTable(ctx context.Context) error {
	return schema.Create(ctx, "queries", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.ForeignID("connection_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Text("description").Nullable()
		table.Text("sql_text")
		table.Timestamp("last_run_at").Nullable()
		table.Integer("last_run_duration_ms").Nullable()
		table.Integer("last_row_count").Nullable()
		table.Timestamps()

		table.Index("user_id", "updated_at")
	})
}

