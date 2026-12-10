import { readCsrfCookieToken } from '@/lib/connections';
import type { SchemaOverview } from '@/types/connections';
import type {
    ParameterType,
    QueryCellValue,
    QueryExecutionResult,
    QueryParameter,
    ResultColumn,
    SortDirection,
} from '@/types/queries';

export const DEFAULT_RESULTS_PAGE_SIZE = 25;

export const PARAMETER_TYPE_OPTIONS: ReadonlyArray<{ value: ParameterType; label: string }> = [
    { value: 'text', label: 'Text' },
    { value: 'number', label: 'Number' },
    { value: 'date', label: 'Date' },
    { value: 'boolean', label: 'Boolean' },
];

const VALID_PARAM_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

export const QUERY_ROUTES = {
    INDEX: '/queries',
    CREATE: '/queries/create',
    STORE: '/queries',
    RUN: '/queries/run',
    SHOW: (id: number) => `/queries/${id}`,
    EDIT: (id: number) => `/queries/${id}/edit`,
    UPDATE: (id: number) => `/queries/${id}`,
    FAVORITE: (id: number) => `/queries/${id}/favorite`,
    DESTROY: (id: number) => `/queries/${id}`,
    CREATE_WITH_SQL: (connectionId: number, sql: string) =>
        `/queries/create?connection_id=${connectionId}&sql=${encodeURIComponent(sql)}`,
    CREATE_FOR_CONNECTION: (connectionId: number) => `/queries/create?connection_id=${connectionId}`,
    CREATE_FOR_TABLE: (connectionId: number, table: string) =>
        `/queries/create?connection_id=${connectionId}&table=${encodeURIComponent(table)}`,
    CONNECTION_SCHEMA: (connectionId: number, table?: string) => {
        if (!table) {
            return `/connections/${connectionId}/schema`;
        }

        return `/connections/${connectionId}/schema?table=${encodeURIComponent(table)}`;
    },
} as const;

export interface RunQueryPayload {
    connection_id: number;
    sql_text: string;
    query_id?: number;
    parameters?: QueryParameter[];
    param_values?: Record<string, string>;
}

function skipCommentOrQuoted(sql: string, start: number): { nextIndex: number; skipped: boolean } {
    const ch = sql[start];
    if (ch === '-' && sql[start + 1] === '-') {
        const newlineIdx = sql.indexOf('\n', start + 2);

        return { nextIndex: newlineIdx < 0 ? sql.length : newlineIdx, skipped: true };
    }

    if (ch === '/' && sql[start + 1] === '*') {
        const endComment = sql.indexOf('*/', start + 2);

        return { nextIndex: endComment < 0 ? sql.length : endComment + 2, skipped: true };
    }

    if (ch === "'" || ch === '"' || ch === '`') {
        let i = start + 1;
        while (i < sql.length) {
            if (sql[i] === ch) {
                if (sql[i + 1] === ch) {
                    i += 2;
                    continue;
                }

                return { nextIndex: i + 1, skipped: true };
            }
            i += 1;
        }

        return { nextIndex: sql.length, skipped: true };
    }

    return { nextIndex: start, skipped: false };
}

export function extractSqlParameters(sql: string): string[] {
    const seen = new Set<string>();
    const ordered: string[] = [];

    let i = 0;
    while (i < sql.length) {
        const { nextIndex, skipped } = skipCommentOrQuoted(sql, i);
        if (skipped) {
            i = nextIndex;
            continue;
        }

        if (sql[i] === '{' && sql[i + 1] === '{') {
            const closeIdx = sql.indexOf('}}', i + 2);
            if (closeIdx > i + 2) {
                const candidate = sql.slice(i + 2, closeIdx).trim();
                if (VALID_PARAM_NAME_REGEX.test(candidate)) {
                    if (!seen.has(candidate)) {
                        seen.add(candidate);
                        ordered.push(candidate);
                    }
                    i = closeIdx + 2;
                    continue;
                }
            }
        }

        i += 1;
    }

    return ordered;
}

export function formatDefaultParamLabel(name: string): string {
    return name
        .split('_')
        .filter(Boolean)
        .map((part) => part[0].toUpperCase() + part.slice(1))
        .join(' ');
}

