package feature_test

import (
	"testing"

	"app/database/factories"
	"app/tests"
)

func TestHomePageRendersForGuests(t *testing.T) {
	client := tests.New(t)

	client.Get("/").
		AssertOK().
		AssertInertia("Home").
		AssertProp("isAuthenticated", false).
		AssertProp("auth.user", nil)
}

func TestHomePageReflectsAuthenticatedUserState(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).
		Get("/").
		AssertOK().
		AssertInertia("Home").
		AssertProp("isAuthenticated", true).
		AssertProp("auth.user.email", user.Email)
}

