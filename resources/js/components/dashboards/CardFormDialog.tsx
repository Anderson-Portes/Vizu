import { useForm } from '@inertiajs/react';
import { AlertCircle, Loader2, Palette, Plus, RefreshCw, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

import { ChartRenderer } from '@/components/dashboards/ChartRenderer';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    AUTO_FILTER_MAPPING,
    CHART_COLOR_PRESETS,
    COL_SPAN_OPTIONS,
    DASHBOARD_ROUTES,
    DEFAULT_CUSTOM_COLORS,
    MAX_CHART_COLORS,
    NO_FILTER_MAPPING,
    VISUALIZATION_OPTIONS,
    buildChartSeries,
    getVisualizationMeta,
    resolvePreviewParamValues,
} from '@/lib/dashboards';
import { runSqlQuery, syncQueryParameters } from '@/lib/queries';
import type { CardColSpan, DashboardCardRecord, DashboardFilter, VisualizationType } from '@/types/dashboards';
import type { QueryExecutionResult, QueryRecord, ResultColumn } from '@/types/queries';

const AUTO_COLUMN_VALUE = '__auto__';

interface CardFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    dashboardId: number;
    savedQueries: QueryRecord[];
    editingCard?: DashboardCardRecord | null;
    dashboardFilters?: DashboardFilter[];
    activeFilterValues?: Record<string, string>;
}

interface CardFormState {
    query_id: string;
    title: string;
    visualization_type: VisualizationType;
    col_span: string;
    label_column: string;
    value_column: string;
    value_columns: string[];
    stacked: boolean;
    value_prefix: string;
    value_suffix: string;
    colors: string[];
    filter_mappings: Record<string, string>;
}

interface ChartColorsFieldProps {
    visualizationType: VisualizationType;
    colors: string[];
    seriesLabels: string[];
    isMultiSeries?: boolean;
    error?: string;
    onChange: (nextColors: string[]) => void;
}

function ChartColorsField({
    visualizationType,
    colors,
    seriesLabels,
    isMultiSeries = false,
    error,
    onChange,
}: ChartColorsFieldProps) {
    const isMultiColor = visualizationType === 'bar' || visualizationType === 'pie' || isMultiSeries;

    function handleAddColor() {
        if (colors.length >= MAX_CHART_COLORS) {
            return;
        }

        const nextColor = DEFAULT_CUSTOM_COLORS[colors.length % DEFAULT_CUSTOM_COLORS.length];
        onChange([...colors, nextColor]);
    }

    function handleUpdateColor(index: number, nextHex: string) {
        if (colors.length === 0) {
            onChange([nextHex]);
            return;
        }

        onChange(colors.map((item, idx) => (idx === index ? nextHex : item)));
    }

    function handleRemoveColor(index: number) {
        onChange(colors.filter((_, idx) => idx !== index));
    }

    return (
        <div className="space-y-3 rounded-md border bg-muted/25 p-3">
            <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                    <Palette className="size-3.5 text-muted-foreground" />
                    Chart Colors
                </span>
                {colors.length > 0 && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[11px] text-muted-foreground"
                        onClick={() => onChange([])}
                    >
                        Use theme default
                    </Button>
                )}
            </div>

            <div className="flex flex-wrap gap-1.5">
                {CHART_COLOR_PRESETS.map((preset) => {
                    const active =
                        (preset.colors.length === 0 && colors.length === 0) ||
                        (preset.colors.length > 0 &&
                            preset.colors.length === colors.length &&
                            preset.colors.every((c, idx) => c === colors[idx]));

                    return (
                        <Button
                            key={preset.id}
                            type="button"
                            variant={active ? 'secondary' : 'outline'}
                            size="sm"
                            className="h-7 gap-1.5 px-2 text-[11px]"
                            onClick={() => onChange(isMultiColor ? [...preset.colors] : preset.colors.slice(0, 1))}
                        >
                            {preset.colors.length > 0 && (
                                <span className="inline-flex items-center gap-0.5">
                                    {preset.colors.slice(0, 3).map((c) => (
                                        <span key={c} className="size-2 rounded-full" style={{ backgroundColor: c }} />
                                    ))}
                                </span>
                            )}
                            <span>{preset.label}</span>
                        </Button>
                    );
                })}
            </div>

            {isMultiColor ? (
                <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                        {colors.map((color, idx) => (
                            <div
                                key={`color-slot-${idx}`}
                                className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2 py-1"
                            >
                                <input
                                    type="color"
                                    aria-label={`Color ${idx + 1}`}
                                    value={color}
                                    onChange={(event) => handleUpdateColor(idx, event.target.value)}
                                    className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
                                />
                                <span className="max-w-20 truncate font-mono text-[11px]">
                                    {seriesLabels[idx] || color}
                                </span>
                                <button
                                    type="button"
                                    aria-label={`Remove color ${idx + 1}`}
                                    onClick={() => handleRemoveColor(idx)}
                                    className="text-muted-foreground hover:text-foreground"
                                >
                                    <X className="size-3" />
                                </button>
                            </div>
                        ))}

                        {colors.length < MAX_CHART_COLORS && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={handleAddColor}
                            >
                                <Plus className="size-3" />
                                Add Color
                            </Button>
                        )}
                    </div>
                </div>
            ) : (
                <div className="flex items-center gap-2.5">
                    <input
                        id="card-primary-color"
                        type="color"
                        aria-label="Primary chart color"
                        value={colors[0] ?? DEFAULT_CUSTOM_COLORS[0]}
                        onChange={(event) => onChange([event.target.value])}
                        className="size-8 cursor-pointer rounded border bg-background p-0.5"
                    />
                    <span className="font-mono text-xs text-muted-foreground">
                        {colors[0] ? colors[0] : 'Using active light/dark theme color'}
                    </span>
                </div>
            )}

            {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
    );
}

