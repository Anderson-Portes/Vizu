import { Head, Link, usePage } from '@inertiajs/react';
import { BarChart3, CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ThemeToggle } from '@/components/ThemeToggle';
import { AUTH_ROUTES, getFlashStatus } from '@/lib/auth';

interface AuthLayoutProps {
    title: string;
    heading: string;
    subheading: string;
    children: ReactNode;
    footer?: ReactNode;
}

export function AuthLayout({ title, heading, subheading, children, footer }: AuthLayoutProps) {
    const page = usePage();
    const statusMessage = getFlashStatus(page.flash);

    return (
        <>
            <Head title={`${title} — Vizu`} />

            <div className="relative flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-10 text-foreground">
                <div className="fixed top-4 right-4">
                    <ThemeToggle />
                </div>
                <div className="w-full max-w-md space-y-6">
                    <div className="flex flex-col items-center text-center">
                        <Link
                            href={AUTH_ROUTES.HOME}
                            className="inline-flex items-center gap-2.5 rounded-lg px-2 py-1 text-lg font-semibold tracking-tight transition-opacity hover:opacity-80"
                        >
                            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                                <BarChart3 className="size-5" aria-hidden="true" />
                            </span>
                            <span>Vizu</span>
                        </Link>
                    </div>

                    <Card className="shadow-md">
                        <CardHeader className="text-center">
                            <CardTitle className="text-xl">{heading}</CardTitle>
                            <CardDescription>{subheading}</CardDescription>
                        </CardHeader>

                        <CardContent className="space-y-4">
                            {statusMessage && (
                                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
                                    <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                                    <AlertDescription className="text-emerald-800 dark:text-emerald-200">
                                        {statusMessage}
                                    </AlertDescription>
                                </Alert>
                            )}

                            {children}
                        </CardContent>

                        {footer && (
                            <CardFooter className="justify-center border-t pt-6 text-sm text-muted-foreground">
                                {footer}
                            </CardFooter>
                        )}
                    </Card>
                </div>
            </div>
        </>
    );
}
