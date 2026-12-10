import type { CollectionRecord } from '@/types/collections';
import type { ConnectionRecord } from '@/types/connections';

export type QueryCellValue = string | number | boolean | null;

export type ParameterType = 'text' | 'number' | 'date' | 'boolean';

export interface QueryParameter {
    name: string;
    label: string;
    type: ParameterType;
    defaultValue?: string;
}

export interface ResultColumn {
    name: string;
    type: string;
}

export interface QueryExecutionResult {
    ok: boolean;
    columns: ResultColumn[];
    rows: QueryCellValue[][];
    rowCount: number;
    durationMs: number;
    truncated: boolean;
    error?: string;
}

export interface QueryRecord {
    id: number;
    user_id: number;
    connection_id: number;
    collection_id: number | null;
    name: string;
    description: string | null;
    sql_text: string;
    parameters?: QueryParameter[] | null;
    is_favorite: boolean;
    last_run_at: string | null;
    last_run_duration_ms: number | null;
    last_row_count: number | null;
    created_at: string;
    updated_at: string;
    connection?: ConnectionRecord;
    collection?: CollectionRecord;
}

export interface QueryFormValues {
    name: string;
    description: string;
    connection_id: string;
    collection_id: string;
    sql_text: string;
    parameters: QueryParameter[];
}

export type SortDirection = 'asc' | 'desc';

export interface SortState {
    columnIndex: number;
    direction: SortDirection;
}
