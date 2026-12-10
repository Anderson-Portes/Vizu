import { describe, expect, it } from 'vite-plus/test';

import { formatConnectionTarget, getDriverMeta, getTestStatusMeta, readCsrfCookieToken } from './connections';

describe('connections helpers', () => {
    it('returns metadata per supported driver', () => {
        expect(getDriverMeta('postgres').defaultPort).toBe(5432);
        expect(getDriverMeta('mysql').defaultPort).toBe(3306);
        expect(getDriverMeta('sqlite').requiresNetwork).toBe(false);
    });

    it('formats network and sqlite connection targets cleanly', () => {
        expect(
            formatConnectionTarget({
                driver: 'postgres',
                host: 'db.internal',
                port: 5433,
                database_name: 'analytics',
            }),
        ).toBe('db.internal:5433/analytics');

        expect(
            formatConnectionTarget({
                driver: 'sqlite',
                host: null,
                port: null,
                database_name: 'storage/sample.sqlite',
            }),
        ).toBe('storage/sample.sqlite');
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

