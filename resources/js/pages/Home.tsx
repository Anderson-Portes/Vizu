import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BarChart3,
    ChevronDown,
    Database,
    LayoutDashboard,
    LogOut,
    ShieldCheck,
    TerminalSquare,
    Zap,
} from 'lucide-react';
import type { ReactNode } from 'react';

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
import { AUTH_ROUTES, getUserInitials } from '@/lib/auth';
import type { AuthSharedProps } from '@/types/auth';

interface HomeProps {
    isAuthenticated: boolean;
    supportedDrivers: string[];
}

const PREVIEW_BAR_HEIGHTS = [
    { label: 'Mon', heightClass: 'h-12' },
    { label: 'Tue', heightClass: 'h-20' },
    { label: 'Wed', heightClass: 'h-16' },
    { label: 'Thu', heightClass: 'h-28' },
    { label: 'Fri', heightClass: 'h-24' },
    { label: 'Sat', heightClass: 'h-32' },
];

export default function Home({ isAuthenticated, supportedDrivers }: HomeProps) {
    const page = usePage<AuthSharedProps>();
    const currentUser = page.props.auth?.user ?? null;
    const isSignedIn = isAuthenticated && currentUser !== null;
    const initials = getUserInitials(currentUser?.name ?? '');

    function handleSignOut() {
        router.post(AUTH_ROUTES.LOGOUT);
    }

    return (
        <>
            <Head title="Vizu — Self-Hosted BI & Dashboards" />

            <div className="flex min-h-screen flex-col bg-muted/30 text-foreground">
                <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-sm">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
                        <div className="flex items-center gap-3">
                            <Link
                                href={AUTH_ROUTES.HOME}
                                className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight"
                            >
                                <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                    <BarChart3 className="size-4" aria-hidden="true" />
                                </span>
                                <span>Vizu</span>
                            </Link>
                            <Badge variant="secondary" className="hidden sm:inline-flex">
                                Self-Hosted BI
                            </Badge>
                        </div>

                        <nav className="flex items-center gap-3">
                            <ThemeToggle />
                            {isSignedIn && currentUser ? (
                                <>
                                    <Button size="sm" asChild>
                                        <Link href={AUTH_ROUTES.DASHBOARD}>
                                            <LayoutDashboard />
                                            Open Workspace
                                        </Link>
                                    </Button>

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
                                                    <p className="text-sm leading-none font-medium">
                                                        {currentUser.name}
                                                    </p>
                                                    <p className="text-xs leading-none text-muted-foreground">
                                                        {currentUser.email}
                                                    </p>
                                                </div>
                                            </DropdownMenuLabel>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem asChild>
                                                <Link href={AUTH_ROUTES.DASHBOARD}>
                                                    <LayoutDashboard />
                                                    <span>Dashboard</span>
                                                </Link>
                                            </DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
                                                <LogOut />
                                                <span>Sign out</span>
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </>
                            ) : (
                                <>
                                    <Button variant="ghost" size="sm" asChild>
                                        <Link href={AUTH_ROUTES.LOGIN}>Sign in</Link>
                                    </Button>
                                    <Button size="sm" asChild>
                                        <Link href={AUTH_ROUTES.REGISTER}>Get started</Link>
                                    </Button>
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                <main className="mx-auto w-full max-w-6xl flex-1 space-y-14 px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
                    <section className="grid items-center gap-10 lg:grid-cols-12">
                        <div className="space-y-6 lg:col-span-7">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline">Built with Laravel Go &amp; Inertia React</Badge>
                                {isSignedIn && currentUser && (
                                    <Badge variant="secondary">Signed in as {currentUser.name}</Badge>
                                )}
                            </div>

                            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
                                Connect your databases. Build dashboards in real time.
                            </h1>

                            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                                Vizu brings self-hosted Business Intelligence to your data stack. Explore schemas at
                                runtime, execute read-only SQL safely, and load multi-widget dashboards concurrently.
                            </p>

                            <div className="flex flex-wrap items-center gap-3 pt-1">
                                {isSignedIn && currentUser ? (
                                    <Button size="lg" asChild>
                                        <Link href={AUTH_ROUTES.DASHBOARD}>
                                            Go to your Dashboard
                                            <ArrowRight />
                                        </Link>
                                    </Button>
                                ) : (
                                    <>
                                        <Button size="lg" asChild>
                                            <Link href={AUTH_ROUTES.REGISTER}>
                                                Create free account
                                                <ArrowRight />
                                            </Link>
                                        </Button>
                                        <Button variant="outline" size="lg" asChild>
                                            <Link href={AUTH_ROUTES.LOGIN}>Sign in to workspace</Link>
                                        </Button>
                                    </>
                                )}
                            </div>

                            <div className="space-y-2 pt-2">
                                <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                    Target Data Sources
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    {supportedDrivers.map((driver) => (
                                        <Badge key={driver} variant="outline">
                                            {driver}
                                        </Badge>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-5">
                            <Card className="shadow-md">
                                <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-base">Executive Revenue Overview</CardTitle>
                                        <Badge variant="secondary">Live SQL</Badge>
                                    </div>
                                    <CardDescription>Concurrent widget preview across connected stores</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-5">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="rounded-lg border bg-muted/40 p-3">
                                            <p className="text-xs text-muted-foreground">Active Queries</p>
                                            <p className="mt-1 text-xl font-semibold">1,482</p>
                                        </div>
                                        <div className="rounded-lg border bg-muted/40 p-3">
                                            <p className="text-xs text-muted-foreground">Avg Latency</p>
                                            <p className="mt-1 text-xl font-semibold">18 ms</p>
                                        </div>
                                    </div>

                                    <div className="rounded-lg border bg-background p-4">
                                        <div className="flex h-36 items-end justify-between gap-3">
                                            {PREVIEW_BAR_HEIGHTS.map((bar) => (
                                                <div
                                                    key={bar.label}
                                                    className="flex flex-1 flex-col items-center gap-2"
                                                >
                                                    <div
                                                        className={`w-full rounded-t-md bg-primary/85 transition-all ${bar.heightClass}`}
                                                    />
                                                    <span className="text-[11px] text-muted-foreground">
                                                        {bar.label}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </section>

                    <Separator />

                    <section className="grid gap-6 md:grid-cols-3">
                        <FeatureCard
                            icon={<Database className="size-5 text-primary" />}
                            title="Multi-Database Connectors"
                            description="Connect PostgreSQL, MySQL, SQLite, ClickHouse, and SQL Server dynamically using Go's database/sql pooling."
                        />
                        <FeatureCard
                            icon={<ShieldCheck className="size-5 text-primary" />}
                            title="Safe SQL & Schema Explorer"
                            description="Inspect tables and columns at runtime while enforcing read-only guardrails and per-widget timeouts."
                            badgeIcon={<TerminalSquare className="size-3.5" />}
                        />
                        <FeatureCard
                            icon={<Zap className="size-5 text-primary" />}
                            title="Concurrent Widget Engine"
                            description="Run every dashboard chart in parallel with native Go goroutines so heavy queries never block other cards."
                        />
                    </section>
                </main>

                <footer className="border-t bg-background">
                    <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-6 text-xs text-muted-foreground sm:px-6 lg:px-8">
                        <span>Vizu — Self-Hosted Business Intelligence</span>
                        <span>Powered by Laravel Go &amp; Inertia React</span>
                    </div>
                </footer>
            </div>
        </>
    );
}

interface FeatureCardProps {
    icon: ReactNode;
    title: string;
    description: string;
    badgeIcon?: ReactNode;
}

function FeatureCard({ icon, title, description, badgeIcon }: FeatureCardProps) {
    return (
        <Card>
            <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-muted">{icon}</div>
                    {badgeIcon && <span className="text-muted-foreground">{badgeIcon}</span>}
                </div>
                <CardTitle className="text-base">{title}</CardTitle>
                <CardDescription className="text-sm leading-relaxed">{description}</CardDescription>
            </CardHeader>
        </Card>
    );
}
