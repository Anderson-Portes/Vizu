import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Database, FileCode2, LayoutDashboard, Plus } from 'lucide-react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { AppLayout } from '@/layouts/AppLayout';
import { CONNECTION_ROUTES } from '@/lib/connections';
import { DASHBOARD_ROUTES } from '@/lib/dashboards';
import { QUERY_ROUTES } from '@/lib/queries';
import type { AuthSharedProps } from '@/types/auth';

interface DashboardStats {
    connectionsCount: number;
    queriesCount: number;
    dashboardsCount: number;
}

interface DashboardProps {
    stats: DashboardStats;
}

export default function Dashboard({ stats }: DashboardProps) {
    const page = usePage<AuthSharedProps>();
    const currentUser = page.props.auth?.user ?? null;

    return (
        <AppLayout title="Dashboard" activeNav="dashboard">
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Workspace Overview</h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Signed in as {currentUser?.name ?? 'User'}. Connect your databases to start exploring
                            schemas and building dashboards.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href={CONNECTION_ROUTES.INDEX}>
                                Manage Connections
                                <ArrowRight />
                            </Link>
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={QUERY_ROUTES.CREATE}>
                                <FileCode2 />
                                SQL Editor
                            </Link>
                        </Button>
                        <Button asChild>
                            <Link href={CONNECTION_ROUTES.CREATE}>
                                <Plus />
                                New Connection
                            </Link>
                        </Button>
                    </div>
                </div>
                <Separator />
            </div>

            <div className="grid gap-6 sm:grid-cols-3">
                <StatCard
                    label="Database Connections"
                    value={stats.connectionsCount}
                    description="PostgreSQL, MySQL, MariaDB & SQLite sources"
                    href={CONNECTION_ROUTES.INDEX}
                    icon={<Database className="size-4 text-muted-foreground" />}
                />
                <StatCard
                    label="Saved Queries"
                    value={stats.queriesCount}
                    description="Parameterized SQL questions ready for reuse"
                    href={QUERY_ROUTES.INDEX}
                    icon={<FileCode2 className="size-4 text-muted-foreground" />}
                />
                <StatCard
                    label="Dashboards"
                    value={stats.dashboardsCount}
                    description="Concurrent multi-widget BI layouts"
                    href={DASHBOARD_ROUTES.INDEX}
                    icon={<LayoutDashboard className="size-4 text-muted-foreground" />}
                />
            </div>
        </AppLayout>
    );
}

interface StatCardProps {
    label: string;
    value: number;
    description: string;
    href?: string;
    icon: ReactNode;
}

function StatCard({ label, value, description, href, icon }: StatCardProps) {
    const card = (
        <Card className={href ? 'transition-colors hover:border-primary/50 hover:bg-accent/30' : undefined}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
                {icon}
            </CardHeader>
            <CardContent className="space-y-1">
                <div className="text-3xl font-semibold tracking-tight">{value}</div>
                <CardDescription className="text-xs">{description}</CardDescription>
            </CardContent>
        </Card>
    );

    if (!href) {
        return card;
    }

    return (
        <Link href={href} className="block">
            {card}
        </Link>
    );
}
