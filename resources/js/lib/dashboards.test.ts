import { describe, expect, it } from 'vite-plus/test';

import type { QueryExecutionResult } from '@/types/queries';

import {
    DASHBOARD_ROUTES,
    buildChartSeries,
    extractKpiMetric,
    getColSpanClass,
    getVisualizationMeta,
    toNumericValue,
} from './dashboards';

function sampleGroupedResult(): QueryExecutionResult {
    return {
        ok: true,
        columns: [
            { name: 'PREFERENCIAL', type: 'VARCHAR' },
            { name: 'QTD', type: 'BIGINT' },
        ],
        rows: [
            ['NÃO', '142'],
            ['SIM', '38'],
        ],
        rowCount: 2,
        durationMs: 12,
        truncated: false,
    };
}

describe('dashboards helpers', () => {
    it('builds dashboard routes and lookup metadata cleanly', () => {
        expect(DASHBOARD_ROUTES.SHOW(5)).toBe('/dashboards/5');
        expect(DASHBOARD_ROUTES.EXECUTE(5)).toBe('/dashboards/5/execute');
        expect(DASHBOARD_ROUTES.CARDS_UPDATE(5, 9)).toBe('/dashboards/5/cards/9');
        expect(getVisualizationMeta('bar').label).toBe('Bar Chart');
        expect(getColSpanClass(6)).toBe('lg:col-span-6');
    });

    it('coerces numbers and numeric strings accurately', () => {
        expect(toNumericValue(42)).toBe(42);
        expect(toNumericValue('199.5')).toBe(199.5);
        expect(toNumericValue('  ')).toBeNull();
        expect(toNumericValue('abc')).toBeNull();
        expect(toNumericValue(null)).toBeNull();
        expect(toNumericValue(true)).toBeNull();
    });

    it('infers label and value columns and respects overrides', () => {
        const series = buildChartSeries(sampleGroupedResult());
        expect(series).toEqual([
            { label: 'NÃO', value: 142 },
            { label: 'SIM', value: 38 },
        ]);

        const twoMetrics: QueryExecutionResult = {
            ok: true,
            columns: [
                { name: 'region', type: 'TEXT' },
                { name: 'orders', type: 'INT' },
                { name: 'revenue', type: 'INT' },
            ],
            rows: [
                ['latam', 10, 500],
                ['eu', 8, 420],
            ],
            rowCount: 2,
            durationMs: 5,
            truncated: false,
        };

        expect(
            buildChartSeries(twoMetrics, {
                labelColumn: 'region',
                valueColumn: 'revenue',
            }),
        ).toEqual([
            { label: 'latam', value: 500 },
            { label: 'eu', value: 420 },
        ]);
    });

    it('formats KPI metrics with prefix and suffix', () => {
        const kpi = extractKpiMetric(
            {
                ok: true,
                columns: [{ name: 'total_revenue', type: 'DECIMAL' }],
                rows: [['12500']],
                rowCount: 1,
                durationMs: 3,
                truncated: false,
            },
            { valuePrefix: 'R$ ', valueSuffix: ' total' },
        );

        expect(kpi).toEqual({
            displayValue: 'R$ 12,500 total',
            label: 'total_revenue',
            numericValue: 12500,
        });

        expect(
            extractKpiMetric({
                ok: true,
                columns: [],
                rows: [],
                rowCount: 0,
                durationMs: 1,
                truncated: false,
            }),
        ).toBeNull();
    });
});
