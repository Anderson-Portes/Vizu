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

func TestGuestsCannotAccessDashboardsRoutes(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(":memory:")))
	saved := client.Create(factories.SavedQuery.For("user", user).For("connection", conn))
	dash := client.Create(factories.Dashboard.For("user", user))
	card := client.Create(factories.DashboardCard.For("dashboard", dash).For("query", saved))

	client.Get("/dashboards").AssertRedirect("/login")
	client.Get("/dashboards/create").AssertRedirect("/login")
	client.Post("/dashboards", url.Values{"name": {"Ops"}}).AssertRedirect("/login")
	client.Get(fmt.Sprintf("/dashboards/%d", dash.ID)).AssertRedirect("/login")
	client.Get(fmt.Sprintf("/dashboards/%d/edit", dash.ID)).AssertRedirect("/login")
	client.Put(fmt.Sprintf("/dashboards/%d", dash.ID), url.Values{"name": {"Updated"}}).AssertRedirect("/login")
	client.Delete(fmt.Sprintf("/dashboards/%d", dash.ID)).AssertRedirect("/login")
	client.Post(fmt.Sprintf("/dashboards/%d/cards", dash.ID), url.Values{"title": {"Card"}}).AssertRedirect("/login")
	client.Put(fmt.Sprintf("/dashboards/%d/cards/%d", dash.ID, card.ID), url.Values{"title": {"Card"}}).AssertRedirect("/login")
	client.Delete(fmt.Sprintf("/dashboards/%d/cards/%d", dash.ID, card.ID)).AssertRedirect("/login")
	client.Post(fmt.Sprintf("/dashboards/%d/execute", dash.ID), nil).AssertRedirect("/login")
}

