import { Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Loader2, Upload } from 'lucide-react';
import type { FormEvent } from 'react';

import { ConnectionForm } from '@/components/connections/ConnectionForm';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AppLayout } from '@/layouts/AppLayout';
import { CONNECTION_ROUTES, getDriverMeta } from '@/lib/connections';
import type { ConnectionRecord } from '@/types/connections';

interface EditProps {
    connection: ConnectionRecord;
    hasPassword: boolean;
}

export default function Edit({ connection, hasPassword }: EditProps) {
    const driverMeta = getDriverMeta(connection.driver);

    const fileForm = useForm<{ data_file: File | null }>({
        data_file: null,
    });

    function handleReplaceFile(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!fileForm.data.data_file) {
            return;
        }

        fileForm.post(CONNECTION_ROUTES.FILE(connection.id), {
            forceFormData: true,
        });
    }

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

            {driverMeta.isFile && (
                <form onSubmit={handleReplaceFile}>
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Refresh Source Data File</CardTitle>
                            <CardDescription>
                                Upload a newer {driverMeta.label} file to replace existing tables while keeping saved
                                queries and dashboard links working.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-wrap items-end gap-4">
                            <div className="min-w-64 flex-1 space-y-2">
                                <Label htmlFor="replace_data_file">New file</Label>
                                <Input
                                    id="replace_data_file"
                                    type="file"
                                    accept={driverMeta.acceptedExtensions}
                                    onChange={(event) => fileForm.setData('data_file', event.target.files?.[0] ?? null)}
                                    required
                                />
                                {fileForm.errors.data_file && (
                                    <p className="text-xs text-destructive">{fileForm.errors.data_file}</p>
                                )}
                            </div>
                            <Button type="submit" disabled={fileForm.processing || !fileForm.data.data_file}>
                                {fileForm.processing ? <Loader2 className="animate-spin" /> : <Upload />}
                                {fileForm.processing ? 'Uploading...' : 'Replace File'}
                            </Button>
                        </CardContent>
                    </Card>
                </form>
            )}
        </AppLayout>
    );
}
