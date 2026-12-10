export type AggregationFn = 'COUNT' | 'SUM' | 'AVG' | 'MIN' | 'MAX';

export type FilterOperator = '=' | '!=' | '>' | '>=' | '<' | '<=' | 'LIKE' | 'IS NULL' | 'IS NOT NULL';

export interface VisualMetric {
    fn: AggregationFn;
    column: string;
    alias: string;
}

export interface VisualFilter {
    column: string;
    operator: FilterOperator;
    value: string;
}

export interface VisualQuerySpec {
    table: string;
    dimensions: string[];
    metrics: VisualMetric[];
    filters: VisualFilter[];
    orderByColumn: string;
    orderDirection: 'ASC' | 'DESC';
    limit: number;
}

export const AGGREGATION_OPTIONS: ReadonlyArray<{ value: AggregationFn; label: string }> = [
    { value: 'COUNT', label: 'COUNT' },
    { value: 'SUM', label: 'SUM' },
    { value: 'AVG', label: 'AVG' },
    { value: 'MIN', label: 'MIN' },
    { value: 'MAX', label: 'MAX' },
];

export const FILTER_OPERATOR_OPTIONS: ReadonlyArray<{ value: FilterOperator; label: string; requiresValue: boolean }> =
    [
        { value: '=', label: 'equals (=)', requiresValue: true },
        { value: '!=', label: 'not equals (!=)', requiresValue: true },
        { value: '>', label: 'greater than (>)', requiresValue: true },
        { value: '>=', label: 'at least (>=)', requiresValue: true },
        { value: '<', label: 'less than (<)', requiresValue: true },
        { value: '<=', label: 'at most (<=)', requiresValue: true },
        { value: 'LIKE', label: 'contains (LIKE)', requiresValue: true },
        { value: 'IS NULL', label: 'is null', requiresValue: false },
        { value: 'IS NOT NULL', label: 'is not null', requiresValue: false },
    ];

const SAFE_IDENTIFIER_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;
const SAFE_TABLE_REGEX = /^[A-Za-z_][A-Za-z0-9_.$]*$/;
const NUMERIC_LITERAL_REGEX = /^-?\d+(?:\.\d+)?$/;

export function sanitizeAlias(raw: string, fallback: string): string {
    const cleaned = raw.trim().replaceAll(/[^A-Za-z0-9_]/g, '_');
    if (!cleaned || !SAFE_IDENTIFIER_REGEX.test(cleaned)) {
        return fallback;
    }

    return cleaned;
}

function formatFilterLiteral(operator: FilterOperator, rawValue: string): string {
    const trimmed = rawValue.trim();
    if (operator === 'LIKE') {
        const pattern = trimmed.includes('%') ? trimmed : `%${trimmed}%`;

        return `'${pattern.replaceAll("'", "''")}'`;
    }

    if (NUMERIC_LITERAL_REGEX.test(trimmed)) {
        return trimmed;
    }

    return `'${trimmed.replaceAll("'", "''")}'`;
}

function buildWhereClauses(filters: VisualFilter[]): string[] {
    const clauses: string[] = [];

    for (const filter of filters) {
        if (!filter.column.trim() || !SAFE_IDENTIFIER_REGEX.test(filter.column.trim())) {
            continue;
        }
        const col = filter.column.trim();

        if (filter.operator === 'IS NULL' || filter.operator === 'IS NOT NULL') {
            clauses.push(`${col} ${filter.operator}`);
            continue;
        }

        if (!filter.value.trim()) {
            continue;
        }

        clauses.push(`${col} ${filter.operator} ${formatFilterLiteral(filter.operator, filter.value)}`);
    }

    return clauses;
}

export function generateSqlFromVisualSpec(spec: VisualQuerySpec): string {
    const table = spec.table.trim();
    if (!table || !SAFE_TABLE_REGEX.test(table)) {
        return '';
    }

    const validDimensions = spec.dimensions.filter((col) => SAFE_IDENTIFIER_REGEX.test(col));
    const metricExprs: string[] = [];
    const availableOrderTargets = new Set<string>(validDimensions);

    spec.metrics.forEach((metric, idx) => {
        const colArg = metric.column.trim() || '*';
        if (colArg !== '*' && !SAFE_IDENTIFIER_REGEX.test(colArg)) {
            return;
        }
        if (metric.fn !== 'COUNT' && colArg === '*') {
            return;
        }

        const defaultAlias = `${metric.fn.toLowerCase()}_${idx + 1}`;
        const alias = sanitizeAlias(metric.alias, defaultAlias);
        metricExprs.push(`${metric.fn}(${colArg}) AS ${alias}`);
        availableOrderTargets.add(alias);
    });

    const selectParts = [...validDimensions, ...metricExprs];
    const selectClause = selectParts.length > 0 ? selectParts.join(', ') : '*';

    const lines: string[] = [`SELECT ${selectClause}`, `FROM ${table}`];

    const whereClauses = buildWhereClauses(spec.filters);
    if (whereClauses.length > 0) {
        lines.push(`WHERE ${whereClauses.join(' AND ')}`);
    }

    if (metricExprs.length > 0 && validDimensions.length > 0) {
        lines.push(`GROUP BY ${validDimensions.join(', ')}`);
    }

    const orderCol = spec.orderByColumn.trim();
    if (
        orderCol &&
        (selectParts.length === 0 ? SAFE_IDENTIFIER_REGEX.test(orderCol) : availableOrderTargets.has(orderCol))
    ) {
        const dir = spec.orderDirection === 'DESC' ? 'DESC' : 'ASC';
        lines.push(`ORDER BY ${orderCol} ${dir}`);
    }

    const boundedLimit = Math.min(Math.max(Math.trunc(spec.limit || 100), 1), 500);
    lines.push(`LIMIT ${boundedLimit};`);

    return lines.join('\n');
}
