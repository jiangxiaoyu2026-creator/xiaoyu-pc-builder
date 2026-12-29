import { cpuList, gpuList } from '../src/data/gameFpsData';
import { findCpuModel, findGpuModel, getEstimateRows, exactBenchmark } from '../src/services/buildFps';
import { referenceFps } from '../src/services/referenceFps';
import { benchmarks, type Benchmark, type Reading } from '../src/data/measuredFps';
import tables from '../src/data/howManyFps1080.json';
export {cpuList, gpuList, findCpuModel, findGpuModel};
export {gpuModelWithMemory} from '../src/services/buildFps';

// Injected by prepare-game-fps after the component archive passes review.
declare const LIVE_GAMES: { zh: string; name: string; preset: string; repeated: boolean; held: number[][]; cover: string | null }[];
declare const LIVE_EXTRA: Record<string, {preset: string; cpu: (number | null)[][]; gpu: (number | null)[][]}>;
declare const LIVE_GPU_BOARDS: {
    name: string;
    scores: (number | null)[];
    references: Record<string, { variant: string; score: number }>;
}[];
export const gpuBoards = typeof LIVE_GPU_BOARDS === 'undefined' ? [] : LIVE_GPU_BOARDS;
const components = typeof LIVE_GAMES === 'undefined' ? [] : LIVE_GAMES;
const extra = typeof LIVE_EXTRA === 'undefined' ? {} : LIVE_EXTRA;
const reference = components.length ? tables.filter(t => !components.some(g => g.zh === t.zh || g.name === t.name)) : [];
// Keep existing catalog positions stable for stored orders and artwork.
const measuredNames = new Set(benchmarks.flatMap(b => b.readings.map(r => r.game)));
const exclusive = [
    {zh:'三角洲行动', name:'Delta Force', cover:'/images/games/covers/三角洲行动.jpg'},
    {zh:'永劫无间', name:'NARAKA: BLADEPOINT', cover:null},
    {zh:'绝区零', name:'Zenless Zone Zero', cover:null},
    {zh:'生化危机：安魂曲', name:'Resident Evil Requiem', cover:null},
];
const catalog = [
    ...components.map(g => ({...g, reference:false})),
    ...reference.map(({zh, name, preset}) => ({zh, name, preset, reference:true, cover:null})),
];
export const games = [
    ...catalog.map(g => ({...g, measured:measuredNames.has(g.zh), measuredOnly:false})),
    ...exclusive.filter(g => measuredNames.has(g.zh) && !catalog.some(h => h.zh === g.zh))
        .map(g => ({...g, measured:true, measuredOnly:true, reference:false})),
];
export function pendingReview(game: string, gpu: string, height: number) {
    const g = components.find(x => x.zh === game);
    if (!g || (height !== 1440 && height !== 2160)) return false;
    if (g.repeated) return true;
    const model = findGpuModel(gpu, gpuList);
    return !!model && g.held[height === 1440 ? 1 : 2].includes(gpuList.indexOf(model));
}
export const referenceCards = [...new Set(reference.flatMap(t => t.rows.map(r => r.gpu)))];

