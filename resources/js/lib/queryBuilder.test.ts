import { describe, expect, it } from 'vite-plus/test';

import { generateSqlFromVisualSpec } from './queryBuilder';

describe('queryBuilder helpers', () => {
    it('builds a simple table preview query when no dimensions or metrics are chosen', () => {
        const sql = generateSqlFromVisualSpec({
            table: 'orders',
            dimensions: [],
            metrics: [],
            filters: [],
            orderByColumn: '',
            orderDirection: 'ASC',
            limit: 50,
        });

        expect(sql).toBe('SELECT *\nFROM orders\nLIMIT 50;');
    });

    it('builds grouped SQL with aggregations, typed filters, sorting, and limits', () => {
        const sql = generateSqlFromVisualSpec({
            table: 'public.sales',
            dimensions: ['region'],
            metrics: [
                { fn: 'COUNT', column: '*', alias: 'total_orders' },
                { fn: 'SUM', column: 'amount', alias: 'revenue' },
            ],
            filters: [
                { column: 'status', operator: '=', value: "paid's" },
                { column: 'amount', operator: '>=', value: '100' },
                { column: 'notes', operator: 'LIKE', value: 'vip' },
                { column: 'deleted_at', operator: 'IS NULL', value: '' },
            ],
            orderByColumn: 'revenue',
            orderDirection: 'DESC',
            limit: 25,
        });

        expect(sql).toBe(
            [
                'SELECT region, COUNT(*) AS total_orders, SUM(amount) AS revenue',
                'FROM public.sales',
                "WHERE status = 'paid''s' AND amount >= 100 AND notes LIKE '%vip%' AND deleted_at IS NULL",
                'GROUP BY region',
                'ORDER BY revenue DESC',
                'LIMIT 25;',
            ].join('\n'),
        );
    });
});

