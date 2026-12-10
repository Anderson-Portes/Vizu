package feature_test

import (
	"fmt"
	"net/url"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestGuestsCannotAccessCollectionsAndHistoryRoutes(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	collection := client.Create(factories.Collection.For("user", user))
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(":memory:")))
	saved := client.Create(factories.SavedQuery.For("user", user).For("connection", conn))
	dash := client.Create(factories.Dashboard.For("user", user))

	client.Get("/collections").AssertRedirect("/login")
	client.Post("/collections", url.Values{"name": {"Finance"}}).AssertRedirect("/login")
	client.Put(fmt.Sprintf("/collections/%d", collection.ID), url.Values{"name": {"Ops"}}).AssertRedirect("/login")
	client.Delete(fmt.Sprintf("/collections/%d", collection.ID)).AssertRedirect("/login")

	client.Put(fmt.Sprintf("/queries/%d/favorite", saved.ID), nil).AssertRedirect("/login")
	client.Put(fmt.Sprintf("/dashboards/%d/favorite", dash.ID), nil).AssertRedirect("/login")
	client.Get("/history").AssertRedirect("/login")
}

func TestUsersCanCrudCollectionsAndAssignResourcesSafely(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	stranger := client.Create(factories.User)

	client.ActingAs(&owner).
		PostJSON("/collections", map[string]any{
			"name":  "Invalid Color",
			"color": "blue",
		}).
		AssertInvalid("color")

	client.ActingAs(&owner).
		PostJSON("/collections", map[string]any{
			"name":        "Finance",
			"description": "Revenue and billing reports",
			"color":       "#10b981",
		}).
		AssertRedirect("/collections")

	collection, err := db.SelectOne[models.Collection](client.Context(), "select * from collections where user_id = ? and name = ?", owner.ID, "Finance")
	if err != nil {
		t.Fatalf("expected created collection: %v", err)
	}

	client.ActingAs(&stranger).
		PutJSON(fmt.Sprintf("/collections/%d", collection.ID), map[string]any{
			"name": "Hijacked",
		}).
		AssertNotFound()

	client.ActingAs(&stranger).
		Delete(fmt.Sprintf("/collections/%d", collection.ID)).
		AssertNotFound()

	conn := client.Create(factories.Connection.For("user", owner).State(factories.SQLite(":memory:")))

	client.ActingAs(&owner).
		PostJSON("/queries", map[string]any{
			"name":          "Monthly MRR",
			"connection_id": conn.ID,
			"collection_id": collection.ID,
			"sql_text":      "SELECT 42 AS mrr",
		}).
		AssertRedirectContains("/queries/")

	client.ActingAs(&owner).
		PostJSON("/dashboards", map[string]any{
			"name":          "Finance Board",
			"collection_id": collection.ID,
		}).
		AssertRedirectContains("/dashboards/")

	strangerColl := client.Create(factories.Collection.For("user", stranger))
	client.ActingAs(&owner).
		PostJSON("/dashboards", map[string]any{
			"name":          "Foreign Coll Board",
			"collection_id": strangerColl.ID,
		}).
		AssertNotFound()

	client.ActingAs(&owner).
		Get("/collections").
		AssertOK().
		AssertInertia("Collections/Index").
		AssertProp("collections.0.name", "Finance").
		AssertProp("collections.0.queries_count", 1).
		AssertProp("collections.0.dashboards_count", 1)

	client.ActingAs(&owner).
		Delete(fmt.Sprintf("/collections/%d", collection.ID)).
		AssertRedirect("/collections")

	savedQuery, err := db.SelectOne[models.Query](client.Context(), "select * from queries where user_id = ? and name = ?", owner.ID, "Monthly MRR")
	if err != nil {
		t.Fatalf("expected saved query to remain after collection deletion: %v", err)
	}
	if savedQuery.CollectionID != nil {
		t.Fatalf("expected collection_id to be nulled on delete, got %v", *savedQuery.CollectionID)
	}
}

func TestUsersCanToggleFavoritesAndViewExecutionHistory(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	stranger := client.Create(factories.User)

	conn := client.Create(factories.Connection.For("user", owner).State(factories.SQLite(":memory:")))
	saved := client.Create(factories.SavedQuery.For("user", owner).For("connection", conn).State(func(_ *factory.Faker, q *models.Query) {
		q.SQLText = "SELECT 10 AS total"
	}))
	dash := client.Create(factories.Dashboard.For("user", owner))
	client.Create(factories.DashboardCard.For("dashboard", dash).For("query", saved))

	client.ActingAs(&stranger).
		Put(fmt.Sprintf("/queries/%d/favorite", saved.ID), nil).
		AssertNotFound()

	client.ActingAs(&owner).
		Put(fmt.Sprintf("/queries/%d/favorite", saved.ID), nil).
		AssertRedirect("/")

	client.ActingAs(&owner).
		Put(fmt.Sprintf("/dashboards/%d/favorite", dash.ID), nil).
		AssertRedirect("/")

	reloadedQuery, err := db.SelectOne[models.Query](client.Context(), "select * from queries where id = ?", saved.ID)
	if err != nil || !reloadedQuery.IsFavorite {
		t.Fatalf("expected query to be favorited: %v", err)
	}

	reloadedDash, err := db.SelectOne[models.Dashboard](client.Context(), "select * from dashboards where id = ?", dash.ID)
	if err != nil || !reloadedDash.IsFavorite {
		t.Fatalf("expected dashboard to be favorited: %v", err)
	}

	client.ActingAs(&owner).
		PostJSON("/queries/run", map[string]any{
			"connection_id": conn.ID,
			"query_id":      saved.ID,
			"sql_text":      "SELECT 99 AS metric",
		}).
		AssertOK().
		AssertJSONPath("ok", true)

	client.ActingAs(&owner).
		PostJSON("/queries/run", map[string]any{
			"connection_id": conn.ID,
			"sql_text":      "SELECT * FROM missing_table_xyz",
		}).
		AssertOK().
		AssertJSONPath("ok", false)

	client.ActingAs(&owner).
		PostJSON(fmt.Sprintf("/dashboards/%d/execute", dash.ID), nil).
		AssertOK()

	client.ActingAs(&owner).
		Get("/history").
		AssertOK().
		AssertInertia("History/Index").
		AssertProp("executions.0.source", models.EXEC_SOURCE_DASHBOARD).
		AssertProp("executions.1.status", models.EXEC_STATUS_ERROR).
		AssertProp("executions.2.status", models.EXEC_STATUS_OK).
		AssertPropMissing("executions.3")

	client.ActingAs(&owner).
		Get("/history?status=error&source=workbench").
		AssertOK().
		AssertInertia("History/Index").
		AssertProp("executions.0.status", models.EXEC_STATUS_ERROR).
		AssertProp("executions.0.source", models.EXEC_SOURCE_WORKBENCH).
		AssertPropMissing("executions.1")

	client.ActingAs(&stranger).
		Get("/history").
		AssertOK().
		AssertPropMissing("executions.0")
}
