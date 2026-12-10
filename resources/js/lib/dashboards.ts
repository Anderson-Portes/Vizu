import { readCsrfCookieToken } from '@/lib/connections';
import { formatCellValue } from '@/lib/queries';
import type {
    BatchExecutionResponse,
    CardColSpan,
    CardVisualizationConfig,
    ChartDataPoint,
    DashboardFilter,
    KpiMetric,
    MultiSeriesDescriptor,
    MultiSeriesResult,
    ScheduleFrequency,
    VisualizationType,
} from '@/types/dashboards';
import type { QueryCellValue, QueryExecutionResult, QueryRecord } from '@/types/queries';

export const NO_FILTER_MAPPING = '__none__';
export const AUTO_FILTER_MAPPING = '__auto__';
export const MAX_CHART_COLORS = 12;
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export const CHART_COLORS = [
    'var(--chart-1)',
    'var(--chart-2)',
    'var(--chart-3)',
    'var(--chart-4)',
    'var(--chart-5)',
] as const;

export const DEFAULT_CUSTOM_COLORS: readonly string[] = ['#2563eb', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

export interface ChartColorPreset {
    id: string;
    label: string;
    colors: readonly string[];
}

export const CHART_COLOR_PRESETS: readonly ChartColorPreset[] = [
    { id: 'theme', label: 'Theme Default', colors: [] },
    { id: 'ocean', label: 'Ocean', colors: ['#2563eb', '#0284c7', '#06b6d4', '#14b8a6', '#6366f1'] },
    { id: 'emerald', label: 'Emerald', colors: ['#059669', '#10b981', '#84cc16', '#0d9488', '#22c55e'] },
    { id: 'sunset', label: 'Sunset', colors: ['#e11d48', '#f97316', '#f59e0b', '#ec4899', '#eab308'] },
    { id: 'violet', label: 'Violet', colors: ['#7c3aed', '#8b5cf6', '#a855f7', '#ec4899', '#6366f1'] },
];

export function sanitizeHexColors(customColors?: readonly string[]): string[] {
    if (!customColors || customColors.length === 0) {
        return [];
    }

    return customColors.map((color) => color.trim().toLowerCase()).filter((color) => HEX_COLOR_PATTERN.test(color));
}

export function resolveChartPalette(customColors?: readonly string[]): readonly string[] {
    const valid = sanitizeHexColors(customColors);
    if (valid.length > 0) {
        return valid;
    }

    return CHART_COLORS;
}

export const DASHBOARD_ROUTES = {
    INDEX: '/dashboards',
    CREATE: '/dashboards/create',
    STORE: '/dashboards',
    SHOW: (id: number) => `/dashboards/${id}`,
    EDIT: (id: number) => `/dashboards/${id}/edit`,
    UPDATE: (id: number) => `/dashboards/${id}`,
    FAVORITE: (id: number) => `/dashboards/${id}/favorite`,
    DESTROY: (id: number) => `/dashboards/${id}`,
    FILTERS_UPDATE: (id: number) => `/dashboards/${id}/filters`,
    EXECUTE: (id: number) => `/dashboards/${id}/execute`,
    SHARE: (id: number) => `/dashboards/${id}/share`,
    SETTINGS: (id: number) => `/dashboards/${id}/settings`,
    SCHEDULES_STORE: (id: number) => `/dashboards/${id}/schedules`,
    SCHEDULES_DESTROY: (id: number, scheduleId: number) => `/dashboards/${id}/schedules/${scheduleId}`,
    SCHEDULES_RUN: (id: number, scheduleId: number) => `/dashboards/${id}/schedules/${scheduleId}/run`,
    PUBLIC_SHOW: (token: string) => `/share/${token}`,
    PUBLIC_EXECUTE: (token: string) => `/share/${token}/execute`,
    CARDS_STORE: (dashboardId: number) => `/dashboards/${dashboardId}/cards`,
    CARDS_UPDATE: (dashboardId: number, cardId: number) => `/dashboards/${dashboardId}/cards/${cardId}`,
    CARDS_DESTROY: (dashboardId: number, cardId: number) => `/dashboards/${dashboardId}/cards/${cardId}`,
} as const;

export const CACHE_TTL_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
    { value: 0, label: 'Disabled (live query)' },
    { value: 30, label: '30 seconds' },
    { value: 60, label: '1 minute' },
    { value: 300, label: '5 minutes' },
    { value: 900, label: '15 minutes' },
];

