import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Save } from 'lucide-react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { AppLayout } from '@/layouts/AppLayout';
import { DASHBOARD_ROUTES } from '@/lib/dashboards';
import type { CollectionRecord } from '@/types/collections';
import type { DashboardRecord } from '@/types/dashboards';

const NO_COLLECTION_VALUE = '__none__';

interface EditProps {
    dashboard: DashboardRecord;
    collections?: CollectionRecord[];
}

interface DashboardFormValues {
    name: string;
    description: string;
    collection_id: string;
}

export default function Edit({ dashboard, collections = [] }: EditProps) {
    const form = useForm<DashboardFormValues>({
        name: dashboard.name,
        description: dashboard.description ?? '',
        collection_id: dashboard.collection_id ? String(dashboard.collection_id) : '',
    });

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        form.transform((data) => ({
            name: data.name,
            description: data.description.trim() || null,
            collection_id: data.collection_id ? Number(data.collection_id) : null,
        }));

        form.put(DASHBOARD_ROUTES.UPDATE(dashboard.id));
    }

    return (
        <AppLayout title={`Edit ${dashboard.name}`} activeNav="dashboards">
            <div className="space-y-4">
                <div>
                    <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                        <Link href={DASHBOARD_ROUTES.SHOW(dashboard.id)}>
                            <ArrowLeft />
                            Back to dashboard
                        </Link>
                    </Button>
                </div>

                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Edit Dashboard</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Update title and description for &ldquo;{dashboard.name}&rdquo;.
                    </p>
                </div>
                <Separator />
            </div>

            <form onSubmit={handleSubmit} className="max-w-2xl">
                <Card>
                    <CardHeader>
                        <CardTitle>Dashboard Details</CardTitle>
                        <CardDescription>Changes are reflected immediately on the dashboard board.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="dashboard-name">Name</Label>
                            <Input
                                id="dashboard-name"
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                required
                            />
                            {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="dashboard-collection">Collection (optional)</Label>
                            <Select
                                value={form.data.collection_id || NO_COLLECTION_VALUE}
                                onValueChange={(val) =>
                                    form.setData('collection_id', val === NO_COLLECTION_VALUE ? '' : val)
                                }
                            >
                                <SelectTrigger id="dashboard-collection">
                                    <SelectValue placeholder="Uncategorized" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NO_COLLECTION_VALUE}>Uncategorized</SelectItem>
                                    {collections.map((item) => (
                                        <SelectItem key={item.id} value={String(item.id)}>
                                            {item.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="dashboard-description">Description (optional)</Label>
                            <Textarea
                                id="dashboard-description"
                                rows={3}
                                value={form.data.description}
                                onChange={(event) => form.setData('description', event.target.value)}
                            />
                            {form.errors.description && (
                                <p className="text-xs text-destructive">{form.errors.description}</p>
                            )}
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="outline" asChild>
                                <Link href={DASHBOARD_ROUTES.SHOW(dashboard.id)}>Cancel</Link>
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                <Save />
                                {form.processing ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </form>
        </AppLayout>
    );
}
