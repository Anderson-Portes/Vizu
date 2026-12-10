import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import { ConnectionForm } from '@/components/connections/ConnectionForm';
import { Button } from '@/components/ui/button';
import { AppLayout } from '@/layouts/AppLayout';
import { CONNECTION_ROUTES } from '@/lib/connections';
import type { ConnectionRecord } from '@/types/connections';

interface EditProps {
    connection: ConnectionRecord;
    hasPassword: boolean;
}

export default function Edit({ connection, hasPassword }: EditProps) {
    return (
        <AppLayout title={`Edit ${connection.name}`} activeNav="connections">
            <div>
                <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                    <Link href={CONNECTION_ROUTES.SHOW(connection.id)}>
                        <ArrowLeft />
                        Back to {connection.name}
                    </Link>
                </Button>
            </div>

            <ConnectionForm mode="edit" connection={connection} hasPassword={hasPassword} />
        </AppLayout>
    );
}

