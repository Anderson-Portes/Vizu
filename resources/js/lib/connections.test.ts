import { describe, expect, it } from 'vite-plus/test';

import { formatConnectionTarget, getDriverMeta, getTestStatusMeta, readCsrfCookieToken } from './connections';

describe('connections helpers', () => {
    it('returns metadata per supported driver', () => {
        expect(getDriverMeta('postgres').defaultPort).toBe(5432);
        expect(getDriverMeta('mysql').defaultPort).toBe(3306);
        expect(getDriverMeta('sqlite').requiresNetwork).toBe(false);
        expect(getDriverMeta('csv').isFile).toBe(true);
        expect(getDriverMeta('excel').isFile).toBe(true);
        expect(getDriverMeta('json').isFile).toBe(true);
    });

    it('formats network, sqlite, and file connection targets cleanly', () => {
        expect(
            formatConnectionTarget({
                driver: 'postgres',
                host: 'db.internal',
                port: 5433,
                database_name: 'analytics',
                source_filename: null,
            }),
        ).toBe('db.internal:5433/analytics');

        expect(
            formatConnectionTarget({
                driver: 'sqlite',
                host: null,
                port: null,
                database_name: 'storage/sample.sqlite',
                source_filename: null,
            }),
        ).toBe('storage/sample.sqlite');

        expect(
            formatConnectionTarget({
                driver: 'excel',
                host: null,
                port: null,
                database_name: 'storage/datasources/abc.sqlite',
                source_filename: 'sales_2026.xlsx',
            }),
        ).toBe('sales_2026.xlsx');
    });

    it('maps test status values consistently', () => {
        expect(getTestStatusMeta(null).label).toBe('Not tested');
        expect(getTestStatusMeta('ok')).toEqual({ label: 'Connected', variant: 'default' });
        expect(getTestStatusMeta('error')).toEqual({ label: 'Failed', variant: 'destructive' });
    });

    it('extracts decoded XSRF-TOKEN cookie value', () => {
        expect(readCsrfCookieToken('other=1; XSRF-TOKEN=abc%3D123; session=xyz')).toBe('abc=123');
        expect(readCsrfCookieToken('session=xyz')).toBeNull();
    });
});