func TestUsersCanCreateListEditAndDeleteDashboardsAndCards(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(":memory:")))
	queryA := client.Create(factories.SavedQuery.For("user", user).For("connection", conn))
	queryB := client.Create(factories.SavedQuery.For("user", user).For("connection", conn))

	client.ActingAs(&user).
		Post("/dashboards", url.Values{
			"name":        {"Executive Overview"},
			"description": {"Core KPIs and volume"},
		}).
		AssertRedirectContains("/dashboards/")

	dash, err := db.SelectOne[models.Dashboard](client.Context(), "select * from dashboards where user_id = ? and name = ?", user.ID, "Executive Overview")
	if err != nil {
		t.Fatalf("expected created dashboard: %v", err)
	}

	client.ActingAs(&user).
		Post(fmt.Sprintf("/dashboards/%d/cards", dash.ID), url.Values{
			"query_id":           {fmt.Sprint(queryA.ID)},
			"title":              {"Total Orders"},
			"visualization_type": {models.VIZ_KPI},
			"col_span":           {"4"},
			"value_column":       {"value"},
			"value_prefix":       {"#"},
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	client.ActingAs(&user).
		Post(fmt.Sprintf("/dashboards/%d/cards", dash.ID), url.Values{
			"query_id":           {fmt.Sprint(queryB.ID)},
			"title":              {"Breakdown"},
			"visualization_type": {models.VIZ_BAR},
			"col_span":           {"8"},
			"label_column":       {"label"},
			"value_column":       {"value"},
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	cardA, err := db.SelectOne[models.DashboardCard](client.Context(), "select * from dashboard_cards where dashboard_id = ? and title = ?", dash.ID, "Total Orders")
	if err != nil {
		t.Fatal(err)
	}
	cardB, err := db.SelectOne[models.DashboardCard](client.Context(), "select * from dashboard_cards where dashboard_id = ? and title = ?", dash.ID, "Breakdown")
	if err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&user).
		Get("/dashboards").
		AssertOK().
		AssertInertia("Dashboards/Index").
		AssertSee("Executive Overview").
		AssertProp("dashboards.0.cards_count", 2)

	client.ActingAs(&user).
		Get(fmt.Sprintf("/dashboards/%d", dash.ID)).
		AssertOK().
		AssertInertia("Dashboards/Show").
		AssertProp("dashboard.cards.0.id", cardA.ID).
		AssertProp("dashboard.cards.1.id", cardB.ID)

	client.ActingAs(&user).
		Put(fmt.Sprintf("/dashboards/%d/cards/%d", dash.ID, cardA.ID), url.Values{
			"query_id":           {fmt.Sprint(queryA.ID)},
			"title":              {"Total Orders Updated"},
			"visualization_type": {models.VIZ_KPI},
			"col_span":           {"6"},
			"position":           {"1"},
			"value_column":       {"value"},
			"value_suffix":       {" orders"},
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	client.AssertDatabaseHas("dashboard_cards", db.Values{
		"id":       cardA.ID,
		"title":    "Total Orders Updated",
		"col_span": 6,
		"position": 1,
	})
	client.AssertDatabaseHas("dashboard_cards", db.Values{
		"id":       cardB.ID,
		"position": 0,
	})

	client.ActingAs(&user).
		Put(fmt.Sprintf("/dashboards/%d", dash.ID), url.Values{
			"name":        {"Operations Board"},
			"description": {"Updated overview"},
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	client.AssertDatabaseHas("dashboards", db.Values{
		"id":   dash.ID,
		"name": "Operations Board",
	})

	client.ActingAs(&user).
		Delete(fmt.Sprintf("/dashboards/%d/cards/%d", dash.ID, cardB.ID)).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))
	client.AssertDatabaseMissing("dashboard_cards", db.Values{"id": cardB.ID})

	client.ActingAs(&user).
		Delete(fmt.Sprintf("/dashboards/%d", dash.ID)).
		AssertRedirect("/dashboards")
	client.AssertDatabaseMissing("dashboards", db.Values{"id": dash.ID})
}

func TestDashboardValidationRejectsInvalidInputs(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(":memory:")))
	saved := client.Create(factories.SavedQuery.For("user", user).For("connection", conn))
	dash := client.Create(factories.Dashboard.For("user", user))

	client.ActingAs(&user).
		Post("/dashboards", url.Values{"name": {""}}).
		AssertInvalid("name")

	client.ActingAs(&user).
		Post(fmt.Sprintf("/dashboards/%d/cards", dash.ID), url.Values{
			"query_id":           {fmt.Sprint(saved.ID)},
			"title":              {"Bad Chart"},
			"visualization_type": {"radar"},
			"col_span":           {"5"},
		}).
		AssertInvalid("visualization_type", "col_span")
}

func TestUsersCanExecuteDashboardCardsConcurrently(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	dbPath := seedTestSQLiteFile(t, `
		CREATE TABLE invoices (id INTEGER PRIMARY KEY AUTOINCREMENT, status TEXT NOT NULL, amount INTEGER NOT NULL);
		INSERT INTO invoices (status, amount) VALUES ('paid', 200), ('paid', 300), ('open', 150);
	`)
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(dbPath)))

	kpiQuery := client.Create(factories.SavedQuery.For("user", user).For("connection", conn).State(func(_ *factory.Faker, q *models.Query) {
		q.SQLText = "SELECT COUNT(*) AS invoice_count FROM invoices"
	}))
	chartQuery := client.Create(factories.SavedQuery.For("user", user).For("connection", conn).State(func(_ *factory.Faker, q *models.Query) {
		q.SQLText = "SELECT status, SUM(amount) AS total_amount FROM invoices GROUP BY status ORDER BY status ASC"
	}))

	dash := client.Create(factories.Dashboard.For("user", user))
	kpiCard := client.Create(factories.DashboardCard.For("dashboard", dash).For("query", kpiQuery))
	chartCard := client.Create(factories.DashboardCard.For("dashboard", dash).For("query", chartQuery))

	client.ActingAs(&user).
		PostJSON(fmt.Sprintf("/dashboards/%d/execute", dash.ID), nil).
		AssertOK().
		AssertJSONPath(fmt.Sprintf("results.%d.ok", kpiCard.ID), true).
		AssertJSONPath(fmt.Sprintf("results.%d.rowCount", kpiCard.ID), 1).
		AssertJSONPath(fmt.Sprintf("results.%d.ok", chartCard.ID), true).
		AssertJSONPath(fmt.Sprintf("results.%d.rowCount", chartCard.ID), 2)
}

