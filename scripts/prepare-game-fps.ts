// npm prebuild generates the desktop subset. postbuild also cleans the downloadable
// component files. Keep the original public snapshot in git for repeatable review.
import { join } from 'node:path';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { getGameVisual, type GameFpsGameData } from '../src/services/gameFpsApi';
import { labelReviewedModels, reviewComponentData } from '../src/services/reviewFps';
import { gamesList, cpuList, gpuList } from '../src/data/sidebarModels.json';

const publish = process.argv.includes('--publish');
const dir = 'data/howmanyfps/2026-06-26';
const read = (name: string) => JSON.parse(readFileSync('public/' + dir + '/' + name, 'utf8'));
const write = (name: string, data: unknown) => writeFileSync('dist/' + dir + '/' + name, JSON.stringify(data));
const idx = labelReviewedModels(read('index.json'));
const counts = { floor: 0, reversal: 0, invalid: 0, duplicateResolution: 0, offsetTail: 0, lowFloor: 0, capped: 0 };
const subset: Record<string, unknown> = {};
const liveExtra: Record<string, unknown> = {};
const liveGames: { zh: string; name: string; preset: string; repeated: boolean; held: number[][]; cover: string | null }[] = [];
const gpuNames = new Map(idx.gpus.filter(h => h.segment === 'Desktop').map(h => [h.queryName, gpuList.indexOf(h.name)]));
// Use the same 3DMark boards as the site rankings. Only strip the vendor name:
// mobile, memory and chip variants must never borrow a neighbouring model's score.
function gpuBoard(name: string, id: string) {
    const file = 'server_py/data/leaderboards/outputs/gpu_3dmark_' + id + '.csv';
    const lines = readFileSync(file, 'utf8').trim().split(/\r?\n/);
    assert.equal(lines[0].split(',').slice(1,3).join(','), '名称,跑分');
    const results = new Map<string, number>();
    // Keep clearly labelled reference samples outside the game FPS index.
    const references: Record<string, { variant: string; score: number }> = {};
    for (const line of lines.slice(1)) {
        const [, model, score] = line.split(',');
        const key = model.replace(/^(NVIDIA|AMD|Intel) /, '');
        if (key === 'GeForce RTX 3050 8 GB GA107' && !gpuList.includes('GeForce RTX 3050 8 GB') && Number.isFinite(+score) && +score > 0) {
            references['RTX 3050 8GB'] = { variant: 'GA107', score: +score };
        }
        if (!gpuList.includes(key)) continue;
        assert(!results.has(key), 'Duplicate GPU in ' + file + ': ' + key);
        if (Number.isFinite(+score) && +score > 0) results.set(key, +score);
    }
    return { name, scores: gpuList.map(model => results.get(model) ?? null), references };
}
let processedRows = 0;
for (const g of idx.games) {
    const file = 'games/' + g.queryName + '.json';
    const d: GameFpsGameData = read(file);
    assert.equal(d.game.queryName, g.queryName);
    d.game.preset = g.preset;
    const held: number[][] = [[],[],[]];
    const skip = reviewComponentData(idx, d, (res,id) => {
        const i = gpuNames.get(id);
        if (i != null && i >= 0) held[res === '1440p' ? 1 : 2].push(i);
    });
    for (const reason of Object.keys(counts) as (keyof typeof counts)[]) counts[reason] += skip[reason];
    g.stats = d.stats;
    processedRows += d.stats.cpuRows + d.stats.gpuRows;
    for (const res of ['1080p','1440p','4K'] as const) {
        const cpu = d.cpu[res][0], gpu = d.gpu[res][0];
        g.topByResolution[res] = {
            cpuAvgFps: cpu?.[1] ?? null, cpuLow1Fps: cpu?.[2] ?? null, cpuQueryName: cpu?.[0] ?? null,
            gpuAvgFps: gpu?.[1] ?? null, gpuLow1Fps: gpu?.[2] ?? null, gpuQueryName: gpu?.[0] ?? null,
        };
    }
    if (publish) {
        write(file,d);
        if (g.queryName === 'god-of-war-ragnarök') write('games/god-of-war-ragnarok.json',d);
    }
    const { displayName: name, coverPath } = getGameVisual(g);
    if (!publish) liveGames.push({ zh: name, name: g.name, preset: g.preset, repeated: !!skip.duplicateResolution, held, cover: coverPath });
    if (publish && !gamesList.includes(name)) continue;
    const compact = (kind: 'cpu'|'gpu', names: string[]) => {
        const hardware = kind === 'cpu' ? idx.cpus : idx.gpus;
        const ids = new Map(hardware.filter(h=>h.segment === 'Desktop').map(h=>[h.name,h.queryName]));
        return names.map(model => {
            const id = ids.get(model);
            assert(id, model);
            return (['1080p','1440p','4K'] as const).flatMap(res => {
                const entry = d[kind][res].find(r=>r[0]===id);
                return entry ? [entry[1], entry[2]] : [0,0];
            });
        });
    };
    // Extra live-only games use the same audited rows but stay out of the desktop subset.
    const target = gamesList.includes(name) ? subset : liveExtra;
    target[name] = { preset: g.preset, cpu: compact('cpu',cpuList), gpu: compact('gpu',gpuList) };
}
const skippedRows = counts.floor + counts.reversal + counts.invalid + counts.duplicateResolution + counts.offsetTail;
assert.equal(processedRows + skippedRows, idx.counts.expectedRows);
assert.equal(Object.keys(subset).length, 20);
console.log('Game FPS archive', {processedRows,skippedRows,...counts});
if (publish) {
    Object.assign(idx.counts, {processedRows, skippedRows});
    write('index.json',idx);
    const manifest = read('manifest.json');
    write('manifest.json',{...manifest,counts:idx.counts,perGameRows:undefined,review:counts});
} else {
    const json = JSON.stringify(subset) + '\n';
    if (readFileSync('src/data/componentFps.json','utf8') !== json) writeFileSync('src/data/componentFps.json', json);
    mkdirSync('public/live',{ recursive: true });
    const shared = { entryPoints: ['scripts/live-game-fps.ts'], bundle:true, minify:true,
        define: { LIVE_GAMES: JSON.stringify(liveGames), LIVE_EXTRA: JSON.stringify(liveExtra) } };
    const boards = [gpuBoard('Time Spy', 'time_spy'), gpuBoard('Time Spy Extreme', 'time_spy_e'), gpuBoard('Speed Way', 'speed_way')];
    await build({ ...shared, define:{...shared.define, LIVE_GPU_BOARDS:JSON.stringify(boards)}, format:'iife', target:'es2020',
        outfile:'public/live/fps-reviewed.js', globalName:'ReviewedFPS' });
    // Optional path to the separately maintained WeChat project. Its runtime does
    // not need network access or dynamically evaluated code to query the data.
    const wx = process.argv.indexOf('--wechat');
    if (wx !== -1) {
        const dir = process.argv[wx + 1];
        assert(dir && JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).name === 'xiaoyu-miniprogram');
        await build({ ...shared, format:'cjs', target:'es2017', charset:'utf8',
            banner:{js:'// Generated from scripts/live-game-fps.ts via prepare-game-fps.ts --wechat <miniprogram>'},
            outfile:join(dir,'src/data/reviewedFps.js') });
    }
}
