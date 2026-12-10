import { Link, router, useForm } from '@inertiajs/react';
import { FileCode2, Folder, LayoutGrid, Pencil, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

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
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { AppLayout } from '@/layouts/AppLayout';
import { COLLECTION_COLOR_SWATCHES, COLLECTION_ROUTES } from '@/lib/collections';
import { DASHBOARD_ROUTES } from '@/lib/dashboards';
import { QUERY_ROUTES } from '@/lib/queries';
import type { CollectionRecord } from '@/types/collections';

interface CollectionsIndexProps {
    collections: CollectionRecord[];
}

interface CollectionFormState {
    name: string;
    description: string;
    color: string;
}

export default function Index({ collections }: CollectionsIndexProps) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<CollectionRecord | null>(null);
    const [deleting, setDeleting] = useState<CollectionRecord | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const form = useForm<CollectionFormState>({
        name: '',
        description: '',
        color: COLLECTION_COLOR_SWATCHES[0],
    });

    function openCreateDialog() {
        setEditing(null);
        form.setData({
            name: '',
            description: '',
            color: COLLECTION_COLOR_SWATCHES[0],
        });
        form.clearErrors();
        setDialogOpen(true);
    }

    function openEditDialog(collection: CollectionRecord) {
        setEditing(collection);
        form.setData({
            name: collection.name,
            description: collection.description ?? '',
            color: collection.color ?? COLLECTION_COLOR_SWATCHES[0],
        });
        form.clearErrors();
        setDialogOpen(true);
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        form.transform((data) => ({
            name: data.name,
            description: data.description.trim() || null,
            color: data.color.trim() || null,
        }));

        const options = {
            preserveScroll: true,
            onSuccess: () => setDialogOpen(false),
        };

        if (editing) {
            form.put(COLLECTION_ROUTES.UPDATE(editing.id), options);
            return;
        }

        form.post(COLLECTION_ROUTES.STORE, options);
    }

    function handleConfirmDelete() {
        if (!deleting) {
            return;
        }

        setIsDeleting(true);
        router.delete(COLLECTION_ROUTES.DESTROY(deleting.id), {
            onFinish: () => {
                setIsDeleting(false);
                setDeleting(null);
            },
        });
    }

    return (
        <AppLayout title="Collections" activeNav="collections">
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Collections</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Group related saved queries and dashboards by team, department, or domain.
                        </p>
                    </div>

                    <Button onClick={openCreateDialog}>
                        <Plus />
                        New Collection
                    </Button>
                </div>
                <Separator />
            </div>

            {collections.length === 0 ? (
                <Card>
                    <CardHeader className="items-center py-12 text-center">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
                            <Folder className="size-6 text-muted-foreground" />
                        </div>
                        <CardTitle>No collections yet</CardTitle>
                        <CardDescription className="max-w-md">
                            Create folders such as Finance, Operations, or Marketing to organize queries and dashboards.
                        </CardDescription>
                        <div className="pt-4">
                            <Button onClick={openCreateDialog}>
                                <Plus />
                                Create your first collection
                            </Button>
                        </div>
                    </CardHeader>
                </Card>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {collections.map((collection) => (
                        <Card key={collection.id} className="flex flex-col justify-between">
                            <CardHeader className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-2">
                                        <span
                                            className="size-3 shrink-0 rounded-full"
                                            style={{
                                                backgroundColor: collection.color || COLLECTION_COLOR_SWATCHES[0],
                                            }}
                                        />
                                        <CardTitle className="truncate text-lg">{collection.name}</CardTitle>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1">
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            title="Edit Collection"
                                            onClick={() => openEditDialog(collection)}
                                        >
                                            <Pencil />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            title="Delete Collection"
                                            onClick={() => setDeleting(collection)}
                                        >
                                            <Trash2 className="text-destructive" />
                                        </Button>
                                    </div>
                                </div>
                                <CardDescription className="line-clamp-2 min-h-[2.5rem] text-xs">
                                    {collection.description || 'No description added.'}
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                                <div className="flex items-center gap-2">
                                    <Badge variant="secondary" className="gap-1">
                                        <FileCode2 className="size-3" />
                                        {collection.queries_count ?? 0} queries
                                    </Badge>
                                    <Badge variant="secondary" className="gap-1">
                                        <LayoutGrid className="size-3" />
                                        {collection.dashboards_count ?? 0} dashboards
                                    </Badge>
                                </div>

                                <div className="flex items-center gap-2 text-xs">
                                    <Link
                                        href={`${QUERY_ROUTES.INDEX}?collection=${collection.id}`}
                                        className="text-primary hover:underline"
                                    >
                                        Queries
                                    </Link>
                                    <span className="text-muted-foreground">·</span>
                                    <Link
                                        href={`${DASHBOARD_ROUTES.INDEX}?collection=${collection.id}`}
                                        className="text-primary hover:underline"
                                    >
                                        Boards
                                    </Link>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{editing ? 'Edit Collection' : 'New Collection'}</DialogTitle>
                        <DialogDescription>
                            Organize workspace queries and dashboards under a shared label.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="collection-name">Name</Label>
                            <Input
                                id="collection-name"
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                placeholder="Finance & Billing"
                                required
                            />
                            {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="collection-description">Description (optional)</Label>
                            <Textarea
                                id="collection-description"
                                rows={2}
                                value={form.data.description}
                                onChange={(event) => form.setData('description', event.target.value)}
                                placeholder="Revenue, invoices, and subscription metrics"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>Accent Color</Label>
                            <div className="flex flex-wrap items-center gap-2">
                                {COLLECTION_COLOR_SWATCHES.map((swatch) => (
                                    <button
                                        key={swatch}
                                        type="button"
                                        aria-label={`Select color ${swatch}`}
                                        onClick={() => form.setData('color', swatch)}
                                        className={`size-6 rounded-full border-2 ${form.data.color === swatch ? 'border-foreground' : 'border-transparent'}`}
                                        style={{ backgroundColor: swatch }}
                                    />
                                ))}
                                <input
                                    type="color"
                                    value={form.data.color}
                                    onChange={(event) => form.setData('color', event.target.value)}
                                    className="size-7 cursor-pointer rounded border bg-background p-0.5"
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Saving...' : editing ? 'Save Changes' : 'Create Collection'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={deleting !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleting(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete collection</DialogTitle>
                        <DialogDescription>
                            Delete &ldquo;{deleting?.name}&rdquo;? Existing queries and dashboards will stay intact and
                            simply become uncategorized.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleting(null)} disabled={isDeleting}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
                            {isDeleting ? 'Deleting...' : 'Delete collection'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
