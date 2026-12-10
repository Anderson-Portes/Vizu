import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import { SqlWorkbench } from '@/components/queries/SqlWorkbench';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { AppLayout } from '@/layouts/AppLayout';
import { QUERY_ROUTES } from '@/lib/queries';
import type { CollectionRecord } from '@/types/collections';
import type { ConnectionRecord } from '@/types/connections';
import type { QueryRecord } from '@/types/queries';

interface EditProps {
    query: QueryRecord;
    connections: ConnectionRecord[];
    collections?: CollectionRecord[];
}

export default function Edit({ query, connections, collections = [] }: EditProps) {
    return (
        <AppLayout title={`Edit ${query.name}`} activeNav="queries">
            <div className="space-y-4">
                <div>
                    <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                        <Link href={QUERY_ROUTES.SHOW(query.id)}>
                            <ArrowLeft />
                            Back to query
                        </Link>
                    </Button>
                </div>

                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Edit Query</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Update SQL, target data source, or metadata for &ldquo;{query.name}&rdquo;.
                    </p>
                </div>
                <Separator />
            </div>

            <SqlWorkbench mode="edit" query={query} connections={connections} collections={collections} />
        </AppLayout>
    );
}
