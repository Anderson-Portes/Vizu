package feature_test

import (
	"net/url"
	"strings"
	"testing"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/mailtest"
	"go.laravel.com/model"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestGuestPagesRenderAndRedirectAuthenticatedUsers(t *testing.T) {
	client := tests.New(t)

	client.Get("/login").AssertOK().AssertInertia("Auth/Login")
	client.Get("/register").AssertOK().AssertInertia("Auth/Register")
	client.Get("/forgot-password").AssertOK().AssertInertia("Auth/ForgotPassword")

	user := client.Create(factories.User)
	client.ActingAs(&user).Get("/login").AssertRedirect("/dashboard")
	client.ActingAs(&user).Get("/register").AssertRedirect("/dashboard")
	client.ActingAs(&user).Get("/forgot-password").AssertRedirect("/dashboard")
}

func TestUsersCanRegister(t *testing.T) {
	client := tests.New(t)

	client.Post("/register", url.Values{
		"name":                  {"Alice Analyst"},
		"email":                 {"Alice@Example.com"},
		"password":              {"secret-pass-123"},
		"password_confirmation": {"secret-pass-123"},
	}).AssertRedirect("/dashboard").AssertAuthenticated()

	client.AssertDatabaseHas("users", db.Values{
		"name":  "Alice Analyst",
		"email": "alice@example.com",
	})

	created, err := model.Query[models.User]().WhereEq("email", "alice@example.com").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if created.Password == "secret-pass-123" || created.Password == "" {
		t.Error("expected user password to be hashed before persistence")
	}

	guestClient := tests.New(t)
	existing := guestClient.Create(factories.User)

	guestClient.Post("/register", url.Values{
		"name":                  {"Duplicate User"},
		"email":                 {existing.Email},
		"password":              {"secret-pass-123"},
		"password_confirmation": {"secret-pass-123"},
	}).AssertInvalid("email").AssertGuest()

	guestClient.Post("/register", url.Values{
		"name":                  {"Short Pass"},
		"email":                 {"short@example.com"},
		"password":              {"short"},
		"password_confirmation": {"short"},
	}).AssertInvalid("password").AssertGuest()

	guestClient.Post("/register", url.Values{
		"name":                  {"Mismatch Pass"},
		"email":                 {"mismatch@example.com"},
		"password":              {"secret-pass-123"},
		"password_confirmation": {"different-pass-123"},
	}).AssertInvalid("password").AssertGuest()
}

func TestUsersCanLogInAndRememberSession(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Post("/login", url.Values{
		"email":    {strings.ToUpper(user.Email)},
		"password": {"password"},
		"remember": {"on"},
	}).AssertRedirect("/dashboard").
		AssertAuthenticatedAs(&user).
		AssertCookiePresent("remember_web")

	client.Get("/dashboard").AssertOK()
}

func TestInvalidLoginAttemptsAndRateLimiting(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	for range 5 {
		client.Post("/login", url.Values{
			"email":    {user.Email},
			"password": {"wrong-password"},
		}).AssertInvalid("email").AssertGuest()
	}

	client.Post("/login", url.Values{
		"email":    {user.Email},
		"password": {"password"},
	}).AssertInvalid("email").AssertGuest()
}

func TestUsersCanLogOut(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Post("/login", url.Values{
		"email":    {user.Email},
		"password": {"password"},
	}).AssertRedirect("/dashboard").AssertAuthenticatedAs(&user)

	client.Post("/logout", nil).AssertRedirect("/login").AssertGuest()
	client.Get("/dashboard").AssertRedirect("/login")

	guestClient := tests.New(t)
	guestClient.Post("/logout", nil).AssertRedirect("/login").AssertGuest()
}

func TestUsersCanRequestAndCompletePasswordReset(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	user := client.Create(factories.User)

	client.Post("/forgot-password", url.Values{
		"email": {"unknown@example.com"},
	}).AssertRedirect("/")
	emails.AssertNothingSent()

	client.Post("/forgot-password", url.Values{
		"email": {strings.ToUpper(user.Email)},
	}).AssertRedirect("/")

	sent := emails.Queued[auth.ResetPasswordEmail]()
	if len(sent) != 1 {
		t.Fatalf("expected 1 reset email queued, got %d", len(sent))
	}

	link, err := url.Parse(sent[0].Mailable.URL)
	if err != nil {
		t.Fatal(err)
	}
	token := strings.TrimPrefix(link.Path, "/reset-password/")

	client.Get("/reset-password/invalid-token?email=" + url.QueryEscape(user.Email)).
		AssertOK().
		AssertInertia("Auth/ResetLinkExpired")

	client.Get("/reset-password/"+token+"?email="+url.QueryEscape(user.Email)).
		AssertOK().
		AssertInertia("Auth/ResetPassword").
		AssertProp("token", token).
		AssertProp("email", user.Email)

	client.Post("/reset-password", url.Values{
		"token":                 {"invalid-token"},
		"email":                 {user.Email},
		"password":              {"new-secure-password"},
		"password_confirmation": {"new-secure-password"},
	}).AssertInvalid("email")

	client.Post("/reset-password", url.Values{
		"token":                 {token},
		"email":                 {user.Email},
		"password":              {"new-secure-password"},
		"password_confirmation": {"new-secure-password"},
	}).AssertRedirect("/login")

	client.Post("/login", url.Values{
		"email":    {user.Email},
		"password": {"password"},
	}).AssertInvalid("email").AssertGuest()

	client.Post("/login", url.Values{
		"email":    {user.Email},
		"password": {"new-secure-password"},
	}).AssertRedirect("/dashboard").AssertAuthenticatedAs(&user)
}
