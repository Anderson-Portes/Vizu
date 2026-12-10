import type { ReactNode } from 'react';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CHART_COLORS, buildChartSeries, extractKpiMetric } from '@/lib/dashboards';
import { formatCellValue } from '@/lib/queries';
import type { CardVisualizationConfig, VisualizationType } from '@/types/dashboards';
import type { QueryExecutionResult } from '@/types/queries';

interface ChartRendererProps {
    visualizationType: VisualizationType;
    config?: CardVisualizationConfig;
    result: QueryExecutionResult;
}

interface RendererContext {
    result: QueryExecutionResult;
    config?: CardVisualizationConfig;
}

const TOOLTIP_CONTENT_STYLE = {
    backgroundColor: 'var(--popover)',
    borderColor: 'var(--border)',
    borderRadius: 'var(--radius-md)',
    color: 'var(--popover-foreground)',
    fontSize: '12px',
};

const COMPACT_TABLE_LIMIT = 15;

function renderEmptyChartState(message: string) {
    return (
        <div className="flex h-64 items-center justify-center rounded-md border border-dashed text-center text-sm text-muted-foreground">
            {message}
        </div>
    );
}

function renderKpi({ result, config }: RendererContext) {
    const metric = extractKpiMetric(result, config);
    if (!metric) {
        return renderEmptyChartState('Query returned no rows for KPI display.');
    }

    return (
        <div className="flex h-64 flex-col items-center justify-center space-y-2 rounded-lg bg-muted/30 p-6 text-center">
            <span className="text-xs font-medium tracking-wider text-muted-foreground uppercase">{metric.label}</span>
            <div className="text-4xl font-bold tracking-tight sm:text-5xl">{metric.displayValue}</div>
            <span className="text-xs text-muted-foreground">
                From {result.rowCount} {result.rowCount === 1 ? 'row' : 'rows'} · {result.durationMs} ms
            </span>
        </div>
    );
}

function renderBar({ result, config }: RendererContext) {
    const data = buildChartSeries(result, config);
    if (data.length === 0) {
        return renderEmptyChartState('No numeric column found to plot bar chart.');
    }

    return (
        <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} fill={CHART_COLORS[0]}>
                        {data.map((_, idx) => (
                            <Cell key={`bar-cell-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}

function renderLine({ result, config }: RendererContext) {
    const data = buildChartSeries(result, config);
    if (data.length === 0) {
        return renderEmptyChartState('No numeric column found to plot line chart.');
    }

    return (
        <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} />
                    <Line
                        type="monotone"
                        dataKey="value"
                        stroke={CHART_COLORS[0]}
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: CHART_COLORS[0] }}
                        activeDot={{ r: 5 }}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}

function renderArea({ result, config }: RendererContext) {
    const data = buildChartSeries(result, config);
    if (data.length === 0) {
        return renderEmptyChartState('No numeric column found to plot area chart.');
    }

    return (
        <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} />
                    <Area
                        type="monotone"
                        dataKey="value"
                        stroke={CHART_COLORS[1]}
                        strokeWidth={2}
                        fill={CHART_COLORS[1]}
                        fillOpacity={0.22}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}

function renderPie({ result, config }: RendererContext) {
    const data = buildChartSeries(result, config);
    if (data.length === 0) {
        return renderEmptyChartState('No numeric column found to plot pie chart.');
    }

    return (
        <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Tooltip contentStyle={TOOLTIP_CONTENT_STYLE} />
                    <Pie
                        data={data}
                        dataKey="value"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={82}
                        paddingAngle={2}
                    >
                        {data.map((_, idx) => (
                            <Cell key={`pie-cell-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                    </Pie>
                </PieChart>
            </ResponsiveContainer>
        </div>
    );
}

function renderTable({ result }: RendererContext) {
    if (result.columns.length === 0 || result.rows.length === 0) {
        return renderEmptyChartState('Query returned 0 rows.');
    }

    const previewRows = result.rows.slice(0, COMPACT_TABLE_LIMIT);

    return (
        <div className="space-y-2">
            <div className="max-h-64 overflow-auto rounded-md border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            {result.columns.map((col, idx) => (
                                <TableHead key={`${col.name}-${idx}`} className="font-mono text-xs whitespace-nowrap">
                                    {col.name}
                                </TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {previewRows.map((row, rowIdx) => (
                            <TableRow key={rowIdx}>
                                {result.columns.map((col, colIdx) => {
                                    const cell = row[colIdx] ?? null;

                                    return (
                                        <TableCell
                                            key={`${rowIdx}-${col.name}-${colIdx}`}
                                            className="max-w-xs truncate font-mono text-xs"
                                        >
                                            {cell === null ? (
                                                <Badge variant="outline" className="font-mono text-[10px]">
                                                    NULL
                                                </Badge>
                                            ) : (
                                                formatCellValue(cell)
                                            )}
                                        </TableCell>
                                    );
                                })}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
            {result.rows.length > COMPACT_TABLE_LIMIT && (
                <p className="text-right text-[11px] text-muted-foreground">
                    Showing first {COMPACT_TABLE_LIMIT} of {result.rowCount} rows
                </p>
            )}
        </div>
    );
}

const RENDERER_MAP: Record<VisualizationType, (ctx: RendererContext) => ReactNode> = {
    kpi: renderKpi,
    bar: renderBar,
    line: renderLine,
    area: renderArea,
    pie: renderPie,
    table: renderTable,
};

export function ChartRenderer({ visualizationType, config, result }: ChartRendererProps) {
    const renderer = RENDERER_MAP[visualizationType] ?? renderTable;

    return <>{renderer({ result, config })}</>;
}