export const AUTO_REFRESH_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
    { value: 0, label: 'Off' },
    { value: 30, label: '30s' },
    { value: 60, label: '1m' },
    { value: 300, label: '5m' },
];

export const SCHEDULE_FREQUENCY_OPTIONS: ReadonlyArray<{ value: ScheduleFrequency; label: string }> = [
    { value: 'hourly', label: 'Hourly' },
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
];

export const WEEKDAY_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
    { value: 0, label: 'Sunday' },
    { value: 1, label: 'Monday' },
    { value: 2, label: 'Tuesday' },
    { value: 3, label: 'Wednesday' },
    { value: 4, label: 'Thursday' },
    { value: 5, label: 'Friday' },
    { value: 6, label: 'Saturday' },
];

export interface VisualizationMeta {
    value: VisualizationType;
    label: string;
    description: string;
}

export const VISUALIZATION_META_MAP: Record<VisualizationType, VisualizationMeta> = {
    kpi: {
        value: 'kpi',
        label: 'KPI Metric',
        description: 'Single headline number or aggregate metric',
    },
    bar: {
        value: 'bar',
        label: 'Bar Chart',
        description: 'Compare values across categories or groups',
    },
    line: {
        value: 'line',
        label: 'Line Chart',
        description: 'Show trends over ordered steps or time',
    },
    area: {
        value: 'area',
        label: 'Area Chart',
        description: 'Highlight cumulative volume over time',
    },
    pie: {
        value: 'pie',
        label: 'Pie Chart',
        description: 'Proportional breakdown across categories',
    },
    table: {
        value: 'table',
        label: 'Table',
        description: 'Structured rows and columns preview',
    },
};

export const VISUALIZATION_OPTIONS: VisualizationMeta[] = [
    VISUALIZATION_META_MAP.kpi,
    VISUALIZATION_META_MAP.bar,
    VISUALIZATION_META_MAP.line,
    VISUALIZATION_META_MAP.area,
    VISUALIZATION_META_MAP.pie,
    VISUALIZATION_META_MAP.table,
];

export const COL_SPAN_OPTIONS: ReadonlyArray<{ value: CardColSpan; label: string }> = [
    { value: 4, label: 'Narrow (1/3 width)' },
    { value: 6, label: 'Half width (1/2)' },
    { value: 8, label: 'Wide (2/3 width)' },
    { value: 12, label: 'Full width (12 cols)' },
];

export const COL_SPAN_CLASS_MAP: Record<CardColSpan, string> = {
    4: 'lg:col-span-4',
    6: 'lg:col-span-6',
    8: 'lg:col-span-8',
    12: 'lg:col-span-12',
};

export function getVisualizationMeta(type: VisualizationType): VisualizationMeta {
    return VISUALIZATION_META_MAP[type] ?? VISUALIZATION_META_MAP.table;
}

export function getColSpanClass(span: CardColSpan): string {
    return COL_SPAN_CLASS_MAP[span] ?? COL_SPAN_CLASS_MAP[6];
}

export function toNumericValue(cell: QueryCellValue): number | null {
    if (typeof cell === 'number') {
        return Number.isFinite(cell) ? cell : null;
    }

    if (typeof cell === 'string') {
        const trimmed = cell.trim();
        if (!trimmed) {
            return null;
        }

        const parsed = Number(trimmed);
        return Number.isFinite(parsed) ? parsed : null;
    }

    return null;
}

