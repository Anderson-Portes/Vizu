import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import { ConnectionForm } from '@/components/connections/ConnectionForm';
import { Button } from '@/components/ui/button';
import { AppLayout } from '@/layouts/AppLayout';
import { CONNECTION_ROUTES } from '@/lib/connections';

export default function Create() {
    return (
        <AppLayout title="New Connection" activeNav="connections">
            <div>
                <Button variant="link" size="sm" className="h-auto p-0 text-muted-foreground" asChild>
                    <Link href={CONNECTION_ROUTES.INDEX}>
                        <ArrowLeft />
                        Back to connections
                    </Link>
                </Button>
            </div>

            <ConnectionForm mode="create" />
        </AppLayout>
    );
}

