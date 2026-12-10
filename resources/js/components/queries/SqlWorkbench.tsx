import { useForm } from '@inertiajs/react';
import { AlertCircle, Columns3, Database, Loader2, Play, Save, SlidersHorizontal, Table2 } from 'lucide-react';
import { type FormEvent, type KeyboardEvent, useCallback, useEffect, useState } from 'react';

import { ParameterValueInput } from '@/components/filters/ParameterValueInput';
import { QueryResultsTable } from '@/components/queries/QueryResultsTable';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { getDriverMeta } from '@/lib/connections';
import {
    PARAMETER_TYPE_OPTIONS,
    QUERY_ROUTES,
    buildInitialParamValues,
    buildTablePreviewSql,
    fetchConnectionSchema,
    runSqlQuery,
    syncQueryParameters,
} from '@/lib/queries';
import type { CollectionRecord } from '@/types/collections';
import type { ConnectionRecord, SchemaOverview } from '@/types/connections';
import type {
    ParameterType,
    QueryExecutionResult,
    QueryFormValues,
    QueryParameter,
    QueryRecord,
} from '@/types/queries';

const NO_COLLECTION_VALUE = '__none__';

interface SqlWorkbenchProps {
    mode: 'create' | 'edit' | 'show';
    query?: QueryRecord;
    connections: ConnectionRecord[];
    collections?: CollectionRecord[];
    initialConnectionId?: number | null;
    initialSql?: string;
    autoRun?: boolean;
}

