package feature_test

import (
	"fmt"
	"net/url"
	"path/filepath"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func seedTestSQLiteFile(t *testing.T, schemaSQL string) string {
	t.Helper()

	dbPath := filepath.Join(t.TempDir(), "vizu_queries.sqlite")
	pool, err := db.Open(db.Config{URL: "sqlite://" + dbPath}, sqlite.Driver)
	if err != nil {
		t.Fatal(err)
	}
	_, err = pool.Pool().Exec(schemaSQL)
	_ = pool.Close()
	if err != nil {
		t.Fatal(err)
	}

	return dbPath
}

func TestGuestsCannotAccessQueriesRoutes(t *testing.T) {
	client := tests.New(t)
	conn := client.Create(factories.Connection)
	saved := client.Create(factories.SavedQuery.For("connection", conn))

	client.Get("/queries").AssertRedirect("/login")
	client.Get("/queries/create").AssertRedirect("/login")
	client.Post("/queries", url.Values{"name": {"Revenue"}}).AssertRedirect("/login")
	client.Post("/queries/run", url.Values{"connection_id": {fmt.Sprint(conn.ID)}, "sql_text": {"SELECT 1"}}).AssertRedirect("/login")
	client.Get(fmt.Sprintf("/queries/%d", saved.ID)).AssertRedirect("/login")
	client.Get(fmt.Sprintf("/queries/%d/edit", saved.ID)).AssertRedirect("/login")
	client.Put(fmt.Sprintf("/queries/%d", saved.ID), url.Values{"name": {"Updated"}}).AssertRedirect("/login")
	client.Delete(fmt.Sprintf("/queries/%d", saved.ID)).AssertRedirect("/login")
	client.Get(fmt.Sprintf("/connections/%d/schema", conn.ID)).AssertRedirect("/login")
}

func TestUsersCanCreateListShowEditAndDeleteSavedQueries(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(":memory:")))

	client.ActingAs(&user).
		Get(fmt.Sprintf("/queries/create?connection_id=%d&table=orders", conn.ID)).
		AssertOK().
		AssertInertia("Queries/Create").
		AssertProp("initialConnectionId", conn.ID).
		AssertProp("initialSql", "SELECT * FROM orders LIMIT 50;")

	client.ActingAs(&user).
		Post("/queries", url.Values{
			"name":          {"Daily Orders"},
			"description":   {"Top recent orders"},
			"connection_id": {fmt.Sprint(conn.ID)},
			"sql_text":      {"SELECT id, total FROM orders ORDER BY id DESC LIMIT 20;"},
		}).
		AssertRedirectContains("/queries/")

	created, err := db.SelectOne[models.Query](client.Context(), "select * from queries where user_id = ? and name = ?", user.ID, "Daily Orders")
	if err != nil {
		t.Fatalf("expected created saved query row: %v", err)
	}

	client.ActingAs(&user).
		Get("/queries").
		AssertOK().
		AssertInertia("Queries/Index").
		AssertSee("Daily Orders")

	client.ActingAs(&user).
		Get(fmt.Sprintf("/queries/%d", created.ID)).
		AssertOK().
		AssertInertia("Queries/Show").
		AssertProp("query.name", "Daily Orders").
		AssertProp("query.connection.id", conn.ID)

	client.ActingAs(&user).
		Get(fmt.Sprintf("/queries/%d/edit", created.ID)).
		AssertOK().
		AssertInertia("Queries/Edit").
		AssertProp("query.id", created.ID)

	client.ActingAs(&user).
		Put(fmt.Sprintf("/queries/%d", created.ID), url.Values{
			"name":          {"Weekly Orders"},
			"description":   {"Updated filter"},
			"connection_id": {fmt.Sprint(conn.ID)},
			"sql_text":      {"SELECT COUNT(*) AS total_orders FROM orders;"},
		}).
		AssertRedirect(fmt.Sprintf("/queries/%d", created.ID))

	client.AssertDatabaseHas("queries", db.Values{
		"id":       created.ID,
		"name":     "Weekly Orders",
		"sql_text": "SELECT COUNT(*) AS total_orders FROM orders;",
	})

	client.ActingAs(&user).
		Delete(fmt.Sprintf("/queries/%d", created.ID)).
		AssertRedirect("/queries")

	client.AssertDatabaseMissing("queries", db.Values{"id": created.ID})
}

