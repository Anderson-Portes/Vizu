import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    BarChart3,
    CheckCircle2,
    ChevronDown,
    Database,
    FileCode2,
    Folder,
    History,
    LayoutDashboard,
    LayoutGrid,
    LogOut,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { ThemeToggle } from '@/components/ThemeToggle';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AUTH_ROUTES, getFlashStatus, getUserInitials } from '@/lib/auth';
import { COLLECTION_ROUTES, HISTORY_ROUTES } from '@/lib/collections';
import { CONNECTION_ROUTES } from '@/lib/connections';
import { DASHBOARD_ROUTES } from '@/lib/dashboards';
import { QUERY_ROUTES } from '@/lib/queries';
import type { AuthSharedProps } from '@/types/auth';

interface AppLayoutProps {
    title: string;
    activeNav?: 'dashboard' | 'connections' | 'queries' | 'dashboards' | 'collections' | 'history';
    children: ReactNode;
}

function getFlashError(flash: Record<string, unknown> | undefined): string | null {
    if (!flash) {
        return null;
    }

    const value = flash.error;
    if (typeof value !== 'string') {
        return null;
    }

    const trimmed = value.trim();
    if (!trimmed) {
        return null;
    }

    return trimmed;
}

export function AppLayout({ title, activeNav = 'dashboard', children }: AppLayoutProps) {
    const page = usePage<AuthSharedProps>();
    const currentUser = page.props.auth?.user ?? null;
    const statusMessage = getFlashStatus(page.flash);
    const errorMessage = getFlashError(page.flash);
    const initials = getUserInitials(currentUser?.name ?? '');

    function handleSignOut() {
        router.post(AUTH_ROUTES.LOGOUT);
    }

    return (
        <>
            <Head title={`${title} — Vizu`} />

            <div className="min-h-screen bg-muted/30 text-foreground">
                <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-sm print:hidden">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
                        <div className="flex items-center gap-6">
                            <div className="flex items-center gap-2.5">
                                <Link
                                    href={AUTH_ROUTES.DASHBOARD}
                                    className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight"
                                >
                                    <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                        <BarChart3 className="size-4" aria-hidden="true" />
                                    </span>
                                    <span>Vizu</span>
                                </Link>
                                <Badge variant="secondary" className="hidden sm:inline-flex">
                                    Workspace
                                </Badge>
                            </div>

                            <nav className="flex items-center gap-1">
                                <Button variant={activeNav === 'dashboard' ? 'secondary' : 'ghost'} size="sm" asChild>
                                    <Link href={AUTH_ROUTES.DASHBOARD}>
                                        <LayoutDashboard />
                                        <span className="hidden sm:inline">Overview</span>
                                    </Link>
                                </Button>
                                <Button variant={activeNav === 'connections' ? 'secondary' : 'ghost'} size="sm" asChild>
                                    <Link href={CONNECTION_ROUTES.INDEX}>
                                        <Database />
                                        <span>Connections</span>
                                    </Link>
                                </Button>
                                <Button variant={activeNav === 'queries' ? 'secondary' : 'ghost'} size="sm" asChild>
                                    <Link href={QUERY_ROUTES.INDEX}>
                                        <FileCode2 />
                                        <span>Queries</span>
                                    </Link>
                                </Button>
                                <Button variant={activeNav === 'dashboards' ? 'secondary' : 'ghost'} size="sm" asChild>
                                    <Link href={DASHBOARD_ROUTES.INDEX}>
                                        <LayoutGrid />
                                        <span>Dashboards</span>
                                    </Link>
                                </Button>
                                <Button variant={activeNav === 'collections' ? 'secondary' : 'ghost'} size="sm" asChild>
                                    <Link href={COLLECTION_ROUTES.INDEX}>
                                        <Folder />
                                        <span className="hidden md:inline">Collections</span>
                                    </Link>
                                </Button>
                                <Button variant={activeNav === 'history' ? 'secondary' : 'ghost'} size="sm" asChild>
                                    <Link href={HISTORY_ROUTES.INDEX}>
                                        <History />
                                        <span className="hidden md:inline">History</span>
                                    </Link>
                                </Button>
                            </nav>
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

                <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
                    {statusMessage && (
                        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
                            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                            <AlertDescription className="text-emerald-800 dark:text-emerald-200">
                                {statusMessage}
                            </AlertDescription>
                        </Alert>
                    )}

                    {errorMessage && (
                        <Alert variant="destructive">
                            <AlertCircle className="size-4" />
                            <AlertDescription>{errorMessage}</AlertDescription>
                        </Alert>
                    )}

                    {children}
                </main>
            </div>
        </>
    );
}
