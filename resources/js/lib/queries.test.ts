import { describe, expect, it } from 'vite-plus/test';

import {
    QUERY_ROUTES,
    buildTablePreviewSql,
    filterResultRows,
    formatCellValue,
    serializeResultsToCsv,
    sortResultRows,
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
});