export function resolveChartColumns(
    result: QueryExecutionResult,
    config?: CardVisualizationConfig,
): { labelIndex: number; valueIndex: number } | null {
    if (result.columns.length === 0 || result.rows.length === 0) {
        return null;
    }

    const findColumnIndex = (columnName: string | undefined): number => {
        if (!columnName) {
            return -1;
        }
        const normalized = columnName.trim().toLowerCase();

        return result.columns.findIndex((col) => col.name.toLowerCase() === normalized);
    };

    let valueIndex = findColumnIndex(config?.valueColumn);
    if (valueIndex < 0) {
        const firstRow = result.rows[0];
        valueIndex = result.columns.findIndex((_, idx) => toNumericValue(firstRow[idx] ?? null) !== null);
        if (valueIndex < 0) {
            return null;
        }
    }

    let labelIndex = findColumnIndex(config?.labelColumn);
    if (labelIndex < 0) {
        labelIndex = result.columns.findIndex((_, idx) => idx !== valueIndex);
        if (labelIndex < 0) {
            labelIndex = valueIndex;
        }
    }

    return { labelIndex, valueIndex };
}

export function buildMultiSeriesData(
    result: QueryExecutionResult,
    config?: CardVisualizationConfig,
): MultiSeriesResult {
    if (result.columns.length === 0 || result.rows.length === 0) {
        return { series: [], data: [] };
    }

    const firstRow = result.rows[0];
    const requestedCols = (config?.valueColumns ?? []).map((name) => name.trim()).filter(Boolean);

    const seriesIndices: number[] = [];
    if (requestedCols.length > 0) {
        for (const colName of requestedCols) {
            const idx = result.columns.findIndex((c) => c.name.toLowerCase() === colName.toLowerCase());
            if (idx >= 0 && !seriesIndices.includes(idx)) {
                seriesIndices.push(idx);
            }
        }
    }

    if (seriesIndices.length === 0) {
        const single = resolveChartColumns(result, config);
        if (!single) {
            return { series: [], data: [] };
        }
        seriesIndices.push(single.valueIndex);
    }

    let labelIndex = -1;
    if (config?.labelColumn) {
        const target = config.labelColumn.trim().toLowerCase();
        labelIndex = result.columns.findIndex((c) => c.name.toLowerCase() === target);
    }
    if (labelIndex < 0) {
        labelIndex = result.columns.findIndex((_, idx) => !seriesIndices.includes(idx));
    }
    if (labelIndex < 0) {
        labelIndex = 0;
    }

    // Also include single value fallback when only 1 column is chosen
    if (seriesIndices.length === 1 && firstRow.length === 0) {
        return { series: [], data: [] };
    }

    const series: MultiSeriesDescriptor[] = seriesIndices.map((colIdx, sIdx) => ({
        dataKey: `s${sIdx}`,
        name: result.columns[colIdx]?.name ?? `series_${sIdx + 1}`,
    }));

    const data = result.rows.map((row) => {
        const rawLabel = row[labelIndex] ?? null;
        const point: Record<string, string | number> = {
            label: rawLabel === null ? 'NULL' : formatCellValue(rawLabel),
        };
        seriesIndices.forEach((colIdx, sIdx) => {
            point[`s${sIdx}`] = toNumericValue(row[colIdx] ?? null) ?? 0;
        });

        return point;
    });

    return { series, data };
}

export function buildChartSeries(result: QueryExecutionResult, config?: CardVisualizationConfig): ChartDataPoint[] {
    const resolved = resolveChartColumns(result, config);
    if (!resolved) {
        return [];
    }

    const { labelIndex, valueIndex } = resolved;

    return result.rows.map((row) => {
        const rawLabel = row[labelIndex] ?? null;
        const label = rawLabel === null ? 'NULL' : formatCellValue(rawLabel);
        const value = toNumericValue(row[valueIndex] ?? null) ?? 0;

        return { label, value };
    });
}

