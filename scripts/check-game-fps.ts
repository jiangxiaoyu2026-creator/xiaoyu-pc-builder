// Run with node --import tsx scripts/check-game-fps.ts
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MeasuredFps, findMeasuredGame } from '../src/components/client/MeasuredFps';
import { benchmarks, directReading } from '../src/data/measuredFps';
import { getSidebarFps, matchBenchmark, exactBenchmark, exactBenchmarks, directResult, cyberRT, gpuCode, gpuModelWithMemory } from '../src/services/buildFps';

const heights = { '1080p': 1080, '1440p': 1440, '4K': 2160 };
const keys = new Set<string>();
for (const b of benchmarks) {
    const key = [b.cpu, b.gpu, b.resolution, b.url || b.source].join('/');
    assert(!keys.has(key), key);
    keys.add(key);
    const page = renderToStaticMarkup(createElement(MeasuredFps, { initial: b }));
    assert(page.includes(b.source), key);
    assert(b.readings.length);
    const sidebar = getSidebarFps(b.cpu, b.gpu, heights[b.resolution]);
    const incompleteModel = b.cpu === '265（没调）';
    const matched = matchBenchmark(b.cpu, b.gpu, b.resolution);
    const tests = exactBenchmarks(b.cpu,b.gpu,b.resolution);
    if (incompleteModel) assert.equal(matched, undefined);
    else assert(tests.includes(b),key);
    for (const r of b.readings) {
        assert(Number.isFinite(r.fps) && r.fps > 0);
        assert(r.low === undefined || (r.low > 0 && r.low <= r.fps));
        assert(page.includes(r.game) && page.includes('>' + r.fps + '<'), key);
        if (r.review) {
            assert(page.includes('待复测') && page.includes(r.review));
            assert(!sidebar.some(item => item.name === r.game && item.source === 'sample'));
            continue;
        }
        if (incompleteModel || !directReading(r) || directResult(tests,r.game)?.reading !== r) continue;
        const item = sidebar.find(x => x.name === r.game);
        assert.equal(item?.fps, r.fps, key);
        assert.equal(item?.lowFps, r.low, key);
    }
}
const sheet = benchmarks.filter(b => !b.url);
assert.equal(sheet.length, 66);
assert.equal(sheet.flatMap(b => b.readings).filter(r => r.game === '无畏契约').length, 63);
assert.equal(matchBenchmark('9800X3D', 'RTX 5070', '1440p')?.readings.find(r => r.game === '无畏契约')?.fps, 504);
assert.equal(findMeasuredGame('CS2'), '反恐精英 2');
assert.equal(findMeasuredGame('永劫'), '永劫无间');
for (const card of ['RTX5060TI魔刃OC', 'RTX5060TI圣刃OC', 'RTX5060TI魔刃OC 8G']) {
    assert.equal(exactBenchmark('9600X', card, '1440p')?.gpu, 'RTX 5060 Ti 8GB');
}
assert.equal(exactBenchmark('9600X', 'RTX5060TI圣刃OC 16G', '1440p'), undefined);
assert.equal(exactBenchmark('9600X', gpuModelWithMemory('RTX 5060 Ti', {memorySize:8}), '1440p')?.gpu, 'RTX 5060 Ti 8GB');
assert.equal(exactBenchmark('9600X', gpuModelWithMemory('RTX5060TI圣刃OC', {vramCapacity:'16GB'}), '1440p'), undefined);
assert.equal(gpuModelWithMemory('RTX 5060 Ti 16G', {memorySize:8}), 'RTX 5060 Ti 16G');
assert.equal(gpuModelWithMemory('RTX 5090 D', {vramCapacity:'5090GB'}), 'RTX 5090 D');
assert.equal(gpuCode('RTX 5070 Ti 12G'), '');
assert.equal(gpuCode('RTX 5070 Ti 16G'), 'RTX5070TI');
assert.equal(gpuCode('RTX 5070 12G'), 'RTX5070');
assert.equal(gpuCode('RTX5090D GAMING OC24G魔鹰'), 'RTX5090DV2');
assert.equal(gpuCode('RTX5090D O32G'), 'RTX5090D');
assert.equal(matchBenchmark('5600X', '5060', '1080p'), undefined);
assert.equal(matchBenchmark('R7-5700X3D散片', 'RTX 5060', '1080p'), undefined);
assert.equal(matchBenchmark('i5-14600K', '5060', '1080p'), undefined);
assert.equal(matchBenchmark('i5-13400EF', '5060', '1080p'), undefined);
assert.equal(matchBenchmark('Ultra 7 265KF', 'RTX 5060', '1080p'), undefined);
assert.equal(matchBenchmark('9800X3D', 'RTX 5090 D 32G', '1080p'), undefined);
assert.equal(matchBenchmark('9800X3D', '5090D 黑火神OC 24G V2', '1080p')?.gpu, 'RTX 5090 D V2');
assert.equal(matchBenchmark('9600X', 'RTX 5060 Mobile', '1080p'), undefined);
assert.equal(matchBenchmark('R5-9600X盒包', 'RTX5060TI魔刃MAX OC16G', '1440p')?.gpu, 'RTX 5060 Ti');
assert.equal(matchBenchmark('9600X', 'RTX5060TI EAGLE OC8G', '1440p')?.gpu, 'RTX 5060 Ti 8GB');
assert.equal(matchBenchmark('R7-9800X3D', 'RTX5070Ti', '1440p')?.readings[0].fps, 320);
assert.equal(matchBenchmark('R7-9800X3D', 'RTX5070', '1440p')?.readings[0].fps, 269);
assert.equal(matchBenchmark('9800X3D', '5060', '1440p')?.readings.some(r => r.game === '赛博朋克 2077' && r.generation === 4), false);
assert.equal(getSidebarFps('12600KF','RTX 5060',1080).find(r => r.name === '反恐精英 2')?.label, '预估');
for (const cpu of ['7400F', '250K PLUS', '270K Plus']) {
    for (const height of Object.values(heights)) {
        assert(getSidebarFps(cpu, 'RTX5060TI 16G', height).length >= 12);
    }
}
console.log(`Verified ${keys.size} CPU/GPU/resolution combinations and ${benchmarks.flatMap(b => b.readings).length} readings`);

