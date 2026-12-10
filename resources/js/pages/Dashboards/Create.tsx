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

const NO_COLLECTION_VALUE = '__none__';

interface CreateProps {
    collections?: CollectionRecord[];
}

interface DashboardFormValues {
    name: string;
    description: string;
    collection_id: string;
}

export default function Create({ collections = [] }: CreateProps) {
    const form = useForm<DashboardFormValues>({
        name: '',
        description: '',
        collection_id: '',
    });

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        form.transform((data) => ({
            name: data.name,
            description: data.description.trim() || null,
            collection_id: data.collection_id ? Number(data.collection_id) : null,
        }));

        form.post(DASHBOARD_ROUTES.STORE);
    }

    return (
        <AppLayout title="New Dashboard" activeNav="dashboards">
            <div className="space-y-4">
                <div>
                    <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                        <Link href={DASHBOARD_ROUTES.INDEX}>
                            <ArrowLeft />
                            Back to dashboards
                        </Link>
                    </Button>
                </div>

                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Create Dashboard</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Give your dashboard a name and description, then attach KPI cards, charts, and tables.
                    </p>
                </div>
                <Separator />
            </div>

            <form onSubmit={handleSubmit} className="max-w-2xl">
                <Card>
                    <CardHeader>
                        <CardTitle>Dashboard Details</CardTitle>
                        <CardDescription>You can edit details or rearrange widgets at any time.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="dashboard-name">Name</Label>
                            <Input
                                id="dashboard-name"
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                placeholder="Executive Operations"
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
                                placeholder="Live volume, queues, and throughput across regions"
                            />
                            {form.errors.description && (
                                <p className="text-xs text-destructive">{form.errors.description}</p>
                            )}
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="outline" asChild>
                                <Link href={DASHBOARD_ROUTES.INDEX}>Cancel</Link>
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                <Save />
                                {form.processing ? 'Creating...' : 'Create Dashboard'}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </form>
        </AppLayout>
    );
}
