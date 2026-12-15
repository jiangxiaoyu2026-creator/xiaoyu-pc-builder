import { cpuList, gpuList } from '../src/data/gameFpsData';
import { findCpuModel, findGpuModel, getEstimateRows } from '../src/services/buildFps';
import { referenceFps } from '../src/services/referenceFps';
import tables from '../src/data/howManyFps1080.json';
export {cpuList, gpuList, findCpuModel, findGpuModel};

// Injected by prepare-game-fps after the component archive passes review.
declare const LIVE_GAMES: { zh: string; name: string; cover: string | null }[];
declare const LIVE_EXTRA: Record<string, {cpu: number[][]; gpu: number[][]}>;
const components = typeof LIVE_GAMES === 'undefined' ? [] : LIVE_GAMES;
const extra = typeof LIVE_EXTRA === 'undefined' ? {} : LIVE_EXTRA;
const reference = components.length ? tables.filter(t => !components.some(g => g.zh === t.zh || g.name === t.name)) : [];
export const games = [
    ...components.map(g => ({...g, reference: false})),
    ...reference.map(({zh, name, preset}) => ({zh, name, preset, reference: true, cover: null})),
];
export const referenceCards = [...new Set(reference.flatMap(t => t.rows.map(r => r.gpu)))];

// Keep the original sidebar estimates. Other titles use the same minimum of the
// two component limits, or the exact fixed-CPU table, never a substitute SKU.
const cache = new Map<string, ReturnType<typeof estimates>>();
function estimates(cpu: string, gpu: string, height: number) {
    const rows = new Map(getEstimateRows(cpu, gpu, height).map(r => [r.name, {avg:r.fps, low:r.lowFps, source:r.source}]));
    const c = findCpuModel(cpu, cpuList), g = findGpuModel(gpu, gpuList);
    const offset = [1080,1440,2160].indexOf(height) * 2;
    if (offset < 0 || (cpu && !c) || (gpu && !g) || (!c && !g)) return rows;
    const ci = c ? cpuList.indexOf(c) : -1, gi = g ? gpuList.indexOf(g) : -1;
    for (const [name, table] of Object.entries(extra)) {
        const read = (i: number) => Math.min(table.cpu[ci]?.[i] ?? Infinity, table.gpu[gi]?.[i] ?? Infinity);
        const avg = read(offset), low = read(offset + 1);
        if (Number.isFinite(avg) && low > 0 && low <= avg) {
            rows.set(name, {avg, low, source: c && g ? 'both' : c ? 'cpu' : 'gpu'});
        }
    }
    if (height === 1080 && c && g) for (const game of reference) {
        const row = referenceFps(game.zh, c, g, '1080p');
        if (row && row.avg >= row.low && row.low > 0) rows.set(game.zh, {avg:row.avg, low:row.low, source:'reference'});
    }
    return rows;
}
export function lookup(cpu = '', gpu = '', game: string, height: number) {
    const key = JSON.stringify([cpu, gpu, height]);
    if (!cache.has(key)) {
        if (cache.size >= 128) cache.clear();
        cache.set(key, estimates(cpu, gpu, height));
    }
    return cache.get(key)?.get(game) ?? null;
}
