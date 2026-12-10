import { AlertCircle, ArrowUpRight, Loader2, Play, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { QueryResultsTable } from '@/components/queries/QueryResultsTable';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getDriverMeta } from '@/lib/connections';
import { fetchConnectionSchema, runSqlQuery } from '@/lib/queries';
import {
    AGGREGATION_OPTIONS,
    type AggregationFn,
    FILTER_OPERATOR_OPTIONS,
    type FilterOperator,
    type VisualFilter,
    type VisualMetric,
    generateSqlFromVisualSpec,
} from '@/lib/queryBuilder';
import type { ConnectionRecord, SchemaOverview } from '@/types/connections';
import type { QueryExecutionResult } from '@/types/queries';

const ORDER_NONE_VALUE = '__none__';

interface VisualQueryBuilderProps {
    connections: ConnectionRecord[];
    initialConnectionId?: number | null;
    onOpenInSqlEditor: (connectionId: number, sql: string) => void;
}

export function VisualQueryBuilder({
    connections,
    initialConnectionId = null,
    onOpenInSqlEditor,
}: VisualQueryBuilderProps) {
    const [connectionId, setConnectionId] = useState<number>(initialConnectionId ?? connections[0]?.id ?? 0);
    const [schema, setSchema] = useState<SchemaOverview | null>(null);
    const [isLoadingSchema, setIsLoadingSchema] = useState(false);

    const [selectedTable, setSelectedTable] = useState('');
    const [dimensions, setDimensions] = useState<string[]>([]);
    const [metrics, setMetrics] = useState<VisualMetric[]>([]);
    const [filters, setFilters] = useState<VisualFilter[]>([]);
    const [orderByColumn, setOrderByColumn] = useState('');
    const [orderDirection, setOrderDirection] = useState<'ASC' | 'DESC'>('DESC');
    const [limit, setLimit] = useState(50);

    const [isRunning, setIsRunning] = useState(false);
    const [runResult, setRunResult] = useState<QueryExecutionResult | null>(null);

    const loadSchema = useCallback(async (targetConnId: number, table?: string) => {
        if (!targetConnId) {
            setSchema(null);
            return;
        }

        setIsLoadingSchema(true);
        const overview = await fetchConnectionSchema(targetConnId, table);
        setSchema(overview);
        if (!table && overview.selectedTable?.name) {
            setSelectedTable(overview.selectedTable.name);
        }
        setIsLoadingSchema(false);
    }, []);

    useEffect(() => {
        if (connectionId > 0) {
            void loadSchema(connectionId);
        }
    }, [connectionId, loadSchema]);

    function handleSelectConnection(nextIdStr: string) {
        const nextId = Number(nextIdStr) || 0;
        setConnectionId(nextId);
        setSelectedTable('');
        setDimensions([]);
        setMetrics([]);
        setFilters([]);
        setOrderByColumn('');
        setRunResult(null);
    }

    function handleSelectTable(nextTable: string) {
        setSelectedTable(nextTable);
        setDimensions([]);
        setMetrics([]);
        setFilters([]);
        setOrderByColumn('');
        setRunResult(null);
        if (connectionId > 0) {
            void loadSchema(connectionId, nextTable);
        }
    }

    function handleToggleDimension(colName: string) {
        setDimensions((prev) =>
            prev.includes(colName) ? prev.filter((item) => item !== colName) : [...prev, colName],
        );
    }

    const columns = schema?.selectedTable?.columns ?? [];
    const generatedSql = generateSqlFromVisualSpec({
        table: selectedTable,
        dimensions,
        metrics,
        filters,
        orderByColumn,
        orderDirection,
        limit,
    });

    async function handleRunPreview() {
        if (!connectionId || !generatedSql) {
            return;
        }

        setIsRunning(true);
        const res = await runSqlQuery({
            connection_id: connectionId,
            sql_text: generatedSql,
        });
        setRunResult(res);
        setIsRunning(false);
    }

    return (
        <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                    <CardHeader>
                        <CardTitle className="text-base">Visual Query Builder</CardTitle>
                        <CardDescription>
                            Select tables, dimensions, aggregations, and filters without writing SQL manually.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-5">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="vb-connection">Data Source</Label>
                                <Select value={String(connectionId)} onValueChange={handleSelectConnection}>
                                    <SelectTrigger id="vb-connection">
                                        <SelectValue placeholder="Choose a connection" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {connections.map((conn) => (
                                            <SelectItem key={conn.id} value={String(conn.id)}>
                                                {conn.name} ({getDriverMeta(conn.driver).label})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="vb-table">Table</Label>
                                    {isLoadingSchema && (
                                        <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
                                    )}
                                </div>
                                <Select value={selectedTable} onValueChange={handleSelectTable}>
                                    <SelectTrigger id="vb-table">
                                        <SelectValue placeholder="Choose a table" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(schema?.tables ?? []).map((tbl) => (
                                            <SelectItem key={`${tbl.schema}.${tbl.name}`} value={tbl.name}>
                                                {tbl.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {schema?.error && (
                            <Alert variant="destructive">
                                <AlertCircle className="size-4" />
                                <AlertDescription className="text-xs">{schema.error}</AlertDescription>
                            </Alert>
                        )}

                        {columns.length > 0 && (
                            <>
                                <div className="space-y-2">
                                    <Label>Columns / Group By Dimensions</Label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {columns.map((col) => {
                                            const active = dimensions.includes(col.name);

                                            return (
                                                <Button
                                                    key={col.name}
                                                    type="button"
                                                    variant={active ? 'default' : 'outline'}
                                                    size="sm"
                                                    className="h-7 font-mono text-xs"
                                                    onClick={() => handleToggleDimension(col.name)}
                                                >
                                                    {col.name}
                                                </Button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <Label>Metrics (Aggregations)</Label>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-7 text-xs"
                                            onClick={() =>
                                                setMetrics((prev) => [
                                                    ...prev,
                                                    {
                                                        fn: 'COUNT',
                                                        column: '*',
                                                        alias: `metric_${prev.length + 1}`,
                                                    },
                                                ])
                                            }
                                        >
                                            <Plus className="size-3" />
                                            Add Metric
                                        </Button>
                                    </div>

                                    {metrics.map((metric, idx) => (
                                        <div key={idx} className="grid gap-2 rounded-md border p-2.5 sm:grid-cols-12">
                                            <div className="sm:col-span-3">
                                                <Select
                                                    value={metric.fn}
                                                    onValueChange={(val) =>
                                                        setMetrics((prev) =>
                                                            prev.map((m, i) =>
                                                                i === idx
                                                                    ? {
                                                                          ...m,
                                                                          fn: val as AggregationFn,
                                                                          column:
                                                                              val !== 'COUNT' && m.column === '*'
                                                                                  ? (columns[0]?.name ?? '*')
                                                                                  : m.column,
                                                                      }
                                                                    : m,
                                                            ),
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger className="h-8 text-xs">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {AGGREGATION_OPTIONS.map((opt) => (
                                                            <SelectItem key={opt.value} value={opt.value}>
                                                                {opt.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="sm:col-span-4">
                                                <Select
                                                    value={metric.column}
                                                    onValueChange={(val) =>
                                                        setMetrics((prev) =>
                                                            prev.map((m, i) => (i === idx ? { ...m, column: val } : m)),
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger className="h-8 font-mono text-xs">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {metric.fn === 'COUNT' && (
                                                            <SelectItem value="*">* (all rows)</SelectItem>
                                                        )}
                                                        {columns.map((col) => (
                                                            <SelectItem key={col.name} value={col.name}>
                                                                {col.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="sm:col-span-4">
                                                <Input
                                                    value={metric.alias}
                                                    onChange={(event) =>
                                                        setMetrics((prev) =>
                                                            prev.map((m, i) =>
                                                                i === idx ? { ...m, alias: event.target.value } : m,
                                                            ),
                                                        )
                                                    }
                                                    placeholder="alias"
                                                    className="h-8 font-mono text-xs"
                                                />
                                            </div>

                                            <div className="flex justify-end sm:col-span-1">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    onClick={() =>
                                                        setMetrics((prev) => prev.filter((_, i) => i !== idx))
                                                    }
                                                >
                                                    <Trash2 className="text-destructive" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <Label>Filters (WHERE)</Label>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-7 text-xs"
                                            onClick={() =>
                                                setFilters((prev) => [
                                                    ...prev,
                                                    { column: columns[0]?.name ?? '', operator: '=', value: '' },
                                                ])
                                            }
                                        >
                                            <Plus className="size-3" />
                                            Add Filter
                                        </Button>
                                    </div>

                                    {filters.map((filter, idx) => {
                                        const opMeta = FILTER_OPERATOR_OPTIONS.find(
                                            (opt) => opt.value === filter.operator,
                                        );

                                        return (
                                            <div
                                                key={idx}
                                                className="grid gap-2 rounded-md border p-2.5 sm:grid-cols-12"
                                            >
                                                <div className="sm:col-span-4">
                                                    <Select
                                                        value={filter.column}
                                                        onValueChange={(val) =>
                                                            setFilters((prev) =>
                                                                prev.map((f, i) =>
                                                                    i === idx ? { ...f, column: val } : f,
                                                                ),
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger className="h-8 font-mono text-xs">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {columns.map((col) => (
                                                                <SelectItem key={col.name} value={col.name}>
                                                                    {col.name}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>

                                                <div className="sm:col-span-4">
                                                    <Select
                                                        value={filter.operator}
                                                        onValueChange={(val) =>
                                                            setFilters((prev) =>
                                                                prev.map((f, i) =>
                                                                    i === idx
                                                                        ? { ...f, operator: val as FilterOperator }
                                                                        : f,
                                                                ),
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger className="h-8 text-xs">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {FILTER_OPERATOR_OPTIONS.map((opt) => (
                                                                <SelectItem key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>

                                                <div className="sm:col-span-3">
                                                    {opMeta?.requiresValue && (
                                                        <Input
                                                            value={filter.value}
                                                            onChange={(event) =>
                                                                setFilters((prev) =>
                                                                    prev.map((f, i) =>
                                                                        i === idx
                                                                            ? { ...f, value: event.target.value }
                                                                            : f,
                                                                    ),
                                                                )
                                                            }
                                                            placeholder="Value"
                                                            className="h-8 text-xs"
                                                        />
                                                    )}
                                                </div>

                                                <div className="flex justify-end sm:col-span-1">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        onClick={() =>
                                                            setFilters((prev) => prev.filter((_, i) => i !== idx))
                                                        }
                                                    >
                                                        <Trash2 className="text-destructive" />
                                                    </Button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="grid gap-4 sm:grid-cols-3">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs">Order By</Label>
                                        <Select
                                            value={orderByColumn || ORDER_NONE_VALUE}
                                            onValueChange={(val) =>
                                                setOrderByColumn(val === ORDER_NONE_VALUE ? '' : val)
                                            }
                                        >
                                            <SelectTrigger className="h-8 font-mono text-xs">
                                                <SelectValue placeholder="None" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value={ORDER_NONE_VALUE}>None</SelectItem>
                                                {(metrics.length > 0 ? dimensions : columns.map((c) => c.name)).map(
                                                    (colName) => (
                                                        <SelectItem key={colName} value={colName}>
                                                            {colName}
                                                        </SelectItem>
                                                    ),
                                                )}
                                                {metrics.map((metric, idx) => {
                                                    const alias = metric.alias.trim() || `metric_${idx + 1}`;

                                                    return (
                                                        <SelectItem key={`metric-${alias}-${idx}`} value={alias}>
                                                            {alias}
                                                        </SelectItem>
                                                    );
                                                })}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs">Direction</Label>
                                        <Select
                                            value={orderDirection}
                                            onValueChange={(val) => setOrderDirection(val as 'ASC' | 'DESC')}
                                        >
                                            <SelectTrigger className="h-8 text-xs">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="DESC">Descending</SelectItem>
                                                <SelectItem value="ASC">Ascending</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="vb-limit" className="text-xs">
                                            Row Limit
                                        </Label>
                                        <Input
                                            id="vb-limit"
                                            type="number"
                                            min={1}
                                            max={500}
                                            value={limit}
                                            onChange={(event) => setLimit(Number(event.target.value) || 50)}
                                            className="h-8 text-xs"
                                        />
                                    </div>
                                </div>
                            </>
                        )}
                    </CardContent>
                </Card>

                <Card className="flex flex-col justify-between lg:col-span-5">
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-base">Generated SQL</CardTitle>
                            <Badge variant="outline">Read-only preview</Badge>
                        </div>
                        <CardDescription>
                            Preview live data or move this SQL into the editor to parameterize and save.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="flex flex-1 flex-col justify-between space-y-4">
                        <pre className="min-h-40 overflow-x-auto rounded-md border bg-muted/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
                            {generatedSql || '-- Select a connection and table to generate SQL'}
                        </pre>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={isRunning || !generatedSql}
                                onClick={() => void handleRunPreview()}
                            >
                                {isRunning ? <Loader2 className="animate-spin" /> : <Play />}
                                {isRunning ? 'Running...' : 'Run Preview'}
                            </Button>

                            <Button
                                type="button"
                                disabled={!connectionId || !generatedSql}
                                onClick={() => onOpenInSqlEditor(connectionId, generatedSql)}
                            >
                                <ArrowUpRight />
                                Open in SQL Editor
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {runResult && !runResult.ok && runResult.error && (
                <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertTitle>Query preview failed</AlertTitle>
                    <AlertDescription className="font-mono text-xs">{runResult.error}</AlertDescription>
                </Alert>
            )}

            {runResult && runResult.ok && <QueryResultsTable result={runResult} exportFilename="visual-query.csv" />}
        </div>
    );
}
