import { useState } from 'react';
import { benchmarks, type Benchmark } from '../../data/measuredFps';

const games = [...new Set(benchmarks.flatMap(b => b.readings.map(r => r.game)))];
const resolutions = { '1080p': '1080P', '1440p': '2K', '4K': '4K' };
const aliases: Record<string, string> = {
    '反恐精英 2': 'cs2', '绝地求生': 'pubg 吃鸡', '三角洲行动': 'delta force',
    '永劫无间': 'naraka', '无畏契约': 'valorant 瓦罗兰特', '黑神话：悟空': 'wukong',
    '赛博朋克 2077': 'cyberpunk', '极限竞速：地平线 5': 'forza horizon 5',
    '极限竞速：地平线 6': 'forza horizon 6 fh6',
};

export function findMeasuredGame(search: string) {
    const text = search.trim().toLowerCase().replace(/\s/g, '');
    return text && games.find(game => (game + (aliases[game] || '')).replace(/\s/g, '').includes(text));
}

function options(records: Benchmark[], field: 'cpu' | 'gpu') {
    return [...new Set(records.map(b => b[field]))];
}

export function MeasuredFps({ initial, gameName, fromEstimate }: { initial?: Benchmark; gameName?: string; fromEstimate?: boolean }) {
    const [selectedBuild, setSelectedBuild] = useState(false);
    const [game, setGame] = useState(gameName || '');
    const candidates = benchmarks.filter(b => !game || b.readings.some(r => r.game === game));
    const [selectedCpu, setCpu] = useState(initial?.cpu || '9800X3D');
    const [selectedGpu, setGpu] = useState(initial?.gpu || 'RTX 5070');
    const cpus = options(candidates, 'cpu');
    const cpu = cpus.includes(selectedCpu) ? selectedCpu : cpus[0];
    const gpus = options(candidates.filter(b => b.cpu === cpu), 'gpu');
    const gpu = gpus.includes(selectedGpu) ? selectedGpu : gpus[0];
    const samples = candidates.filter(b => b.cpu === cpu && b.gpu === gpu);
    const selectStyle = 'mt-1 block h-11 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm font-bold text-slate-900 focus:border-indigo-500 dark:border-white/10 dark:bg-[#14161F] dark:text-white';

    return (
        <section className="mx-auto max-w-5xl space-y-4 px-3 py-4 text-slate-950 sm:p-6 dark:text-white">
            <h1 className="text-xl font-black">整机实测帧率</h1>
            <p className="text-sm text-slate-500">仅显示有记录的搭配。切换游戏或 CPU 时，显卡选项会随之更新。</p>
            {fromEstimate && !initial && !selectedBuild && (
                <p className="text-xs text-indigo-600 dark:text-indigo-300">当前预估配置暂无对应实测，以下为可查询的样例。</p>
            )}
            <div onChange={() => setSelectedBuild(true)} className="grid grid-cols-2 gap-3 text-xs font-semibold text-slate-500 sm:grid-cols-3">
                <label className="col-span-2 sm:col-span-1">游戏
                    <select className={selectStyle} value={game} onChange={e => setGame(e.target.value)}>
                        <option value="">全部游戏</option>
                        {games.map(name => <option key={name}>{name}</option>)}
                    </select>
                </label>
                <label>CPU
                    <select className={selectStyle} value={cpu} onChange={e => setCpu(e.target.value)}>
                        {cpus.map(name => <option key={name}>{name}</option>)}
                    </select>
                </label>
                <label>显卡
                    <select className={selectStyle} value={gpu} onChange={e => setGpu(e.target.value)}>
                        {gpus.map(name => <option key={name}>{name}</option>)}
                    </select>
                </label>
            </div>
            {samples.map(sample => (
                <article key={sample.source + sample.resolution} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#14161F]">
                    <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-3 dark:bg-white/5">
                        <h2 className="font-black text-indigo-600 dark:text-indigo-300">{resolutions[sample.resolution]}</h2>
                        <span className="text-right text-xs font-semibold">{cpu} ＋ {gpu}</span>
                    </div>
                    <table className="w-full text-left text-sm tabular-nums">
                        <thead className="text-xs text-slate-500">
                            <tr><th className="p-3">游戏与测试条件</th><th className="whitespace-nowrap p-2 text-right">平均 FPS</th><th className="whitespace-nowrap p-3 text-right">1% Low</th></tr>
                        </thead>
                        <tbody>
                            {sample.readings.filter(r => !game || game === r.game).map(r => (
                                <tr key={r.game + r.settings + r.generation} className="border-t border-slate-100 dark:border-white/5">
                                    <td className="p-3 font-bold">{r.game}
                                        {r.generation && <span className="ml-1 inline-block rounded bg-amber-100 px-1 text-xs text-amber-900">{r.generation}× 帧生成</span>}
                                        {r.review && <span className="ml-1 inline-block rounded bg-orange-100 px-1 text-xs text-orange-900">待复测</span>}
                                        <div className="mt-1 text-xs font-normal text-slate-500 dark:text-slate-400">{r.settings}</div>
                                        {r.review && <div className="mt-1 text-xs font-normal leading-5 text-orange-800 dark:text-orange-300">{r.review}</div>}
                                    </td>
                                    <td className="p-2 text-right text-lg font-black">{r.fps}</td>
                                    <td className="p-3 text-right font-semibold">{r.low ?? '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <footer className="space-y-1 border-t border-slate-100 p-3 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                        {sample.url ? <a href={sample.url} target="_blank" rel="noreferrer" className="text-indigo-600 underline dark:text-indigo-300">{sample.source}</a> : sample.source}
                        <p>{sample.notes}</p>
                    </footer>
                </article>
            ))}
            <p className="text-xs leading-5 text-slate-500">原表 1K 按 1080P 展示，2K 按 1440P 展示。横线表示未提供低帧数据。帧生成结果包含插入帧，请在相同画质、场景和帧生成设置下比较。</p>
        </section>
    );
}
