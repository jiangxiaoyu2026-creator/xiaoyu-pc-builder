import type { GameFpsIndex, GameFpsGameData } from './gameFpsApi';

// Stock PC game limits, also present in the separate 1080p reference tables.
// https://www.pcgamer.com/elden-ring-best-settings/
// https://geekawhat.com/nvidia-geforce-rtx-5090-review/
const limits: Record<string, number> = { 'elden-ring': 60, 'apex-legends': 300 };

// This check is specific to the June component snapshot, never applied to measured builds.
// Look for a sustained rise at the low-score end, not an isolated win by a slower part.
export function reviewComponentData(index: GameFpsIndex, data: GameFpsGameData,
    onHold?: (resolution: '1440p' | '4K', gpu: string) => void) {
    const reasons = { floor: 0, reversal: 0, invalid: 0, duplicateResolution: 0, offsetTail: 0, lowFloor: 0, capped: 0 };
    if (data.version !== '2026-06-26') throw new Error('需要重新核验组件数据版本');
    const cap = limits[data.game.queryName];
    // Four games repeat every average at all three resolutions. Do not
    // advertise the repeated columns as additional resolution coverage.
    const kinds = ['cpu', 'gpu'] as const;
    const duplicated = kinds.every(kind => {
        const first = new Map(data[kind]['1080p'].map(([id,avg]) => [id,avg]));
        return (['1440p','4K'] as const).every(res => data[kind][res].length === first.size
            && data[kind][res].every(([id,avg]) => first.get(id) === avg));
    });
    for (const kind of kinds) {
        const original = Object.fromEntries(Object.entries(data[kind]).map(([res,rows]) =>
            [res, new Map(rows.map(([id,avg]) => [id,avg]))]));
        const hardware = kind === 'cpu' ? index.cpus : index.gpus;
        const baseline = kind === 'cpu' ? index.baselineCpu : index.baselineGpu;
        const scores = new Map(hardware.map(h => [h.queryName, h.fpsScore ?? 0]));
        const block = kind === 'cpu' ? 10 : 5;
        for (const resolution of ['1080p', '1440p', '4K'] as const) {
            const rows = data[kind][resolution];
            const before = resolution === '1080p' ? new Map<string, number>() : original[resolution === '1440p' ? '1080p' : '1440p'];
            // An almost constant absolute subtraction across a whole GPU table
            // collapses the low end. Withhold only the extrapolated tail where
            // less than 75% of simple pixel scaling remains. A screening
            // margin, not a replacement FPS calculation. Never applied to tests.
            const retention = 0.75 * (resolution === '1440p' ? (1080/1440)**2 : (1440/2160)**2);
            const drops = kind === 'gpu' ? rows.flatMap(([id,avg]) => {
                const prev = before.get(id);
                return prev && avg > 1 ? [prev - avg] : [];
            }) : [];
            const fixedDrop = drops.length >= 5 && Math.min(...drops) > 0
                && Math.max(...drops) - Math.min(...drops) <= 1;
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
            data[kind][resolution] = rows.filter(row => {
                const [name, avg, low] = row;
                if (!scores.has(name) || seen.has(name) || !Number.isFinite(avg) || low == null || !Number.isFinite(low) || !(avg >= low && low > 0)) {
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
                if (duplicated && resolution !== '1080p') {
                    reasons.duplicateResolution++;
                    return false;
                }
                if (fixedDrop && avg < (before.get(name) ?? 0) * retention) {
                    if (resolution !== '1080p') onHold?.(resolution, name);
                    reasons.offsetTail++;
                    return false;
                }
                if (cap && avg > cap) {
                    reasons.capped++;
                    row[1] = cap;
                    row[3] = null;
                    // An uncapped simulation cannot establish a capped 1% low.
                    row[2] = row[4] = null;
                } else if (low === 1) {
                    reasons.lowFloor++;
                    row[2] = row[4] = null;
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
    for (const game of index.games) {
        const cap = limits[game.queryName];
        if (cap && !game.preset.includes('上限')) game.preset += ' · 上限 ' + cap;
        if (game.preset === 'RT Overdrive') game.preset = '光追超速 (RT Overdrive)';
        if (game.preset === 'RT Ultra + RR') game.preset = '超级光追 (RT Ultra + RR)';
    }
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