interface ColumnSelectorFieldProps {
    id: string;
    label: string;
    value: string;
    placeholder: string;
    columns: ResultColumn[];
    onChange: (value: string) => void;
}

function ColumnSelectorField({ id, label, value, placeholder, columns, onChange }: ColumnSelectorFieldProps) {
    if (columns.length === 0) {
        return (
            <div className="space-y-2">
                <Label htmlFor={id}>{label}</Label>
                <Input
                    id={id}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    placeholder={placeholder}
                />
            </div>
        );
    }

    const hasCustomSavedValue = Boolean(value) && !columns.some((col) => col.name === value);

    return (
        <div className="space-y-2">
            <Label htmlFor={id}>{label}</Label>
            <Select
                value={value || AUTO_COLUMN_VALUE}
                onValueChange={(nextValue) => onChange(nextValue === AUTO_COLUMN_VALUE ? '' : nextValue)}
            >
                <SelectTrigger id={id}>
                    <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={AUTO_COLUMN_VALUE}>Auto-detect</SelectItem>
                    {hasCustomSavedValue && <SelectItem value={value}>{value} (saved)</SelectItem>}
                    {columns.map((col) => (
                        <SelectItem key={col.name} value={col.name}>
                            {col.name}
                            {col.type ? ` (${col.type})` : ''}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

function buildInitialState(
    editingCard: DashboardCardRecord | null | undefined,
    savedQueries: QueryRecord[],
): CardFormState {
    if (editingCard) {
        return {
            query_id: String(editingCard.query_id),
            title: editingCard.title,
            visualization_type: editingCard.visualization_type,
            col_span: String(editingCard.col_span),
            label_column: editingCard.visualization_config.labelColumn ?? '',
            value_column: editingCard.visualization_config.valueColumn ?? '',
            value_columns: editingCard.visualization_config.valueColumns ?? [],
            stacked: editingCard.visualization_config.stacked ?? false,
            value_prefix: editingCard.visualization_config.valuePrefix ?? '',
            value_suffix: editingCard.visualization_config.valueSuffix ?? '',
            colors: editingCard.visualization_config.colors ?? [],
            filter_mappings: editingCard.filter_mappings ?? {},
        };
    }

    const firstQuery = savedQueries[0];

    return {
        query_id: firstQuery ? String(firstQuery.id) : '',
        title: firstQuery?.name ?? '',
        visualization_type: 'bar',
        col_span: '6',
        label_column: '',
        value_column: '',
        value_columns: [],
        stacked: false,
        value_prefix: '',
        value_suffix: '',
        colors: [],
        filter_mappings: {},
    };
}

export function CardFormDialog({
    open,
    onOpenChange,
    dashboardId,
    savedQueries,
    editingCard = null,
    dashboardFilters = [],
    activeFilterValues = {},
}: CardFormDialogProps) {
    const form = useForm<CardFormState>(buildInitialState(editingCard, savedQueries));
    const [previewResult, setPreviewResult] = useState<QueryExecutionResult | null>(null);
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);
    const [previewReloadTick, setPreviewReloadTick] = useState(0);

    const selectedQuery = savedQueries.find((q) => String(q.id) === form.data.query_id) ?? null;
    const selectedQueryParams = selectedQuery
        ? syncQueryParameters(selectedQuery.sql_text, selectedQuery.parameters ?? [])
        : [];
    const filterMappingsKey = JSON.stringify(form.data.filter_mappings);

    useEffect(() => {
        if (!open) {
            return;
        }

        form.setData(buildInitialState(editingCard, savedQueries));
        form.clearErrors();
        // Reset form fields only when the dialog opens or target card changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, editingCard?.id]);

    useEffect(() => {
        if (!open || !selectedQuery) {
            setPreviewResult(null);
            setIsPreviewLoading(false);
            return;
        }

        let cancelled = false;
        setIsPreviewLoading(true);

        const resolvedParamValues = resolvePreviewParamValues(
            { parameters: selectedQueryParams },
            dashboardFilters,
            activeFilterValues,
            form.data.filter_mappings,
        );

        void runSqlQuery({
            connection_id: selectedQuery.connection_id,
            sql_text: selectedQuery.sql_text,
            parameters: selectedQueryParams,
            param_values: resolvedParamValues,
        })
            .then((result) => {
                if (!cancelled) {
                    setPreviewResult(result);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setPreviewResult({
                        ok: false,
                        columns: [],
                        rows: [],
                        rowCount: 0,
                        durationMs: 0,
                        truncated: false,
                        error: err instanceof Error ? err.message : 'Failed to run query preview.',
                    });
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setIsPreviewLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        open,
        selectedQuery?.id,
        selectedQuery?.connection_id,
        selectedQuery?.sql_text,
        filterMappingsKey,
        previewReloadTick,
    ]);

    function handleQueryChange(nextQueryId: string) {
        const matched = savedQueries.find((q) => String(q.id) === nextQueryId);
        const shouldAutoTitle =
            !editingCard && (!form.data.title.trim() || savedQueries.some((q) => q.name === form.data.title));

        form.setData((prev) => ({
            ...prev,
            query_id: nextQueryId,
            title: shouldAutoTitle && matched ? matched.name : prev.title,
            label_column: '',
            value_column: '',
            value_columns: [],
            stacked: false,
            filter_mappings: {},
        }));
    }

    function handleToggleSeriesColumn(columnName: string) {
        form.setData((prev) => {
            const exists = prev.value_columns.includes(columnName);
            const nextColumns = exists
                ? prev.value_columns.filter((c) => c !== columnName)
                : prev.value_columns.length < 8
                  ? [...prev.value_columns, columnName]
                  : prev.value_columns;

            return {
                ...prev,
                value_columns: nextColumns,
                value_column: nextColumns[0] ?? prev.value_column,
            };
        });
    }

    function handleMappingChange(paramName: string, nextSelection: string) {
        form.setData((prev) => {
            const nextMappings = { ...prev.filter_mappings };
            if (nextSelection === AUTO_FILTER_MAPPING) {
                delete nextMappings[paramName];
            } else {
                nextMappings[paramName] = nextSelection;
            }

            return {
                ...prev,
                filter_mappings: nextMappings,
            };
        });
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        form.transform((data) => ({
            query_id: Number(data.query_id) || 0,
            title: data.title,
            visualization_type: data.visualization_type,
            col_span: Number(data.col_span) as CardColSpan,
            label_column: data.label_column,
            value_column: data.value_column,
            value_columns: data.value_columns,
            stacked: data.stacked,
            value_prefix: data.value_prefix,
            value_suffix: data.value_suffix,
            colors: data.colors,
            filter_mappings: data.filter_mappings,
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
            },
        };

        if (editingCard) {
            form.put(DASHBOARD_ROUTES.CARDS_UPDATE(dashboardId, editingCard.id), options);
            return;
        }

        form.post(DASHBOARD_ROUTES.CARDS_STORE(dashboardId), options);
    }

    const isKpi = form.data.visualization_type === 'kpi';
    const isChart = form.data.visualization_type !== 'kpi' && form.data.visualization_type !== 'table';
    const supportsMultiSeries =
        form.data.visualization_type === 'bar' ||
        form.data.visualization_type === 'line' ||
        form.data.visualization_type === 'area';
    const availableColumns = previewResult?.ok ? previewResult.columns : [];
    const vizMeta = getVisualizationMeta(form.data.visualization_type);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
                <DialogHeader>
                    <DialogTitle>{editingCard ? 'Configure Widget' : 'Add Dashboard Widget'}</DialogTitle>
                    <DialogDescription>
                        Link a saved SQL query and preview the visualization live before saving.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        <div className="space-y-4 lg:col-span-5">
                            <div className="space-y-2">
                                <Label htmlFor="card-query">Saved Query</Label>
                                <Select value={form.data.query_id} onValueChange={handleQueryChange}>
                                    <SelectTrigger id="card-query">
                                        <SelectValue placeholder="Choose a saved query" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {savedQueries.map((q) => (
                                            <SelectItem key={q.id} value={String(q.id)}>
                                                {q.name}
                                                {q.connection ? ` · ${q.connection.name}` : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {form.errors.query_id && (
                                    <p className="text-xs text-destructive">{form.errors.query_id}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="card-title">Widget Title</Label>
                                <Input
                                    id="card-title"
                                    value={form.data.title}
                                    onChange={(event) => form.setData('title', event.target.value)}
                                    placeholder="Orders by status"
                                    required
                                />
                                {form.errors.title && <p className="text-xs text-destructive">{form.errors.title}</p>}
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="card-viz">Visualization</Label>
                                    <Select
                                        value={form.data.visualization_type}
                                        onValueChange={(value) =>
                                            form.setData('visualization_type', value as VisualizationType)
                                        }
                                    >
                                        <SelectTrigger id="card-viz">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {VISUALIZATION_OPTIONS.map((option) => (
                                                <SelectItem key={option.value} value={option.value}>
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {form.errors.visualization_type && (
                                        <p className="text-xs text-destructive">{form.errors.visualization_type}</p>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="card-col-span">Grid Width</Label>
                                    <Select
                                        value={form.data.col_span}
                                        onValueChange={(value) => form.setData('col_span', value)}
                                    >
                                        <SelectTrigger id="card-col-span">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {COL_SPAN_OPTIONS.map((option) => (
                                                <SelectItem key={option.value} value={String(option.value)}>
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {form.errors.col_span && (
                                        <p className="text-xs text-destructive">{form.errors.col_span}</p>
                                    )}
                                </div>
                            </div>

                            {isChart && (
                                <div className="space-y-3">
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <ColumnSelectorField
                                            id="card-label-col"
                                            label="Label Column"
                                            value={form.data.label_column}
                                            placeholder="Auto-detect"
                                            columns={availableColumns}
                                            onChange={(val) => form.setData('label_column', val)}
                                        />
                                        <ColumnSelectorField
                                            id="card-value-col"
                                            label="Primary Value Column"
                                            value={form.data.value_column}
                                            placeholder="Auto-detect numeric"
                                            columns={availableColumns}
                                            onChange={(val) => form.setData('value_column', val)}
                                        />
                                    </div>

                                    {supportsMultiSeries && availableColumns.length > 0 && (
                                        <div className="space-y-2 rounded-md border bg-muted/25 p-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-xs font-medium">
                                                    Additional Series (optional)
                                                </span>
                                                {(form.data.visualization_type === 'bar' ||
                                                    form.data.visualization_type === 'area') && (
                                                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs">
                                                        <Checkbox
                                                            checked={form.data.stacked}
                                                            onCheckedChange={(checked) =>
                                                                form.setData('stacked', checked === true)
                                                            }
                                                        />
                                                        Stacked
                                                    </label>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                {availableColumns
                                                    .filter((col) => col.name !== form.data.label_column)
                                                    .map((col) => {
                                                        const active = form.data.value_columns.includes(col.name);

                                                        return (
                                                            <Button
                                                                key={col.name}
                                                                type="button"
                                                                variant={active ? 'default' : 'outline'}
                                                                size="sm"
                                                                className="h-7 px-2 text-xs"
                                                                onClick={() => handleToggleSeriesColumn(col.name)}
                                                            >
                                                                {col.name}
                                                            </Button>
                                                        );
                                                    })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {isKpi && (
                                <div className="space-y-4">
                                    <ColumnSelectorField
                                        id="card-kpi-col"
                                        label="Metric Column"
                                        value={form.data.value_column}
                                        placeholder="Auto-detect"
                                        columns={availableColumns}
                                        onChange={(val) => form.setData('value_column', val)}
                                    />
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label htmlFor="card-prefix">Prefix</Label>
                                            <Input
                                                id="card-prefix"
                                                value={form.data.value_prefix}
                                                onChange={(event) => form.setData('value_prefix', event.target.value)}
                                                placeholder="R$ "
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="card-suffix">Suffix</Label>
                                            <Input
                                                id="card-suffix"
                                                value={form.data.value_suffix}
                                                onChange={(event) => form.setData('value_suffix', event.target.value)}
                                                placeholder="%"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {form.data.visualization_type !== 'table' && (
                                <ChartColorsField
                                    visualizationType={form.data.visualization_type}
                                    colors={form.data.colors}
                                    isMultiSeries={supportsMultiSeries && form.data.value_columns.length > 1}
                                    seriesLabels={
                                        supportsMultiSeries && form.data.value_columns.length > 1
                                            ? form.data.value_columns
                                            : previewResult?.ok
                                              ? buildChartSeries(previewResult, {
                                                    labelColumn: form.data.label_column,
                                                    valueColumn: form.data.value_column,
                                                }).map((point) => point.label)
                                              : []
                                    }
                                    error={form.errors.colors}
                                    onChange={(nextColors) => form.setData('colors', nextColors)}
                                />
                            )}

                            {selectedQueryParams.length > 0 && dashboardFilters.length > 0 && (
                                <div className="space-y-3 rounded-md border bg-muted/25 p-3">
                                    <p className="text-xs font-medium">Filter Mappings</p>
                                    <div className="space-y-2.5">
                                        {selectedQueryParams.map((param) => (
                                            <div key={param.name} className="space-y-1">
                                                <Label className="font-mono text-[11px] text-muted-foreground">
                                                    {`{{${param.name}}}`}
                                                </Label>
                                                <Select
                                                    value={form.data.filter_mappings[param.name] || AUTO_FILTER_MAPPING}
                                                    onValueChange={(nextVal) =>
                                                        handleMappingChange(param.name, nextVal)
                                                    }
                                                >
                                                    <SelectTrigger className="h-8 text-xs">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value={AUTO_FILTER_MAPPING}>
                                                            Auto-match ({param.name})
                                                        </SelectItem>
                                                        <SelectItem value={NO_FILTER_MAPPING}>
                                                            Use query default only
                                                        </SelectItem>
                                                        {dashboardFilters.map((filter) => (
                                                            <SelectItem key={filter.key} value={filter.key}>
                                                                {filter.label} ({filter.key})
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col rounded-lg border bg-card p-4 lg:col-span-7">
                            <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b pb-3">
                                <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="truncate text-sm font-semibold">
                                            {form.data.title.trim() || 'Untitled widget'}
                                        </span>
                                        <Badge variant="outline" className="text-[11px]">
                                            {vizMeta.label}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        {previewResult?.ok
                                            ? `Live preview · ${previewResult.rowCount} rows · ${previewResult.durationMs} ms`
                                            : 'Live Preview'}
                                    </p>
                                </div>

                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    disabled={isPreviewLoading || !selectedQuery}
                                    onClick={() => setPreviewReloadTick((tick) => tick + 1)}
                                >
                                    {isPreviewLoading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                                    Refresh
                                </Button>
                            </div>

                            <div className="flex-1">
                                {!selectedQuery ? (
                                    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                                        Choose a saved query to preview results.
                                    </div>
                                ) : isPreviewLoading && !previewResult ? (
                                    <div className="flex h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
                                        <Loader2 className="size-4 animate-spin" />
                                        Running query preview...
                                    </div>
                                ) : !previewResult ? (
                                    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                                        Loading preview...
                                    </div>
                                ) : !previewResult.ok ? (
                                    <Alert variant="destructive">
                                        <AlertCircle className="size-4" />
                                        <AlertDescription className="font-mono text-xs">
                                            {previewResult.error || 'Failed to run query preview.'}
                                        </AlertDescription>
                                    </Alert>
                                ) : (
                                    <ChartRenderer
                                        visualizationType={form.data.visualization_type}
                                        config={{
                                            labelColumn: form.data.label_column,
                                            valueColumn: form.data.value_column,
                                            valueColumns: form.data.value_columns,
                                            stacked: form.data.stacked,
                                            valuePrefix: form.data.value_prefix,
                                            valueSuffix: form.data.value_suffix,
                                            colors: form.data.colors,
                                        }}
                                        result={previewResult}
                                    />
                                )}
                            </div>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={form.processing || !form.data.query_id}>
                            {form.processing ? 'Saving...' : editingCard ? 'Save Widget' : 'Add Widget'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
