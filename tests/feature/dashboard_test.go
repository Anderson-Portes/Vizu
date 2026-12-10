package feature_test

import (
	"testing"

	"app/database/factories"
	"app/tests"
)

func TestGuestsAreRedirectedFromDashboardToLogin(t *testing.T) {
	client := tests.New(t)

	client.Get("/dashboard").AssertRedirect("/login")
}

func TestAuthenticatedUsersCanViewDashboard(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	otherUser := client.Create(factories.User)

	connections := client.CreateMany(2, factories.Connection.For("user", user))
	otherConn := client.Create(factories.Connection.For("user", otherUser))

	client.Create(factories.SavedQuery.For("user", user).For("connection", connections[0]))
	client.Create(factories.SavedQuery.For("user", otherUser).For("connection", otherConn))

	client.Create(factories.Dashboard.For("user", user))
	client.Create(factories.Dashboard.For("user", otherUser))

	client.ActingAs(&user).
		Get("/dashboard").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("stats.connectionsCount", 2).
		AssertProp("stats.queriesCount", 1).
		AssertProp("stats.dashboardsCount", 1)
}
