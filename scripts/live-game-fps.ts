import { cpuList, gpuList } from '../src/data/gameFpsData';
import { findCpuModel, findGpuModel, getEstimateRows } from '../src/services/buildFps';
export {cpuList, gpuList, findCpuModel, findGpuModel};

// Live comparisons are estimates only. Never compare measured, generated and estimated FPS.
const cache = new Map<string, ReturnType<typeof getEstimateRows>>();
export function lookup(cpu = '', gpu = '', game: string, height: number) {
    const key = JSON.stringify([cpu, gpu, height]);
    if (!cache.has(key)) {
        if (cache.size >= 128) cache.clear();
        cache.set(key, getEstimateRows(cpu, gpu, height));
    }
    const match = cache.get(key)?.find(r => r.name === game);
    return match ? { avg: match.fps, low: match.lowFps, source: match.source } : null;
}
