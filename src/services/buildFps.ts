import { gameplayRanges } from '../data/hardwareReviews';
import { referenceFps, referenceDate } from './referenceFps';
import { gamesFpsData, cpuList, gpuList, type Resolution } from '../data/gameFpsData';
import { benchmarks, directReading, type Benchmark } from '../data/measuredFps';
import { deltaRanges } from '../data/deltaReviews';

export const cyberGame = '赛博朋克 2077';
export const cyberRT = '2077 · 光追超速';

function desktopLabel(model: string) {
    const label = model.normalize('NFKC').trim().toUpperCase().replace(/[-_‐‑–—]+/g, ' ').replace(/\s+/g, ' ');
    if (/LAPTOP|MOBILE|NOTEBOOK|MAX\s*[QP]\b|笔记本|移动版|没调/.test(label)) return '';
    return label;
}

const cpuFamily = /(?:RYZEN|锐龙|CORE\s*ULTRA|ULTRA|[RIU])\s*([3579])\s*(?=\d{3})/;

export function cpuCode(model: string) {
    const label = desktopLabel(model)
        .replace(cpuFamily, ' ')
        .replace(/(\d)\s+(X3D|XT|X|GT|G|KF|KS|F|K|T)(?![A-Z0-9])/g, '$1$2')
        .replace(/(\dK?)\s+PLUS\b/g, '$1PLUS');
    if (/\b(?:PRO|XEON|EPYC|THREADRIPPER|V\d+)\b/.test(label)) return '';
    const codes = [...label.matchAll(/(?:^|[^A-Z0-9])(\d{4,5}[A-Z0-9]*|2\d{2}[A-Z0-9]*)(?![A-Z0-9])/g)];
    return codes.length === 1 ? codes[0][1] : '';
}

export function findCpuModel(input: string, names: readonly string[]) {
    const label = desktopLabel(input);
    if (!label) return;
    const exact = names.find(name => desktopLabel(name) === label);
    if (exact) return exact;
    const sku = cpuCode(label);
    if (!sku) return;
    const family = label.match(cpuFamily)?.[1];
    const candidates = names.filter(name => {
        const other = desktopLabel(name);
        const otherFamily = other.match(cpuFamily)?.[1];
        if (family && otherFamily && otherFamily !== family) return false;
        if (/(AMD|RYZEN|锐龙|R[3579])/.test(label) && /^CORE /.test(other)) return false;
        if (/(INTEL|CORE|ULTRA|[IU][3579])/.test(label) && /^RYZEN /.test(other)) return false;
        return cpuCode(other) === sku;
    });
    return candidates.length === 1 ? candidates[0] : undefined;
}

function namedCapacity(model: string) {
    return model.match(/(?:^|[^0-9])0?(\d{1,2})\s*G(?:B|D|\b|[^A-Z])/i)?.[1];
}

// Some retail names omit VRAM. Do not treat a chip number such as "5090GB"
// as capacity, and never let a catalog field override a labelled variant.
export function gpuModelWithMemory(model: string, specs?: {vramCapacity?: unknown; memorySize?: unknown}) {
    if (!model || namedCapacity(model)) return model;
    for (const value of [specs?.vramCapacity, specs?.memorySize]) {
        const size = String(value ?? '').trim().match(/^0?(2|3|4|6|8|10|11|12|16|20|24|32|48)\s*(?:GB?)?$/i);
        if (size) return model + ' ' + size[1] + 'GB';
    }
    return model;
}

function memory(model: string) {
    // These two retail labels omit the 8 GB capacity. An unspecified benchmark
    // or a separately labelled 16 GB version must not inherit this default.
    if (/^(?:影驰\s*)?(?:RTX\s*)?5060\s*TI\s*(?:魔刃|圣刃)\s*OC$/i.test(model.trim())) return '8';
    return namedCapacity(model);
}

// Contradictory VRAM names must not silently select a different 50-series card.
const sampleVram: Record<string, string[]> = {
    RTX5060: ['8'], RTX5060TI: ['8', '16'], RTX5070: ['12'], RTX5070TI: ['16'],
    RTX5080: ['16'], RTX5090: ['32'], RTX5090D: ['32'], RTX5090DV2: ['24'],
};

