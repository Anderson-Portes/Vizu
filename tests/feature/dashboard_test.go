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

	client.CreateMany(2, factories.Connection.For("user", user))
	client.Create(factories.Connection.For("user", otherUser))

	client.ActingAs(&user).
		Get("/dashboard").
		AssertOK().
		AssertInertia("Dashboard").
		AssertProp("stats.connectionsCount", 2)
}