func TestUsersCannotAccessAnotherUsersDashboardsOrAttachForeignQueries(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	intruder := client.Create(factories.User)

	ownerConn := client.Create(factories.Connection.For("user", owner).State(factories.SQLite(":memory:")))
	intruderConn := client.Create(factories.Connection.For("user", intruder).State(factories.SQLite(":memory:")))

	ownerQuery := client.Create(factories.SavedQuery.For("user", owner).For("connection", ownerConn))
	intruderQuery := client.Create(factories.SavedQuery.For("user", intruder).For("connection", intruderConn))

	ownerDash := client.Create(factories.Dashboard.For("user", owner))
	ownerCard := client.Create(factories.DashboardCard.For("dashboard", ownerDash).For("query", ownerQuery))
	intruderDash := client.Create(factories.Dashboard.For("user", intruder))

	client.ActingAs(&intruder).Get(fmt.Sprintf("/dashboards/%d", ownerDash.ID)).AssertNotFound()
	client.ActingAs(&intruder).Get(fmt.Sprintf("/dashboards/%d/edit", ownerDash.ID)).AssertNotFound()
	client.ActingAs(&intruder).Put(fmt.Sprintf("/dashboards/%d", ownerDash.ID), url.Values{
		"name": {"Hijacked"},
	}).AssertNotFound()
	client.ActingAs(&intruder).Delete(fmt.Sprintf("/dashboards/%d", ownerDash.ID)).AssertNotFound()
	client.ActingAs(&intruder).Post(fmt.Sprintf("/dashboards/%d/execute", ownerDash.ID), nil).AssertNotFound()

	client.ActingAs(&intruder).Post(fmt.Sprintf("/dashboards/%d/cards", ownerDash.ID), url.Values{
		"query_id":           {fmt.Sprint(intruderQuery.ID)},
		"title":              {"Injected"},
		"visualization_type": {models.VIZ_TABLE},
		"col_span":           {"6"},
	}).AssertNotFound()

	client.ActingAs(&intruder).Put(fmt.Sprintf("/dashboards/%d/cards/%d", ownerDash.ID, ownerCard.ID), url.Values{
		"query_id":           {fmt.Sprint(intruderQuery.ID)},
		"title":              {"Hijacked Card"},
		"visualization_type": {models.VIZ_TABLE},
		"col_span":           {"6"},
	}).AssertNotFound()

	client.ActingAs(&intruder).Delete(fmt.Sprintf("/dashboards/%d/cards/%d", ownerDash.ID, ownerCard.ID)).AssertNotFound()

	client.ActingAs(&intruder).Post(fmt.Sprintf("/dashboards/%d/cards", intruderDash.ID), url.Values{
		"query_id":           {fmt.Sprint(ownerQuery.ID)},
		"title":              {"Cross Tenant Query"},
		"visualization_type": {models.VIZ_KPI},
		"col_span":           {"6"},
	}).AssertNotFound()
}