export function extractKpiMetric(result: QueryExecutionResult, config?: CardVisualizationConfig): KpiMetric | null {
    if (result.columns.length === 0 || result.rows.length === 0) {
        return null;
    }

    const firstRow = result.rows[0];
    let targetIndex = -1;
    if (config?.valueColumn) {
        const targetName = config.valueColumn.trim().toLowerCase();
        targetIndex = result.columns.findIndex((col) => col.name.toLowerCase() === targetName);
    }

    if (targetIndex < 0) {
        targetIndex = result.columns.findIndex((_, idx) => toNumericValue(firstRow[idx] ?? null) !== null);
    }

    if (targetIndex < 0) {
        targetIndex = 0;
    }

    const column = result.columns[targetIndex];
    const cell = firstRow[targetIndex] ?? null;
    const numeric = toNumericValue(cell);
    const formattedNumber = numeric !== null ? numeric.toLocaleString('en-US') : formatCellValue(cell);
    const prefix = config?.valuePrefix ?? '';
    const suffix = config?.valueSuffix ?? '';

    return {
        displayValue: `${prefix}${formattedNumber}${suffix}`,
        label: column.name,
        numericValue: numeric,
    };
}

export function buildInitialFilterValues(filters: DashboardFilter[] | null | undefined): Record<string, string> {
    const values: Record<string, string> = {};
    if (!filters) {
        return values;
    }

    for (const item of filters) {
        values[item.key] = item.defaultValue ?? '';
    }

    return values;
}

export function resolvePreviewParamValues(
    query: Pick<QueryRecord, 'parameters'> | null | undefined,
    dashboardFilters: DashboardFilter[],
    activeFilterValues: Record<string, string>,
    mappings: Record<string, string>,
): Record<string, string> {
    const resolved: Record<string, string> = {};
    const params = query?.parameters ?? [];
    const filterByKey = new Map(dashboardFilters.map((item) => [item.key, item]));

    for (const param of params) {
        const mapped = mappings[param.name]?.trim() ?? '';
        if (mapped === NO_FILTER_MAPPING) {
            resolved[param.name] = param.defaultValue ?? '';
            continue;
        }

        const targetKey = mapped || param.name;
        const matchingFilter = filterByKey.get(targetKey);
        if (Object.hasOwn(activeFilterValues, targetKey)) {
            resolved[param.name] = activeFilterValues[targetKey] ?? '';
            continue;
        }

        if (matchingFilter) {
            resolved[param.name] = matchingFilter.defaultValue ?? '';
            continue;
        }

        resolved[param.name] = param.defaultValue ?? '';
    }

    return resolved;
}

async function postExecuteUrl(
    url: string,
    filters: Record<string, string>,
    refresh: boolean,
): Promise<BatchExecutionResponse> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
    };

    const csrfToken = readCsrfCookieToken();
    if (csrfToken) {
        headers['X-XSRF-TOKEN'] = csrfToken;
    }

    const response = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({ filters, refresh }),
    });

    if (!response.ok) {
        throw new Error(`Dashboard execution failed (HTTP ${response.status})`);
    }

    return (await response.json()) as BatchExecutionResponse;
}

export async function executeDashboard(
    dashboardId: number,
    filters: Record<string, string> = {},
    refresh = false,
): Promise<BatchExecutionResponse> {
    return postExecuteUrl(DASHBOARD_ROUTES.EXECUTE(dashboardId), filters, refresh);
}

export async function executePublicDashboard(
    shareToken: string,
    filters: Record<string, string> = {},
    refresh = false,
): Promise<BatchExecutionResponse> {
    return postExecuteUrl(DASHBOARD_ROUTES.PUBLIC_EXECUTE(shareToken), filters, refresh);
}
