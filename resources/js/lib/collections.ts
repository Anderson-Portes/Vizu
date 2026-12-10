export const COLLECTION_ROUTES = {
    INDEX: '/collections',
    STORE: '/collections',
    UPDATE: (id: number) => `/collections/${id}`,
    DESTROY: (id: number) => `/collections/${id}`,
} as const;

export const HISTORY_ROUTES = {
    INDEX: '/history',
} as const;

export const COLLECTION_COLOR_SWATCHES = ['#2563eb', '#10b981', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2'] as const;

