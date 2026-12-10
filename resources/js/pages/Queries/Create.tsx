import { Link } from '@inertiajs/react';
import { ArrowLeft, Blocks, Code2, Database, Plus } from 'lucide-react';
import { useState } from 'react';

import { SqlWorkbench } from '@/components/queries/SqlWorkbench';
import { VisualQueryBuilder } from '@/components/queries/VisualQueryBuilder';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppLayout } from '@/layouts/AppLayout';
import { CONNECTION_ROUTES } from '@/lib/connections';
import { QUERY_ROUTES } from '@/lib/queries';
import type { CollectionRecord } from '@/types/collections';
import type { ConnectionRecord } from '@/types/connections';

interface CreateProps {
    connections: ConnectionRecord[];
    collections?: CollectionRecord[];
    initialConnectionId: number | null;
    initialSql: string;
}

export default function Create({ connections, collections = [], initialConnectionId, initialSql }: CreateProps) {
    const [activeTab, setActiveTab] = useState<'sql' | 'visual'>('sql');
    const [editorSeed, setEditorSeed] = useState<{
        key: number;
        connectionId: number | null;
        sql: string;
        autoRun: boolean;
    }>({
        key: 0,
        connectionId: initialConnectionId,
        sql: initialSql,
        autoRun: false,
    });

    function handleOpenFromVisualBuilder(connectionId: number, sql: string) {
        setEditorSeed((prev) => ({
            key: prev.key + 1,
            connectionId,
            sql,
            autoRun: true,
        }));
        setActiveTab('sql');
    }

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
                        Write SQL directly or assemble queries visually from any connected database, CSV, Excel, or JSON
                        source.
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
                            Create a PostgreSQL, MySQL, MariaDB, SQLite, CSV, Excel, or JSON connection before querying.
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
                <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'sql' | 'visual')}>
                    <TabsList>
                        <TabsTrigger value="sql">
                            <Code2 className="size-3.5" />
                            SQL Editor
                        </TabsTrigger>
                        <TabsTrigger value="visual">
                            <Blocks className="size-3.5" />
                            Visual Builder
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="sql" className="pt-4">
                        <SqlWorkbench
                            key={editorSeed.key}
                            mode="create"
                            connections={connections}
                            collections={collections}
                            initialConnectionId={editorSeed.connectionId}
                            initialSql={editorSeed.sql}
                            autoRun={editorSeed.autoRun}
                        />
                    </TabsContent>

                    <TabsContent value="visual" className="pt-4">
                        <VisualQueryBuilder
                            connections={connections}
                            initialConnectionId={editorSeed.connectionId}
                            onOpenInSqlEditor={handleOpenFromVisualBuilder}
                        />
                    </TabsContent>
                </Tabs>
            )}
        </AppLayout>
    );
}
