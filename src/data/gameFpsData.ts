// Generated component pairs use the same hardware IDs, resolution and exclusions as the game viewer.
import components from './componentFps.json';
import models from './sidebarModels.json';

export type Resolution = '1080p' | '1440p' | '4K';
export interface FpsMetrics { avg: number; low?: number }
type Values = Record<string, Partial<Record<Resolution, FpsMetrics>>>;
export const { gamesList, cpuList, gpuList } = models;

function expand(names: string[], pairs: (number | null)[][]): Values {
    const result: Values = {};
    const resolutions: Resolution[] = ['1080p', '1440p', '4K'];
    pairs.forEach((values, i) => {
        resolutions.forEach((res, j) => {
            const avg = values[2*j], low = values[2*j + 1];
            if (avg) (result[names[i]] ??= {})[res] = { avg, low: low ?? undefined };
        });
    });
    return result;
}

export const gamesFpsData: Partial<Record<string, {preset: string; cpu: Values; gpu: Values}>> = Object.fromEntries(
    Object.entries(components).map(([game, table]) => [game, {
        preset: table.preset, cpu: expand(cpuList, table.cpu), gpu: expand(gpuList, table.gpu),
    }])
);
