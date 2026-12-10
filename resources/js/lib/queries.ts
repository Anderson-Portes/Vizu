import { readCsrfCookieToken } from '@/lib/connections';
import type { SchemaOverview } from '@/types/connections';
import type { QueryCellValue, QueryExecutionResult, ResultColumn, SortDirection } from '@/types/queries';

export const DEFAULT_RESULTS_PAGE_SIZE = 25;

export const QUERY_ROUTES = {
    INDEX: '/queries',
    CREATE: '/queries/create',
    STORE: '/queries',
    RUN: '/queries/run',
    SHOW: (id: number) => `/queries/${id}`,
    EDIT: (id: number) => `/queries/${id}/edit`,
    UPDATE: (id: number) => `/queries/${id}`,
    DESTROY: (id: number) => `/queries/${id}`,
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

