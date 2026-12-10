package feature_test

import (
	"fmt"
	"net/url"
	"path/filepath"
	"strings"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/webtest"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestGuestsCannotAccessConnectionsRoutes(t *testing.T) {
	client := tests.New(t)
	conn := client.Create(factories.Connection)

	client.Get("/connections").AssertRedirect("/login")
	client.Get("/connections/create").AssertRedirect("/login")
	client.Post("/connections", url.Values{"name": {"X"}}).AssertRedirect("/login")
	client.Post("/connections/probe", url.Values{"driver": {"sqlite"}, "database_name": {":memory:"}}).AssertRedirect("/login")
	client.Get(fmt.Sprintf("/connections/%d", conn.ID)).AssertRedirect("/login")
	client.Get(fmt.Sprintf("/connections/%d/edit", conn.ID)).AssertRedirect("/login")
	client.Put(fmt.Sprintf("/connections/%d", conn.ID), url.Values{"name": {"Y"}}).AssertRedirect("/login")
	client.Delete(fmt.Sprintf("/connections/%d", conn.ID)).AssertRedirect("/login")
	client.Post(fmt.Sprintf("/connections/%d/test", conn.ID), nil).AssertRedirect("/login")
}

func TestUsersCanCreateListEditAndDeleteConnections(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	res := client.ActingAs(&user).
		Post("/connections", url.Values{
			"name":          {"Primary Warehouse"},
			"driver":        {"postgres"},
			"host":          {"db.internal"},
			"port":          {"5432"},
			"database_name": {"warehouse"},
			"username":      {"bi_reader"},
			"password":      {"TopSecretPass!99"},
			"ssl_mode":      {"require"},
		})
	res.AssertRedirectContains("/connections/")

	created, err := db.SelectOne[models.Connection](client.Context(), "select * from connections where user_id = ? and name = ?", user.ID, "Primary Warehouse")
	if err != nil {
		t.Fatalf("expected created connection row: %v", err)
	}

	rawPassword, err := db.SelectOne[string](client.Context(), "select password from connections where id = ?", created.ID)
	if err != nil {
		t.Fatalf("query raw password column: %v", err)
	}
	if rawPassword == "" || rawPassword == "TopSecretPass!99" || strings.Contains(rawPassword, "TopSecretPass!99") {
		t.Fatalf("expected encrypted password ciphertext, got %q", rawPassword)
	}

	client.ActingAs(&user).
		Get("/connections").
		AssertOK().
		AssertInertia("Connections/Index").
		AssertDontSee("TopSecretPass!99")

	client.ActingAs(&user).
		Get(fmt.Sprintf("/connections/%d/edit", created.ID)).
		AssertOK().
		AssertInertia("Connections/Edit").
		AssertProp("hasPassword", true).
		AssertDontSee("TopSecretPass!99")

	client.ActingAs(&user).
		Put(fmt.Sprintf("/connections/%d", created.ID), url.Values{
			"name":          {"Renamed Warehouse"},
			"driver":        {"postgres"},
			"host":          {"db2.internal"},
			"port":          {"5433"},
			"database_name": {"warehouse_v2"},
			"username":      {"bi_reader"},
			"ssl_mode":      {"verify-full"},
		}).
		AssertRedirect(fmt.Sprintf("/connections/%d", created.ID))

	reloaded, err := db.SelectOne[models.Connection](client.Context(), "select * from connections where id = ?", created.ID)
	if err != nil {
		t.Fatal(err)
	}
	if reloaded.Name != "Renamed Warehouse" || reloaded.PlainPassword() != "TopSecretPass!99" {
		t.Fatalf("expected updated name and preserved password, got name=%q pass=%q", reloaded.Name, reloaded.PlainPassword())
	}

	client.ActingAs(&user).
		Delete(fmt.Sprintf("/connections/%d", created.ID)).
		AssertRedirect("/connections")

	client.AssertDatabaseMissing("connections", db.Values{"id": created.ID})
}

func TestConnectionValidationEnforcesDriverRules(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).
		Post("/connections", url.Values{
			"name":          {"Broken Postgres"},
			"driver":        {"postgres"},
			"database_name": {"analytics"},
		}).
		AssertInvalid("host", "port", "username")

	client.ActingAs(&user).
		Post("/connections", url.Values{
			"name":          {"Invalid Driver"},
			"driver":        {"oracle"},
			"host":          {"localhost"},
			"port":          {"1521"},
			"database_name": {"orcl"},
			"username":      {"scott"},
		}).
		AssertInvalid("driver")

	client.ActingAs(&user).
		Post("/connections", url.Values{
			"name":          {"Local SQLite"},
			"driver":        {"sqlite"},
			"database_name": {":memory:"},
		}).
		AssertRedirectContains("/connections/")
}

func TestUsersCanTestAndInspectLiveSQLiteConnection(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	dbPath := filepath.Join(t.TempDir(), "vizu_live.sqlite")

	seedPool, err := db.Open(db.Config{URL: "sqlite://" + dbPath}, sqlite.Driver)
	if err != nil {
		t.Fatal(err)
	}
	_, err = seedPool.Exec(client.Context(), `
		CREATE TABLE customers (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL
		);
		CREATE TABLE orders (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
			amount_cents INTEGER NOT NULL
		);
		CREATE INDEX idx_orders_customer ON orders(customer_id);
	`)
	_ = seedPool.Close()
	if err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&user).
		Post("/connections", url.Values{
			"name":          {"SQLite BI"},
			"driver":        {"sqlite"},
			"database_name": {dbPath},
		}).
		AssertRedirectContains("/connections/")

	conn, err := db.SelectOne[models.Connection](client.Context(), "select * from connections where user_id = ? and name = ?", user.ID, "SQLite BI")
	if err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&user).
		Post(fmt.Sprintf("/connections/%d/test", conn.ID), nil).
		AssertRedirect(fmt.Sprintf("/connections/%d", conn.ID))

	client.AssertDatabaseHas("connections", db.Values{
		"id":               conn.ID,
		"last_test_status": models.TEST_STATUS_OK,
	})

	client.ActingAs(&user).
		Get(fmt.Sprintf("/connections/%d?table=orders", conn.ID)).
		AssertOK().
		AssertInertia("Connections/Show").
		AssertProp("schema.selectedTable.name", "orders").
		AssertPropMissing("schema.error")
}