export function gpuCode(model: string) {
    const label = desktopLabel(model);
    if (!label || /\b(?:QUADRO|PRO|TESLA)\b/.test(label)) return '';
    // ASUS writes capacities as 016G as well as O16G. They are not additional GPU codes.
    const modelName = label.replace(/\b0\d{2}\s*GB?/g, ' ');
    const cards = [...modelName.matchAll(/(?:^|[^A-Z0-9])(?:(RTX|GTX|GT|RX|ARC)\s*)?([AB]\d{3}|\d{3,4})(?!\d|M\b)\s*(TI\s*SUPER|TIS(?![A-Z])|SUPER|TI|XTX|XT|GRE|D\s*V2|D(?![A-Z])|S(?![A-Z])|LE\b|GME\b)?/g)];
    if (cards.length !== 1) return '';
    const [, prefix, chip, raw = ''] = cards[0];
    const family = prefix || (/^[AB]/.test(chip) ? 'ARC' : Number(chip) >= 6000 ? 'RX'
        : /^1[06]\d{2}$/.test(chip) ? 'GTX' : 'RTX');
    let suffix = raw.replace(/\s/g, '').replace(/^TIS$/, 'TISUPER').replace(/^S$/, 'SUPER');
    if (chip === '5090' && suffix === 'D' && (/\bV2\b/.test(label) || memory(label) === '24')) suffix = 'DV2';
    const sku = family + chip + suffix;
    const size = memory(label);
    if (size && sampleVram[sku] && !sampleVram[sku].includes(size)) return '';
    return sku;
}

export function findGpuModel(input: string, names: readonly string[]) {
    const label = desktopLabel(input);
    if (!label) return;
    const exact = names.find(name => desktopLabel(name) === label);
    if (exact) return exact;
    const sku = gpuCode(label);
    if (!sku) return;
    const size = memory(label);
    const type = label.match(/GDDR\dX?/)?.[0];
    const candidates = names.filter(name => gpuCode(name) === sku);
    const matches = candidates.filter(name => {
        const capacity = memory(name);
        const variant = name.toUpperCase().match(/GDDR\dX?/)?.[0];
        if (variant && variant !== type) return false;
        if (type?.endsWith('X') && !variant && candidates.some(key => /GDDR/i.test(key))) return false;
        if (capacity) return capacity === size;
        return !size || !candidates.some(key => memory(key));
    });
    return matches.length === 1 ? matches[0] : undefined;
}

// Ranges have no implied midpoint, minimum FPS metric or 1% low.
export function deltaRange(cpu: string, gpu: string, height: number) {
    return reportedRange(cpu, gpu, '三角洲行动', height);
}

const rangeGames = new Set(['三角洲行动', ...gameplayRanges.map(r => r.game)]);
export function reportedRange(cpu: string, gpu: string, game: string, height: number) {
    if (!rangeGames.has(game)) return;
    const chip = cpuCode(findCpuModel(cpu, cpuList) || '');
    const card = findGpuModel(gpu, gpuList);
    if (!chip || !card) return;
    const matches = (r: {height: number; cpu: string; gpu: string}) =>
        r.height === height && r.cpu === chip && findGpuModel(r.gpu, gpuList) === card;
    return game === '三角洲行动' ? deltaRanges.find(matches) : gameplayRanges.find(r => r.game === game && matches(r));
}

export function matchBenchmark(cpu: string, gpu: string, resolution: Resolution) {
    const chip = cpuCode(findCpuModel(cpu, cpuList) || '');
    const card = gpuCode(gpu);
    if (!chip || !card) return;
    const vram = memory(desktopLabel(gpu));
    const matches = benchmarks.filter(b => b.cpu === chip && gpuCode(b.gpu) === card && b.resolution === resolution);
    return matches.find(b => vram && memory(b.gpu) === vram)
        || matches.find(b => !memory(b.gpu));
}

// Do not attach an unspecified 5060 Ti result to the 8 GB or 16 GB model.
export function exactBenchmark(cpu: string, gpu: string, resolution: Resolution) {
    if (cpu === '265（没调）') {
        // Only the original, explicitly selected label can access this incomplete SKU.
        const card = findGpuModel(gpu, gpuList);
        return benchmarks.find(b => b.cpu === cpu && b.resolution === resolution &&
            (b.gpu === gpu || (card && findGpuModel(b.gpu, gpuList) === card)));
    }
    const test = matchBenchmark(cpu, gpu, resolution);
    if (test?.gpu === 'RTX 5060 Ti' && gpu !== test.gpu) return;
    return test;
}

// A hardware combination can have independent sources for separate games.
// Do not collapse them into the first sheet row or merge their provenance.
const builds = new Map<string, Benchmark[]>();
const buildKey = (b: Benchmark) => [b.cpu, b.gpu, b.resolution].join('|');
for (const b of benchmarks) {
    const key = buildKey(b);
    if (!builds.has(key)) builds.set(key, []);
    builds.get(key)!.push(b);
}
export function exactBenchmarks(cpu: string, gpu: string, res: Resolution) {
    const first = exactBenchmark(cpu,gpu,res);
    return first ? builds.get(buildKey(first))! : [];
}
export function directResult(tests: Benchmark[], game: string) {
    const rows = tests.flatMap(test => test.readings.filter(r => r.game === game && directReading(r))
        .map(reading => ({test,reading})));
    return rows.length === 1 ? rows[0] : undefined;
}