export function SqlWorkbench({
    mode,
    query,
    connections,
    collections = [],
    initialConnectionId = null,
    initialSql = 'SELECT 1 AS status;',
    autoRun = false,
}: SqlWorkbenchProps) {
    const defaultConnectionId = query?.connection_id ?? initialConnectionId ?? connections[0]?.id ?? null;
    const initialSqlText = query?.sql_text ?? initialSql;
    const initialParameters = syncQueryParameters(initialSqlText, query?.parameters ?? []);

    const form = useForm<QueryFormValues>({
        name: query?.name ?? '',
        description: query?.description ?? '',
        connection_id: defaultConnectionId ? String(defaultConnectionId) : '',
        collection_id: query?.collection_id ? String(query.collection_id) : '',
        sql_text: initialSqlText,
        parameters: initialParameters,
    });

    const [paramValues, setParamValues] = useState<Record<string, string>>(() =>
        buildInitialParamValues(initialParameters),
    );
    const [isRunning, setIsRunning] = useState(false);
    const [runResult, setRunResult] = useState<QueryExecutionResult | null>(null);
    const [schema, setSchema] = useState<SchemaOverview | null>(null);
    const [isLoadingSchema, setIsLoadingSchema] = useState(false);

    const selectedConnectionId = Number(form.data.connection_id) || 0;

    const loadSchema = useCallback(async (connectionId: number, table?: string) => {
        if (!connectionId) {
            setSchema(null);
            return;
        }

        setIsLoadingSchema(true);
        const overview = await fetchConnectionSchema(connectionId, table);
        setSchema(overview);
        setIsLoadingSchema(false);
    }, []);

    useEffect(() => {
        if (selectedConnectionId > 0) {
            void loadSchema(selectedConnectionId);
        }
    }, [selectedConnectionId, loadSchema]);

    const executeCurrentQuery = useCallback(async () => {
        if (!selectedConnectionId || !form.data.sql_text.trim()) {
            return;
        }

        setIsRunning(true);
        const result = await runSqlQuery({
            connection_id: selectedConnectionId,
            sql_text: form.data.sql_text,
            query_id: query?.id,
            parameters: form.data.parameters,
            param_values: paramValues,
        });
        setRunResult(result);
        setIsRunning(false);
    }, [selectedConnectionId, form.data.sql_text, form.data.parameters, paramValues, query?.id]);

    useEffect(() => {
        if (autoRun && defaultConnectionId && (query?.sql_text ?? initialSql)) {
            setIsRunning(true);
            void runSqlQuery({
                connection_id: defaultConnectionId,
                sql_text: query?.sql_text ?? initialSql,
                query_id: query?.id,
                parameters: initialParameters,
                param_values: buildInitialParamValues(initialParameters),
            }).then((result) => {
                setRunResult(result);
                setIsRunning(false);
            });
        }
        // Only auto-run once when opening a saved query.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function handleSqlChange(nextSql: string) {
        const syncedParams = syncQueryParameters(nextSql, form.data.parameters);
        form.setData((prev) => ({
            ...prev,
            sql_text: nextSql,
            parameters: syncedParams,
        }));
        setParamValues((prev) => {
            const nextValues: Record<string, string> = {};
            for (const param of syncedParams) {
                nextValues[param.name] = Object.hasOwn(prev, param.name)
                    ? prev[param.name]
                    : (param.defaultValue ?? '');
            }

            return nextValues;
        });
    }

    function handleUpdateParameter(index: number, patch: Partial<QueryParameter>) {
        form.setData(
            'parameters',
            form.data.parameters.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
        );
    }

    function handleSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const submitOptions = {
            preserveScroll: true,
        };

        form.transform((data) => ({
            name: data.name,
            description: data.description.trim() || null,
            connection_id: Number(data.connection_id) || 0,
            collection_id: data.collection_id ? Number(data.collection_id) : null,
            sql_text: data.sql_text,
            parameters: data.parameters,
        }));

        if (query) {
            form.put(QUERY_ROUTES.UPDATE(query.id), submitOptions);
            return;
        }

        form.post(QUERY_ROUTES.STORE, submitOptions);
    }

    function handleSqlKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault();
            void executeCurrentQuery();
        }
    }

    function handleInsertTablePreview(tableName: string) {
        handleSqlChange(buildTablePreviewSql(tableName));
        if (selectedConnectionId > 0) {
            void loadSchema(selectedConnectionId, tableName);
        }
    }

    const submitLabel = mode === 'create' ? 'Save Query' : 'Save Changes';

    return (
        <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-12">
                <form onSubmit={handleSave} className="space-y-6 lg:col-span-8">
                    <Card>
                        <CardHeader className="space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <CardTitle className="text-base">SQL Editor</CardTitle>
                                    <CardDescription>
                                        Execute single read-only SQL queries and save them for reuse in dashboards.
                                    </CardDescription>
                                </div>
                                <Badge variant="outline">Read-only · max 500 rows</Badge>
                            </div>
                        </CardHeader>

                        <CardContent className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="query-connection">Data Source</Label>
                                    <Select
                                        value={form.data.connection_id}
                                        onValueChange={(value) => form.setData('connection_id', value)}
                                    >
                                        <SelectTrigger id="query-connection">
                                            <SelectValue placeholder="Select a database connection" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {connections.map((conn) => (
                                                <SelectItem key={conn.id} value={String(conn.id)}>
                                                    {conn.name} ({getDriverMeta(conn.driver).label})
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {form.errors.connection_id && (
                                        <p className="text-xs text-destructive">{form.errors.connection_id}</p>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="query-name">Query Name</Label>
                                    <Input
                                        id="query-name"
                                        value={form.data.name}
                                        onChange={(event) => form.setData('name', event.target.value)}
                                        placeholder="Monthly active signups"
                                        required
                                    />
                                    {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="query-description">Description (optional)</Label>
                                    <Input
                                        id="query-description"
                                        value={form.data.description}
                                        onChange={(event) => form.setData('description', event.target.value)}
                                        placeholder="Counts confirmed signups grouped by week"
                                    />
                                    {form.errors.description && (
                                        <p className="text-xs text-destructive">{form.errors.description}</p>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="query-collection">Collection (optional)</Label>
                                    <Select
                                        value={form.data.collection_id || NO_COLLECTION_VALUE}
                                        onValueChange={(value) =>
                                            form.setData('collection_id', value === NO_COLLECTION_VALUE ? '' : value)
                                        }
                                    >
                                        <SelectTrigger id="query-collection">
                                            <SelectValue placeholder="No collection" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={NO_COLLECTION_VALUE}>No collection</SelectItem>
                                            {collections.map((collection) => (
                                                <SelectItem key={collection.id} value={String(collection.id)}>
                                                    {collection.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {form.errors.collection_id && (
                                        <p className="text-xs text-destructive">{form.errors.collection_id}</p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Label htmlFor="query-sql">SQL Query</Label>
                                    <span className="text-xs text-muted-foreground">
                                        Use {'{{param}}'} or {'[[AND col = {{param}}]]'} · Ctrl+Enter to run
                                    </span>
                                </div>
                                <Textarea
                                    id="query-sql"
                                    rows={10}
                                    value={form.data.sql_text}
                                    onChange={(event) => handleSqlChange(event.target.value)}
                                    onKeyDown={handleSqlKeyDown}
                                    placeholder="SELECT * FROM orders [[WHERE status = {{status}}]] LIMIT 50;"
                                    className="font-mono text-sm leading-relaxed"
                                    required
                                />
                                {form.errors.sql_text && (
                                    <p className="text-xs text-destructive">{form.errors.sql_text}</p>
                                )}
                            </div>

                            {form.data.parameters.length > 0 && (
                                <div className="space-y-3 rounded-lg border bg-muted/25 p-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                                            <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                                            Query Parameters ({form.data.parameters.length})
                                        </span>
                                        <span className="text-[11px] text-muted-foreground">
                                            Bound safely as prepared SQL parameters
                                        </span>
                                    </div>

                                    <div className="space-y-3">
                                        {form.data.parameters.map((param, idx) => (
                                            <div
                                                key={param.name}
                                                className="grid gap-3 rounded-md border bg-background p-3 sm:grid-cols-12"
                                            >
                                                <div className="space-y-1 sm:col-span-3">
                                                    <Label className="text-[11px] text-muted-foreground">
                                                        Test Value ({`{{${param.name}}}`})
                                                    </Label>
                                                    <ParameterValueInput
                                                        type={param.type}
                                                        value={paramValues[param.name] ?? ''}
                                                        placeholder="Run value"
                                                        className="h-8 text-xs"
                                                        onChange={(val) =>
                                                            setParamValues((prev) => ({ ...prev, [param.name]: val }))
                                                        }
                                                    />
                                                </div>

                                                <div className="space-y-1 sm:col-span-3">
                                                    <Label className="text-[11px] text-muted-foreground">Label</Label>
                                                    <Input
                                                        value={param.label}
                                                        onChange={(event) =>
                                                            handleUpdateParameter(idx, { label: event.target.value })
                                                        }
                                                        className="h-8 text-xs"
                                                        required
                                                    />
                                                </div>

                                                <div className="space-y-1 sm:col-span-3">
                                                    <Label className="text-[11px] text-muted-foreground">Type</Label>
                                                    <Select
                                                        value={param.type}
                                                        onValueChange={(val) =>
                                                            handleUpdateParameter(idx, {
                                                                type: val as ParameterType,
                                                                defaultValue: '',
                                                            })
                                                        }
                                                    >
                                                        <SelectTrigger className="h-8 text-xs">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {PARAMETER_TYPE_OPTIONS.map((opt) => (
                                                                <SelectItem key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>

                                                <div className="space-y-1 sm:col-span-3">
                                                    <Label className="text-[11px] text-muted-foreground">Default</Label>
                                                    <ParameterValueInput
                                                        type={param.type}
                                                        value={param.defaultValue ?? ''}
                                                        placeholder="Optional default"
                                                        className="h-8 text-xs"
                                                        onChange={(val) =>
                                                            handleUpdateParameter(idx, { defaultValue: val })
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={isRunning || !selectedConnectionId || !form.data.sql_text.trim()}
                                    onClick={() => void executeCurrentQuery()}
                                >
                                    {isRunning ? <Loader2 className="animate-spin" /> : <Play />}
                                    {isRunning ? 'Running...' : 'Run Query'}
                                </Button>

                                <Button type="submit" disabled={form.processing || !selectedConnectionId}>
                                    <Save />
                                    {form.processing ? 'Saving...' : submitLabel}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </form>

                <Card className="lg:col-span-4">
                    <CardHeader className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                            <CardTitle className="inline-flex items-center gap-2 text-base">
                                <Database className="size-4 text-muted-foreground" />
                                Schema Reference
                            </CardTitle>
                            {isLoadingSchema && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                        </div>
                        <CardDescription>Click a table to preview rows and inspect its columns.</CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {!selectedConnectionId ? (
                            <p className="text-xs text-muted-foreground">Select a connection to browse tables.</p>
                        ) : schema?.error ? (
                            <Alert variant="destructive">
                                <AlertCircle className="size-4" />
                                <AlertDescription className="text-xs">{schema.error}</AlertDescription>
                            </Alert>
                        ) : (
                            <>
                                <div className="space-y-1.5">
                                    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                        Tables ({schema?.tables.length ?? 0})
                                    </p>
                                    {!schema || schema.tables.length === 0 ? (
                                        <p className="text-xs text-muted-foreground">
                                            {isLoadingSchema ? 'Loading schema...' : 'No tables found.'}
                                        </p>
                                    ) : (
                                        <div className="max-h-52 space-y-1 overflow-y-auto pr-1">
                                            {schema.tables.map((table) => {
                                                const isSelected = schema.selectedTable?.name === table.name;

                                                return (
                                                    <Button
                                                        key={`${table.schema}.${table.name}`}
                                                        type="button"
                                                        variant={isSelected ? 'secondary' : 'ghost'}
                                                        size="sm"
                                                        className="w-full justify-between font-mono text-xs"
                                                        onClick={() => handleInsertTablePreview(table.name)}
                                                    >
                                                        <span className="inline-flex items-center gap-2 truncate">
                                                            <Table2 className="size-3.5 shrink-0 text-muted-foreground" />
                                                            <span className="truncate">{table.name}</span>
                                                        </span>
                                                        <span className="text-[10px] text-muted-foreground">
                                                            {table.schema}
                                                        </span>
                                                    </Button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                {schema?.selectedTable && (
                                    <div className="space-y-2 border-t pt-3">
                                        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                                            <Columns3 className="size-3.5" />
                                            {schema.selectedTable.name} columns
                                        </p>
                                        <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                                            {schema.selectedTable.columns.map((col) => (
                                                <div
                                                    key={col.name}
                                                    className="flex items-center justify-between rounded px-2 py-1 text-xs hover:bg-muted/60"
                                                >
                                                    <span className="font-mono font-medium">{col.name}</span>
                                                    <span className="font-mono text-[11px] text-muted-foreground">
                                                        {col.type}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>

            {runResult && !runResult.ok && runResult.error && (
                <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertTitle>Query execution failed</AlertTitle>
                    <AlertDescription className="font-mono text-xs">{runResult.error}</AlertDescription>
                </Alert>
            )}

            {runResult && runResult.ok && (
                <QueryResultsTable
                    result={runResult}
                    exportFilename={`${(form.data.name || 'query-results').toLowerCase().replaceAll(/\s+/g, '-')}.csv`}
                />
            )}
        </div>
    );
}