import { referenceGames, HowManyFps1080 } from '../src/components/client/HowManyFps1080';
const extra = referenceGames('');
assert.equal(extra.length, 126);
assert.equal(new Set(extra.map(g => g.name)).size, extra.length);
assert.equal(new Set(extra.map(g => new URL(g.url).pathname)).size, extra.length);
assert.equal(referenceGames('地平线5')[0].rows.find(r => r.gpu === 'RTX 5070')?.avg, 146);
assert.equal(referenceGames('GTA5')[0].name, 'Grand Theft Auto V Enhanced');
assert.equal(referenceGames('black myth')[0].zh, '黑神话：悟空');
for (const game of extra) {
    assert.match(game.url, /^https:\/\/(?:[a-z]{2}\.)?howmanyfps\.com\/games\//);
    assert.equal(new Set(game.rows.map(r => r.gpu)).size, 8);
    assert.deepEqual(game.rows.map(r => r.gpu).sort(), extra[0].rows.map(r => r.gpu).sort());
    assert(game.rows.every(r => r.avg >= r.low && r.low > 0));
}
const html1080 = renderToStaticMarkup(createElement(HowManyFps1080, { initialSearch: '黑神话' }));
assert.match(html1080, /悟空/);
assert.match(html1080, />50</);
assert.match(html1080, />40</);
assert(!html1080.includes('GTA 5 增强版'));
console.log('Verified 1080p references:', extra.length, 'games,', extra.flatMap(g => g.rows).length, 'entries');

import { readFileSync } from 'node:fs';
import { getGameVisual, findHardwareQueryName, type GameFpsGameData, type GameFpsIndex } from '../src/services/gameFpsApi';
import { labelReviewedModels, reviewComponentData } from '../src/services/reviewFps';
import { findCpuModel, findGpuModel } from '../src/services/buildFps';
import { cpuList, gpuList, gamesFpsData } from '../src/data/gameFpsData';
import { estimate, lookup, samples, compareBuilds, deltaRange, comparable } from './live-game-fps';
import { referenceFps } from '../src/services/referenceFps';

const folder = 'public/data/howmanyfps/2026-06-26';
const index: GameFpsIndex = labelReviewedModels(JSON.parse(readFileSync(folder + '/index.json', 'utf8')));
assert.equal(extra.filter(g => !index.games.some(h => h.name === g.name)).length, 77);
assert.equal(benchmarks.flatMap(b => b.readings).filter(r => r.review).length, 5);
assert.equal(lookup('9700X', 'RTX 5070 Ti', '黑神话：悟空', 1080), null);
assert.equal(lookup('9950X3D', 'RTX 5070', '黑神话：悟空', 1080)?.avg, 50);
assert.equal(lookup('9950X3D', 'RTX 5070', '黑神话：悟空', 1440), null);
assert.equal(lookup('9800X3D', 'RTX 5070 Ti', '堡垒之夜', 1080), null);
assert.equal(lookup('9800X3D', 'RTX 5060 8GB', '赛博朋克 2077', 2160), null);
assert.equal(estimate('9800X3D', 'RTX 5090 D V2', '反恐精英 2', 1080), null);
assert.equal(lookup('9800X3D', 'RTX 5090 D V2', '反恐精英 2', 1080)?.avg, 939);
for (const game of ['三角洲行动','永劫无间']) {
    const rows = samples(game).filter(r => r.sourceLabel.startsWith('装机实测表'));
    assert.equal(rows.length,66);
    for (const r of rows) {
        const result = lookup(r.cpu, r.gpu, game, r.height);
        assert.equal(result?.source,'measured');
        assert.equal(result?.avg,r.avg);
        assert.equal(result?.low,undefined);
    }
}
// The same exact-match rules apply to the live desk and both builder sidebars.
for (const [cpu, gpu, height, expected] of [
    ['i5-14600KF散', 'RTX 5070', 1440, 251],
    ['i5-14600KF散', 'RTX 5070', 2160, undefined],
    ['9600X', 'RTX 5060 Ti 16GB', 1440, undefined],
    ['9600X', 'RTX 5060 Ti 8GB', 1440, 134],
    ['Ultra 7 265KF', 'RTX 5060', 1080, undefined],
] as const) {
    assert.equal(estimate(cpu, gpu, '三角洲行动', height), null);
    assert.equal(lookup(cpu, gpu, '三角洲行动', height)?.avg, expected);
    const rows = getSidebarFps(cpu, gpu, height).filter(r => r.name === '三角洲行动');
    assert.equal(rows.length, expected ? 1 : 0);
    assert.equal(rows[0]?.fps, expected);
    if (expected) assert.equal(rows[0].label, '实测');
}
assert.equal(lookup('i5-14600KF散','RTX 5070','三角洲行动',1440)?.avg,251);
assert.equal(lookup('i5-14600KF散','RTX 5070','三角洲行动',2160),null);
assert.equal(lookup('i5-14600KF散','RTX 5060 Ti 16GB','三角洲行动',1440)?.avg,162);
assert.equal(lookup('i5-14600KF散','','三角洲行动',1440),null);
assert.equal(lookup('R5 9600X','RTX 5060 Ti 8GB','三角洲行动',1440)?.avg,134);
assert.equal(lookup('9800X3D盒','RTX 5070','永劫无间',1440)?.avg,304);
assert.equal(lookup('9800X3D盒','RTX 5070','三角洲行动',1440)?.avg,269);
assert.equal(lookup('9800X3D盒','RTX 5070','无畏契约',1440)?.avg,504);
assert.equal(estimate('9800X3D盒','RTX 5070','无畏契约',1440)?.avg,751);
assert.equal(findGpuModel('RTX 5060 Max-Q', gpuList), undefined);
assert.equal(findGpuModel('RTX 5060 Ti 016G', gpuList), 'GeForce RTX 5060 Ti 16 GB');
assert.equal(findGpuModel('RTX 5060 Ti 8GB', gpuList), 'GeForce RTX 5060 Ti 8 GB');
assert.notEqual(findCpuModel('5600 G', cpuList), 'Ryzen 5 5600');
assert.notEqual(findCpuModel('5600 XT', cpuList), 'Ryzen 5 5600');
assert.notEqual(findCpuModel('9950X3D V2', cpuList), 'Ryzen 9 9950X3D');
for (const kind of ['cpu','gpu'] as const) {
    for (const h of kind === 'cpu' ? index.cpus : index.gpus) {
        assert.equal(findHardwareQueryName(index,{model:h.name} as any,kind),h.queryName,h.name);
    }
}
let kept = 0, removed = 0, checks = 0;
for (const game of index.games) {
    const data: GameFpsGameData = JSON.parse(readFileSync(folder+'/games/'+game.queryName+'.json','utf8'));
    const {invalid,floor,reversal,duplicateResolution,offsetTail} = reviewComponentData(index, data);
    assert.equal(invalid,0);
    removed += floor + reversal + duplicateResolution + offsetTail;
    if (['helldivers-2','tom-clancys-the-division-2','god-of-war-ragnarök','the-last-of-us-part-ii'].includes(game.queryName)) {
        for (const kind of ['cpu','gpu'] as const) {
            assert(data[kind]['1080p'].length > 0);
            assert.equal(data[kind]['1440p'].length + data[kind]['4K'].length, 0);
        }
    }
    const side = gamesFpsData[getGameVisual(game).displayName];
    for (const kind of ['cpu','gpu'] as const) {
        const devices = kind === 'cpu' ? index.cpus : index.gpus;
        const selected = kind === 'cpu' ? cpuList : gpuList;
        for (const res of Object.keys(heights) as (keyof typeof heights)[]) {
            const rows = data[kind][res];
            const map = new Map(rows.map(([slug,avg,low])=>[slug,{avg,low:low ?? undefined}]));
            if (game.queryName === 'tom-clancys-the-division-2' && kind === 'gpu') {
                assert(!map.has('geforce-410m'));
                assert.equal(map.has('geforce-rtx-5090'), res === '1080p');
            }
            assert(rows.every(row=>row[1] > 1 && (row[2] == null || row[1] >= row[2] && row[2] > 1)));
            if (game.queryName === 'elden-ring') assert(rows.every(r => r[1] <= 60));
            if (game.queryName === 'apex-legends') assert(rows.every(r => r[1] <= 300));
            kept += rows.length;
            if (!side) continue;
            for (const name of selected) {
                const id = devices.find(h => h.name === name && h.segment === 'Desktop')!.queryName;
                assert.deepEqual(side[kind][name]?.[res],map.get(id),[name,res,game.name].join('/'));
                checks++;
            }
        }
    }
}
assert.equal(kept+removed,262050);
assert.equal(referenceFps('GTA 5 增强版','Ryzen 9 9950X3D','GeForce RTX 5070','1080p')?.avg,137);
console.log({kept,removed,checks});

// The June GPU model subtracts 20–21 FPS at 1440p from both 5090 and 5060 Ti.
// Its 12/13 FPS tail must not pass as a verified build result.
for (const vram of [8,16]) {
    const gpu = 'RTX 5060 Ti ' + vram + 'GB';
    assert.equal(lookup('14600KF',gpu,'赛博朋克 2077',1440),null);
    assert(!getSidebarFps('14600KF',gpu,1440).some(r => r.name === '赛博朋克 2077'));
}
assert.equal(lookup('14600KF','RTX 5060 Ti 8GB','英雄联盟',1440)?.avg,384);
assert.equal(lookup('14600KF','RTX 5060 Ti 8GB','腐蚀',1440)?.avg,188);
assert.equal(lookup('14600KF','RTX 5060 Ti 8GB','腐蚀',1440)?.low,undefined);
assert.equal(lookup('14600KF','RTX 5070','赛博朋克 2077',1440),null);
assert.match(lookup('14600KF','RTX 5070',cyberRT,1440)?.detail ?? '',/光追超速/);
assert.equal(lookup('9800X3D','RTX 5090 D V2','赛博朋克 2077',1080)?.avg,239);

// One build can have a shop sheet, multiple review labs and several presets.
// No borrowing across memory sizes, SKUs, resolutions or game versions.
const cyber = '赛博朋克 2077', delta = '三角洲行动', horizon = '极限竞速：地平线 6';
const rig = (gpu: string): [string,string] => ['9800X3D盒',gpu];
const ti = rig('RTX 5070 Ti 16GB'), plain = rig('RTX 5070 12GB');
const small = rig('DUAL RTX5060Ti O8G雪豹'), large = rig('DUAL RTX5060Ti O16G雪豹');
assert.equal(lookup(...ti,cyber,1440)?.avg,129.9);
assert.equal(lookup(...ti,cyber,1440)?.low,undefined);
assert.equal(lookup(...ti,cyberRT,1440)?.avg,54);
assert.equal(lookup(...ti,delta,1440)?.avg,320);
assert.equal(lookup(...ti,horizon,1440)?.avg,138.5);
assert.equal(lookup(...ti,horizon,1440)?.low,127.4);
assert.equal(lookup('Ultra 7 270K PLUS盒','PRIME RTX5070Ti O16G大师',cyber,1440)?.avg,132);
// All twelve target slots, without borrowing data across capacities or conditions.
for (const [cpu, card, avg, low] of [
    ['14400F','RTX 5060',[158,99],[97,22]],
    ['14400F','RTX 5060 Ti 8GB',[null,null],[null,null]],
    ['14400F','RTX 5060 Ti 16GB',[173,124],[107,82]],
    ['14600KF','RTX 5060',[230,194],[null,null]],
    ['14600KF','RTX 5060 Ti 8GB',[null,null],[null,null]],
    ['14600KF','RTX 5060 Ti 16GB',[150,162],[107,113]],
] as const) {
    for (const [i,h] of [1080,1440].entries()) {
        const row = lookup('i5-'+cpu+'散',card,delta,h);
        assert.equal(row?.avg ?? null,avg[i],cpu+card+h);
        assert.equal(row?.low ?? null,low[i]);
        if (row && cpu === '14400F') {
            assert(row.source==='measured' && row.clip && row.url?.includes('&t='));
            assert(!comparable(row,row));
        }
        assert.equal(deltaRange(cpu,card,h)?.range,
            cpu==='14400F' && card.includes('Ti') ? ['100–140','90–120'][i] : undefined);
    }
    assert.equal(lookup(cpu,card,delta,2160),null);
    assert.equal(deltaRange(cpu,card,2160),undefined);
}
for(const [gpu,height,avg,low] of [['RTX 5060',1080,191,63],['RTX 5060',1440,128,80],['RTX 5060 Ti 16GB',1440,139,80]] as const) {
    const extra = samples(delta,'14400F',gpu,height).find(r=>r.variant);
    assert.equal(extra?.avg,avg);
    assert.equal(extra?.low,low);
}
for(const bad of ['RTX 5060 Ti','RTX 5060 Ti 8GB Laptop','RTX 5060 Ti 12G']) {
    assert.equal(deltaRange('14400F',bad,1440),undefined);
}
assert.equal(deltaRange('14400','RTX 5060 Ti 8GB',1440),undefined);
assert.equal(samples(delta,'14600KF','RTX 5060',1080).find(r=>r.variant)?.avg,252);
assert.equal(samples(delta,'14600KF','RTX 5060 Ti 8GB',1440).find(r=>r.review)?.avg,275);
assert.equal(lookup('14600KF','RTX 5060 Ti',delta,1440)?.avg,221);
assert.deepEqual(compareBuilds(['14400F','RTX 5060'],['14400F','RTX 5060 Ti 16GB'],delta,1440).rows,[null,null]);
assert.equal(lookup('i5-12600KF盒','RTX 5060',delta,1080)?.avg,227);
assert.equal(lookup(...small,delta,1440)?.avg,106);
assert.equal(lookup(...large,delta,1440)?.avg,164);
assert.equal(lookup(...small,cyber,1440)?.avg,78.5);
assert.equal(lookup(...large,cyber,1440)?.avg,79);
assert.equal(lookup(...rig('RX 9070 XT'),delta,1440)?.avg,138);
assert.equal(samples(delta,...rig('RX 9070 XT'),1440).length,5);
assert.equal(compareBuilds(small,large,delta,1440).measured,false);
assert.deepEqual(compareBuilds(small,large,delta,1440).rows,[null,null]);
assert.equal(compareBuilds(ti,plain,delta,1440).measured,true);
assert.deepEqual(compareBuilds(ti,plain,cyber,1440).rows.map(r=>r?.avg),[129.9,106.2]);
assert.equal(compareBuilds(ti,['270KPLUS',ti[1]],cyber,1440).measured,false);
// Scene, resolution and memory must match. Do not compare separate gameplay clips.
const vgame = '无畏契约';
assert.equal(lookup('14400F','RTX 5060',vgame,1080)?.avg,376.5);
assert.equal(lookup('14400F','RTX 5060',vgame,1440)?.low,167);
assert.equal(lookup('14400F','RTX 5060 Ti 16GB',vgame,1440)?.avg,325);
assert.equal(lookup('14400F','RTX 5060 Ti 8GB',vgame,1440)?.source === 'measured',false);
assert.equal(compareBuilds(['14400F','RTX 5060'],['14400F','RTX 5060 Ti 16GB'],vgame,1440).measured,false);
assert.equal(lookup('9800X3D','RTX 5070 Ti','魔兽世界：无限',1440)?.avg,115);
assert.equal(lookup('9800X3D','RTX 5070 Ti','魔兽世界',1440)?.source === 'measured',false);
assert.equal(lookup('14600KF','RTX 5060 Ti 16GB','魔兽世界：无限',1440),null);
for(const name of [cyber,delta,horizon]) {
    const rows = samples(name);
    for(const row of rows.filter(r=>!r.variant&&!r.generation&&!r.review)){
        assert.equal(lookup(row.cpu,row.gpu,name,row.height)?.avg,row.avg);
    }
    const builds = new Set(rows.map(r=>[r.cpu,r.gpu,r.height].join('/')));
    console.log(name,rows.length,'readings',builds.size,'distinct builds and resolutions');
}
