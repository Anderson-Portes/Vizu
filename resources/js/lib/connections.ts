import type { ConnectionDriver, ConnectionProbeResult, ConnectionRecord } from '@/types/connections';

export const CONNECTION_ROUTES = {
    INDEX: '/connections',
    CREATE: '/connections/create',
    STORE: '/connections',
    PROBE: '/connections/probe',
    SHOW: (id: number) => `/connections/${id}`,
    EDIT: (id: number) => `/connections/${id}/edit`,
    UPDATE: (id: number) => `/connections/${id}`,
    DESTROY: (id: number) => `/connections/${id}`,
    TEST: (id: number) => `/connections/${id}/test`,
    FILE: (id: number) => `/connections/${id}/file`,
} as const;

export interface DriverMeta {
    value: ConnectionDriver;
    label: string;
    defaultPort: number | null;
    requiresNetwork: boolean;
    isFile: boolean;
    acceptedExtensions: string;
    defaultDatabasePlaceholder: string;
    defaultUsernamePlaceholder: string;
}

export const DRIVER_META_MAP: Record<ConnectionDriver, DriverMeta> = {
    postgres: {
        value: 'postgres',
        label: 'PostgreSQL',
        defaultPort: 5432,
        requiresNetwork: true,
        isFile: false,
        acceptedExtensions: '',
        defaultDatabasePlaceholder: 'analytics',
        defaultUsernamePlaceholder: 'postgres',
    },
    mysql: {
        value: 'mysql',
        label: 'MySQL',
        defaultPort: 3306,
        requiresNetwork: true,
        isFile: false,
        acceptedExtensions: '',
        defaultDatabasePlaceholder: 'analytics',
        defaultUsernamePlaceholder: 'root',
    },
    mariadb: {
        value: 'mariadb',
        label: 'MariaDB',
        defaultPort: 3306,
        requiresNetwork: true,
        isFile: false,
        acceptedExtensions: '',
        defaultDatabasePlaceholder: 'analytics',
        defaultUsernamePlaceholder: 'root',
    },
    sqlite: {
        value: 'sqlite',
        label: 'SQLite',
        defaultPort: null,
        requiresNetwork: false,
        isFile: false,
        acceptedExtensions: '',
        defaultDatabasePlaceholder: 'storage/sample.sqlite',
        defaultUsernamePlaceholder: '',
    },
    csv: {
        value: 'csv',
        label: 'CSV File (.csv)',
        defaultPort: null,
        requiresNetwork: false,
        isFile: true,
        acceptedExtensions: '.csv,.txt,text/csv',
        defaultDatabasePlaceholder: '',
        defaultUsernamePlaceholder: '',
    },
    excel: {
        value: 'excel',
        label: 'Excel Spreadsheet (.xlsx)',
        defaultPort: null,
        requiresNetwork: false,
        isFile: true,
        acceptedExtensions: '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        defaultDatabasePlaceholder: '',
        defaultUsernamePlaceholder: '',
    },
    json: {
        value: 'json',
        label: 'JSON / NDJSON (.json)',
        defaultPort: null,
        requiresNetwork: false,
        isFile: true,
        acceptedExtensions: '.json,.ndjson,.jsonl,application/json',
        defaultDatabasePlaceholder: '',
        defaultUsernamePlaceholder: '',
    },
};

export const DRIVER_OPTIONS: DriverMeta[] = [
    DRIVER_META_MAP.postgres,
    DRIVER_META_MAP.mysql,
    DRIVER_META_MAP.mariadb,
    DRIVER_META_MAP.sqlite,
    DRIVER_META_MAP.csv,
    DRIVER_META_MAP.excel,
    DRIVER_META_MAP.json,
];

export const SSL_MODE_OPTIONS = [
    { value: 'disable', label: 'Disable' },
    { value: 'prefer', label: 'Prefer' },
    { value: 'require', label: 'Require' },
    { value: 'verify-full', label: 'Verify Full' },
] as const;

export interface TestStatusMeta {
    label: string;
    variant: 'default' | 'secondary' | 'destructive' | 'outline';
}

const TEST_STATUS_MAP: Record<string, TestStatusMeta> = {
    ok: { label: 'Connected', variant: 'default' },
    error: { label: 'Failed', variant: 'destructive' },
};

export function getDriverMeta(driver: ConnectionDriver): DriverMeta {
    return DRIVER_META_MAP[driver] ?? DRIVER_META_MAP.postgres;
}

export function getTestStatusMeta(status: string | null): TestStatusMeta {
    if (!status) {
        return { label: 'Not tested', variant: 'secondary' };
    }

    return TEST_STATUS_MAP[status] ?? { label: 'Not tested', variant: 'secondary' };
}

export function formatConnectionTarget(
    connection: Pick<ConnectionRecord, 'driver' | 'host' | 'port' | 'database_name' | 'source_filename'>,
): string {
    const meta = getDriverMeta(connection.driver);
    if (meta.isFile) {
        return connection.source_filename || connection.database_name;
    }
    if (!meta.requiresNetwork) {
        return connection.database_name;
    }

    const host = connection.host || 'localhost';
    const portSuffix = connection.port ? `:${connection.port}` : '';

    return `${host}${portSuffix}/${connection.database_name}`;
}

export function readCsrfCookieToken(cookieHeader?: string): string | null {
    const rawCookies = cookieHeader ?? (typeof document !== 'undefined' ? document.cookie : '');
    if (!rawCookies) {
        return null;
    }

    const pairs = rawCookies.split(';');
    for (const pair of pairs) {
        const separatorIdx = pair.indexOf('=');
        if (separatorIdx < 0) {
            continue;
        }

        const key = pair.slice(0, separatorIdx).trim();
        if (key !== 'XSRF-TOKEN') {
            continue;
        }

        const rawValue = pair.slice(separatorIdx + 1).trim();
        if (!rawValue) {
            return null;
        }

        try {
            return decodeURIComponent(rawValue);
        } catch {
            return rawValue;
        }
    }

    return null;
}

export interface ProbePayload {
    connection_id?: number | null;
    driver: ConnectionDriver;
    host: string | null;
    port: number | null;
    database_name: string;
    username: string | null;
    password: string | null;
    clear_password?: boolean;
    ssl_mode: string | null;
}

export async function probeConnection(payload: ProbePayload): Promise<ConnectionProbeResult> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
    };

    const csrfToken = readCsrfCookieToken();
    if (csrfToken) {
        headers['X-XSRF-TOKEN'] = csrfToken;
    }

    const response = await fetch(CONNECTION_ROUTES.PROBE, {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const fallbackError = `Validation or request error (HTTP ${response.status})`;
        try {
            const body = (await response.json()) as {
                message?: string;
                errors?: Record<string, string>;
            };
            const firstFieldError = body.errors ? Object.values(body.errors)[0] : undefined;

            return {
                ok: false,
                latencyMs: 0,
                error: firstFieldError || body.message || fallbackError,
            };
        } catch {
            return {
                ok: false,
                latencyMs: 0,
                error: fallbackError,
            };
        }
    }

    return (await response.json()) as ConnectionProbeResult;
}
