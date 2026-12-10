package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createConnectionsTable(ctx context.Context) error {
	return schema.Create(ctx, "connections", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.String("driver")
		table.String("host").Nullable()
		table.Integer("port").Nullable()
		table.String("database_name")
		table.String("username").Nullable()
		table.Text("password").Nullable()
		table.String("ssl_mode").Nullable()
		table.Timestamp("last_tested_at").Nullable()
		table.String("last_test_status").Nullable()
		table.Text("last_test_error").Nullable()
		table.Timestamps()

		table.Index("user_id", "created_at")
	})
}
