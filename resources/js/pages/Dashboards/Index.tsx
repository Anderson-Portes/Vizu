import { Link, router } from '@inertiajs/react';
import { Eye, LayoutGrid, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { AppLayout } from '@/layouts/AppLayout';
import { DASHBOARD_ROUTES } from '@/lib/dashboards';
import type { DashboardRecord } from '@/types/dashboards';

interface DashboardsIndexProps {
    dashboards: DashboardRecord[];
    queriesCount: number;
}

export default function Index({ dashboards, queriesCount }: DashboardsIndexProps) {
    const [searchTerm, setSearchTerm] = useState('');
    const [deletingDashboard, setDeletingDashboard] = useState<DashboardRecord | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const normalizedSearch = searchTerm.trim().toLowerCase();
    const filteredDashboards = dashboards.filter((dash) => {
        if (!normalizedSearch) {
            return true;
        }

        return (
            dash.name.toLowerCase().includes(normalizedSearch) ||
            (dash.description?.toLowerCase().includes(normalizedSearch) ?? false)
        );
    });

    function handleConfirmDelete() {
        if (!deletingDashboard) {
            return;
        }

        setIsDeleting(true);
        router.delete(DASHBOARD_ROUTES.DESTROY(deletingDashboard.id), {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingDashboard(null);
            },
        });
    }

    return (
        <AppLayout title="Dashboards" activeNav="dashboards">
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Dashboards</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Combine saved SQL queries into multi-widget visual boards powered by concurrent Go
                            execution.
                        </p>
                    </div>

                    <Button asChild>
                        <Link href={DASHBOARD_ROUTES.CREATE}>
                            <Plus />
                            New Dashboard
                        </Link>
                    </Button>
                </div>
                <Separator />
            </div>

            {dashboards.length === 0 ? (
                <Card>
                    <CardHeader className="items-center py-12 text-center">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
                            <LayoutGrid className="size-6 text-muted-foreground" />
                        </div>
                        <CardTitle>No dashboards yet</CardTitle>
                        <CardDescription className="max-w-md">
                            {queriesCount === 0
                                ? 'Create your first dashboard, then save SQL queries to add KPIs, charts, and tables.'
                                : 'Organize your saved queries into visual KPIs, bar, line, area, pie charts, and tables.'}
                        </CardDescription>
                        <div className="pt-4">
                            <Button asChild>
                                <Link href={DASHBOARD_ROUTES.CREATE}>
                                    <Plus />
                                    Create your first dashboard
                                </Link>
                            </Button>
                        </div>
                    </CardHeader>
                </Card>
            ) : (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="relative w-full max-w-sm">
                            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                            <Input
                                value={searchTerm}
                                onChange={(event) => setSearchTerm(event.target.value)}
                                placeholder="Search dashboards..."
                                className="pl-8"
                            />
                        </div>
                        <Badge variant="secondary">
                            {filteredDashboards.length} {filteredDashboards.length === 1 ? 'dashboard' : 'dashboards'}
                        </Badge>
                    </div>

                    {filteredDashboards.length === 0 ? (
                        <Card>
                            <CardContent className="py-10 text-center text-sm text-muted-foreground">
                                No dashboards match your search filter.
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredDashboards.map((dash) => {
                                const widgetCount = dash.cards_count ?? 0;

                                return (
                                    <Card key={dash.id} className="flex flex-col justify-between">
                                        <CardHeader className="space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <CardTitle className="text-lg">
                                                    <Link
                                                        href={DASHBOARD_ROUTES.SHOW(dash.id)}
                                                        className="hover:underline"
                                                    >
                                                        {dash.name}
                                                    </Link>
                                                </CardTitle>
                                                <Badge variant="outline">
                                                    {widgetCount} {widgetCount === 1 ? 'widget' : 'widgets'}
                                                </Badge>
                                            </div>
                                            <CardDescription className="line-clamp-2 min-h-[2.5rem] text-xs">
                                                {dash.description || 'No description added.'}
                                            </CardDescription>
                                        </CardHeader>

                                        <CardContent className="flex items-center justify-between border-t pt-4">
                                            <Button variant="outline" size="sm" asChild>
                                                <Link href={DASHBOARD_ROUTES.SHOW(dash.id)}>
                                                    <Eye />
                                                    Open Board
                                                </Link>
                                            </Button>

                                            <div className="flex items-center gap-1">
                                                <Button variant="ghost" size="icon-sm" title="Edit Dashboard" asChild>
                                                    <Link href={DASHBOARD_ROUTES.EDIT(dash.id)}>
                                                        <Pencil />
                                                        <span className="sr-only">Edit dashboard</span>
                                                    </Link>
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    title="Delete Dashboard"
                                                    onClick={() => setDeletingDashboard(dash)}
                                                >
                                                    <Trash2 className="text-destructive" />
                                                    <span className="sr-only">Delete dashboard</span>
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            <Dialog
                open={deletingDashboard !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingDashboard(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete dashboard</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete &ldquo;{deletingDashboard?.name}&rdquo; and all its widgets?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeletingDashboard(null)} disabled={isDeleting}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
                            {isDeleting ? 'Deleting...' : 'Delete dashboard'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
