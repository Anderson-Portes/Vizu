package mails

import (
	"fmt"

	"go.laravel.com/mail"
)

type ReportWidgetSummary struct {
	Title    string
	RowCount int
	Error    string
}

type DashboardReport struct {
	DashboardName string
	ScheduleName  string
	GeneratedAt   string
	Widgets       []ReportWidgetSummary
	CSVData       []byte
	Filename      string
}

func (m DashboardReport) Build() mail.Message {
	filename := m.Filename
	if filename == "" {
		filename = "dashboard-report.csv"
	}

	return mail.Message{
		Subject: fmt.Sprintf("Vizu Report: %s (%s)", m.DashboardName, m.ScheduleName),
		View:    "mails.dashboard-report",
		Data:    m,
		Attachments: []mail.Attachment{
			mail.AttachData(m.CSVData, filename),
		},
	}
}

