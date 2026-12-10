package migrations

import "go.laravel.com/db"

var All = []db.Migration{
	{Name: "0001_01_01_000000_create_users_table", Run: createUsersTable},
	{Name: "0001_01_01_000001_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000002_create_jobs_table", Run: createJobsTable},
	{Name: "2026_12_10_000000_create_connections_table", Run: createConnectionsTable},
	{Name: "2026_12_10_010000_create_queries_table", Run: createQueriesTable},
	{Name: "2026_12_10_020000_create_dashboards_tables", Run: createDashboardsTables},
	{Name: "2026_12_10_030000_add_parameters_and_dashboard_filters", Run: addParametersAndDashboardFilters},
	{Name: "2026_12_10_040000_add_source_filename_to_connections", Run: addSourceFilenameToConnections},
	{Name: "2026_12_10_050000_create_collections_and_query_executions", Run: createCollectionsAndQueryExecutions},
	{Name: "2026_12_10_060000_add_dashboard_sharing_and_schedules", Run: addDashboardSharingAndSchedules},
}