export interface BuildRow {
    name: string;
    fps: number;
    lowFps?: number;
    label: string;
    detail: string;
    source: 'reference' | 'sample' | 'cpu' | 'gpu' | 'both';
}

const preferred = ['黑神话：悟空', '赛博朋克 2077', '绝地求生', '无畏契约', '反恐精英 2',
    '英雄联盟', 'Apex 英雄', '荒野大镖客：救赎 2', '三角洲行动', '刀塔 2', '侠盗猎车手 5', '艾尔登法环',
    '守望先锋 2', '使命召唤：战区 2.0', '我的世界', '魔兽世界', '逃离塔科夫',
    '彩虹六号：围攻', '堡垒之夜', '命运 2', '腐蚀', '火箭联盟'];

function valid(avg: number, low?: number) {
    return Number.isFinite(avg) && avg > 0 && (low == null || (Number.isFinite(low) && low > 0 && low <= avg));
}

export function getSidebarFps(cpu: string, gpu: string, height: number): BuildRow[] {
    const resolution = height === 1080 ? '1080p' : height === 1440 ? '1440p' : height === 2160 ? '4K' : null;
    if (!resolution) return [];
    const tests = exactBenchmarks(cpu, gpu, resolution);
    const rows: BuildRow[] = [];
    const names = new Set(tests.flatMap(b => b.readings.map(r => r.game)));
    for (const name of names) {
        const found = directResult(tests,name);
        if (!found) continue;
        const {test:sample,reading} = found;
        if (!valid(reading.fps,reading.low)) continue;
        rows.push({
            name: reading.game, fps: reading.fps, lowFps: reading.low, source: 'sample',
            label: reading.clip ? '片段实测' : sample.cpu === '265（没调）' || sample.gpu === 'RTX 5060 Ti' ? '同系列参考' : '实测',
            detail: [reading.settings, sample.source, sample.notes].join(' · '),
        });
    }
    return rows.concat(getEstimateRows(cpu, gpu, height).filter(r =>
        !rows.some(item => item.name === r.name) && !tests.some(b => b.readings.some(item => item.game === r.name && item.review))
    ));
}

export function getEstimateRows(cpu: string, gpu: string, height: number, includeRT = false): BuildRow[] {
    const resolution = height === 1080 ? '1080p' : height === 1440 ? '1440p' : height === 2160 ? '4K' : null;
    if (!resolution) return [];
    const rows: BuildRow[] = [];
    const cpuKey = findCpuModel(cpu, cpuList);
    const cardKey = findGpuModel(gpu, gpuList);
    if ((cpu && !cpuKey) || (gpu && !cardKey) || (!cpuKey && !cardKey)) return rows;
    for (const name of preferred) {
        if (name === '三角洲行动') continue;
        // Keep the three resolutions on the same snapshot. Only use a standalone
        // 1080p table for titles without a component model (e.g. Black Myth).
        const ref = (!gamesFpsData[name] || name === cyberGame) && referenceFps(name, cpuKey || '', cardKey || '', resolution);
        if (ref) {
            rows.push({ name, fps: ref.avg, lowFps: ref.low, source: 'reference', label: '搭配预估',
                detail: [cpuKey, cardKey, ref.preset, 'HowManyFPS ' + referenceDate].join(' · ') });
            if (name !== cyberGame) continue;
        }
        // June 2077 data is RT Overdrive, not the regular Ultra preset.
        if (name === cyberGame && !includeRT) continue;
        const game = gamesFpsData[name];
        const c = cpuKey ? game?.cpu[cpuKey]?.[resolution] : undefined;
        const g = cardKey ? game?.gpu[cardKey]?.[resolution] : undefined;
        if ((cpu && !c) || (gpu && !g)) continue;
        if ((c && !valid(c.avg, c.low)) || (g && !valid(g.avg, g.low))) continue;
        const metric = c && g ? {avg: Math.min(c.avg, g.avg), low: c.low && g.low ? Math.min(c.low, g.low) : undefined} : c || g;
        if (!metric || !game) continue;
        const preset = game.preset;
        rows.push({
            name: name === cyberGame ? cyberRT : name, fps: metric.avg, lowFps: metric.low,
            source: c && g ? 'both' : c ? 'cpu' : 'gpu',
            label: c && g ? (preset.includes('光追') ? preset.split(' ')[0] + '预估' : preset.includes('上限') && preset.endsWith(' ' + metric.avg) ? '预估达上限' : '预估') : c ? 'CPU 上限' : '显卡上限',
            detail: [cpuKey, cardKey, preset, 'HowManyFPS 2026-06-26 组件预估'].filter(Boolean).join(' · '),
        });
    }
    return rows;
}
