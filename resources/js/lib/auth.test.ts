import { describe, expect, it } from 'vite-plus/test';

import { AUTH_ROUTES, getFlashStatus, getPasswordStrength, getUserInitials } from './auth';

describe('auth helpers', () => {
    it('extracts valid non-empty flash status strings', () => {
        expect(getFlashStatus(undefined)).toBeNull();
        expect(getFlashStatus({ status: 123 })).toBeNull();
        expect(getFlashStatus({ status: '   ' })).toBeNull();
        expect(getFlashStatus({ status: 'Password updated.' })).toBe('Password updated.');
    });

    it('evaluates password strength consistently', () => {
        expect(getPasswordStrength('short').level).toBe('weak');
        expect(getPasswordStrength('password1').level).toBe('fair');
        expect(getPasswordStrength('Vizu@2026Strong!').level).toBe('strong');
    });

    it('computes user initials safely', () => {
        expect(getUserInitials('')).toBe('VZ');
        expect(getUserInitials('Alice')).toBe('AL');
        expect(getUserInitials('Alice Maria Portes')).toBe('AP');
    });

    it('exposes canonical auth routes', () => {
        expect(AUTH_ROUTES.LOGIN).toBe('/login');
        expect(AUTH_ROUTES.REGISTER).toBe('/register');
        expect(AUTH_ROUTES.FORGOT_PASSWORD).toBe('/forgot-password');
        expect(AUTH_ROUTES.RESET_PASSWORD).toBe('/reset-password');
        expect(AUTH_ROUTES.DASHBOARD).toBe('/dashboard');
    });
});
