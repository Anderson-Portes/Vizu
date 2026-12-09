import { describe, expect, it } from 'vite-plus/test';

import { cn } from './utils';

describe('cn utility', () => {
    it('merges conditional classes and resolves Tailwind conflicts', () => {
        expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
        expect(cn('text-sm', { hidden: false, block: true }, 'font-medium')).toBe('text-sm block font-medium');
    });
});
