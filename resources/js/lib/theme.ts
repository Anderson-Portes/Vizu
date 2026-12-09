import { useEffect, useState } from 'react';

export const THEME_STORAGE_KEY = 'vizu-theme';
export const THEME_CHANGE_EVENT = 'vizu:theme-change';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const THEME_MODE_MAP: Record<ThemeMode, ThemeMode> = {
    light: 'light',
    dark: 'dark',
    system: 'system',
};

let themeMediaListenerAttached = false;

export function parseThemeMode(value: string | null | undefined): ThemeMode {
    if (value === 'light' || value === 'dark' || value === 'system') {
        return THEME_MODE_MAP[value];
    }

    return 'system';
}

export function resolveThemeMode(mode: ThemeMode, systemPrefersDark: boolean): ResolvedTheme {
    if (mode === 'dark') {
        return 'dark';
    }

    if (mode === 'light') {
        return 'light';
    }

    return systemPrefersDark ? 'dark' : 'light';
}

export function getStoredThemeMode(storage?: Pick<Storage, 'getItem'>): ThemeMode {
    const targetStorage = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!targetStorage) {
        return 'system';
    }

    try {
        return parseThemeMode(targetStorage.getItem(THEME_STORAGE_KEY));
    } catch {
        return 'system';
    }
}

export function getSystemPrefersDark(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return false;
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyThemeMode(mode: ThemeMode): ResolvedTheme {
    const resolved = resolveThemeMode(mode, getSystemPrefersDark());

    if (typeof document === 'undefined') {
        return resolved;
    }

    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(resolved);
    root.style.colorScheme = resolved;

    return resolved;
}

export function setThemeMode(mode: ThemeMode): ResolvedTheme {
    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, mode);
        } catch {
            // Ignore storage write errors (e.g. private browsing restrictions).
        }
    }

    const resolved = applyThemeMode(mode);

    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent<ThemeMode>(THEME_CHANGE_EVENT, { detail: mode }));
    }

    return resolved;
}

export function initializeTheme(): void {
    applyThemeMode(getStoredThemeMode());

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function' || themeMediaListenerAttached) {
        return;
    }

    themeMediaListenerAttached = true;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    mediaQuery.addEventListener('change', () => {
        if (getStoredThemeMode() === 'system') {
            applyThemeMode('system');
        }
    });
}

export function useTheme(): {
    theme: ThemeMode;
    resolvedTheme: ResolvedTheme;
    setTheme: (mode: ThemeMode) => ResolvedTheme;
} {
    const [theme, setThemeState] = useState<ThemeMode>(() => getStoredThemeMode());
    const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
        resolveThemeMode(getStoredThemeMode(), getSystemPrefersDark()),
    );

    useEffect(() => {
        function syncFromStorage() {
            const nextTheme = getStoredThemeMode();
            setThemeState(nextTheme);
            setResolvedTheme(resolveThemeMode(nextTheme, getSystemPrefersDark()));
        }

        function handleThemeChange(event: Event) {
            const customEvent = event as CustomEvent<ThemeMode>;
            const nextTheme = parseThemeMode(customEvent.detail);
            setThemeState(nextTheme);
            setResolvedTheme(resolveThemeMode(nextTheme, getSystemPrefersDark()));
        }

        function handleStorageChange(event: StorageEvent) {
            if (event.key !== THEME_STORAGE_KEY) {
                return;
            }

            syncFromStorage();
            applyThemeMode(getStoredThemeMode());
        }

        window.addEventListener(THEME_CHANGE_EVENT, handleThemeChange);
        window.addEventListener('storage', handleStorageChange);

        const mediaQuery =
            typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

        mediaQuery?.addEventListener('change', syncFromStorage);

        return () => {
            window.removeEventListener(THEME_CHANGE_EVENT, handleThemeChange);
            window.removeEventListener('storage', handleStorageChange);
            mediaQuery?.removeEventListener('change', syncFromStorage);
        };
    }, []);

    return {
        theme,
        resolvedTheme,
        setTheme: setThemeMode,
    };
}

