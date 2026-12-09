import { Form, Link } from '@inertiajs/react';
import { ArrowLeft, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AUTH_ROUTES } from '@/lib/auth';

interface ResetPasswordProps {
    token: string;
    email: string;
}

interface ResetPasswordFormFields {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
}

export default function ResetPassword({ token, email }: ResetPasswordProps) {
    return (
        <AuthLayout
            title="Set new password"
            heading="Choose a new password"
            subheading="Enter and confirm your new password to regain access"
            footer={
                <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                    <Link href={AUTH_ROUTES.LOGIN}>
                        <ArrowLeft />
                        Back to sign in
                    </Link>
                </Button>
            }
        >
            <Form<ResetPasswordFormFields> action={AUTH_ROUTES.RESET_PASSWORD} method="post" className="space-y-4">
                {({ errors, processing }) => (
                    <>
                        <input type="hidden" name="token" value={token} />

                        <div className="space-y-2">
                            <Label htmlFor="email">Email address</Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                value={email}
                                readOnly
                                required
                                autoComplete="username"
                                aria-invalid={Boolean(errors.email)}
                                className="bg-muted text-muted-foreground"
                            />
                            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="password">New password</Label>
                            <Input
                                id="password"
                                type="password"
                                name="password"
                                required
                                autoFocus
                                autoComplete="new-password"
                                placeholder="Minimum 8 characters"
                                aria-invalid={Boolean(errors.password)}
                            />
                            {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="password_confirmation">Confirm new password</Label>
                            <Input
                                id="password_confirmation"
                                type="password"
                                name="password_confirmation"
                                required
                                autoComplete="new-password"
                                placeholder="Re-enter your new password"
                                aria-invalid={Boolean(errors.password_confirmation)}
                            />
                            {errors.password_confirmation && (
                                <p className="text-xs text-destructive">{errors.password_confirmation}</p>
                            )}
                        </div>

                        <Button type="submit" disabled={processing} className="w-full">
                            {processing && <Loader2 className="animate-spin" />}
                            {processing ? 'Resetting password...' : 'Reset password'}
                        </Button>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