func TestUsersCanProbeUnsavedCredentials(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	dbPath := filepath.Join(t.TempDir(), "probe.sqlite")

	client.ActingAs(&user).
		PostJSON("/connections/probe", map[string]any{
			"driver":        "sqlite",
			"database_name": dbPath,
		}).
		AssertOK().
		AssertJSONPath("ok", true)

	client.ActingAs(&user).
		PostJSON("/connections/probe", map[string]any{
			"driver":        "postgres",
			"host":          "127.0.0.1",
			"port":          65432,
			"database_name": "missing",
			"username":      "vizu",
			"password":      "ProbeSecretPass99",
		}).
		AssertOK().
		AssertJSONPath("ok", false).
		AssertDontSee("ProbeSecretPass99")
}

func TestUsersCannotAccessAnotherUsersConnection(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	intruder := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", owner))

	client.ActingAs(&intruder).Get(fmt.Sprintf("/connections/%d", conn.ID)).AssertNotFound()
	client.ActingAs(&intruder).Get(fmt.Sprintf("/connections/%d/edit", conn.ID)).AssertNotFound()
	client.ActingAs(&intruder).Put(fmt.Sprintf("/connections/%d", conn.ID), url.Values{
		"name":          {"Hijacked"},
		"driver":        {"sqlite"},
		"database_name": {":memory:"},
	}).AssertNotFound()
	client.ActingAs(&intruder).Delete(fmt.Sprintf("/connections/%d", conn.ID)).AssertNotFound()
	client.ActingAs(&intruder).Post(fmt.Sprintf("/connections/%d/test", conn.ID), nil).AssertNotFound()
	client.ActingAs(&intruder).PostJSON("/connections/probe", map[string]any{
		"connection_id": conn.ID,
		"driver":        "postgres",
		"host":          "127.0.0.1",
		"port":          5432,
		"database_name": "analytics",
		"username":      "postgres",
	}).AssertNotFound()
}

func TestUsersCanUploadQueryRefreshAndDeleteFileDataSources(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).
		Upload("/connections", url.Values{
			"name":   {"Uploaded Sales CSV"},
			"driver": {models.DRIVER_CSV},
		}, webtest.File{
			Field:   "data_file",
			Name:    "orders.csv",
			Content: []byte("status,amount\npaid,100\npaid,250\nopen,40\n"),
		}).
		AssertRedirectContains("/connections/")

	csvConn, err := db.SelectOne[models.Connection](client.Context(), "select * from connections where user_id = ? and name = ?", user.ID, "Uploaded Sales CSV")
	if err != nil {
		t.Fatalf("expected created CSV connection: %v", err)
	}
	t.Cleanup(func() {
		client.ActingAs(&user).Delete(fmt.Sprintf("/connections/%d", csvConn.ID))
	})

	if csvConn.SourceFilename == nil || *csvConn.SourceFilename != "orders.csv" {
		t.Fatalf("expected source_filename orders.csv, got %v", csvConn.SourceFilename)
	}

	client.ActingAs(&user).
		Get(fmt.Sprintf("/connections/%d?table=orders", csvConn.ID)).
		AssertOK().
		AssertInertia("Connections/Show").
		AssertProp("schema.selectedTable.name", "orders")

	client.ActingAs(&user).
		PostJSON("/queries/run", map[string]any{
			"connection_id": csvConn.ID,
			"sql_text":      "SELECT status, SUM(amount) AS total FROM orders GROUP BY status ORDER BY total DESC",
		}).
		AssertOK().
		AssertJSONPath("ok", true).
		AssertJSONPath("rowCount", 2)

	client.ActingAs(&user).
		Upload(fmt.Sprintf("/connections/%d/file", csvConn.ID), nil, webtest.File{
			Field:   "data_file",
			Name:    "orders_v2.csv",
			Content: []byte("status,amount\npaid,500\n"),
		}).
		AssertRedirect(fmt.Sprintf("/connections/%d", csvConn.ID))

	client.AssertDatabaseHas("connections", db.Values{
		"id":              csvConn.ID,
		"source_filename": "orders_v2.csv",
	})

	client.ActingAs(&user).
		PostJSON("/queries/run", map[string]any{
			"connection_id": csvConn.ID,
			"sql_text":      "SELECT COUNT(*) AS cnt FROM orders_v2",
		}).
		AssertOK().
		AssertJSONPath("ok", true).
		AssertJSONPath("rows.0.0", 1)

	client.ActingAs(&user).
		Delete(fmt.Sprintf("/connections/%d", csvConn.ID)).
		AssertRedirect("/connections")

	client.AssertDatabaseMissing("connections", db.Values{"id": csvConn.ID})

	client.ActingAs(&user).
		Upload("/connections", url.Values{
			"name":   {"Uploaded JSON"},
			"driver": {models.DRIVER_JSON},
		}, webtest.File{
			Field:   "data_file",
			Name:    "events.csv",
			Content: []byte("a,b\n1,2\n"),
		}).
		AssertInvalid("data_file")
}
