import tables from '../data/howManyFps1080.json';

export const referenceDate = '2026-12-15';
const byGame = new Map(tables.flatMap(t => [[t.name, t], [t.zh, t]] as const));

export function referenceFps(game: string, cpu: string, gpu: string, resolution: string) {
    if (resolution !== '1080p' || cpu !== 'Ryzen 9 9950X3D') return;
    const table = byGame.get(game);
    const row = table?.rows.find(r => r.gpu === gpu.replace(/^(GeForce|Radeon) /, ''));
    if (!table || !row) return;
    return { avg: row.avg, low: row.low, preset: table.preset, url: table.url };
}
