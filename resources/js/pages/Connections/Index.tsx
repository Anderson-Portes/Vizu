import { Link, router } from '@inertiajs/react';
import { Database, Eye, Pencil, PlugZap, Plus, Trash2 } from 'lucide-react';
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
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AppLayout } from '@/layouts/AppLayout';
import { CONNECTION_ROUTES, formatConnectionTarget, getDriverMeta, getTestStatusMeta } from '@/lib/connections';
import type { ConnectionRecord } from '@/types/connections';

interface ConnectionsIndexProps {
    connections: ConnectionRecord[];
}

export default function Index({ connections }: ConnectionsIndexProps) {
    const [deletingConnection, setDeletingConnection] = useState<ConnectionRecord | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    function handleConfirmDelete() {
        if (!deletingConnection) {
            return;
        }

        setIsDeleting(true);
        router.delete(CONNECTION_ROUTES.DESTROY(deletingConnection.id), {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingConnection(null);
            },
        });
    }

    return (
        <AppLayout title="Database Connections" activeNav="connections">
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Database Connections</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Connect external PostgreSQL, MySQL, MariaDB, and SQLite databases to explore schemas and
                            power dashboards.
                        </p>
                    </div>

                    <Button asChild>
                        <Link href={CONNECTION_ROUTES.CREATE}>
                            <Plus />
                            Add Connection
                        </Link>
                    </Button>
                </div>
                <Separator />
            </div>

            {connections.length === 0 ? (
                <Card>
                    <CardHeader className="items-center py-12 text-center">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
                            <Database className="size-6 text-muted-foreground" />
                        </div>
                        <CardTitle>No database connections yet</CardTitle>
                        <CardDescription className="max-w-md">
                            Add your first PostgreSQL, MySQL, MariaDB, or SQLite data source to test connectivity and
                            browse tables and columns.
                        </CardDescription>
                        <div className="pt-4">
                            <Button asChild>
                                <Link href={CONNECTION_ROUTES.CREATE}>
                                    <Plus />
                                    Connect your first database
                                </Link>
                            </Button>
                        </div>
                    </CardHeader>
                </Card>
            ) : (
                <Card>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="pl-6">Name</TableHead>
                                    <TableHead>Engine</TableHead>
                                    <TableHead>Target</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="pr-6 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {connections.map((conn) => {
                                    const driverMeta = getDriverMeta(conn.driver);
                                    const statusMeta = getTestStatusMeta(conn.last_test_status);

                                    return (
                                        <TableRow key={conn.id}>
                                            <TableCell className="pl-6 font-medium">
                                                <Link
                                                    href={CONNECTION_ROUTES.SHOW(conn.id)}
                                                    className="hover:underline"
                                                >
                                                    {conn.name}
                                                </Link>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline">{driverMeta.label}</Badge>
                                            </TableCell>
                                            <TableCell className="font-mono text-xs text-muted-foreground">
                                                {formatConnectionTarget(conn)}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                                            </TableCell>
                                            <TableCell className="pr-6 text-right">
                                                <div className="inline-flex items-center justify-end gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        title="Inspect Schema"
                                                        asChild
                                                    >
                                                        <Link href={CONNECTION_ROUTES.SHOW(conn.id)}>
                                                            <Eye />
                                                            <span className="sr-only">Inspect schema</span>
                                                        </Link>
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        title="Test Connection"
                                                        onClick={() => router.post(CONNECTION_ROUTES.TEST(conn.id))}
                                                    >
                                                        <PlugZap />
                                                        <span className="sr-only">Test connection</span>
                                                    </Button>
                                                    <Button variant="ghost" size="icon-sm" title="Edit" asChild>
                                                        <Link href={CONNECTION_ROUTES.EDIT(conn.id)}>
                                                            <Pencil />
                                                            <span className="sr-only">Edit connection</span>
                                                        </Link>
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        title="Delete"
                                                        onClick={() => setDeletingConnection(conn)}
                                                    >
                                                        <Trash2 className="text-destructive" />
                                                        <span className="sr-only">Delete connection</span>
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            )}

            <Dialog
                open={deletingConnection !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingConnection(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete connection</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete &ldquo;{deletingConnection?.name}&rdquo;? Any active
                            connection pools will be closed immediately.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeletingConnection(null)} disabled={isDeleting}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleConfirmDelete} disabled={isDeleting}>
                            {isDeleting ? 'Deleting...' : 'Delete connection'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
