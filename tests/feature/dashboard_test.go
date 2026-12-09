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

	client.ActingAs(&user).
		Get("/dashboard").
		AssertOK().
		AssertInertia("Dashboard")
}

