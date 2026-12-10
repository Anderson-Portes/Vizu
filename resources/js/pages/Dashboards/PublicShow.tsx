import { Head } from '@inertiajs/react';
import { AlertCircle, Clock, LayoutGrid, Loader2, Maximize2, Minimize2, Printer, RefreshCw, Zap } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { DashboardFilterBar } from '@/components/dashboards/DashboardFilterBar';
import { DashboardWidgetCard } from '@/components/dashboards/DashboardWidgetCard';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { AUTO_REFRESH_OPTIONS, buildInitialFilterValues, executePublicDashboard } from '@/lib/dashboards';
import type { BatchExecutionResponse, DashboardRecord } from '@/types/dashboards';

interface PublicShowProps {
    dashboard: DashboardRecord;
    shareToken: string;
}

export default function PublicShow({ dashboard, shareToken }: PublicShowProps) {
    const cards = dashboard.cards ?? [];
    const dashboardFilters = dashboard.filters ?? [];

    const [filterValues, setFilterValues] = useState<Record<string, string>>(() =>
        buildInitialFilterValues(dashboardFilters),
    );
    const [execution, setExecution] = useState<BatchExecutionResponse | null>(null);
    const [isExecuting, setIsExecuting] = useState(false);
    const [executionError, setExecutionError] = useState<string | null>(null);
    const [autoRefreshSeconds, setAutoRefreshSeconds] = useState<number>(dashboard.auto_refresh_seconds ?? 0);
    const [tvMode, setTvMode] = useState(false);
    const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);

    const runPublicWidgets = useCallback(
        async (overrideFilters?: Record<string, string>, forceRefresh = false) => {
            if (cards.length === 0) {
                setExecution({ results: {}, totalDurationMs: 0 });
                return;
            }

            setIsExecuting(true);
            setExecutionError(null);
            try {
                const response = await executePublicDashboard(
                    shareToken,
                    overrideFilters ?? filterValues,
                    forceRefresh,
                );
                setExecution(response);
                setLastRefreshedAt(new Date().toLocaleTimeString());
            } catch (err) {
                setExecutionError(err instanceof Error ? err.message : 'Failed to execute shared dashboard.');
            } finally {
                setIsExecuting(false);
            }
        },
        [shareToken, cards.length, filterValues],
    );

    useEffect(() => {
        void runPublicWidgets(filterValues, false);
        // Load shared dashboard widgets on mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [shareToken]);

    useEffect(() => {
        if (autoRefreshSeconds <= 0 || cards.length === 0) {
            return;
        }

        const timerId = window.setInterval(() => {
            void runPublicWidgets(filterValues, false);
        }, autoRefreshSeconds * 1000);

        return () => window.clearInterval(timerId);
    }, [autoRefreshSeconds, cards.length, filterValues, runPublicWidgets]);

    useEffect(() => {
        if (!tvMode) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                setTvMode(false);
                if (document.fullscreenElement) {
                    void document.exitFullscreen?.();
                }
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [tvMode]);

    function handleToggleTvMode() {
        const next = !tvMode;
        setTvMode(next);
        if (next) {
            void document.documentElement.requestFullscreen?.().catch(() => {});
            return;
        }

        if (document.fullscreenElement) {
            void document.exitFullscreen?.().catch(() => {});
        }
    }

    return (
        <div className="min-h-screen bg-background text-foreground">
            <Head title={`${dashboard.name} — Shared Dashboard`} />

            <main className={tvMode ? 'mx-auto w-full space-y-6 p-6' : 'mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6'}>
                <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h1 className="text-2xl font-semibold tracking-tight">{dashboard.name}</h1>
                                <Badge variant="secondary">Shared Read-Only</Badge>
                                {execution && cards.length > 0 && (
                                    <Badge variant="outline" className="gap-1 print:hidden">
                                        <Clock className="size-3" />
                                        {execution.totalDurationMs} ms
                                    </Badge>
                                )}
                                {execution?.cached && (
                                    <Badge variant="secondary" className="gap-1 print:hidden">
                                        <Zap className="size-3 text-amber-500" />
                                        Cached
                                    </Badge>
                                )}
                                {lastRefreshedAt && (
                                    <span className="text-xs text-muted-foreground print:hidden">
                                        Updated {lastRefreshedAt}
                                    </span>
                                )}
                            </div>
                            {dashboard.description && (
                                <p className="text-sm text-muted-foreground">{dashboard.description}</p>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 print:hidden">
                            {cards.length > 0 && (
                                <>
                                    <Select
                                        value={String(autoRefreshSeconds)}
                                        onValueChange={(value) => setAutoRefreshSeconds(Number(value))}
                                    >
                                        <SelectTrigger className="w-[125px]" title="Auto-refresh interval">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {AUTO_REFRESH_OPTIONS.map((option) => (
                                                <SelectItem key={option.value} value={String(option.value)}>
                                                    Auto: {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={isExecuting}
                                        onClick={() => void runPublicWidgets(filterValues, true)}
                                    >
                                        {isExecuting ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                                        Refresh
                                    </Button>
                                    <Button type="button" variant="outline" onClick={handleToggleTvMode}>
                                        {tvMode ? <Minimize2 /> : <Maximize2 />}
                                        {tvMode ? 'Exit TV Mode' : 'TV Mode'}
                                    </Button>
                                    <Button type="button" variant="outline" onClick={() => window.print()}>
                                        <Printer />
                                        Export PDF
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                    <Separator />
                </div>

                {!tvMode && (
                    <DashboardFilterBar
                        filters={dashboardFilters}
                        values={filterValues}
                        isExecuting={isExecuting}
                        onChangeValue={(key, val) => setFilterValues((prev) => ({ ...prev, [key]: val }))}
                        onApply={() => void runPublicWidgets(filterValues, false)}
                        onReset={() => {
                            const resetValues = buildInitialFilterValues(dashboardFilters);
                            setFilterValues(resetValues);
                            void runPublicWidgets(resetValues, false);
                        }}
                    />
                )}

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
                            <CardTitle>No widgets published</CardTitle>
                            <CardDescription>This shared dashboard currently has no widgets.</CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        {cards.map((card) => (
                            <DashboardWidgetCard
                                key={card.id}
                                card={card}
                                readOnly
                                result={execution?.results[String(card.id)]}
                                isExecuting={isExecuting}
                            />
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
