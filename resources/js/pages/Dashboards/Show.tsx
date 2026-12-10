import { Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Clock,
    FileCode2,
    Folder,
    LayoutGrid,
    Loader2,
    Pencil,
    Plus,
    Printer,
    RefreshCw,
    SlidersHorizontal,
    Star,
    Trash2,
} from 'lucide-react';
import { type DragEvent, useCallback, useEffect, useState } from 'react';

import { CardFormDialog } from '@/components/dashboards/CardFormDialog';
import { DashboardFilterBar } from '@/components/dashboards/DashboardFilterBar';
import { DashboardFiltersDialog } from '@/components/dashboards/DashboardFiltersDialog';
import { DashboardWidgetCard } from '@/components/dashboards/DashboardWidgetCard';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { AppLayout } from '@/layouts/AppLayout';
import { DASHBOARD_ROUTES, buildInitialFilterValues, executeDashboard } from '@/lib/dashboards';
import { QUERY_ROUTES } from '@/lib/queries';
import type { BatchExecutionResponse, CardColSpan, DashboardCardRecord, DashboardRecord } from '@/types/dashboards';
import type { QueryRecord } from '@/types/queries';

interface ShowProps {
    dashboard: DashboardRecord;
    savedQueries: QueryRecord[];
}

export default function Show({ dashboard, savedQueries }: ShowProps) {
    const cards = dashboard.cards ?? [];
    const dashboardFilters = dashboard.filters ?? [];
    const filtersSignature = JSON.stringify(dashboardFilters);

    const [filterValues, setFilterValues] = useState<Record<string, string>>(() =>
        buildInitialFilterValues(dashboardFilters),
    );
    const [execution, setExecution] = useState<BatchExecutionResponse | null>(null);
    const [isExecuting, setIsExecuting] = useState(false);
    const [executionError, setExecutionError] = useState<string | null>(null);

    const [filtersDialogOpen, setFiltersDialogOpen] = useState(false);
    const [cardDialogOpen, setCardDialogOpen] = useState(false);
    const [editingCard, setEditingCard] = useState<DashboardCardRecord | null>(null);
    const [deletingDashboardOpen, setDeletingDashboardOpen] = useState(false);
    const [deletingCard, setDeletingCard] = useState<DashboardCardRecord | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [draggedCardId, setDraggedCardId] = useState<number | null>(null);
    const [dragOverCardId, setDragOverCardId] = useState<number | null>(null);

    const cardSignature = cards.map((card) => `${card.id}:${card.query_id}:${card.updated_at}`).join(',');

    useEffect(() => {
        setFilterValues((prev) => {
            const defaults = buildInitialFilterValues(dashboardFilters);
            for (const filter of dashboardFilters) {
                if (Object.hasOwn(prev, filter.key)) {
                    defaults[filter.key] = prev[filter.key];
                }
            }

            return defaults;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filtersSignature]);

    const runAllWidgets = useCallback(
        async (overrideFilters?: Record<string, string>) => {
            if (cards.length === 0) {
                setExecution({ results: {}, totalDurationMs: 0 });
                return;
            }

            setIsExecuting(true);
            setExecutionError(null);
            try {
                const response = await executeDashboard(dashboard.id, overrideFilters ?? filterValues);
                setExecution(response);
            } catch (err) {
                setExecutionError(err instanceof Error ? err.message : 'Failed to execute dashboard widgets.');
            } finally {
                setIsExecuting(false);
            }
        },
        [dashboard.id, cards.length, filterValues],
    );

    useEffect(() => {
        void runAllWidgets(filterValues);
        // Re-execute automatically when dashboard cards or filter definitions change.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dashboard.id, cardSignature, filtersSignature]);

    function handleMoveCard(card: DashboardCardRecord, targetIndex: number, nextColSpan?: CardColSpan) {
        router.put(
            DASHBOARD_ROUTES.CARDS_UPDATE(dashboard.id, card.id),
            {
                query_id: card.query_id,
                title: card.title,
                visualization_type: card.visualization_type,
                col_span: nextColSpan ?? card.col_span,
                position: targetIndex,
                label_column: card.visualization_config.labelColumn ?? '',
                value_column: card.visualization_config.valueColumn ?? '',
                value_columns: card.visualization_config.valueColumns ?? [],
                stacked: card.visualization_config.stacked ?? false,
                value_prefix: card.visualization_config.valuePrefix ?? '',
                value_suffix: card.visualization_config.valueSuffix ?? '',
                colors: card.visualization_config.colors ?? [],
                filter_mappings: card.filter_mappings ?? {},
            },
            { preserveScroll: true },
        );
    }

    function handleCardDrop(event: DragEvent<HTMLDivElement>, targetIndex: number) {
        event.preventDefault();
        setDragOverCardId(null);

        if (draggedCardId === null) {
            return;
        }

        const draggedCard = cards.find((c) => c.id === draggedCardId);
        setDraggedCardId(null);

        if (!draggedCard || draggedCard.position === targetIndex) {
            return;
        }

        handleMoveCard(draggedCard, targetIndex);
    }

    function handleConfirmDeleteCard() {
        if (!deletingCard) {
            return;
        }

        setIsDeleting(true);
        router.delete(DASHBOARD_ROUTES.CARDS_DESTROY(dashboard.id, deletingCard.id), {
            preserveScroll: true,
            onFinish: () => {
                setIsDeleting(false);
                setDeletingCard(null);
            },
        });
    }

    function handleConfirmDeleteDashboard() {
        setIsDeleting(true);
        router.delete(DASHBOARD_ROUTES.DESTROY(dashboard.id), {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingDashboardOpen(false);
            },
        });
    }

    return (
        <AppLayout title={dashboard.name} activeNav="dashboards">
            <div className="space-y-4">
                <div className="print:hidden">
                    <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                        <Link href={DASHBOARD_ROUTES.INDEX}>
                            <ArrowLeft />
                            Back to dashboards
                        </Link>
                    </Button>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-2xl font-semibold tracking-tight">{dashboard.name}</h1>
                            {dashboard.collection && (
                                <Badge variant="secondary" className="gap-1.5">
                                    <span
                                        className="size-2 rounded-full"
                                        style={{ backgroundColor: dashboard.collection.color ?? undefined }}
                                    />
                                    <Folder className="size-3" />
                                    {dashboard.collection.name}
                                </Badge>
                            )}
                            <Badge variant="secondary">
                                {cards.length} {cards.length === 1 ? 'widget' : 'widgets'}
                            </Badge>
                            {execution && cards.length > 0 && (
                                <Badge variant="outline" className="gap-1 print:hidden">
                                    <Clock className="size-3" />
                                    {execution.totalDurationMs} ms batch
                                </Badge>
                            )}
                        </div>
                        {dashboard.description && (
                            <p className="text-sm text-muted-foreground">{dashboard.description}</p>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 print:hidden">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                                router.put(DASHBOARD_ROUTES.FAVORITE(dashboard.id), {}, { preserveScroll: true })
                            }
                        >
                            <Star
                                className={
                                    dashboard.is_favorite ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground'
                                }
                            />
                            {dashboard.is_favorite ? 'Favorited' : 'Favorite'}
                        </Button>
                        {cards.length > 0 && (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={isExecuting}
                                    onClick={() => void runAllWidgets()}
                                >
                                    {isExecuting ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                                    Refresh All
                                </Button>
                                <Button type="button" variant="outline" onClick={() => window.print()}>
                                    <Printer />
                                    Export PDF
                                </Button>
                            </>
                        )}
                        <Button type="button" variant="outline" onClick={() => setFiltersDialogOpen(true)}>
                            <SlidersHorizontal />
                            Filters
                            {dashboardFilters.length > 0 && (
                                <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
                                    {dashboardFilters.length}
                                </Badge>
                            )}
                        </Button>
                        <Button
                            type="button"
                            disabled={savedQueries.length === 0}
                            onClick={() => {
                                setEditingCard(null);
                                setCardDialogOpen(true);
                            }}
                        >
                            <Plus />
                            Add Widget
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={DASHBOARD_ROUTES.EDIT(dashboard.id)}>
                                <Pencil />
                                Edit
                            </Link>
                        </Button>
                        <Button variant="destructive" onClick={() => setDeletingDashboardOpen(true)}>
                            <Trash2 />
                            Delete
                        </Button>
                    </div>
                </div>
                <Separator />
            </div>

            <DashboardFilterBar
                filters={dashboardFilters}
                values={filterValues}
                isExecuting={isExecuting}
                onChangeValue={(key, val) => setFilterValues((prev) => ({ ...prev, [key]: val }))}
                onApply={() => void runAllWidgets(filterValues)}
                onReset={() => {
                    const resetValues = buildInitialFilterValues(dashboardFilters);
                    setFilterValues(resetValues);
                    void runAllWidgets(resetValues);
                }}
            />

            {executionError && (
                <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{executionError}</AlertDescription>
                </Alert>
            )}

            {cards.length === 0 ? (
                <Card>
                    <CardHeader className="items-center py-12 text-center">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
                            <LayoutGrid className="size-6 text-muted-foreground" />
                        </div>
                        <CardTitle>This dashboard has no widgets yet</CardTitle>
                        <CardDescription className="max-w-md">
                            {savedQueries.length === 0
                                ? 'Save at least one SQL query first, then attach it here as a KPI, bar, line, area, pie chart, or table.'
                                : 'Add widgets linked to your saved queries and arrange them across the 12-column grid.'}
                        </CardDescription>
                        <div className="pt-4">
                            {savedQueries.length === 0 ? (
                                <Button asChild>
                                    <Link href={QUERY_ROUTES.CREATE}>
                                        <FileCode2 />
                                        Write a SQL Query
                                    </Link>
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    onClick={() => {
                                        setEditingCard(null);
                                        setCardDialogOpen(true);
                                    }}
                                >
                                    <Plus />
                                    Add your first widget
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                </Card>
            ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {cards.map((card, index) => (
                        <DashboardWidgetCard
                            key={card.id}
                            card={card}
                            result={execution?.results[String(card.id)]}
                            isExecuting={isExecuting}
                            canMoveBackward={index > 0}
                            canMoveForward={index < cards.length - 1}
                            isDragging={draggedCardId === card.id}
                            isDragOver={dragOverCardId === card.id && draggedCardId !== card.id}
                            onDragStart={(event) => {
                                setDraggedCardId(card.id);
                                event.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragOver={(event) => {
                                event.preventDefault();
                                event.dataTransfer.dropEffect = 'move';
                                if (dragOverCardId !== card.id) {
                                    setDragOverCardId(card.id);
                                }
                            }}
                            onDrop={(event) => handleCardDrop(event, index)}
                            onDragEnd={() => {
                                setDraggedCardId(null);
                                setDragOverCardId(null);
                            }}
                            onChangeColSpan={(nextColSpan) => handleMoveCard(card, index, nextColSpan)}
                            onMoveBackward={() => handleMoveCard(card, index - 1)}
                            onMoveForward={() => handleMoveCard(card, index + 1)}
                            onEdit={() => {
                                setEditingCard(card);
                                setCardDialogOpen(true);
                            }}
                            onDelete={() => setDeletingCard(card)}
                        />
                    ))}
                </div>
            )}

            <CardFormDialog
                open={cardDialogOpen}
                onOpenChange={(open) => {
                    setCardDialogOpen(open);
                    if (!open) {
                        setEditingCard(null);
                    }
                }}
                dashboardId={dashboard.id}
                savedQueries={savedQueries}
                editingCard={editingCard}
                dashboardFilters={dashboardFilters}
                activeFilterValues={filterValues}
            />

            <DashboardFiltersDialog
                open={filtersDialogOpen}
                onOpenChange={setFiltersDialogOpen}
                dashboardId={dashboard.id}
                existingFilters={dashboardFilters}
                cards={cards}
            />

            <Dialog
                open={deletingCard !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingCard(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Remove widget</DialogTitle>
                        <DialogDescription>
                            Remove &ldquo;{deletingCard?.title}&rdquo; from this dashboard? The underlying saved query
                            will not be deleted.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeletingCard(null)} disabled={isDeleting}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDeleteCard} disabled={isDeleting}>
                            {isDeleting ? 'Removing...' : 'Remove widget'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={deletingDashboardOpen} onOpenChange={setDeletingDashboardOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete dashboard</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete &ldquo;{dashboard.name}&rdquo;? This will remove the
                            dashboard and all its widgets.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeletingDashboardOpen(false)} disabled={isDeleting}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDeleteDashboard} disabled={isDeleting}>
                            {isDeleting ? 'Deleting...' : 'Delete dashboard'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
