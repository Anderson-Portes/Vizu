import type { ConnectionRecord } from '@/types/connections';
import type { DashboardRecord } from '@/types/dashboards';
import type { QueryRecord } from '@/types/queries';

export interface CollectionRecord {
    id: number;
    user_id: number;
    name: string;
    description: string | null;
    color: string | null;
    created_at: string;
    updated_at: string;
    queries_count?: number;
    dashboards_count?: number;
}

export type ExecutionSource = 'workbench' | 'dashboard' | 'public' | 'schedule';
export type ExecutionStatus = 'ok' | 'error';

export interface QueryExecutionRecord {
    id: number;
    user_id: number;
    connection_id: number;
    query_id: number | null;
    dashboard_id: number | null;
    source: ExecutionSource;
    sql_text: string;
    status: ExecutionStatus;
    row_count: number;
    duration_ms: number;
    error_message: string | null;
    executed_at: string;
    connection?: ConnectionRecord;
    query?: QueryRecord;
    dashboard?: DashboardRecord;
}