func TestUsersCanConfigureAndApplyDashboardFilters(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	intruder := client.Create(factories.User)

	dbPath := seedTestSQLiteFile(t, `
		CREATE TABLE invoices (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			status TEXT NOT NULL,
			amount INTEGER NOT NULL
		);
		INSERT INTO invoices (status, amount) VALUES ('paid', 200), ('paid', 300), ('open', 150);
	`)
	conn := client.Create(factories.Connection.For("user", owner).State(factories.SQLite(dbPath)))

	savedQuery := client.Create(factories.SavedQuery.For("user", owner).For("connection", conn).State(func(_ *factory.Faker, q *models.Query) {
		q.SQLText = "SELECT status, amount FROM invoices [[WHERE status = {{invoice_status}}]] ORDER BY id ASC"
		q.Parameters = new(db.NewJSON([]models.QueryParameter{
			{
				Name:         "invoice_status",
				Label:        "Invoice Status",
				Type:         models.PARAM_TYPE_TEXT,
				DefaultValue: "open",
			},
		}))
	}))

	dash := client.Create(factories.Dashboard.For("user", owner))

	client.ActingAs(&intruder).
		PutJSON(fmt.Sprintf("/dashboards/%d/filters", dash.ID), map[string]any{
			"filters": []map[string]any{},
		}).
		AssertNotFound()

	client.ActingAs(&owner).
		PutJSON(fmt.Sprintf("/dashboards/%d/filters", dash.ID), map[string]any{
			"filters": []map[string]any{
				{
					"key":          "bad-key!",
					"label":        "Bad",
					"type":         models.PARAM_TYPE_TEXT,
					"defaultValue": "",
				},
			},
		}).
		AssertInvalid("filters.0.key")

	client.ActingAs(&owner).
		PutJSON(fmt.Sprintf("/dashboards/%d/filters", dash.ID), map[string]any{
			"filters": []map[string]any{
				{
					"key":          "status",
					"label":        "Status",
					"type":         models.PARAM_TYPE_TEXT,
					"defaultValue": "paid",
				},
			},
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	client.ActingAs(&owner).
		PostJSON(fmt.Sprintf("/dashboards/%d/cards", dash.ID), map[string]any{
			"query_id":           savedQuery.ID,
			"title":              "Filtered Invoices",
			"visualization_type": models.VIZ_TABLE,
			"col_span":           6,
			"filter_mappings": map[string]string{
				"invoice_status": "status",
			},
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	card, err := db.SelectOne[models.DashboardCard](client.Context(), "select * from dashboard_cards where dashboard_id = ? and title = ?", dash.ID, "Filtered Invoices")
	if err != nil {
		t.Fatalf("expected created filtered card: %v", err)
	}

	client.ActingAs(&owner).
		PostJSON(fmt.Sprintf("/dashboards/%d/execute", dash.ID), nil).
		AssertOK().
		AssertJSONPath(fmt.Sprintf("results.%d.ok", card.ID), true).
		AssertJSONPath(fmt.Sprintf("results.%d.rowCount", card.ID), 2)

	client.ActingAs(&owner).
		PostJSON(fmt.Sprintf("/dashboards/%d/execute", dash.ID), map[string]any{
			"filters": map[string]string{
				"status": "open",
			},
		}).
		AssertOK().
		AssertJSONPath(fmt.Sprintf("results.%d.ok", card.ID), true).
		AssertJSONPath(fmt.Sprintf("results.%d.rowCount", card.ID), 1)

	client.ActingAs(&owner).
		PostJSON(fmt.Sprintf("/dashboards/%d/execute", dash.ID), map[string]any{
			"filters": map[string]string{
				"status": "",
			},
		}).
		AssertOK().
		AssertJSONPath(fmt.Sprintf("results.%d.ok", card.ID), true).
		AssertJSONPath(fmt.Sprintf("results.%d.rowCount", card.ID), 3)
}

func TestUsersCanCustomizeAndValidateChartColors(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(":memory:")))
	saved := client.Create(factories.SavedQuery.For("user", user).For("connection", conn))
	dash := client.Create(factories.Dashboard.For("user", user))

	client.ActingAs(&user).
		PostJSON(fmt.Sprintf("/dashboards/%d/cards", dash.ID), map[string]any{
			"query_id":           saved.ID,
			"title":              "Invalid Colors",
			"visualization_type": models.VIZ_BAR,
			"col_span":           6,
			"colors":             []string{"red"},
		}).
		AssertInvalid("colors")

	client.ActingAs(&user).
		PostJSON(fmt.Sprintf("/dashboards/%d/cards", dash.ID), map[string]any{
			"query_id":           saved.ID,
			"title":              "Custom Palette Bar",
			"visualization_type": models.VIZ_BAR,
			"col_span":           6,
			"colors":             []string{"#2563EB", "#10b981"},
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	card, err := db.SelectOne[models.DashboardCard](client.Context(), "select * from dashboard_cards where dashboard_id = ? and title = ?", dash.ID, "Custom Palette Bar")
	if err != nil {
		t.Fatalf("expected created colored card: %v", err)
	}

	client.ActingAs(&user).
		Get(fmt.Sprintf("/dashboards/%d", dash.ID)).
		AssertOK().
		AssertInertia("Dashboards/Show").
		AssertProp("dashboard.cards.0.visualization_config.colors.0", "#2563eb").
		AssertProp("dashboard.cards.0.visualization_config.colors.1", "#10b981")

	client.ActingAs(&user).
		PutJSON(fmt.Sprintf("/dashboards/%d/cards/%d", dash.ID, card.ID), map[string]any{
			"query_id":           saved.ID,
			"title":              "Custom Palette Bar",
			"visualization_type": models.VIZ_PIE,
			"col_span":           6,
			"colors":             []string{"#e11d48"},
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	client.ActingAs(&user).
		Get(fmt.Sprintf("/dashboards/%d", dash.ID)).
		AssertOK().
		AssertProp("dashboard.cards.0.visualization_config.colors.0", "#e11d48")
}

func TestUsersCanConfigureMultiSeriesAndStackedCharts(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", user).State(factories.SQLite(":memory:")))
	saved := client.Create(factories.SavedQuery.For("user", user).For("connection", conn))
	dash := client.Create(factories.Dashboard.For("user", user))

	client.ActingAs(&user).
		PostJSON(fmt.Sprintf("/dashboards/%d/cards", dash.ID), map[string]any{
			"query_id":           saved.ID,
			"title":              "Revenue vs Cost",
			"visualization_type": models.VIZ_BAR,
			"col_span":           8,
			"label_column":       "month",
			"value_column":       "revenue",
			"value_columns":      []string{"revenue", "cost"},
			"stacked":            true,
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	client.ActingAs(&user).
		Get(fmt.Sprintf("/dashboards/%d", dash.ID)).
		AssertOK().
		AssertInertia("Dashboards/Show").
		AssertProp("dashboard.cards.0.visualization_config.valueColumns.0", "revenue").
		AssertProp("dashboard.cards.0.visualization_config.valueColumns.1", "cost").
		AssertProp("dashboard.cards.0.visualization_config.stacked", true)

	card, err := db.SelectOne[models.DashboardCard](client.Context(), "select * from dashboard_cards where dashboard_id = ? and title = ?", dash.ID, "Revenue vs Cost")
	if err != nil {
		t.Fatalf("expected created multi-series card: %v", err)
	}

	client.ActingAs(&user).
		PutJSON(fmt.Sprintf("/dashboards/%d/cards/%d", dash.ID, card.ID), map[string]any{
			"query_id":           saved.ID,
			"title":              "Revenue vs Cost",
			"visualization_type": models.VIZ_LINE,
			"col_span":           12,
			"value_columns":      []string{"revenue"},
			"stacked":            false,
		}).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	client.ActingAs(&user).
		Get(fmt.Sprintf("/dashboards/%d", dash.ID)).
		AssertOK().
		AssertProp("dashboard.cards.0.col_span", 12).
		AssertProp("dashboard.cards.0.visualization_config.valueColumns.0", "revenue").
		AssertProp("dashboard.cards.0.visualization_config.stacked", false)
}
