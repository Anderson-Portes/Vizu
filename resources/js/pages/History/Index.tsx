import { Link, router } from '@inertiajs/react';
import { ArrowUpRight, CheckCircle2, History, Search, XCircle } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AppLayout } from '@/layouts/AppLayout';
import { HISTORY_ROUTES } from '@/lib/collections';
import { QUERY_ROUTES } from '@/lib/queries';
import type { QueryExecutionRecord } from '@/types/collections';

const ALL_VALUE = '__all__';

interface HistoryIndexProps {
    executions: QueryExecutionRecord[];
    filters: {
        status: string;
        source: string;
    };
}

export default function Index({ executions, filters }: HistoryIndexProps) {
    const [searchTerm, setSearchTerm] = useState('');

    const normalized = searchTerm.trim().toLowerCase();
    const filteredExecutions = executions.filter((item) => {
        if (!normalized) {
            return true;
        }

        return (
            item.sql_text.toLowerCase().includes(normalized) ||
            (item.connection?.name.toLowerCase().includes(normalized) ?? false) ||
            (item.query?.name.toLowerCase().includes(normalized) ?? false) ||
            (item.error_message?.toLowerCase().includes(normalized) ?? false)
        );
    });

    function handleFilterChange(patch: { status?: string; source?: string }) {
        const nextStatus = patch.status !== undefined ? patch.status : filters.status;
        const nextSource = patch.source !== undefined ? patch.source : filters.source;

        const query: Record<string, string> = {};
        if (nextStatus) {
            query.status = nextStatus;
        }
        if (nextSource) {
            query.source = nextSource;
        }

        router.get(HISTORY_ROUTES.INDEX, query, { preserveState: true, preserveScroll: true });
    }

    return (
        <AppLayout title="Query Execution History" activeNav="history">
            <div className="space-y-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Execution History</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Audit log of recent SQL workbench runs, dashboard widget refreshes, public views, and scheduled
                        reports.
                    </p>
                </div>
                <Separator />
            </div>

            {executions.length === 0 && !filters.status && !filters.source ? (
                <Card>
                    <CardHeader className="items-center py-12 text-center">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
                            <History className="size-6 text-muted-foreground" />
                        </div>
                        <CardTitle>No executions recorded yet</CardTitle>
                        <CardDescription className="max-w-md">
                            Run queries in the SQL workbench or refresh a dashboard to see latency, row counts, and SQL
                            history here.
                        </CardDescription>
                    </CardHeader>
                </Card>
            ) : (
                <Card>
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-64">
                                <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                                <Input
                                    value={searchTerm}
                                    onChange={(event) => setSearchTerm(event.target.value)}
                                    placeholder="Filter SQL, connection, error..."
                                    className="pl-8"
                                />
                            </div>

                            <Select
                                value={filters.status || ALL_VALUE}
                                onValueChange={(val) => handleFilterChange({ status: val === ALL_VALUE ? '' : val })}
                            >
                                <SelectTrigger className="w-36">
                                    <SelectValue placeholder="All statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_VALUE}>All statuses</SelectItem>
                                    <SelectItem value="ok">Succeeded</SelectItem>
                                    <SelectItem value="error">Failed</SelectItem>
                                </SelectContent>
                            </Select>

                            <Select
                                value={filters.source || ALL_VALUE}
                                onValueChange={(val) => handleFilterChange({ source: val === ALL_VALUE ? '' : val })}
                            >
                                <SelectTrigger className="w-40">
                                    <SelectValue placeholder="All sources" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_VALUE}>All sources</SelectItem>
                                    <SelectItem value="workbench">Workbench</SelectItem>
                                    <SelectItem value="dashboard">Dashboard</SelectItem>
                                    <SelectItem value="public">Public share</SelectItem>
                                    <SelectItem value="schedule">Schedule</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <Badge variant="secondary">{filteredExecutions.length} runs</Badge>
                    </CardHeader>

                    <CardContent className="p-0">
                        {filteredExecutions.length === 0 ? (
                            <p className="py-10 text-center text-sm text-muted-foreground">
                                No matching execution records found.
                            </p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="pl-6">Status</TableHead>
                                        <TableHead>Source</TableHead>
                                        <TableHead>Connection / Context</TableHead>
                                        <TableHead>SQL Query</TableHead>
                                        <TableHead>Metrics</TableHead>
                                        <TableHead className="pr-6 text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredExecutions.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="pl-6">
                                                {item.status === 'ok' ? (
                                                    <Badge variant="secondary" className="gap-1">
                                                        <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                                                        OK
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="destructive" className="gap-1">
                                                        <XCircle className="size-3" />
                                                        Error
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="text-[11px] capitalize">
                                                    {item.source}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                <div className="space-y-0.5">
                                                    <div className="font-medium">
                                                        {item.connection?.name ?? `#${item.connection_id}`}
                                                    </div>
                                                    {item.query && (
                                                        <div className="text-muted-foreground">{item.query.name}</div>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="max-w-sm">
                                                <div className="truncate font-mono text-xs" title={item.sql_text}>
                                                    {item.sql_text}
                                                </div>
                                                {item.error_message && (
                                                    <div
                                                        className="truncate text-[11px] text-destructive"
                                                        title={item.error_message}
                                                    >
                                                        {item.error_message}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {item.row_count} rows · {item.duration_ms} ms
                                            </TableCell>
                                            <TableCell className="pr-6 text-right">
                                                <Button variant="ghost" size="sm" asChild>
                                                    <Link
                                                        href={QUERY_ROUTES.CREATE_WITH_SQL(
                                                            item.connection_id,
                                                            item.sql_text,
                                                        )}
                                                    >
                                                        Open
                                                        <ArrowUpRight />
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>
            )}
        </AppLayout>
    );
}

