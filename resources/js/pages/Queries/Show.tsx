import { Link, router } from '@inertiajs/react';
import { ArrowLeft, Database, Folder, LayoutGrid, Pencil, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { SqlWorkbench } from '@/components/queries/SqlWorkbench';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { CONNECTION_ROUTES, getDriverMeta } from '@/lib/connections';
import { DASHBOARD_ROUTES } from '@/lib/dashboards';
import { QUERY_ROUTES } from '@/lib/queries';
import type { CollectionRecord } from '@/types/collections';
import type { ConnectionRecord } from '@/types/connections';
import type { QueryRecord } from '@/types/queries';

interface ShowProps {
    query: QueryRecord;
    connections: ConnectionRecord[];
    collections?: CollectionRecord[];
}

export default function Show({ query, connections, collections = [] }: ShowProps) {
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    function handleDelete() {
        setIsDeleting(true);
        router.delete(QUERY_ROUTES.DESTROY(query.id), {
            onFinish: () => {
                setIsDeleting(false);
                setDeleteDialogOpen(false);
            },
        });
    }

    return (
        <AppLayout title={query.name} activeNav="queries">
            <div className="space-y-4">
                <div>
                    <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                        <Link href={QUERY_ROUTES.INDEX}>
                            <ArrowLeft />
                            Back to saved queries
                        </Link>
                    </Button>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-2xl font-semibold tracking-tight">{query.name}</h1>
                            {query.connection && (
                                <Link href={CONNECTION_ROUTES.SHOW(query.connection.id)}>
                                    <Badge variant="outline" className="gap-1.5 hover:bg-muted">
                                        <Database className="size-3" />
                                        {query.connection.name} ({getDriverMeta(query.connection.driver).label})
                                    </Badge>
                                </Link>
                            )}
                            {query.collection && (
                                <Badge variant="secondary" className="gap-1.5">
                                    <span
                                        className="size-2 rounded-full"
                                        style={{ backgroundColor: query.collection.color ?? undefined }}
                                    />
                                    <Folder className="size-3" />
                                    {query.collection.name}
                                </Badge>
                            )}
                        </div>
                        {query.description && <p className="text-sm text-muted-foreground">{query.description}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            onClick={() => router.put(QUERY_ROUTES.FAVORITE(query.id), {}, { preserveScroll: true })}
                        >
                            <Star
                                className={
                                    query.is_favorite ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground'
                                }
                            />
                            {query.is_favorite ? 'Favorited' : 'Favorite'}
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={DASHBOARD_ROUTES.INDEX}>
                                <LayoutGrid />
                                Dashboards
                            </Link>
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={QUERY_ROUTES.EDIT(query.id)}>
                                <Pencil />
                                Edit Metadata
                            </Link>
                        </Button>
                        <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)}>
                            <Trash2 />
                            Delete
                        </Button>
                    </div>
                </div>
                <Separator />
            </div>

            <SqlWorkbench mode="show" query={query} connections={connections} collections={collections} autoRun />

            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete saved query</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete &ldquo;{query.name}&rdquo;? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteDialogOpen(false)} disabled={isDeleting}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                            {isDeleting ? 'Deleting...' : 'Delete query'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
