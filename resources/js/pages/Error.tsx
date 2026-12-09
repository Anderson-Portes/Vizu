import { Link } from '@inertiajs/react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { ThemeToggle } from '@/components/ThemeToggle';
import { AUTH_ROUTES } from '@/lib/auth';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <div className="relative flex min-h-screen items-center justify-center bg-muted/30 px-6 text-foreground">
            <div className="fixed top-4 right-4">
                <ThemeToggle />
            </div>
            <Card className="w-full max-w-md text-center">
                <CardHeader className="items-center">
                    <Badge variant="secondary" className="mb-2 text-sm font-semibold">
                        {error.status}
                    </Badge>
                    <CardTitle>Something went wrong</CardTitle>
                    <CardDescription>{error.message}</CardDescription>
                </CardHeader>
                <CardFooter className="justify-center">
                    <Button variant="outline" asChild>
                        <Link href={AUTH_ROUTES.HOME}>Back to home</Link>
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
}
