import { Form, Link } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AUTH_ROUTES } from '@/lib/auth';

interface LoginFormFields {
    email: string;
    password: string;
    remember: boolean;
}

export default function Login() {
    return (
        <AuthLayout
            title="Sign in"
            heading="Welcome back"
            subheading="Sign in to access your Vizu BI workspace"
            footer={
                <span className="inline-flex items-center gap-1">
                    <span>Don&apos;t have an account?</span>
                    <Button variant="link" size="sm" className="h-auto p-0" asChild>
                        <Link href={AUTH_ROUTES.REGISTER}>Create one</Link>
                    </Button>
                </span>
            }
        >
            <Form<LoginFormFields> action={AUTH_ROUTES.LOGIN} method="post" className="space-y-4">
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

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="password">Password</Label>
                                <Button variant="link" size="xs" className="h-auto p-0 text-muted-foreground" asChild>
                                    <Link href={AUTH_ROUTES.FORGOT_PASSWORD}>Forgot password?</Link>
                                </Button>
                            </div>
                            <Input
                                id="password"
                                type="password"
                                name="password"
                                required
                                autoComplete="current-password"
                                placeholder="Enter your password"
                                aria-invalid={Boolean(errors.password)}
                            />
                            {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                            <Checkbox id="remember" name="remember" />
                            <Label htmlFor="remember" className="cursor-pointer font-normal text-muted-foreground">
                                Remember me
                            </Label>
                        </div>

                        <Button type="submit" disabled={processing} className="w-full">
                            {processing && <Loader2 className="animate-spin" />}
                            {processing ? 'Signing in...' : 'Sign in'}
                        </Button>
                    </>
                )}
            </Form>
        </AuthLayout>
    );
}
