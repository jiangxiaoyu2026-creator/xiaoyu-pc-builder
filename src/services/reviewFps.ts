import type { GameFpsIndex, GameFpsGameData } from './gameFpsApi';

// This check is specific to the June component snapshot, never applied to measured builds.
// Look for a sustained rise at the low-score end, not an isolated win by a slower part.
export function reviewComponentData(index: GameFpsIndex, data: GameFpsGameData) {
    const reasons = { floor: 0, reversal: 0, invalid: 0 };
    if (data.version !== '2026-06-26') throw new Error('需要重新核验组件数据版本');
    for (const kind of ['cpu', 'gpu'] as const) {
        const hardware = kind === 'cpu' ? index.cpus : index.gpus;
        const baseline = kind === 'cpu' ? index.baselineCpu : index.baselineGpu;
        const scores = new Map(hardware.map(h => [h.queryName, h.fpsScore ?? 0]));
        const block = kind === 'cpu' ? 10 : 5;
        for (const resolution of ['1080p', '1440p', '4K'] as const) {
            const rows = data[kind][resolution];
            const ordered = rows.slice().sort((a,b) => scores.get(b[0])! - scores.get(a[0])!);
            const bins: number[] = [];
            for (let i = 0; i + block <= ordered.length; i += block) {
                const values = ordered.slice(i, i + block).map(r => r[1]).sort((a,b) => a - b);
                bins.push((values[Math.floor((block - 1) / 2)] + values[Math.floor(block / 2)]) / 2);
            }
            const trough = Math.min(...bins);
            const start = bins.indexOf(trough);
            const tail = bins.slice(start);
            // Require several bins beyond rounding noise. Keep the independently cross-checked
            // baseline pair. A full reversal invalidates all other scores on this side.
            const reverse = Math.max(...tail) > trough + Math.max(3, 0.03 * trough)
                && tail.filter(x => x > trough + Math.max(2, 0.02 * trough)).length >= 3;
            const cutoff = reverse ? scores.get(ordered[start * block][0])! : -1;
            const seen = new Set<string>();
            data[kind][resolution] = rows.filter(([name, avg, low]) => {
                if (!scores.has(name) || seen.has(name) || !Number.isFinite(avg) || !(avg >= low && low > 0)) {
                    reasons.invalid++;
                    return false;
                }
                seen.add(name);
                if (avg === 1) {
                    reasons.floor++;
                    return false;
                }
                if (name !== baseline.queryName && scores.get(name)! <= cutoff) {
                    reasons.reversal++;
                    return false;
                }
                return true;
            });
            data.stats.resolutions[resolution][kind === 'cpu' ? 'cpuRows' : 'gpuRows'] = data[kind][resolution].length;
        }
        data.stats[kind === 'cpu' ? 'cpuRows' : 'gpuRows'] = Object.values(data[kind]).reduce((n, rows) => n + rows.length, 0);
    }
    data.reviewed = true;
    return reasons;
}

// The unsuffixed IDs are the 8 GB SKUs in HowManyFPS (graphics-cards/<queryName>).
// AMD lists the 8500G as a desktop AM5 processor. Keep IDs unchanged for the archive.
export function labelReviewedModels(index: GameFpsIndex) {
    for (const gpu of index.gpus) {
        if (['geforce-rtx-5060-ti', 'radeon-rx-9060-xt'].includes(gpu.queryName) && !gpu.name.endsWith(' 8 GB')) {
            gpu.name += ' 8 GB';
            gpu.shortName += ' 8 GB';
        }
    }
    const desktop = index.cpus.find(c => c.queryName === 'ryzen-5-8500g');
    if (desktop) desktop.segment = 'Desktop';
    return index;
}
