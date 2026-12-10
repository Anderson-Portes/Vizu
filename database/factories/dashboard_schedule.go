package factories

import (
	"time"

	"go.laravel.com/factory"

	"app/models"
)

var DashboardSchedule = factory.New(func(fake *factory.Faker) models.DashboardSchedule {
	next := time.Now().UTC().Add(time.Hour)

	return models.DashboardSchedule{
		Name:           fake.Words(2),
		RecipientEmail: fake.Email(),
		Frequency:      models.SCHEDULE_FREQ_DAILY,
		RunAtHour:      8,
		DayOfWeek:      1,
		IsActive:       true,
		NextRunAt:      &next,
	}
}).For("dashboard", Dashboard).For("user", User)

