import { Link } from '@inertiajs/react';
import { AlertCircle, ArrowLeft, ArrowRight, ExternalLink, Loader2, Pencil, Trash2 } from 'lucide-react';

import { ChartRenderer } from '@/components/dashboards/ChartRenderer';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getColSpanClass, getVisualizationMeta } from '@/lib/dashboards';
import { QUERY_ROUTES } from '@/lib/queries';
import type { DashboardCardRecord } from '@/types/dashboards';
import type { QueryExecutionResult } from '@/types/queries';

interface DashboardWidgetCardProps {
    card: DashboardCardRecord;
    result?: QueryExecutionResult;
    isExecuting: boolean;
    canMoveBackward: boolean;
    canMoveForward: boolean;
    onMoveBackward: () => void;
    onMoveForward: () => void;
    onEdit: () => void;
    onDelete: () => void;
}

export function DashboardWidgetCard({
    card,
    result,
    isExecuting,
    canMoveBackward,
    canMoveForward,
    onMoveBackward,
    onMoveForward,
    onEdit,
    onDelete,
}: DashboardWidgetCardProps) {
    const vizMeta = getVisualizationMeta(card.visualization_type);

    return (
        <Card className={getColSpanClass(card.col_span)}>
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="truncate text-base">{card.title}</CardTitle>
                        <Badge variant="outline" className="text-[11px]">
                            {vizMeta.label}
                        </Badge>
                    </div>
                    {card.query && (
                        <CardDescription className="truncate text-xs">
                            <Link
                                href={QUERY_ROUTES.SHOW(card.query.id)}
                                className="inline-flex items-center gap-1 hover:underline"
                            >
                                <span>{card.query.name}</span>
                                <ExternalLink className="size-3" />
                            </Link>
                            {result?.ok && (
                                <span className="ml-2 text-muted-foreground">
                                    · {result.rowCount} rows · {result.durationMs} ms
                                </span>
                            )}
                        </CardDescription>
                    )}
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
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
                    <Button type="button" variant="ghost" size="icon-sm" title="Configure widget" onClick={onEdit}>
                        <Pencil />
                        <span className="sr-only">Configure widget</span>
                    </Button>
                    <Button type="button" variant="ghost" size="icon-sm" title="Remove widget" onClick={onDelete}>
                        <Trash2 className="text-destructive" />
                        <span className="sr-only">Remove widget</span>
                    </Button>
                </div>
            </CardHeader>

            <CardContent>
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
            </CardContent>
        </Card>
    );
}
