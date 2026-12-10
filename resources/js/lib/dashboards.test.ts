import { describe, expect, it } from 'vite-plus/test';

import type { QueryExecutionResult } from '@/types/queries';

import {
    CHART_COLORS,
    DASHBOARD_ROUTES,
    NO_FILTER_MAPPING,
    buildChartSeries,
    buildInitialFilterValues,
    buildMultiSeriesData,
    extractKpiMetric,
    getColSpanClass,
    getVisualizationMeta,
    resolveChartPalette,
    resolvePreviewParamValues,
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

    it('resolves dashboard filter values and widget filter mappings cleanly', () => {
        const filters = [
            { key: 'status', label: 'Status', type: 'text' as const, defaultValue: 'paid' },
            { key: 'region', label: 'Region', type: 'text' as const, defaultValue: 'latam' },
        ];

        expect(buildInitialFilterValues(filters)).toEqual({
            status: 'paid',
            region: 'latam',
        });

        const resolved = resolvePreviewParamValues(
            {
                parameters: [
                    { name: 'status', label: 'Status', type: 'text', defaultValue: 'open' },
                    { name: 'area', label: 'Area', type: 'text', defaultValue: 'all' },
                    { name: 'fixed', label: 'Fixed', type: 'number', defaultValue: '10' },
                ],
            },
            filters,
            { status: 'cancelled', region: 'eu' },
            { area: 'region', fixed: NO_FILTER_MAPPING },
        );

        expect(resolved).toEqual({
            status: 'cancelled',
            area: 'eu',
            fixed: '10',
        });
    });

    it('resolves custom chart hex palettes with theme fallback', () => {
        expect(resolveChartPalette()).toEqual(CHART_COLORS);
        expect(resolveChartPalette([])).toEqual(CHART_COLORS);
        expect(resolveChartPalette(['invalid', ' #2563EB ', '#10b981'])).toEqual(['#2563eb', '#10b981']);
    });

    it('builds multi-series data points cleanly across multiple numeric columns', () => {
        const multiResult: QueryExecutionResult = {
            ok: true,
            columns: [
                { name: 'month', type: 'TEXT' },
                { name: 'revenue', type: 'INT' },
                { name: 'cost', type: 'INT' },
            ],
            rows: [
                ['Jan', 100, 40],
                ['Feb', 150, 55],
            ],
            rowCount: 2,
            durationMs: 4,
            truncated: false,
        };

        const built = buildMultiSeriesData(multiResult, {
            labelColumn: 'month',
            valueColumns: ['revenue', 'cost'],
        });

        expect(built.series).toEqual([
            { dataKey: 's0', name: 'revenue' },
            { dataKey: 's1', name: 'cost' },
        ]);
        expect(built.data).toEqual([
            { label: 'Jan', s0: 100, s1: 40 },
            { label: 'Feb', s0: 150, s1: 55 },
        ]);
    });
});
