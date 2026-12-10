package feature_test

import (
	"fmt"
	"net/url"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/factory"
	"go.laravel.com/mail"
	"go.laravel.com/mailtest"
	"go.laravel.com/queuetest"

	"app/commands"
	"app/database/factories"
	"app/jobs"
	"app/mails"
	"app/models"
	"app/tests"
)

func TestGuestsCannotAccessSharingSettingsOrScheduleManagementRoutes(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	dash := client.Create(factories.Dashboard.For("user", user))
	sched := client.Create(factories.DashboardSchedule.For("dashboard", dash).For("user", user))

	client.Post(fmt.Sprintf("/dashboards/%d/share", dash.ID), nil).AssertRedirect("/login")
	client.Delete(fmt.Sprintf("/dashboards/%d/share", dash.ID)).AssertRedirect("/login")
	client.Put(fmt.Sprintf("/dashboards/%d/settings", dash.ID), url.Values{"cache_ttl_seconds": {"60"}}).AssertRedirect("/login")
	client.Post(fmt.Sprintf("/dashboards/%d/schedules", dash.ID), url.Values{"name": {"Digest"}}).AssertRedirect("/login")
	client.Delete(fmt.Sprintf("/dashboards/%d/schedules/%d", dash.ID, sched.ID)).AssertRedirect("/login")
	client.Post(fmt.Sprintf("/dashboards/%d/schedules/%d/run", dash.ID, sched.ID), nil).AssertRedirect("/login")
}

func TestPublicDashboardSharingFlowAndSecurity(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	stranger := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", owner).State(factories.SQLite(":memory:")))
	saved := client.Create(factories.SavedQuery.For("user", owner).For("connection", conn).State(func(_ *factory.Faker, q *models.Query) {
		q.SQLText = "SELECT 'ok' AS status, 77 AS metric"
	}))
	dash := client.Create(factories.Dashboard.For("user", owner))
	card := client.Create(factories.DashboardCard.For("dashboard", dash).For("query", saved).State(func(_ *factory.Faker, c *models.DashboardCard) {
		c.Title = "Live Status KPI"
		c.VisualizationType = models.VIZ_KPI
	}))

	client.ActingAs(&stranger).
		Post(fmt.Sprintf("/dashboards/%d/share", dash.ID), nil).
		AssertNotFound()

	client.ActingAs(&owner).
		Post(fmt.Sprintf("/dashboards/%d/share", dash.ID), nil).
		AssertRedirect("/")

	sharedDash, err := db.SelectOne[models.Dashboard](client.Context(), "select * from dashboards where id = ?", dash.ID)
	if err != nil || sharedDash.ShareToken == nil || len(*sharedDash.ShareToken) < 20 {
		t.Fatalf("expected generated share token, got %v (err=%v)", sharedDash.ShareToken, err)
	}
	token := *sharedDash.ShareToken

	// Guest can open public link without logging in and never receives connection credentials.
	client.Get(fmt.Sprintf("/share/%s", token)).
		AssertOK().
		AssertInertia("Dashboards/PublicShow").
		AssertProp("dashboard.name", dash.Name).
		AssertProp("shareToken", token).
		AssertProp("dashboard.cards.0.id", card.ID).
		AssertPropMissing("dashboard.cards.0.query.connection")

	client.PostJSON(fmt.Sprintf("/share/%s/execute", token), nil).
		AssertOK().
		AssertJSONPath(fmt.Sprintf("results.%d.ok", card.ID), true).
		AssertJSONPath(fmt.Sprintf("results.%d.rowCount", card.ID), 1)

	client.Get("/share/nonexistent-token-abc").AssertNotFound()
	client.PostJSON("/share/nonexistent-token-abc/execute", nil).AssertNotFound()

	client.ActingAs(&stranger).
		Delete(fmt.Sprintf("/dashboards/%d/share", dash.ID)).
		AssertNotFound()

	client.ActingAs(&owner).
		Get(fmt.Sprintf("/dashboards/%d", dash.ID)).
		AssertOK()

	client.ActingAs(&owner).
		Delete(fmt.Sprintf("/dashboards/%d/share", dash.ID)).
		AssertRedirect(fmt.Sprintf("/dashboards/%d", dash.ID))

	client.Get(fmt.Sprintf("/share/%s", token)).AssertNotFound()
}

func TestDashboardCacheSettingsAndRefreshBypass(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", owner).State(factories.SQLite(":memory:")))
	saved := client.Create(factories.SavedQuery.For("user", owner).For("connection", conn).State(func(_ *factory.Faker, q *models.Query) {
		q.SQLText = "SELECT 123 AS total"
	}))
	dash := client.Create(factories.Dashboard.For("user", owner))
	card := client.Create(factories.DashboardCard.For("dashboard", dash).For("query", saved))

	client.ActingAs(&owner).
		PutJSON(fmt.Sprintf("/dashboards/%d/settings", dash.ID), map[string]any{
			"cache_ttl_seconds":    300,
			"auto_refresh_seconds": 60,
		}).
		AssertRedirect("/")

	updatedDash, err := db.SelectOne[models.Dashboard](client.Context(), "select * from dashboards where id = ?", dash.ID)
	if err != nil {
		t.Fatal(err)
	}
	if updatedDash.CacheTTLSeconds != 300 || updatedDash.AutoRefreshSeconds != 60 {
		t.Fatalf("unexpected settings: ttl=%d auto_refresh=%d", updatedDash.CacheTTLSeconds, updatedDash.AutoRefreshSeconds)
	}

	// First execution populates cache (`cached: false`).
	client.ActingAs(&owner).
		PostJSON(fmt.Sprintf("/dashboards/%d/execute", dash.ID), nil).
		AssertOK().
		AssertJSONPath("cached", false).
		AssertJSONPath(fmt.Sprintf("results.%d.ok", card.ID), true)

	// Second execution reads from cache (`cached: true`).
	client.ActingAs(&owner).
		PostJSON(fmt.Sprintf("/dashboards/%d/execute", dash.ID), nil).
		AssertOK().
		AssertJSONPath("cached", true)

	// Explicit refresh bypasses cache (`cached: false`).
	client.ActingAs(&owner).
		PostJSON(fmt.Sprintf("/dashboards/%d/execute", dash.ID), map[string]any{
			"refresh": true,
		}).
		AssertOK().
		AssertJSONPath("cached", false)
}

