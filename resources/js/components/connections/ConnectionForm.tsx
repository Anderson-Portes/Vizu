import { Link, useForm } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, Loader2, PlugZap } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CONNECTION_ROUTES, DRIVER_OPTIONS, SSL_MODE_OPTIONS, getDriverMeta, probeConnection } from '@/lib/connections';
import type { ConnectionDriver, ConnectionProbeResult, ConnectionRecord } from '@/types/connections';

interface ConnectionFormData {
    name: string;
    driver: ConnectionDriver;
    host: string;
    port: string;
    database_name: string;
    username: string;
    password: string;
    clear_password: boolean;
    ssl_mode: string;
    data_file: File | null;
}

interface ConnectionFormProps {
    mode: 'create' | 'edit';
    connection?: ConnectionRecord;
    hasPassword?: boolean;
}

export function ConnectionForm({ mode, connection, hasPassword = false }: ConnectionFormProps) {
    const initialDriver: ConnectionDriver = connection?.driver ?? 'postgres';
    const initialDriverMeta = getDriverMeta(initialDriver);

    const form = useForm<ConnectionFormData>({
        name: connection?.name ?? '',
        driver: initialDriver,
        host: connection?.host ?? (initialDriverMeta.requiresNetwork ? '127.0.0.1' : ''),
        port: connection?.port ? String(connection.port) : String(initialDriverMeta.defaultPort ?? ''),
        database_name: connection?.database_name ?? '',
        username: connection?.username ?? '',
        password: '',
        clear_password: false,
        ssl_mode: connection?.ssl_mode ?? 'disable',
        data_file: null,
    });

    const [isProbing, setIsProbing] = useState(false);
    const [probeResult, setProbeResult] = useState<ConnectionProbeResult | null>(null);

    const driverMeta = getDriverMeta(form.data.driver);

    function handleDriverChange(nextValue: string) {
        const nextDriver = nextValue as ConnectionDriver;
        const nextMeta = getDriverMeta(nextDriver);
        setProbeResult(null);

        form.setData((prev) => ({
            ...prev,
            driver: nextDriver,
            host: nextMeta.requiresNetwork ? prev.host || '127.0.0.1' : '',
            port: nextMeta.defaultPort ? String(nextMeta.defaultPort) : '',
            username: nextMeta.requiresNetwork ? prev.username : '',
            password: nextMeta.requiresNetwork ? prev.password : '',
            clear_password: false,
            data_file: nextMeta.isFile ? prev.data_file : null,
        }));
    }

    function parseNullablePort(rawPort: string): number | null {
        if (!driverMeta.requiresNetwork) {
            return null;
        }

        const parsed = Number.parseInt(rawPort, 10);
        if (Number.isNaN(parsed)) {
            return null;
        }

        return parsed;
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const submitUrl =
            mode === 'edit' && connection ? CONNECTION_ROUTES.UPDATE(connection.id) : CONNECTION_ROUTES.STORE;

        form.transform((data) => ({
            name: data.name,
            driver: data.driver,
            host: driverMeta.requiresNetwork ? data.host || null : null,
            port: parseNullablePort(data.port),
            database_name: driverMeta.isFile ? data.database_name || 'uploaded' : data.database_name,
            username: driverMeta.requiresNetwork ? data.username || null : null,
            password: driverMeta.requiresNetwork && data.password !== '' ? data.password : null,
            clear_password: mode === 'edit' ? data.clear_password : false,
            ssl_mode: driverMeta.requiresNetwork ? data.ssl_mode || null : null,
            data_file: driverMeta.isFile && mode === 'create' ? data.data_file : null,
        }));

        if (mode === 'edit') {
            form.put(submitUrl);

            return;
        }

        form.post(submitUrl, {
            forceFormData: driverMeta.isFile,
        });
    }

    async function handleProbe() {
        setIsProbing(true);
        setProbeResult(null);

        try {
            const result = await probeConnection({
                connection_id: connection?.id ?? null,
                driver: form.data.driver,
                host: driverMeta.requiresNetwork ? form.data.host || null : null,
                port: parseNullablePort(form.data.port),
                database_name: form.data.database_name,
                username: driverMeta.requiresNetwork ? form.data.username || null : null,
                password: driverMeta.requiresNetwork && form.data.password !== '' ? form.data.password : null,
                clear_password: form.data.clear_password,
                ssl_mode: driverMeta.requiresNetwork ? form.data.ssl_mode || null : null,
            });
            setProbeResult(result);
        } finally {
            setIsProbing(false);
        }
    }

    const cancelHref = mode === 'edit' && connection ? CONNECTION_ROUTES.SHOW(connection.id) : CONNECTION_ROUTES.INDEX;

    return (
        <form onSubmit={handleSubmit}>
            <Card>
                <CardHeader>
                    <CardTitle>{mode === 'edit' ? 'Edit Database Connection' : 'New Database Connection'}</CardTitle>
                    <CardDescription>
                        Credentials are encrypted with AES-256 before being stored. Run a connection test before saving
                        to verify network reachability.
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    {probeResult && (
                        <Alert variant={probeResult.ok ? 'default' : 'destructive'}>
                            {probeResult.ok ? (
                                <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                                <AlertCircle className="size-4" />
                            )}
                            <AlertTitle>
                                {probeResult.ok ? 'Connection successful' : 'Connection test failed'}
                            </AlertTitle>
                            <AlertDescription>
                                {probeResult.ok
                                    ? `Connected in ${probeResult.latencyMs} ms.`
                                    : (probeResult.error ?? 'Could not reach database server.')}
                            </AlertDescription>
                        </Alert>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="name">Connection name</Label>
                            <Input
                                id="name"
                                name="name"
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                placeholder="Production Analytics"
                                required
                                aria-invalid={Boolean(form.errors.name)}
                            />
                            {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="driver">Database engine</Label>
                            <Select
                                value={form.data.driver}
                                onValueChange={handleDriverChange}
                                disabled={
                                    mode === 'edit' && Boolean(connection && getDriverMeta(connection.driver).isFile)
                                }
                            >
                                <SelectTrigger id="driver" className="w-full">
                                    <SelectValue placeholder="Select driver" />
                                </SelectTrigger>
                                <SelectContent>
                                    {DRIVER_OPTIONS.filter(
                                        (option) =>
                                            mode === 'create' ||
                                            !connection ||
                                            getDriverMeta(connection.driver).isFile === option.isFile,
                                    ).map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {form.errors.driver && <p className="text-xs text-destructive">{form.errors.driver}</p>}
                        </div>
                    </div>

                    {driverMeta.requiresNetwork && (
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="host">Host</Label>
                                <Input
                                    id="host"
                                    name="host"
                                    value={form.data.host}
                                    onChange={(event) => form.setData('host', event.target.value)}
                                    placeholder="127.0.0.1 or db.internal"
                                    required
                                    aria-invalid={Boolean(form.errors.host)}
                                />
                                {form.errors.host && <p className="text-xs text-destructive">{form.errors.host}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="port">Port</Label>
                                <Input
                                    id="port"
                                    name="port"
                                    type="number"
                                    min={1}
                                    max={65535}
                                    value={form.data.port}
                                    onChange={(event) => form.setData('port', event.target.value)}
                                    required
                                    aria-invalid={Boolean(form.errors.port)}
                                />
                                {form.errors.port && <p className="text-xs text-destructive">{form.errors.port}</p>}
                            </div>
                        </div>
                    )}

                    {driverMeta.isFile ? (
                        <div className="space-y-2">
                            <Label htmlFor="data_file">
                                {mode === 'create' ? 'Upload data file (max 20 MB)' : 'Current source file'}
                            </Label>
                            {mode === 'create' ? (
                                <>
                                    <Input
                                        id="data_file"
                                        name="data_file"
                                        type="file"
                                        accept={driverMeta.acceptedExtensions}
                                        onChange={(event) => {
                                            const picked = event.target.files?.[0] ?? null;
                                            form.setData((prev) => ({
                                                ...prev,
                                                data_file: picked,
                                                name:
                                                    prev.name.trim() || !picked
                                                        ? prev.name
                                                        : picked.name.replace(/\.[^.]+$/, ''),
                                            }));
                                        }}
                                        required
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {driverMeta.value === 'excel'
                                            ? 'Each sheet in the .xlsx workbook becomes a queryable SQL table.'
                                            : driverMeta.value === 'csv'
                                              ? 'Supports comma (,) or semicolon (;) delimiters with automatic numeric detection.'
                                              : 'Supports JSON arrays of objects ([{...}]) and NDJSON line-delimited records.'}
                                    </p>
                                    {form.errors.data_file && (
                                        <p className="text-xs text-destructive">{form.errors.data_file}</p>
                                    )}
                                </>
                            ) : (
                                <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                                    <FileSpreadsheet className="size-4 text-muted-foreground" />
                                    <span className="font-mono text-xs">
                                        {connection?.source_filename || connection?.database_name}
                                    </span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="database_name">
                                    {driverMeta.requiresNetwork ? 'Database name' : 'SQLite file path or :memory:'}
                                </Label>
                                <Input
                                    id="database_name"
                                    name="database_name"
                                    value={form.data.database_name}
                                    onChange={(event) => form.setData('database_name', event.target.value)}
                                    placeholder={driverMeta.defaultDatabasePlaceholder}
                                    required
                                    aria-invalid={Boolean(form.errors.database_name)}
                                />
                                {form.errors.database_name && (
                                    <p className="text-xs text-destructive">{form.errors.database_name}</p>
                                )}
                            </div>

                            {driverMeta.requiresNetwork && (
                                <div className="space-y-2">
                                    <Label htmlFor="ssl_mode">SSL / TLS mode</Label>
                                    <Select
                                        value={form.data.ssl_mode}
                                        onValueChange={(value) => form.setData('ssl_mode', value)}
                                    >
                                        <SelectTrigger id="ssl_mode" className="w-full">
                                            <SelectValue placeholder="Select SSL mode" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {SSL_MODE_OPTIONS.map((option) => (
                                                <SelectItem key={option.value} value={option.value}>
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {form.errors.ssl_mode && (
                                        <p className="text-xs text-destructive">{form.errors.ssl_mode}</p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {driverMeta.requiresNetwork && (
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="username">Username</Label>
                                <Input
                                    id="username"
                                    name="username"
                                    value={form.data.username}
                                    onChange={(event) => form.setData('username', event.target.value)}
                                    placeholder={driverMeta.defaultUsernamePlaceholder}
                                    required
                                    aria-invalid={Boolean(form.errors.username)}
                                />
                                {form.errors.username && (
                                    <p className="text-xs text-destructive">{form.errors.username}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password">Password</Label>
                                <Input
                                    id="password"
                                    name="password"
                                    type="password"
                                    value={form.data.password}
                                    disabled={form.data.clear_password}
                                    onChange={(event) => form.setData('password', event.target.value)}
                                    placeholder={
                                        mode === 'edit' && hasPassword
                                            ? 'Leave blank to keep existing password'
                                            : 'Optional database password'
                                    }
                                    aria-invalid={Boolean(form.errors.password)}
                                />
                                {form.errors.password && (
                                    <p className="text-xs text-destructive">{form.errors.password}</p>
                                )}

                                {mode === 'edit' && hasPassword && (
                                    <div className="flex items-center gap-2 pt-1">
                                        <Checkbox
                                            id="clear_password"
                                            checked={form.data.clear_password}
                                            onCheckedChange={(checked) => {
                                                const shouldClear = checked === true;
                                                form.setData((prev) => ({
                                                    ...prev,
                                                    clear_password: shouldClear,
                                                    password: shouldClear ? '' : prev.password,
                                                }));
                                            }}
                                        />
                                        <Label
                                            htmlFor="clear_password"
                                            className="cursor-pointer text-xs font-normal text-muted-foreground"
                                        >
                                            Remove stored password
                                        </Label>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </CardContent>

                <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
                    {!driverMeta.isFile ? (
                        <Button type="button" variant="outline" onClick={handleProbe} disabled={isProbing}>
                            {isProbing ? <Loader2 className="animate-spin" /> : <PlugZap />}
                            {isProbing ? 'Testing...' : 'Test connection'}
                        </Button>
                    ) : (
                        <span className="text-xs text-muted-foreground">
                            {mode === 'create'
                                ? 'File will be parsed and indexed automatically on upload.'
                                : 'Managed file source ready for SQL queries and dashboards.'}
                        </span>
                    )}

                    <div className="flex items-center gap-2">
                        <Button type="button" variant="ghost" asChild>
                            <Link href={cancelHref}>Cancel</Link>
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing && <Loader2 className="animate-spin" />}
                            {mode === 'edit' ? 'Save changes' : 'Create connection'}
                        </Button>
                    </div>
                </CardFooter>
            </Card>
        </form>
    );
}