// Keep the original sidebar estimates. Other titles use the same minimum of the
// two component limits, or the exact fixed-CPU table, never a substitute SKU.
const cache = new Map<string, ReturnType<typeof estimates>>();
function estimates(cpu: string, gpu: string, height: number) {
    const rows = new Map(getEstimateRows(cpu, gpu, height).map(r => [r.name, {avg:r.fps, low:r.lowFps, source:r.source, detail:r.detail}]));
    const c = findCpuModel(cpu, cpuList), g = findGpuModel(gpu, gpuList);
    const offset = [1080,1440,2160].indexOf(height) * 2;
    if (offset < 0 || (cpu && !c) || (gpu && !g) || (!c && !g)) return rows;
    const ci = c ? cpuList.indexOf(c) : -1, gi = g ? gpuList.indexOf(g) : -1;
    for (const [name, table] of Object.entries(extra)) {
        const read = (i: number) => Math.min(c ? table.cpu[ci]?.[i] ?? 0 : Infinity, g ? table.gpu[gi]?.[i] ?? 0 : Infinity);
        const avg = read(offset), low = read(offset + 1) || undefined;
        if (Number.isFinite(avg) && avg > 0 && (!low || low <= avg)) {
            rows.set(name, {avg, low, source: c && g ? 'both' : c ? 'cpu' : 'gpu', detail:'HowManyFPS · ' + table.preset});
        }
    }
    if (height === 1080 && c && g) for (const game of reference) {
        const row = referenceFps(game.zh, c, g, '1080p');
        if (row && row.avg >= row.low && row.low > 0) rows.set(game.zh, {avg:row.avg, low:row.low, source:'reference', detail:'HowManyFPS · ' + row.preset});
    }
    return rows;
}
export function estimate(cpu = '', gpu = '', game: string, height: number) {
    if (game === '三角洲行动') return null;
    const key = JSON.stringify([cpu, gpu, height]);
    if (!cache.has(key)) {
        if (cache.size >= 128) cache.clear();
        cache.set(key, estimates(cpu, gpu, height));
    }
    return cache.get(key)?.get(game) ?? null;
}

// Keep original test conditions and column omissions. A missing low is not zero.
const heights = { '1080p':1080, '1440p':1440, '4K':2160 };
function reading(b: Benchmark, r: Reading) {
    return {
        cpu:b.cpu, gpu:b.gpu, height:heights[b.resolution], avg:r.fps, low:r.low,
        settings:r.settings, sourceLabel:b.source, notes:b.notes, review:r.review, generation:r.generation,
        limited:b.cpu.startsWith('265') || b.gpu === 'RTX 5060 Ti',
        detail:[r.settings,b.source,b.notes,r.review].filter(Boolean).join(' · '),
    };
}
const byGame = new Map<string, ReturnType<typeof reading>[]>();
for (const b of benchmarks) for (const r of b.readings) {
    if (!byGame.has(r.game)) byGame.set(r.game, []);
    byGame.get(r.game)!.push(reading(b, r));
}

export function samples(game: string, cpu?: string, gpu?: string, height?: number) {
    const rows = byGame.get(game) || [];
    if (!cpu && !gpu && !height) return rows.slice();
    const canonicalCpu = cpu && findCpuModel(cpu, cpuList);
    const canonicalGpu = gpu && findGpuModel(gpu, gpuList);
    return rows.filter(r => (!height || height === r.height)
        && (!cpu || r.cpu === cpu || (canonicalCpu && findCpuModel(r.cpu,cpuList) === canonicalCpu))
        && (!gpu || r.gpu === gpu || (canonicalGpu && findGpuModel(r.gpu,gpuList) === canonicalGpu)));
}

const matched = new Map<string, Benchmark | undefined>();
function measuredBuild(cpu: string, gpu: string, height: number) {
    const res = height === 1080 ? '1080p' : height === 1440 ? '1440p' : height === 2160 ? '4K' : null;
    if (!res || !cpu || !gpu) return;
    const key = JSON.stringify([cpu,gpu,height]);
    if (!matched.has(key)) {
        if (matched.size >= 128) matched.clear();
        // A 265 with no SKU or a 5060 Ti with no VRAM is available only as an
        // explicitly named sample. Never match it to a more specific retail SKU.
        matched.set(key,exactBenchmark(cpu,gpu,res));
    }
    return matched.get(key);
}
export function lookup(cpu = '', gpu = '', game: string, height: number) {
    if (cpu && gpu && measuredNames.has(game)) {
        const b = measuredBuild(cpu,gpu,height);
        const rows = b?.readings.filter(r => r.game === game && !r.generation);
        if (rows?.some(r => r.review)) return null;
        if (b && rows?.length === 1) {
            return {...reading(b,rows[0]), source:'measured' as const};
        }
    }
    return estimate(cpu,gpu,game,height);
}
