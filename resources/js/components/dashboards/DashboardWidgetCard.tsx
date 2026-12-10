import { Link } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Download,
    ExternalLink,
    GripVertical,
    Loader2,
    Pencil,
    Trash2,
} from 'lucide-react';
import { type DragEvent, useRef } from 'react';

import { ChartRenderer } from '@/components/dashboards/ChartRenderer';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getColSpanClass, getVisualizationMeta } from '@/lib/dashboards';
import { exportSvgContainerToPng } from '@/lib/export';
import { QUERY_ROUTES } from '@/lib/queries';
import type { CardColSpan, DashboardCardRecord } from '@/types/dashboards';
import type { QueryExecutionResult } from '@/types/queries';

const QUICK_WIDTH_OPTIONS: ReadonlyArray<{ value: CardColSpan; label: string }> = [
    { value: 4, label: '1/3' },
    { value: 6, label: '1/2' },
    { value: 8, label: '2/3' },
    { value: 12, label: 'Full' },
];

interface DashboardWidgetCardProps {
    card: DashboardCardRecord;
    result?: QueryExecutionResult;
    isExecuting: boolean;
    readOnly?: boolean;
    canMoveBackward?: boolean;
    canMoveForward?: boolean;
    isDragging?: boolean;
    isDragOver?: boolean;
    onDragStart?: (event: DragEvent<HTMLDivElement>) => void;
    onDragOver?: (event: DragEvent<HTMLDivElement>) => void;
    onDrop?: (event: DragEvent<HTMLDivElement>) => void;
    onDragEnd?: () => void;
    onChangeColSpan?: (nextColSpan: CardColSpan) => void;
    onMoveBackward?: () => void;
    onMoveForward?: () => void;
    onEdit?: () => void;
    onDelete?: () => void;
}

export function DashboardWidgetCard({
    card,
    result,
    isExecuting,
    readOnly = false,
    canMoveBackward = false,
    canMoveForward = false,
    isDragging = false,
    isDragOver = false,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onChangeColSpan,
    onMoveBackward,
    onMoveForward,
    onEdit,
    onDelete,
}: DashboardWidgetCardProps) {
    const vizMeta = getVisualizationMeta(card.visualization_type);
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const isExportableChart =
        card.visualization_type === 'bar' ||
        card.visualization_type === 'line' ||
        card.visualization_type === 'area' ||
        card.visualization_type === 'pie';

    return (
        <Card
            draggable={!readOnly}
            onDragStart={readOnly ? undefined : onDragStart}
            onDragOver={readOnly ? undefined : onDragOver}
            onDrop={readOnly ? undefined : onDrop}
            onDragEnd={readOnly ? undefined : onDragEnd}
            className={`${getColSpanClass(card.col_span)} break-inside-avoid transition-all ${
                isDragging ? 'opacity-50' : ''
            } ${isDragOver ? 'ring-2 ring-primary ring-offset-2' : ''}`}
        >
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        {!readOnly && (
                            <GripVertical
                                className="size-4 shrink-0 cursor-grab text-muted-foreground print:hidden"
                                aria-hidden="true"
                            />
                        )}
                        <CardTitle className="truncate text-base">{card.title}</CardTitle>
                        <Badge variant="outline" className="text-[11px]">
                            {vizMeta.label}
                        </Badge>
                    </div>
                    {card.query && (
                        <CardDescription className="truncate text-xs">
                            {readOnly ? (
                                <span>{card.query.name}</span>
                            ) : (
                                <Link
                                    href={QUERY_ROUTES.SHOW(card.query.id)}
                                    className="inline-flex items-center gap-1 hover:underline"
                                >
                                    <span>{card.query.name}</span>
                                    <ExternalLink className="size-3 print:hidden" />
                                </Link>
                            )}
                            {result?.ok && (
                                <span className="ml-2 text-muted-foreground">
                                    · {result.rowCount} rows · {result.durationMs} ms
                                </span>
                            )}
                        </CardDescription>
                    )}
                </div>

                <div className="flex shrink-0 items-center gap-1 print:hidden">
                    {!readOnly && onChangeColSpan && (
                        <Select
                            value={String(card.col_span)}
                            onValueChange={(value) => onChangeColSpan(Number(value) as CardColSpan)}
                        >
                            <SelectTrigger className="h-7 w-[68px] px-2 text-xs" title="Widget width">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {QUICK_WIDTH_OPTIONS.map((option) => (
                                    <SelectItem key={option.value} value={String(option.value)}>
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                    {isExportableChart && result?.ok && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            title="Export chart as PNG"
                            onClick={() =>
                                exportSvgContainerToPng(chartContainerRef.current, `${card.title || 'chart'}.png`)
                            }
                        >
                            <Download />
                            <span className="sr-only">Export chart as PNG</span>
                        </Button>
                    )}
                    {!readOnly && onMoveBackward && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            title="Move widget backward"
                            disabled={!canMoveBackward}
                            onClick={onMoveBackward}
                        >
                            <ArrowLeft />
                            <span className="sr-only">Move widget backward</span>
                        </Button>
                    )}
                    {!readOnly && onMoveForward && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            title="Move widget forward"
                            disabled={!canMoveForward}
                            onClick={onMoveForward}
                        >
                            <ArrowRight />
                            <span className="sr-only">Move widget forward</span>
                        </Button>
                    )}
                    {!readOnly && onEdit && (
                        <Button type="button" variant="ghost" size="icon-sm" title="Configure widget" onClick={onEdit}>
                            <Pencil />
                            <span className="sr-only">Configure widget</span>
                        </Button>
                    )}
                    {!readOnly && onDelete && (
                        <Button type="button" variant="ghost" size="icon-sm" title="Remove widget" onClick={onDelete}>
                            <Trash2 className="text-destructive" />
                            <span className="sr-only">Remove widget</span>
                        </Button>
                    )}
                </div>
            </CardHeader>

            <CardContent>
                <div ref={chartContainerRef}>
                    {isExecuting && !result ? (
                        <div className="flex h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
                            <Loader2 className="size-4 animate-spin" />
                            Running query...
                        </div>
                    ) : !result ? (
                        <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                            Waiting to execute...
                        </div>
                    ) : !result.ok ? (
                        <Alert variant="destructive">
                            <AlertCircle className="size-4" />
                            <AlertDescription className="font-mono text-xs">
                                {result.error || 'Failed to load widget data.'}
                            </AlertDescription>
                        </Alert>
                    ) : (
                        <ChartRenderer
                            visualizationType={card.visualization_type}
                            config={card.visualization_config}
                            result={result}
                        />
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
