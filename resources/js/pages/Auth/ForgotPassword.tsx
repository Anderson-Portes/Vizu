import { Form, Link } from '@inertiajs/react';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AUTH_ROUTES } from '@/lib/auth';

interface ForgotPasswordFormFields {
    email: string;
}

export default function ForgotPassword() {
    return (
        <AuthLayout
            title="Forgot password"
            heading="Reset your password"
            subheading="Enter your email address and we will send you a password reset link"
            footer={
                <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                    <Link href={AUTH_ROUTES.LOGIN}>
                        <ArrowLeft />
                        Back to sign in
                    </Link>
                </Button>
            }
        >
            <Form<ForgotPasswordFormFields> action={AUTH_ROUTES.FORGOT_PASSWORD} method="post" className="space-y-4">
                {({ errors, processing }) => (
                    <>
                        <div className="space-y-2">
                            <Label htmlFor="email">Email address</Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                required
                                autoFocus
                                autoComplete="email"
                                placeholder="you@company.com"
                                aria-invalid={Boolean(errors.email)}
                            />
                            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                        </div>

                        <Button type="submit" disabled={processing} className="w-full">
                            {processing ? <Loader2 className="animate-spin" /> : <Mail />}
                            {processing ? 'Sending reset link...' : 'Send password reset link'}
                        </Button>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