func TestSavedQueryValidationRejectsEmptyAndMutatingSQL(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(":memory:")))

	client.ActingAs(&user).
		Post("/queries", url.Values{
			"name":          {""},
			"connection_id": {"0"},
			"sql_text":      {""},
		}).
		AssertInvalid("name", "connection_id", "sql_text")

	client.ActingAs(&user).
		Post("/queries", url.Values{
			"name":          {"Dangerous Delete"},
			"connection_id": {fmt.Sprint(conn.ID)},
			"sql_text":      {"DELETE FROM orders WHERE id = 1"},
		}).
		AssertInvalid("sql_text")
}

func TestUsersCanExecuteReadOnlyQueriesAndInspectSchemas(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	dbPath := seedTestSQLiteFile(t, `
		CREATE TABLE sales (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			region TEXT NOT NULL,
			amount INTEGER NOT NULL
		);
		INSERT INTO sales (region, amount) VALUES ('latam', 1200), ('eu', 950);
	`)
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(dbPath)))
	saved := client.Create(factories.SavedQuery.For("user", user).For("connection", conn))

	client.ActingAs(&user).
		Get(fmt.Sprintf("/connections/%d/schema?table=sales", conn.ID)).
		AssertOK().
		AssertJSONPath("selectedTable.name", "sales")

	client.ActingAs(&user).
		PostJSON("/queries/run", map[string]any{
			"connection_id": conn.ID,
			"sql_text":      "SELECT region, amount FROM sales ORDER BY amount DESC",
			"query_id":      saved.ID,
		}).
		AssertOK().
		AssertJSONPath("ok", true).
		AssertJSONPath("rowCount", 2).
		AssertJSONPath("truncated", false)

	client.AssertDatabaseHas("queries", db.Values{
		"id":             saved.ID,
		"last_row_count": 2,
	})

	client.ActingAs(&user).
		PostJSON("/queries/run", map[string]any{
			"connection_id": conn.ID,
			"sql_text":      "DROP TABLE sales",
		}).
		AssertOK().
		AssertJSONPath("ok", false)
}

func TestUsersCannotAccessAnotherUsersQueriesOrRunAgainstTheirConnections(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	intruder := client.Create(factories.User)
	ownerConn := client.Create(factories.Connection.For("user", owner).State(factories.SQLite(":memory:")))
	intruderConn := client.Create(factories.Connection.For("user", intruder).State(factories.SQLite(":memory:")))
	ownerQuery := client.Create(factories.SavedQuery.For("user", owner).For("connection", ownerConn))

	client.ActingAs(&intruder).Get(fmt.Sprintf("/queries/%d", ownerQuery.ID)).AssertNotFound()
	client.ActingAs(&intruder).Get(fmt.Sprintf("/queries/%d/edit", ownerQuery.ID)).AssertNotFound()
	client.ActingAs(&intruder).Put(fmt.Sprintf("/queries/%d", ownerQuery.ID), url.Values{
		"name":          {"Hijacked"},
		"connection_id": {fmt.Sprint(intruderConn.ID)},
		"sql_text":      {"SELECT 1"},
	}).AssertNotFound()
	client.ActingAs(&intruder).Delete(fmt.Sprintf("/queries/%d", ownerQuery.ID)).AssertNotFound()
	client.ActingAs(&intruder).Get(fmt.Sprintf("/connections/%d/schema", ownerConn.ID)).AssertNotFound()

	client.ActingAs(&intruder).Post("/queries", url.Values{
		"name":          {"Cross Tenant"},
		"connection_id": {fmt.Sprint(ownerConn.ID)},
		"sql_text":      {"SELECT 1"},
	}).AssertNotFound()

	client.ActingAs(&intruder).PostJSON("/queries/run", map[string]any{
		"connection_id": ownerConn.ID,
		"sql_text":      "SELECT 1",
	}).AssertNotFound()
}