export function syncQueryParameters(sql: string, existing: QueryParameter[]): QueryParameter[] {
    const existingByName = new Map(existing.map((item) => [item.name, item]));
    const names = extractSqlParameters(sql);

    return names.map((name) => {
        const saved = existingByName.get(name);
        if (saved) {
            return saved;
        }

        return {
            name,
            label: formatDefaultParamLabel(name),
            type: 'text',
            defaultValue: '',
        };
    });
}

export function buildInitialParamValues(params: QueryParameter[] | null | undefined): Record<string, string> {
    const values: Record<string, string> = {};
    if (!params) {
        return values;
    }

    for (const param of params) {
        values[param.name] = param.defaultValue ?? '';
    }

    return values;
}

export function buildTablePreviewSql(tableName: string): string {
    return `SELECT * FROM ${tableName} LIMIT 50;`;
}

export function formatCellValue(value: QueryCellValue): string {
    if (value === null) {
        return 'NULL';
    }

    if (typeof value === 'boolean') {
        return value ? 'true' : 'false';
    }

    return String(value);
}

export function filterResultRows(rows: QueryCellValue[][], searchTerm: string): QueryCellValue[][] {
    const normalized = searchTerm.trim().toLowerCase();
    if (!normalized) {
        return rows;
    }

    return rows.filter((row) =>
        row.some((cell) => {
            if (cell === null) {
                return 'null'.includes(normalized);
            }

            return String(cell).toLowerCase().includes(normalized);
        }),
    );
}

export function compareCellValues(a: QueryCellValue, b: QueryCellValue): number {
    if (a === null && b === null) {
        return 0;
    }
    if (a === null) {
        return 1;
    }
    if (b === null) {
        return -1;
    }

    if (typeof a === 'number' && typeof b === 'number') {
        return a - b;
    }

    if (typeof a === 'boolean' && typeof b === 'boolean') {
        return Number(a) - Number(b);
    }

    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

export function sortResultRows(
    rows: QueryCellValue[][],
    columnIndex: number,
    direction: SortDirection,
): QueryCellValue[][] {
    const factor = direction === 'asc' ? 1 : -1;

    return [...rows].sort((rowA, rowB) => {
        const cellA = rowA[columnIndex] ?? null;
        const cellB = rowB[columnIndex] ?? null;

        return compareCellValues(cellA, cellB) * factor;
    });
}

function escapeCsvField(raw: string): string {
    if (/[",\r\n]/.test(raw)) {
        return `"${raw.replaceAll('"', '""')}"`;
    }

    return raw;
}

export function serializeResultsToCsv(columns: ResultColumn[], rows: QueryCellValue[][]): string {
    const headerLine = columns.map((col) => escapeCsvField(col.name)).join(',');
    const bodyLines = rows.map((row) =>
        row
            .map((cell) => {
                if (cell === null) {
                    return '';
                }

                return escapeCsvField(String(cell));
            })
            .join(','),
    );

    return [headerLine, ...bodyLines].join('\r\n');
}

export function downloadCsvFile(filename: string, columns: ResultColumn[], rows: QueryCellValue[][]): void {
    const csv = serializeResultsToCsv(columns, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

async function parseErrorMessage(response: Response): Promise<string> {
    const fallbackError = `Request failed (HTTP ${response.status})`;
    try {
        const body = (await response.json()) as {
            message?: string;
            errors?: Record<string, string>;
        };
        const firstFieldError = body.errors ? Object.values(body.errors)[0] : undefined;

        return firstFieldError || body.message || fallbackError;
    } catch {
        return fallbackError;
    }
}

export async function runSqlQuery(payload: RunQueryPayload): Promise<QueryExecutionResult> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
    };

    const csrfToken = readCsrfCookieToken();
    if (csrfToken) {
        headers['X-XSRF-TOKEN'] = csrfToken;
    }

    const response = await fetch(QUERY_ROUTES.RUN, {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        return {
            ok: false,
            columns: [],
            rows: [],
            rowCount: 0,
            durationMs: 0,
            truncated: false,
            error: await parseErrorMessage(response),
        };
    }

    return (await response.json()) as QueryExecutionResult;
}

export async function fetchConnectionSchema(connectionId: number, table?: string): Promise<SchemaOverview> {
    const response = await fetch(QUERY_ROUTES.CONNECTION_SCHEMA(connectionId, table), {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
        },
    });

    if (!response.ok) {
        return {
            tables: [],
            views: [],
            error: await parseErrorMessage(response),
        };
    }

    return (await response.json()) as SchemaOverview;
}
