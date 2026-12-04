import { useEffect } from 'react';

export function useTheme() {
    useEffect(() => {
        const root = window.document.documentElement;
        root.classList.remove('dark');
        root.classList.add('light');

        // Migrate any previously saved dark or system theme.
        try { localStorage.setItem('xiaoyu-theme', 'light'); } catch { /* localStorage not available */ }
    }, []);
}
