import type { QueryExecutionResult, QueryRecord } from '@/types/queries';

export type VisualizationType = 'table' | 'kpi' | 'bar' | 'line' | 'area' | 'pie';

export type CardColSpan = 4 | 6 | 8 | 12;

export interface CardVisualizationConfig {
    labelColumn?: string;
    valueColumn?: string;
    valuePrefix?: string;
    valueSuffix?: string;
}

export interface DashboardCardRecord {
    id: number;
    dashboard_id: number;
    query_id: number;
    title: string;
    visualization_type: VisualizationType;
    visualization_config: CardVisualizationConfig;
    position: number;
    col_span: CardColSpan;
    created_at: string;
    updated_at: string;
    query?: QueryRecord;
}

export interface DashboardRecord {
    id: number;
    user_id: number;
    name: string;
    description: string | null;
    created_at: string;
    updated_at: string;
    cards?: DashboardCardRecord[];
    cards_count?: number;
}

export interface BatchExecutionResponse {
    results: Record<string, QueryExecutionResult>;
    totalDurationMs: number;
}

export interface ChartDataPoint {
    label: string;
    value: number;
}

export interface KpiMetric {
    displayValue: string;
    label: string;
    numericValue: number | null;
}
