// The live desk's generated bundle contains the reviewed desktop and extra game tables.
export type FpsLibrary = typeof import('../../scripts/live-game-fps');
export type Game = FpsLibrary['games'][number];
type Chip = Record<'cores' | 'threads' | 'base' | 'boost' | 'price' | 'single' | 'multi', number | null> & { sku: string };
export type CpuLibrary = {
    sync(pair: string[], changed: () => void): void;
    status(pair: string[]): string;
    details(pair: string[], edition: number): Chip[];
};
type Libraries = { ReviewedFPS: FpsLibrary, CpuReport: CpuLibrary };
const assets = { ReviewedFPS: 'fps-reviewed.js?v=270102delta', CpuReport: 'cpu-report.js?v=270102fps' };
const pending = new Map<string, Promise<void>>();

export async function loadPerformanceData<K extends keyof Libraries>(key: K): Promise<Libraries[K]> {
    const data: Partial<Libraries> = window as Window & Partial<Libraries>;
    if (!data[key] && !pending.has(key)) {
        pending.set(key, new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = '/live/' + assets[key];
            script.dataset.builder = '';
            script.onload = () => data[key] ? resolve() : reject(new Error(key));
            script.onerror = () => reject(new Error(key));
            document.head.append(script);
        }).finally(() => pending.delete(key)));
    }
    await pending.get(key);
    return data[key]!;
}

export const shortName = (name: string) => name.replace(/^Ryzen (\d) /, 'R$1 ')
    .replace(/^(?:Core|GeForce|Radeon) /, '').replace(/ GB$/, 'GB');
export const compact = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g, '');
export const priority = ['反恐精英 2', '三角洲行动', '无畏契约', '绝地求生', '永劫无间', '赛博朋克 2077', '英雄联盟', '黑神话：悟空'];
export const aliases: Record<string, string> = {
    '极限竞速：地平线 6': 'fh6 forza horizon 6', '赛博朋克 2077': 'cyberpunk cp2077',
    '反恐精英 2': 'cs2 csgo', '三角洲行动': 'sjz sanjiaozhou 三角州 摸金', '英雄联盟': 'lol',
    '无畏契约': '瓦 瓦罗兰特', '绝地求生': 'pubg 吃鸡', '永劫无间': 'yjwj', '黑神话：悟空': '黑猴',
    '刀塔 2': 'dota2', '侠盗猎车手 5': 'gta5', '荒野大镖客：救赎 2': '大表哥 rdr2',
};

export function result(a: number | null | undefined, b: number | null | undefined, names: string[], unit = '') {
    if (!a || !b) return { text: '暂无数据', side: '' };
    if (a === b) return { text: '持平', side: '' };
    const gap = Math.abs(a - b);
    const percent = (gap * 100 / Math.min(a, b)).toFixed(1);
    const label = unit === '元' ? '贵 ¥' + +gap.toFixed(2) + ' · ' + percent + '%'
        : unit ? (unit === ' GHz' ? '高 ' : '多 ') + +gap.toFixed(2) + unit : '领先 ' + (percent === '0.0' ? '不足 0.1' : percent) + '%';
    const model = shortName(names[a > b ? 0 : 1]).replace(/^(R[3579] |i[3579]-|Ultra [3579] )/, '');
    return { text: model + ' ' + label, side: a > b ? 'is-a' : 'is-b' };
}
