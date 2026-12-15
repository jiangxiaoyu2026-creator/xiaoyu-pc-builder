import { useState } from 'react';
import { referenceDate } from '../../services/referenceFps';
import data from '../../data/howManyFps1080.json';

const normalize = (s: string) => s.toLowerCase().replace(/[\s:：·'’-]/g, '');
export function referenceGames(query: string) {
    const key = normalize(query);
    if (!key) return data;
    return data.filter(game => normalize(game.zh).includes(key) || normalize(game.name).includes(key));
}

export function HowManyFps1080({ initialSearch, initialGpu }: { initialSearch: string; initialGpu?: string }) {
    const chosen = initialGpu?.replace(/^(GeForce|Radeon) /, '');
    const [query, setQuery] = useState(initialSearch);
    const [gpu, setGpu] = useState(data[0].rows.find(row => row.gpu === chosen)?.gpu || 'RTX 5070');
    const [expanded, setExpanded] = useState('');
    const games = referenceGames(query);
    const inputClass = 'mt-1 block h-11 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm font-bold text-slate-900 dark:border-white/10 dark:bg-[#14161F] dark:text-white';
    const columns = 'grid grid-cols-[minmax(0,1fr)_4rem_4rem] items-center gap-1 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_7rem_7rem] sm:px-5';
    return (
        <section className="mx-auto max-w-5xl space-y-4 px-3 py-4 text-slate-950 sm:p-6 dark:text-white">
            <h1 className="text-xl font-black">1080P 显卡对比</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">固定搭配 Ryzen 9 9950X3D，HowManyFPS 预估 · {referenceDate} 核对。点击游戏查看 8 个显卡条目及出处。与配置预估的采集时间、画质可能不同，请分开比较。</p>
            <div className="grid grid-cols-2 gap-3 text-xs font-semibold text-slate-500">
                <label>游戏 · {games.length} 款
                    <input type="search" value={query} onChange={e => setQuery(e.target.value)} className={inputClass} placeholder="黑神话 / GTA 5" />
                </label>
                <label>显卡
                    <select value={gpu} onChange={e => setGpu(e.target.value)} className={inputClass}>
                        {data[0].rows.map(row => <option key={row.gpu} value={row.gpu}>{row.gpu}</option>)}
                    </select>
                </label>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white text-right text-sm tabular-nums dark:border-white/10 dark:bg-[#14161F]">
                <div className={columns + ' bg-slate-100 text-xs font-bold text-slate-500 dark:bg-white/5 dark:text-slate-300'}>
                    <span className="text-left">{gpu}</span><span>平均帧</span><span>1% Low</span>
                </div>
                {games.length === 0 && <p className="p-6 text-center text-slate-500">暂无匹配游戏，试试其他关键词。</p>}
                {games.map(game => {
                    const row = game.rows.find(item => item.gpu === gpu);
                    const open = expanded === game.name;
                    return <div key={game.name} className="border-t border-slate-100 dark:border-white/10">
                        <button type="button" aria-expanded={open} onClick={() => setExpanded(open ? '' : game.name)}
                            className={columns + ' w-full text-right hover:bg-indigo-50 dark:hover:bg-white/5'}>
                            <span className="text-left font-bold">{game.zh} <span className="text-indigo-500">{open ? '−' : '+'}</span>
                                <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">{game.preset} · {game.name}</span>
                            </span>
                            <strong className="text-base text-indigo-600 dark:text-indigo-300">{row?.avg ?? '—'}</strong><span>{row?.low ?? '—'}</span>
                        </button>
                        {open && <div className="bg-slate-50 pb-3 dark:bg-white/5">
                            {game.rows.map(item => <div key={item.gpu} className={columns + (item.gpu === gpu ? ' font-bold text-indigo-600 dark:text-indigo-300' : '')}>
                                <span className="text-left">{item.gpu}</span><span>{item.avg}</span><span>{item.low}</span>
                            </div>)}
                            <a href={game.url} target="_blank" rel="noopener noreferrer" className="mr-4 inline-block py-2 text-xs font-bold text-indigo-600 dark:text-indigo-300">查看 HowManyFPS 原始预估 ↗</a>
                        </div>}
                    </div>;
                })}
            </div>
        </section>
    );
}
