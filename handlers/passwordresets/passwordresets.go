package passwordresets

import (
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

const (
	PASSWORD_MIN_LENGTH            = 8
	MAX_EMAIL_LENGTH               = 255
	PASSWORD_RESET_SUCCESS_MESSAGE = "Your password has been reset. You can now sign in."
)

type ResetPasswordPage struct {
	Token string `json:"token"`
	Email string `json:"email"`
}

func (ResetPasswordPage) Component() string {
	return "Auth/ResetPassword"
}

type NewPassword struct {
	Token    string `json:"token"`
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
}

func (f *NewPassword) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Token, rule.Required),
		rule.Field(&f.Email, rule.Required, rule.Email, rule.Max(MAX_EMAIL_LENGTH)),
		rule.Field(&f.Password, rule.Required, rule.Min(PASSWORD_MIN_LENGTH), hash.Password, rule.Confirmed),
	)
}

func Create(r *web.Request) *web.Response {
	token := r.PathValue("token")
	email := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("email")))

	if email == "" || strings.TrimSpace(token) == "" {
		return inertia.Render("Auth/ResetLinkExpired")
	}

	user, err := auth.ValidateResetToken[models.User](r, email, token)
	if err != nil {
		return web.Fail(err)
	}
	if user == nil {
		return inertia.Render("Auth/ResetLinkExpired")
	}

	return inertia.RenderPage(ResetPasswordPage{
		Token: token,
		Email: email,
	})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[NewPassword]()
	if err != nil {
		return web.Fail(err)
	}

	if _, err := auth.ResetPassword[models.User](r, form.Email, form.Token, form.Password); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "status", PASSWORD_RESET_SUCCESS_MESSAGE)

	return web.RedirectRoute("login")
}

