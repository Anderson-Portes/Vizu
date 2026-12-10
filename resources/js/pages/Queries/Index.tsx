import { Link, router } from '@inertiajs/react';
import { Database, Eye, FileCode2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AppLayout } from '@/layouts/AppLayout';
import { CONNECTION_ROUTES, getDriverMeta } from '@/lib/connections';
import { QUERY_ROUTES } from '@/lib/queries';
import type { QueryRecord } from '@/types/queries';

interface QueriesIndexProps {
    queries: QueryRecord[];
    connectionsCount: number;
}

export default function Index({ queries, connectionsCount }: QueriesIndexProps) {
    const [searchTerm, setSearchTerm] = useState('');
    const [deletingQuery, setDeletingQuery] = useState<QueryRecord | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const normalizedSearch = searchTerm.trim().toLowerCase();
    const filteredQueries = queries.filter((item) => {
        if (!normalizedSearch) {
            return true;
        }

        const connectionName = item.connection?.name.toLowerCase() ?? '';
        const description = item.description?.toLowerCase() ?? '';

        return (
            item.name.toLowerCase().includes(normalizedSearch) ||
            item.sql_text.toLowerCase().includes(normalizedSearch) ||
            connectionName.includes(normalizedSearch) ||
            description.includes(normalizedSearch)
        );
    });

    function handleConfirmDelete() {
        if (!deletingQuery) {
            return;
        }

        setIsDeleting(true);
        router.delete(QUERY_ROUTES.DESTROY(deletingQuery.id), {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingQuery(null);
            },
        });
    }

    return (
        <AppLayout title="Saved Queries" activeNav="queries">
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Saved Queries</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Write, run, and organize reusable SQL questions across your connected data sources.
                        </p>
                    </div>

                    <Button asChild>
                        <Link href={QUERY_ROUTES.CREATE}>
                            <Plus />
                            New Query
                        </Link>
                    </Button>
                </div>
                <Separator />
            </div>

            {queries.length === 0 ? (
                <Card>
                    <CardHeader className="items-center py-12 text-center">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
                            <FileCode2 className="size-6 text-muted-foreground" />
                        </div>
                        <CardTitle>No saved queries yet</CardTitle>
                        <CardDescription className="max-w-md">
                            {connectionsCount === 0
                                ? 'Connect a PostgreSQL, MySQL, MariaDB, or SQLite database first, then open the SQL editor to explore your data.'
                                : 'Open the SQL workbench to write your first read-only query, inspect live results, and save it for dashboards.'}
                        </CardDescription>
                        <div className="pt-4">
                            {connectionsCount === 0 ? (
                                <Button asChild>
                                    <Link href={CONNECTION_ROUTES.CREATE}>
                                        <Database />
                                        Connect a database
                                    </Link>
                                </Button>
                            ) : (
                                <Button asChild>
                                    <Link href={QUERY_ROUTES.CREATE}>
                                        <Plus />
                                        Write your first query
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </CardHeader>
                </Card>
            ) : (
                <Card>
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                        <div className="relative w-full max-w-sm">
                            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                            <Input
                                value={searchTerm}
                                onChange={(event) => setSearchTerm(event.target.value)}
                                placeholder="Search saved queries by name or SQL..."
                                className="pl-8"
                            />
                        </div>
                        <Badge variant="secondary">
                            {filteredQueries.length} {filteredQueries.length === 1 ? 'query' : 'queries'}
                        </Badge>
                    </CardHeader>

                    <CardContent className="p-0">
                        {filteredQueries.length === 0 ? (
                            <p className="py-10 text-center text-sm text-muted-foreground">
                                No queries match your search filter.
                            </p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="pl-6">Name</TableHead>
                                        <TableHead>Data Source</TableHead>
                                        <TableHead>SQL Preview</TableHead>
                                        <TableHead>Last Run</TableHead>
                                        <TableHead className="pr-6 text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredQueries.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="pl-6 font-medium">
                                                <div className="space-y-0.5">
                                                    <Link href={QUERY_ROUTES.SHOW(item.id)} className="hover:underline">
                                                        {item.name}
                                                    </Link>
                                                    {item.description && (
                                                        <p className="max-w-xs truncate text-xs font-normal text-muted-foreground">
                                                            {item.description}
                                                        </p>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {item.connection ? (
                                                    <Link
                                                        href={CONNECTION_ROUTES.SHOW(item.connection.id)}
                                                        className="inline-flex items-center gap-1.5 hover:underline"
                                                    >
                                                        <span className="text-sm">{item.connection.name}</span>
                                                        <Badge variant="outline" className="text-[11px]">
                                                            {getDriverMeta(item.connection.driver).label}
                                                        </Badge>
                                                    </Link>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">—</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="max-w-xs truncate font-mono text-xs text-muted-foreground">
                                                {item.sql_text}
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {item.last_row_count !== null ? (
                                                    <span>
                                                        {item.last_row_count} rows · {item.last_run_duration_ms ?? 0} ms
                                                    </span>
                                                ) : (
                                                    <span>Not run yet</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="pr-6 text-right">
                                                <div className="inline-flex items-center justify-end gap-1">
                                                    <Button variant="ghost" size="icon-sm" title="Open Query" asChild>
                                                        <Link href={QUERY_ROUTES.SHOW(item.id)}>
                                                            <Eye />
                                                            <span className="sr-only">Open query</span>
                                                        </Link>
                                                    </Button>
                                                    <Button variant="ghost" size="icon-sm" title="Edit Query" asChild>
                                                        <Link href={QUERY_ROUTES.EDIT(item.id)}>
                                                            <Pencil />
                                                            <span className="sr-only">Edit query</span>
                                                        </Link>
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        title="Delete Query"
                                                        onClick={() => setDeletingQuery(item)}
                                                    >
                                                        <Trash2 className="text-destructive" />
                                                        <span className="sr-only">Delete query</span>
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>
            )}

            <Dialog
                open={deletingQuery !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingQuery(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete saved query</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete &ldquo;{deletingQuery?.name}&rdquo;? This action cannot be
                            undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeletingQuery(null)} disabled={isDeleting}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
                            {isDeleting ? 'Deleting...' : 'Delete query'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}

