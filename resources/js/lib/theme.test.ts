import { describe, expect, it } from 'vite-plus/test';

import { getStoredThemeMode, parseThemeMode, resolveThemeMode, THEME_STORAGE_KEY } from './theme';

describe('theme helpers', () => {
    it('parses valid theme modes and falls back to system', () => {
        expect(parseThemeMode('light')).toBe('light');
        expect(parseThemeMode('dark')).toBe('dark');
        expect(parseThemeMode('system')).toBe('system');
        expect(parseThemeMode('unknown')).toBe('system');
        expect(parseThemeMode(null)).toBe('system');
        expect(parseThemeMode(undefined)).toBe('system');
    });

    it('resolves light, dark, and system modes accurately', () => {
        expect(resolveThemeMode('light', true)).toBe('light');
        expect(resolveThemeMode('dark', false)).toBe('dark');
        expect(resolveThemeMode('system', true)).toBe('dark');
        expect(resolveThemeMode('system', false)).toBe('light');
    });

    it('reads stored theme mode safely from storage', () => {
        const mockStorage = {
            getItem: (key: string) => (key === THEME_STORAGE_KEY ? 'dark' : null),
        };
        expect(getStoredThemeMode(mockStorage)).toBe('dark');

        const throwingStorage = {
            getItem: () => {
                throw new Error('storage blocked');
            },
        };
        expect(getStoredThemeMode(throwingStorage)).toBe('system');
    });
});

