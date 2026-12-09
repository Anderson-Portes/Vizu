import { Head, Link, router, usePage } from '@inertiajs/react';
import { BarChart3, CheckCircle2, ChevronDown, Database, FileCode2, LayoutDashboard, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { ThemeToggle } from '@/components/ThemeToggle';
import { AUTH_ROUTES, getFlashStatus, getUserInitials } from '@/lib/auth';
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
    const statusMessage = getFlashStatus(page.flash);
    const initials = getUserInitials(currentUser?.name ?? '');

    function handleSignOut() {
        router.post(AUTH_ROUTES.LOGOUT);
    }

    return (
        <>
            <Head title="Dashboard — Vizu" />

            <div className="min-h-screen bg-muted/30 text-foreground">
                <header className="border-b bg-background">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
                        <div className="flex items-center gap-3">
                            <Link
                                href={AUTH_ROUTES.DASHBOARD}
                                className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight"
                            >
                                <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                    <BarChart3 className="size-4" aria-hidden="true" />
                                </span>
                                <span>Vizu</span>
                            </Link>
                            <Badge variant="secondary">Workspace</Badge>
                        </div>

                        <div className="flex items-center gap-2">
                            <ThemeToggle />
                            {currentUser && (
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" className="h-9 gap-2 px-2">
                                            <Avatar size="sm">
                                                <AvatarFallback>{initials}</AvatarFallback>
                                            </Avatar>
                                            <span className="hidden text-sm font-medium sm:inline-block">
                                                {currentUser.name}
                                            </span>
                                            <ChevronDown className="size-4 text-muted-foreground" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-56">
                                        <DropdownMenuLabel className="font-normal">
                                            <div className="flex flex-col space-y-1">
                                                <p className="text-sm leading-none font-medium">{currentUser.name}</p>
                                                <p className="text-xs leading-none text-muted-foreground">
                                                    {currentUser.email}
                                                </p>
                                            </div>
                                        </DropdownMenuLabel>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
                                            <LogOut />
                                            <span>Sign out</span>
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            )}
                        </div>
                    </div>
                </header>

                <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
                    {statusMessage && (
                        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
                            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                            <AlertDescription className="text-emerald-800 dark:text-emerald-200">
                                {statusMessage}
                            </AlertDescription>
                        </Alert>
                    )}

                    <div className="space-y-4">
                        <div>
                            <h1 className="text-2xl font-semibold tracking-tight">Workspace Overview</h1>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Signed in as {currentUser?.name ?? 'User'}. Connect your databases to start building
                                queries and dashboards.
                            </p>
                        </div>
                        <Separator />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-3">
                        <StatCard
                            label="Database Connections"
                            value={stats.connectionsCount}
                            description="PostgreSQL, MySQL, SQLite, ClickHouse & more"
                            icon={<Database className="size-4 text-muted-foreground" />}
                        />
                        <StatCard
                            label="Saved Queries"
                            value={stats.queriesCount}
                            description="Parameterized SQL questions ready for reuse"
                            icon={<FileCode2 className="size-4 text-muted-foreground" />}
                        />
                        <StatCard
                            label="Dashboards"
                            value={stats.dashboardsCount}
                            description="Concurrent multi-widget BI layouts"
                            icon={<LayoutDashboard className="size-4 text-muted-foreground" />}
                        />
                    </div>
                </main>
            </div>
        </>
    );
}

interface StatCardProps {
    label: string;
    value: number;
    description: string;
    icon: ReactNode;
}

function StatCard({ label, value, description, icon }: StatCardProps) {
    return (
        <Card>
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
}
