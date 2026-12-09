import { Link } from '@inertiajs/react';
import { AlertCircle, ArrowLeft } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AUTH_ROUTES } from '@/lib/auth';

export default function ResetLinkExpired() {
    return (
        <AuthLayout
            title="Reset link expired"
            heading="Reset link expired or invalid"
            subheading="This password reset link is no longer valid or has already been used"
            footer={
                <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                    <Link href={AUTH_ROUTES.LOGIN}>
                        <ArrowLeft />
                        Back to sign in
                    </Link>
                </Button>
            }
        >
            <div className="space-y-4">
                <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertTitle>Link no longer active</AlertTitle>
                    <AlertDescription>
                        Password reset links expire after 60 minutes and can only be used once. Request a fresh link to
                        continue.
                    </AlertDescription>
                </Alert>

                <Button className="w-full" asChild>
                    <Link href={AUTH_ROUTES.FORGOT_PASSWORD}>Request a new reset link</Link>
                </Button>
            </div>
        </AuthLayout>
    );
}
