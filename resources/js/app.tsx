import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';

import { initializeTheme } from '@/lib/theme';

initializeTheme();

void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#F53003',
    },
});
