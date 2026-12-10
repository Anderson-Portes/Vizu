import { Link } from '@inertiajs/react';
import { ArrowLeft, Database, Plus } from 'lucide-react';

import { SqlWorkbench } from '@/components/queries/SqlWorkbench';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { AppLayout } from '@/layouts/AppLayout';
import { CONNECTION_ROUTES } from '@/lib/connections';
import { QUERY_ROUTES } from '@/lib/queries';
import type { ConnectionRecord } from '@/types/connections';

interface CreateProps {
    connections: ConnectionRecord[];
    initialConnectionId: number | null;
    initialSql: string;
}

export default function Create({ connections, initialConnectionId, initialSql }: CreateProps) {
    return (
        <AppLayout title="SQL Editor" activeNav="queries">
            <div className="space-y-4">
                <div>
                    <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                        <Link href={QUERY_ROUTES.INDEX}>
                            <ArrowLeft />
                            Back to saved queries
                        </Link>
                    </Button>
                </div>

                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">SQL Workbench</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Select a connected database, write a read-only SQL query, inspect results, and save it for
                        dashboards.
                    </p>
                </div>
                <Separator />
            </div>

            {connections.length === 0 ? (
                <Card>
                    <CardHeader className="items-center py-12 text-center">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
                            <Database className="size-6 text-muted-foreground" />
                        </div>
                        <CardTitle>No database connections available</CardTitle>
                        <CardDescription className="max-w-md">
                            Create a PostgreSQL, MySQL, MariaDB, or SQLite connection before running SQL queries.
                        </CardDescription>
                        <div className="pt-4">
                            <Button asChild>
                                <Link href={CONNECTION_ROUTES.CREATE}>
                                    <Plus />
                                    Add Connection
                                </Link>
                            </Button>
                        </div>
                    </CardHeader>
                </Card>
            ) : (
                <SqlWorkbench
                    mode="create"
                    connections={connections}
                    initialConnectionId={initialConnectionId}
                    initialSql={initialSql}
                />
            )}
        </AppLayout>
    );
}

