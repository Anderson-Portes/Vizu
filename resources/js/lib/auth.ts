export const AUTH_ROUTES = {
    HOME: '/',
    DASHBOARD: '/dashboard',
    LOGIN: '/login',
    REGISTER: '/register',
    LOGOUT: '/logout',
    FORGOT_PASSWORD: '/forgot-password',
    RESET_PASSWORD: '/reset-password',
} as const;

export const MIN_PASSWORD_LENGTH = 8;

export type PasswordStrengthLevel = 'weak' | 'fair' | 'strong';

export interface PasswordStrengthInfo {
    level: PasswordStrengthLevel;
    label: string;
    barClassName: string;
    textClassName: string;
}

const PASSWORD_STRENGTH_MAP: Record<PasswordStrengthLevel, PasswordStrengthInfo> = {
    weak: {
        level: 'weak',
        label: 'Weak (use at least 8 characters)',
        barClassName: 'w-1/3 bg-rose-500',
        textClassName: 'text-rose-600 dark:text-rose-400',
    },
    fair: {
        level: 'fair',
        label: 'Fair (add numbers or symbols)',
        barClassName: 'w-2/3 bg-amber-500',
        textClassName: 'text-amber-600 dark:text-amber-400',
    },
    strong: {
        level: 'strong',
        label: 'Strong password',
        barClassName: 'w-full bg-emerald-500',
        textClassName: 'text-emerald-600 dark:text-emerald-400',
    },
};

export function getFlashStatus(flash: Record<string, unknown> | undefined): string | null {
    if (!flash) {
        return null;
    }

    const status = flash.status;
    if (typeof status !== 'string') {
        return null;
    }

    const trimmed = status.trim();
    if (!trimmed) {
        return null;
    }

    return trimmed;
}

export function getPasswordStrength(password: string): PasswordStrengthInfo {
    if (password.length < MIN_PASSWORD_LENGTH) {
        return PASSWORD_STRENGTH_MAP.weak;
    }

    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasDigit = /\d/.test(password);
    const hasSymbol = /[^A-Za-z0-9]/.test(password);
    const complexityScore = [hasUpperCase, hasLowerCase, hasDigit, hasSymbol].filter(Boolean).length;

    if (password.length >= 12 && complexityScore >= 3) {
        return PASSWORD_STRENGTH_MAP.strong;
    }

    return PASSWORD_STRENGTH_MAP.fair;
}

export function getUserInitials(name: string): string {
    const parts = name
        .trim()
        .split(/\s+/)
        .filter((part) => part.length > 0);

    if (parts.length === 0) {
        return 'VZ';
    }

    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }

    const first = parts[0][0] ?? '';
    const last = parts[parts.length - 1][0] ?? '';

    return `${first}${last}`.toUpperCase();
}
