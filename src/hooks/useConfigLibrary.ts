import { useEffect, useState } from 'react';
import { configPages } from '../services/configLibrary';
import type { ConfigTemplate } from '../types/clientTypes';

export function useConfigLibrary(ownerId?: string) {
    const [generation, setGeneration] = useState(0);
    const [data, setData] = useState<{ ownerId?: string, rows: ConfigTemplate[], loading: boolean, failed: boolean }>();
    useEffect(() => {
        let active = true;
        const rows: ConfigTemplate[] = [];
        const update = (loading: boolean, failed = false) => {
            if (active) setData({ ownerId, rows: rows.slice(), loading, failed });
        };
        update(true);
        (async () => {
            for await (const page of configPages(ownerId)) {
                if (!active) return;
                rows.push(...page);
                update(true);
            }
            update(false);
        })().catch(() => update(false, true));
        const refresh = () => setGeneration(n => n + 1);
        window.addEventListener('xiaoyu-storage-update', refresh);
        return () => {
            active = false;
            window.removeEventListener('xiaoyu-storage-update', refresh);
        };
    }, [ownerId, generation]);
    // Hide private rows immediately on a scope change, before the effect runs.
    const current = data && data.ownerId === ownerId ? data : { rows: [], loading: true, failed: false };
    return { ...current, retry: () => setGeneration(n => n + 1) };
}
