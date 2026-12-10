package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addSourceFilenameToConnections(ctx context.Context) error {
	return schema.Alter(ctx, "connections", func(table *schema.Blueprint) {
		table.String("source_filename").Nullable()
	})
}

