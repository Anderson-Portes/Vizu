import { describe, expect, it } from 'vite-plus/test';

import {
    QUERY_ROUTES,
    buildInitialParamValues,
    buildTablePreviewSql,
    extractSqlParameters,
    filterResultRows,
    formatCellValue,
    serializeResultsToCsv,
    sortResultRows,
    syncQueryParameters,
} from './queries';

describe('queries helpers', () => {
    it('builds query routes and preview SQL cleanly', () => {
        expect(QUERY_ROUTES.CREATE_FOR_CONNECTION(7)).toBe('/queries/create?connection_id=7');
        expect(QUERY_ROUTES.CREATE_FOR_TABLE(7, 'public.orders')).toBe(
            '/queries/create?connection_id=7&table=public.orders',
        );
        expect(QUERY_ROUTES.CONNECTION_SCHEMA(7)).toBe('/connections/7/schema');
        expect(QUERY_ROUTES.CONNECTION_SCHEMA(7, 'orders')).toBe('/connections/7/schema?table=orders');
        expect(buildTablePreviewSql('orders')).toBe('SELECT * FROM orders LIMIT 50;');
    });

    it('formats scalar and null cell values', () => {
        expect(formatCellValue(null)).toBe('NULL');
        expect(formatCellValue(true)).toBe('true');
        expect(formatCellValue(false)).toBe('false');
        expect(formatCellValue(42)).toBe('42');
        expect(formatCellValue('hello')).toBe('hello');
    });

    it('filters and sorts result rows', () => {
        const rows = [
            [10, 'Beta', null],
            [2, 'Alpha', 'active'],
            [30, 'Gamma', 'paused'],
        ];

        expect(filterResultRows(rows, 'alpha')).toEqual([[2, 'Alpha', 'active']]);
        expect(filterResultRows(rows, 'null')).toEqual([[10, 'Beta', null]]);
        expect(filterResultRows(rows, '   ')).toHaveLength(3);

        expect(sortResultRows(rows, 0, 'asc').map((row) => row[0])).toEqual([2, 10, 30]);
        expect(sortResultRows(rows, 1, 'desc').map((row) => row[1])).toEqual(['Gamma', 'Beta', 'Alpha']);
    });

    it('serializes query results to RFC-compliant CSV', () => {
        const csv = serializeResultsToCsv(
            [
                { name: 'id', type: 'INT' },
                { name: 'note, "raw"', type: 'TEXT' },
            ],
            [
                [1, 'hello, "world"'],
                [2, null],
            ],
        );

        expect(csv).toBe('id,"note, ""raw"""\r\n1,"hello, ""world"""\r\n2,');
    });

    it('extracts SQL parameters while ignoring comments and literals', () => {
        const sql = `
            SELECT * FROM orders
            WHERE status = {{status}}
            -- comment {{ignored_comment}}
            /* block {{ignored_block}} */
            AND note <> '{{ignored_string}}'
            [[AND total >= {{min_total}}]]
            AND owner = {{ status }}
        `;

        expect(extractSqlParameters(sql)).toEqual(['status', 'min_total']);
    });

    it('syncs detected SQL parameters preserving existing metadata', () => {
        const synced = syncQueryParameters('SELECT * FROM orders WHERE status = {{status}} AND d >= {{start_date}}', [
            { name: 'status', label: 'Order Status', type: 'text', defaultValue: 'paid' },
            { name: 'removed_param', label: 'Removed', type: 'number', defaultValue: '5' },
        ]);

        expect(synced).toEqual([
            { name: 'status', label: 'Order Status', type: 'text', defaultValue: 'paid' },
            { name: 'start_date', label: 'Start Date', type: 'text', defaultValue: '' },
        ]);

        expect(buildInitialParamValues(synced)).toEqual({
            status: 'paid',
            start_date: '',
        });
    });
});
