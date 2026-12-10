package jobs

import (
	"bytes"
	"context"
	"encoding/csv"
	"fmt"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/mail"
	"go.laravel.com/model"

	"app/mails"
	"app/models"
	"app/services"
	"app/services/datasources"
)

type SendDashboardReport struct {
	ScheduleID int64 `json:"schedule_id"`
}

func (j SendDashboardReport) Handle(ctx context.Context) error {
	sched, err := model.Find[models.DashboardSchedule](ctx, j.ScheduleID)
	if err != nil {
		return err
	}

	dash, err := model.Query[models.Dashboard]().
		WithQuery("cards", func(q *model.Builder[models.DashboardCard]) *model.Builder[models.DashboardCard] {
			return q.With("query.connection").OrderBy("position").OrderBy("id")
		}).
		Find(ctx, sched.DashboardID)
	if err != nil {
		return j.recordFailure(ctx, &sched, err)
	}

	now := time.Now().UTC()
	res := datasources.ExecuteDashboard(
		ctx,
		services.From(ctx).DataSources,
		dash,
		nil,
		models.EXEC_SOURCE_SCHEDULE,
		true,
	)

	csvBytes, summaries, err := buildReportCSV(dash, res)
	if err != nil {
		return j.recordFailure(ctx, &sched, err)
	}

	filename := sanitizeReportFilename(dash.Name) + "-" + now.Format("20060102-1504") + ".csv"
	mailable := mails.DashboardReport{
		DashboardName: dash.Name,
		ScheduleName:  sched.Name,
		GeneratedAt:   now.Format(time.RFC3339),
		Widgets:       summaries,
		CSVData:       csvBytes,
		Filename:      filename,
	}

	if err := mail.To(mail.Addr(sched.RecipientEmail)).Send(ctx, mailable); err != nil {
		return j.recordFailure(ctx, &sched, err)
	}

	nextRun := sched.ComputeNextRun(now)
	sched.LastRunAt = &now
	sched.NextRunAt = &nextRun
	sched.LastError = nil

	return model.Save(ctx, &sched)
}

func (j SendDashboardReport) recordFailure(ctx context.Context, sched *models.DashboardSchedule, cause error) error {
	now := time.Now().UTC()
	msg := cause.Error()
	nextRun := sched.ComputeNextRun(now)
	sched.LastError = &msg
	sched.NextRunAt = &nextRun
	_ = model.Save(ctx, sched)

	return cause
}

func buildReportCSV(dash models.Dashboard, res datasources.BatchExecutionResponse) ([]byte, []mails.ReportWidgetSummary, error) {
	var buf bytes.Buffer
	writer := csv.NewWriter(&buf)
	summaries := make([]mails.ReportWidgetSummary, 0, len(dash.Cards))

	for idx, card := range dash.Cards {
		cardRes := res.Results[strconv.FormatInt(card.ID, 10)]
		summaries = append(summaries, mails.ReportWidgetSummary{
			Title:    card.Title,
			RowCount: cardRes.RowCount,
			Error:    cardRes.Error,
		})

		if idx > 0 {
			if err := writer.Write([]string{""}); err != nil {
				return nil, nil, err
			}
		}

		if err := writer.Write([]string{"Widget", card.Title}); err != nil {
			return nil, nil, err
		}

		if !cardRes.OK {
			if err := writer.Write([]string{"Error", cardRes.Error}); err != nil {
				return nil, nil, err
			}
			continue
		}

		headers := make([]string, len(cardRes.Columns))
		for cIdx, col := range cardRes.Columns {
			headers[cIdx] = col.Name
		}
		if err := writer.Write(headers); err != nil {
			return nil, nil, err
		}

		for _, row := range cardRes.Rows {
			record := make([]string, len(row))
			for rIdx, cell := range row {
				if cell == nil {
					record[rIdx] = ""
					continue
				}
				record[rIdx] = fmt.Sprint(cell)
			}
			if err := writer.Write(record); err != nil {
				return nil, nil, err
			}
		}
	}

	writer.Flush()
	if err := writer.Error(); err != nil {
		return nil, nil, err
	}

	return buf.Bytes(), summaries, nil
}

func sanitizeReportFilename(name string) string {
	lower := strings.ToLower(strings.TrimSpace(name))
	if lower == "" {
		return "dashboard-report"
	}

	var b strings.Builder
	prevDash := false
	for _, r := range lower {
		isAlphaNum := (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9')
		if isAlphaNum {
			b.WriteRune(r)
			prevDash = false
			continue
		}
		if !prevDash && b.Len() > 0 {
			b.WriteByte('-')
			prevDash = true
		}
	}

	cleaned := strings.Trim(b.String(), "-")
	if cleaned == "" {
		return "dashboard-report"
	}

	return cleaned
}

