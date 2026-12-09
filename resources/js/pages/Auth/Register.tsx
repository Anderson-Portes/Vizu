import { Form, Link } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AUTH_ROUTES, getPasswordStrength } from '@/lib/auth';

interface RegisterFormFields {
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
}

export default function Register() {
    const [passwordPreview, setPasswordPreview] = useState('');
    const strengthInfo = getPasswordStrength(passwordPreview);

    return (
        <AuthLayout
            title="Create account"
            heading="Create your account"
            subheading="Start building connected dashboards in Vizu"
            footer={
                <span className="inline-flex items-center gap-1">
                    <span>Already have an account?</span>
                    <Button variant="link" size="sm" className="h-auto p-0" asChild>
                        <Link href={AUTH_ROUTES.LOGIN}>Sign in</Link>
                    </Button>
                </span>
            }
        >
            <Form<RegisterFormFields> action={AUTH_ROUTES.REGISTER} method="post" className="space-y-4">
                {({ errors, processing }) => (
                    <>
                        <div className="space-y-2">
                            <Label htmlFor="name">Full name</Label>
                            <Input
                                id="name"
                                type="text"
                                name="name"
                                required
                                autoFocus
                                autoComplete="name"
                                placeholder="Ada Lovelace"
                                aria-invalid={Boolean(errors.name)}
                            />
                            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="email">Email address</Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                required
                                autoComplete="email"
                                placeholder="you@company.com"
                                aria-invalid={Boolean(errors.email)}
                            />
                            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="password">Password</Label>
                            <Input
                                id="password"
                                type="password"
                                name="password"
                                required
                                autoComplete="new-password"
                                placeholder="Minimum 8 characters"
                                aria-invalid={Boolean(errors.password)}
                                onChange={(event) => setPasswordPreview(event.target.value)}
                            />
                            {passwordPreview.length > 0 && (
                                <div className="space-y-1.5 pt-0.5">
                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                        <div
                                            className={`h-full rounded-full transition-all ${strengthInfo.barClassName}`}
                                        />
                                    </div>
                                    <Badge variant="outline" className={strengthInfo.textClassName}>
                                        {strengthInfo.label}
                                    </Badge>
                                </div>
                            )}
                            {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="password_confirmation">Confirm password</Label>
                            <Input
                                id="password_confirmation"
                                type="password"
                                name="password_confirmation"
                                required
                                autoComplete="new-password"
                                placeholder="Re-enter your password"
                                aria-invalid={Boolean(errors.password_confirmation)}
                            />
                            {errors.password_confirmation && (
                                <p className="text-xs text-destructive">{errors.password_confirmation}</p>
                            )}
                        </div>

                        <Button type="submit" disabled={processing} className="w-full">
                            {processing && <Loader2 className="animate-spin" />}
                            {processing ? 'Creating account...' : 'Create account'}
                        </Button>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