func TestScheduledDashboardReportsCrudQueueJobAndScheduler(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	stranger := client.Create(factories.User)
	conn := client.Create(factories.Connection.For("user", owner).State(factories.SQLite(":memory:")))
	saved := client.Create(factories.SavedQuery.For("user", owner).For("connection", conn).State(func(_ *factory.Faker, q *models.Query) {
		q.SQLText = "SELECT 'Enterprise' AS tier, 15 AS accounts"
	}))
	dash := client.Create(factories.Dashboard.For("user", owner))
	client.Create(factories.DashboardCard.For("dashboard", dash).For("query", saved).State(func(_ *factory.Faker, c *models.DashboardCard) {
		c.Title = "Accounts by Tier"
	}))

	client.ActingAs(&owner).
		PostJSON(fmt.Sprintf("/dashboards/%d/schedules", dash.ID), map[string]any{
			"name":            "Morning Digest",
			"recipient_email": "exec@vizu.test",
			"frequency":       models.SCHEDULE_FREQ_DAILY,
			"run_at_hour":     9,
			"day_of_week":     1,
		}).
		AssertRedirect("/")

	sched, err := db.SelectOne[models.DashboardSchedule](client.Context(), "select * from dashboard_schedules where dashboard_id = ? and name = ?", dash.ID, "Morning Digest")
	if err != nil {
		t.Fatalf("expected created schedule: %v", err)
	}

	client.ActingAs(&stranger).
		Post(fmt.Sprintf("/dashboards/%d/schedules/%d/run", dash.ID, sched.ID), nil).
		AssertNotFound()

	// "Run Now" enqueues SendDashboardReport onto the queue.
	queued := queuetest.New(client)
	client.ActingAs(&owner).
		Post(fmt.Sprintf("/dashboards/%d/schedules/%d/run", dash.ID, sched.ID), nil).
		AssertRedirect("/")

	queued.AssertPushed(func(job queuetest.Job[jobs.SendDashboardReport]) bool {
		return job.Job.ScheduleID == sched.ID
	})

	// Running the job executes queries, renders HTML email + CSV attachment, and updates last_run_at.
	emails := mailtest.New(client)
	client.Attempt(jobs.SendDashboardReport{ScheduleID: sched.ID}).AssertSucceeded()

	emails.AssertSent(func(m mails.DashboardReport, email *mail.Email) bool {
		return m.ScheduleName == "Morning Digest" &&
			email.HasTo("exec@vizu.test") &&
			len(email.Attachments) == 1 &&
			strings.HasSuffix(email.Attachments[0].Name(), ".csv") &&
			strings.Contains(string(m.CSVData), "Accounts by Tier") &&
			strings.Contains(string(m.CSVData), "Enterprise")
	})

	reloadedSched, err := db.SelectOne[models.DashboardSchedule](client.Context(), "select * from dashboard_schedules where id = ?", sched.ID)
	if err != nil || reloadedSched.LastRunAt == nil || reloadedSched.LastError != nil {
		t.Fatalf("expected last_run_at set and no last_error, got %+v (err=%v)", reloadedSched, err)
	}

	// Scheduler dispatches only schedules whose next_run_at is due.
	past := time.Now().UTC().Add(-2 * time.Minute)
	dueSched := client.Create(factories.DashboardSchedule.For("dashboard", dash).For("user", owner).State(func(_ *factory.Faker, s *models.DashboardSchedule) {
		s.Name = "Due Now"
		s.NextRunAt = &past
	}))

	if err := commands.DispatchDueDashboardReports(client.Context()); err != nil {
		t.Fatalf("DispatchDueDashboardReports failed: %v", err)
	}

	queued.AssertPushedTimes[jobs.SendDashboardReport](2)
	queued.AssertPushed(func(job queuetest.Job[jobs.SendDashboardReport]) bool {
		return job.Job.ScheduleID == dueSched.ID
	})

	client.ActingAs(&owner).
		Delete(fmt.Sprintf("/dashboards/%d/schedules/%d", dash.ID, sched.ID)).
		AssertRedirect("/")

	client.ActingAs(&owner).
		Get(fmt.Sprintf("/dashboards/%d", dash.ID)).
		AssertOK().
		AssertInertia("Dashboards/Show").
		AssertProp("dashboard.schedules.0.id", dueSched.ID)
}
