import { gamesFpsData, cpuList, gpuList, type Resolution } from '../data/gameFpsData';
import { benchmarks } from '../data/measuredFps';
import { resolutionFromNumber } from './gameFpsApi';

export function cpuCode(model: string) {
    if (/mobile|笔记本|移动版/i.test(model)) return '';
    return model.toUpperCase().match(/(?:^|[^0-9])(\d{4,5}[A-Z0-9]*|2\d{2}(?:KF?|F|T)?(?:\s*PLUS)?)(?![A-Z0-9])/)?.[1].replace(/\s/g, '') || '';
}

export function gpuCode(model: string) {
    if (/laptop|mobile|笔记本|移动版/i.test(model)) return '';
    const match = model.toUpperCase().match(/(?:^|[^0-9])(?:(RTX|GTX|RX|ARC)\s*[- ]?)?(B580|B570|\d{4})(?!\d)\s*(TI\s*SUPER|SUPER|TI|XTX|XT|GRE|D\s*V2|D(?=$|[^A-Z]))?/);
    if (!match) return '';
    const [, prefix, chip, suffix = ''] = match;
    const family = prefix || (chip.startsWith('B') ? 'ARC' : Number(chip) >= 6000 ? 'RX' : 'RTX');
    if (chip === '5090' && suffix === 'D' && /\bV2\b/i.test(model)) return 'RTX5090DV2';
    return family + chip + suffix.replace(/\s/g, '');
}

function memory(model: string) {
    return model.match(/(?:^|[^0-9])0?(6|8|10|12|16|24|32)\s*G(?:B|D|\b|[^A-Z])/i)?.[1];
}

function gpuKey(model: string) {
    const code = gpuCode(model);
    if (!code) return undefined;
    const vram = memory(model);
    const candidates = gpuList.filter(name => gpuCode(name) === code);
    return candidates.find(name => vram && memory(name) === vram)
        || candidates.find(name => !memory(name) && !name.includes('GDDR6X'));
}

export function matchBenchmark(cpu: string, gpu: string, resolution: Resolution) {
    const chip = cpuCode(cpu);
    const card = gpuCode(gpu);
    const vram = memory(gpu);
    const matches = benchmarks.filter(b => b.cpu === chip && gpuCode(b.gpu) === card && b.resolution === resolution);
    return matches.find(b => vram && memory(b.gpu) === vram)
        || matches.find(b => !memory(b.gpu));
}

interface BuildRow {
    name: string;
    fps: number;
    lowFps?: number;
    label: string;
    detail: string;
}

const preferred = ['黑神话：悟空', '赛博朋克 2077', '绝地求生', '无畏契约', '反恐精英 2',
    '英雄联盟', 'Apex 英雄', '荒野大镖客：救赎 2', '刀塔 2', '侠盗猎车手 5', '艾尔登法环',
    '守望先锋 2', '使命召唤：战区 2.0', '我的世界', '魔兽世界', '逃离塔科夫'];

export function getSidebarFps(cpu: string, gpu: string, height: number): BuildRow[] {
    const resolution = resolutionFromNumber(height);
    const sample = matchBenchmark(cpu, gpu, resolution);
    const rows: BuildRow[] = [];
    for (const reading of sample?.readings || []) {
        // Generated frames and scene-specific repeats stay in the detailed comparison.
        if (!sample || reading.generation || sample.readings.filter(r => !r.generation && r.game === reading.game).length !== 1) continue;
        rows.push({
            name: reading.game, fps: reading.fps, lowFps: reading.low,
            label: sample.gpu === 'RTX 5060 Ti' ? '同系列参考' : '实测',
            detail: [reading.settings, sample.source, sample.notes].join(' · '),
        });
    }
    const chip = cpuCode(cpu);
    const cpuKey = chip && cpuList.find(name => cpuCode(name) === chip);
    const cardKey = gpuKey(gpu);
    if ((cpu && !cpuKey) || (gpu && !cardKey) || (!cpuKey && !cardKey)) return rows;
    for (const name of preferred) {
        if (rows.some(r => r.name === name)) continue;
        const game = gamesFpsData[name];
        const c = cpuKey && game.cpu[cpuKey]?.[resolution];
        const g = cardKey && game.gpu[cardKey]?.[resolution];
        if ((cpu && !c) || (gpu && !g)) continue;
        const metric = c && g ? {avg: Math.min(c.avg, g.avg), low: Math.min(c.low, g.low)} : c || g;
        if (!metric) continue;
        rows.push({
            name, fps: metric.avg, lowFps: metric.low,
            label: c && g ? '预估' : c ? 'CPU 上限' : '显卡上限',
            detail: [cpuKey, cardKey, 'HowManyFPS 参考数据'].filter(Boolean).join(' · '),
        });
    }
    return rows;
}
