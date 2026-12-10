package datasources

import (
	"context"
	"strconv"
	"sync"
	"time"

	"app/models"
)

const MAX_CONCURRENT_CARD_QUERIES = 6

type BatchQueryRequest struct {
	CardID      int64
	Connection  *models.Connection
	SQLText     string
	ParamDefs   []models.QueryParameter
	ParamValues map[string]string
}

type BatchExecutionResponse struct {
	Results         map[string]QueryResult `json:"results"`
	TotalDurationMs int64                  `json:"totalDurationMs"`
	Cached          bool                   `json:"cached"`
}

func (m *Manager) ExecuteBatchReadOnly(ctx context.Context, requests []BatchQueryRequest) BatchExecutionResponse {
	startedAt := time.Now()
	results := make(map[string]QueryResult, len(requests))
	if len(requests) == 0 {
		return BatchExecutionResponse{
			Results:         results,
			TotalDurationMs: 0,
		}
	}

	semaphore := make(chan struct{}, MAX_CONCURRENT_CARD_QUERIES)
	var mu sync.Mutex
	var wg sync.WaitGroup

	for _, req := range requests {
		wg.Add(1)
		go func(item BatchQueryRequest) {
			defer wg.Done()

			var res QueryResult
			if item.Connection == nil {
				res = QueryResult{
					Columns: []ResultColumn{},
					Rows:    [][]any{},
					Error:   "Query connection could not be loaded.",
				}
			} else {
				select {
				case semaphore <- struct{}{}:
					defer func() {
						<-semaphore
					}()
					res = m.ExecuteReadOnlyWithParams(ctx, item.Connection, item.SQLText, item.ParamDefs, item.ParamValues)
				case <-ctx.Done():
					res = QueryResult{
						Columns: []ResultColumn{},
						Rows:    [][]any{},
						Error:   ctx.Err().Error(),
					}
				}
			}

			mu.Lock()
			results[strconv.FormatInt(item.CardID, 10)] = res
			mu.Unlock()
		}(req)
	}

	wg.Wait()

	return BatchExecutionResponse{
		Results:         results,
		TotalDurationMs: time.Since(startedAt).Milliseconds(),
	}
}
