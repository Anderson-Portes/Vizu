import { Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Columns3,
    Eye,
    FileCode2,
    KeyRound,
    Link2,
    Pencil,
    PlugZap,
    Search,
    Table2,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/layouts/AppLayout';
import { CONNECTION_ROUTES, formatConnectionTarget, getDriverMeta, getTestStatusMeta } from '@/lib/connections';
import { QUERY_ROUTES } from '@/lib/queries';
import type { ConnectionRecord, SchemaOverview } from '@/types/connections';

interface ShowProps {
    connection: ConnectionRecord;
    schema: SchemaOverview;
}

export default function Show({ connection, schema }: ShowProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const driverMeta = getDriverMeta(connection.driver);
    const statusMeta = getTestStatusMeta(connection.last_test_status);

    const normalizedSearch = searchQuery.trim().toLowerCase();
    const filteredTables = schema.tables.filter((table) => table.name.toLowerCase().includes(normalizedSearch));
    const filteredViews = schema.views.filter((view) => view.name.toLowerCase().includes(normalizedSearch));

    function handleSelectTable(tableName: string) {
        router.get(
            CONNECTION_ROUTES.SHOW(connection.id),
            { table: tableName },
            { preserveScroll: true, preserveState: true },
        );
    }

    function handleDelete() {
        setIsDeleting(true);
        router.delete(CONNECTION_ROUTES.DESTROY(connection.id), {
            onFinish: () => {
                setIsDeleting(false);
                setDeleteDialogOpen(false);
            },
        });
    }

    return (
        <AppLayout title={connection.name} activeNav="connections">
            <div className="space-y-4">
                <div>
                    <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                        <Link href={CONNECTION_ROUTES.INDEX}>
                            <ArrowLeft />
                            Back to connections
                        </Link>
                    </Button>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-2xl font-semibold tracking-tight">{connection.name}</h1>
                            <Badge variant="outline">{driverMeta.label}</Badge>
                            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        </div>
                        <p className="font-mono text-xs text-muted-foreground">{formatConnectionTarget(connection)}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild>
                            <Link href={QUERY_ROUTES.CREATE_FOR_CONNECTION(connection.id)}>
                                <FileCode2 />
                                SQL Editor
                            </Link>
                        </Button>
                        <Button variant="outline" onClick={() => router.post(CONNECTION_ROUTES.TEST(connection.id))}>
                            <PlugZap />
                            Test Connection
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={CONNECTION_ROUTES.EDIT(connection.id)}>
                                <Pencil />
                                Edit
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

            {schema.error && (
                <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertTitle>Schema inspection failed</AlertTitle>
                    <AlertDescription>{schema.error}</AlertDescription>
                </Alert>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-4">
                    <CardHeader className="space-y-3">
                        <div className="flex items-center justify-between">
                            <CardTitle className="text-base">Schema Explorer</CardTitle>
                            <Badge variant="secondary">{schema.tables.length} tables</Badge>
                        </div>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                            <Input
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                placeholder="Filter tables or views..."
                                className="pl-8"
                            />
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-1">
                            <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Tables</p>
                            {filteredTables.length === 0 ? (
                                <p className="py-2 text-xs text-muted-foreground">No matching tables found.</p>
                            ) : (
                                <div className="max-h-80 space-y-1 overflow-y-auto pr-1">
                                    {filteredTables.map((table) => {
                                        const isSelected = schema.selectedTable?.name === table.name;

                                        return (
                                            <Button
                                                key={`${table.schema}.${table.name}`}
                                                variant={isSelected ? 'secondary' : 'ghost'}
                                                size="sm"
                                                className="w-full justify-between font-normal"
                                                onClick={() => handleSelectTable(table.name)}
                                            >
                                                <span className="inline-flex items-center gap-2 truncate">
                                                    <Table2 className="size-3.5 shrink-0 text-muted-foreground" />
                                                    <span className="truncate">{table.name}</span>
                                                </span>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {table.schema}
                                                </span>
                                            </Button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {filteredViews.length > 0 && (
                            <div className="space-y-1 border-t pt-3">
                                <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                    Views ({filteredViews.length})
                                </p>
                                <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                                    {filteredViews.map((view) => (
                                        <div
                                            key={`${view.schema}.${view.name}`}
                                            className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-sm text-muted-foreground"
                                        >
                                            <span className="inline-flex items-center gap-2 truncate">
                                                <Eye className="size-3.5 shrink-0" />
                                                <span className="truncate">{view.name}</span>
                                            </span>
                                            <span className="text-[11px]">{view.schema}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card className="lg:col-span-8">
                    {!schema.selectedTable ? (
                        <CardHeader className="items-center py-12 text-center">
                            <Table2 className="mb-2 size-8 text-muted-foreground" />
                            <CardTitle className="text-base">No table selected</CardTitle>
                            <CardDescription>
                                Select a table from the schema explorer to inspect columns, indexes, and foreign keys.
                            </CardDescription>
                        </CardHeader>
                    ) : (
                        <>
                            <CardHeader>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <CardTitle className="font-mono text-lg">{schema.selectedTable.name}</CardTitle>
                                        <CardDescription>Schema: {schema.selectedTable.schema}</CardDescription>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Badge variant="outline">{schema.selectedTable.columns.length} columns</Badge>
                                        <Button variant="outline" size="sm" asChild>
                                            <Link
                                                href={QUERY_ROUTES.CREATE_FOR_TABLE(
                                                    connection.id,
                                                    schema.selectedTable.name,
                                                )}
                                            >
                                                <FileCode2 />
                                                Query Table
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <Tabs defaultValue="columns">
                                    <TabsList>
                                        <TabsTrigger value="columns">
                                            <Columns3 className="size-3.5" />
                                            Columns ({schema.selectedTable.columns.length})
                                        </TabsTrigger>
                                        <TabsTrigger value="indexes">
                                            <KeyRound className="size-3.5" />
                                            Indexes ({schema.selectedTable.indexes.length})
                                        </TabsTrigger>
                                        <TabsTrigger value="foreign-keys">
                                            <Link2 className="size-3.5" />
                                            Foreign Keys ({schema.selectedTable.foreignKeys.length})
                                        </TabsTrigger>
                                    </TabsList>

                                    <TabsContent value="columns" className="pt-4">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Column</TableHead>
                                                    <TableHead>Type</TableHead>
                                                    <TableHead>Nullable</TableHead>
                                                    <TableHead>Default</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {schema.selectedTable.columns.map((col) => (
                                                    <TableRow key={col.name}>
                                                        <TableCell className="font-mono text-xs font-medium">
                                                            <span className="inline-flex items-center gap-2">
                                                                <span>{col.name}</span>
                                                                {col.autoIncrement && (
                                                                    <Badge variant="secondary">auto</Badge>
                                                                )}
                                                            </span>
                                                        </TableCell>
                                                        <TableCell className="font-mono text-xs text-muted-foreground">
                                                            {col.type}
                                                        </TableCell>
                                                        <TableCell>
                                                            <Badge variant={col.nullable ? 'outline' : 'secondary'}>
                                                                {col.nullable ? 'NULL' : 'NOT NULL'}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell className="font-mono text-xs text-muted-foreground">
                                                            {col.default ?? '—'}
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </TabsContent>

                                    <TabsContent value="indexes" className="pt-4">
                                        {schema.selectedTable.indexes.length === 0 ? (
                                            <p className="py-6 text-center text-sm text-muted-foreground">
                                                No indexes reported for this table.
                                            </p>
                                        ) : (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>Index Name</TableHead>
                                                        <TableHead>Columns</TableHead>
                                                        <TableHead>Flags</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {schema.selectedTable.indexes.map((idx) => (
                                                        <TableRow key={idx.name}>
                                                            <TableCell className="font-mono text-xs font-medium">
                                                                {idx.name}
                                                            </TableCell>
                                                            <TableCell className="font-mono text-xs text-muted-foreground">
                                                                {idx.columns.join(', ') || '—'}
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="flex gap-1.5">
                                                                    {idx.primary && <Badge>PRIMARY</Badge>}
                                                                    {idx.unique && (
                                                                        <Badge variant="secondary">UNIQUE</Badge>
                                                                    )}
                                                                    {!idx.primary && !idx.unique && (
                                                                        <Badge variant="outline">INDEX</Badge>
                                                                    )}
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        )}
                                    </TabsContent>

                                    <TabsContent value="foreign-keys" className="pt-4">
                                        {schema.selectedTable.foreignKeys.length === 0 ? (
                                            <p className="py-6 text-center text-sm text-muted-foreground">
                                                No foreign keys defined on this table.
                                            </p>
                                        ) : (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>Columns</TableHead>
                                                        <TableHead>References</TableHead>
                                                        <TableHead>On Delete</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {schema.selectedTable.foreignKeys.map((fk, idx) => (
                                                        <TableRow key={`${fk.foreignTable}-${idx}`}>
                                                            <TableCell className="font-mono text-xs font-medium">
                                                                {fk.columns.join(', ')}
                                                            </TableCell>
                                                            <TableCell className="font-mono text-xs text-muted-foreground">
                                                                {fk.foreignTable} ({fk.foreignColumns.join(', ')})
                                                            </TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline">{fk.onDelete}</Badge>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        )}
                                    </TabsContent>
                                </Tabs>
                            </CardContent>
                        </>
                    )}
                </Card>
            </div>

            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete connection</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete &ldquo;{connection.name}&rdquo;? This action cannot be
                            undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteDialogOpen(false)} disabled={isDeleting}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                            {isDeleting ? 'Deleting...' : 'Delete connection'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
