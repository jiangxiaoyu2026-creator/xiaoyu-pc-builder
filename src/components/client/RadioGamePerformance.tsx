import { useId, useState, type ComponentType } from 'react';
import type { FpsMetrics, Resolution } from '../../data/gameFpsData';

const resolutions = [
    { key: '1080p', height: 1080 }, { key: '1440p', height: 1440 }, { key: '4K', height: 2160 },
] as const;

type FrameSource = 'cpu' | 'gpu' | 'both';
type Estimate = { fps: number; lowFps?: number; source: FrameSource };
type Estimates = Partial<Record<Resolution, Estimate>>;
type Measurements = Record<string, Partial<Record<Resolution, FpsMetrics>>>;

export interface RadioGame {
    name: string;
    estimates?: Estimates;
}

function modelMeasurements(records: Measurements, model: string | null) {
    if (!model) return [];
    // The data contains equivalent keys such as "GeForce RTX 4070 SUPER" and "RTX 4070 Super".
    const normalized = (name: string) => name.replace(/^(GeForce|Radeon)\s+/i, '').replace(/\s/g, '').toUpperCase();
    const target = normalized(model);
    const aliases = Object.keys(records).filter(name => name !== model && normalized(name) === target);
    return [model, ...aliases].map(name => records[name]).filter(Boolean);
}

export function radioGameEstimates(game: { cpu: Measurements; gpu: Measurements }, cpuKey: string | null, gpuKey: string | null): Estimates {
    const processors = modelMeasurements(game.cpu, cpuKey);
    const graphics = modelMeasurements(game.gpu, gpuKey);
    const result: Estimates = {};
    for (const { key } of resolutions) {
        const cpu = processors.find(row => (row[key]?.avg ?? 0) > 0)?.[key];
        const gpu = graphics.find(row => (row[key]?.avg ?? 0) > 0)?.[key];
        if (cpu && gpu) {
            result[key] = { fps: Math.min(cpu.avg, gpu.avg), lowFps: cpu.low > 0 && gpu.low > 0 ? Math.min(cpu.low, gpu.low) : undefined, source: 'both' };
        } else {
            const single = cpu || gpu;
            if (single) result[key] = { fps: single.avg, lowFps: single.low || undefined, source: cpu ? 'cpu' : 'gpu' };
        }
    }
    return result;
}

export function resolutionChange(estimates: Estimates, selected: Resolution) {
    const from = selected === '1080p' ? '1080p' : '1440p';
    const to = selected === '1080p' ? '1440p' : '4K';
    const start = estimates[from];
    const end = estimates[to];
    if (!start || !end || start.source !== end.source || start.fps <= 0 || end.fps <= 0) return null;

    const label = selected === '1080p' ? '从 1080p 到 2K' : '从 2K 到 4K';
    const delta = end.fps - start.fps;
    if (delta === 0) return `${label}，平均帧率持平（${end.fps} FPS）。`;
    const percent = Math.abs(delta) / start.fps * 100;
    const percentage = percent < 1 ? '不足 1%' : `约 ${Math.round(percent)}%`;
    return `${label}，平均${delta < 0 ? '少' : '多'} ${Math.abs(delta)} 帧（${percentage}）。`;
}

type Props = {
    games: RadioGame[];
    loading: boolean;
    models: string[];
    height: number;
    setHeight: (height: number) => void;
    simulation: { totalLuScore: number; totalPowerDraw: number; recommendedPower: number } | null;
    keyArt: Record<string, string>;
    GameIcon: ComponentType<{ name: string; className: string }>;
};

export function RadioGamePerformance({ games, loading, models, height, setHeight, simulation, keyArt, GameIcon }: Props) {
    const id = useId();
    const [selection, setSelection] = useState('');
    const resolution = resolutions.find(item => item.height === height)?.key ?? '1080p';
    const firstWithSamples = games.find(game => Object.keys(game.estimates || {}).length > 0);
    const selected = games.find(game => game.name === selection) || firstWithSamples || games[0];
    const tiers = selected?.estimates || {};
    const current = tiers[resolution];
    const change = resolutionChange(tiers, resolution);
    const maxFps = Math.max(1, ...Object.values(tiers).map(row => Math.max(row.fps, row.lowFps ?? 0)));
    const hasAnyTier = Object.keys(tiers).length > 0;
    const score = simulation?.totalLuScore;
    const draw = simulation?.totalPowerDraw;
    const power = simulation?.recommendedPower;
    const detailNote = !current ? (hasAnyTier ? '当前分辨率暂无基准数据。' : '该游戏暂无这套硬件的帧率数据。')
        : current.source === 'cpu' ? '当前读数仅依据处理器基准。'
        : current.source === 'gpu' ? '当前读数仅依据显卡基准。'
        : '当前读数取处理器与显卡分项基准的较低值。';

    return (
        <section className="radio-performance" aria-label="游戏性能">
            <header className="radio-perf-toolbar">
                <div><h3>游戏帧率预估</h3>{models.length > 0 && <p>{models.join(' / ')}</p>}</div>
                <div className="radio-resolution" role="group" aria-label="帧率预估分辨率">
                    {resolutions.map(item => <button key={item.key} type="button" aria-pressed={item.key === resolution}
                        onClick={() => setHeight(item.height)}>{item.key === '1440p' ? '2K' : item.key}</button>)}
                </div>
            </header>

            {!models.length || loading || !firstWithSamples || !selected ? (
                <p className="radio-fps-state" role="status">
                    {!models.length ? '选入处理器或显卡，即可查看游戏帧率。' : loading ? '正在读取帧率数据…' : '当前配置暂无可匹配的游戏帧率数据。'}
                </p>
            ) : (
                <div className="radio-perf-workspace">
                    <section className="radio-perf-library" aria-label="选择比较游戏">
                        <div className="radio-perf-list-head"><strong>游戏</strong><span>平均 FPS</span></div>
                        <div className="radio-perf-game-list">
                            {games.map(game => {
                                const estimate = game.estimates?.[resolution];
                                return (
                                    <button key={game.name} type="button" className="radio-perf-game"
                                        aria-pressed={game === selected} aria-controls={id} onClick={() => setSelection(game.name)}>
                                        <span aria-hidden="true"><GameIcon name={game.name} className="radio-game-icon" /></span>
                                        <span className="radio-perf-game-name">{game.name}
                                            {estimate && estimate.source !== 'both' && <small>{estimate.source === 'gpu' ? '仅显卡' : '仅处理器'}</small>}
                                        </span>
                                        <strong className="radio-perf-game-avg">{estimate?.fps ?? '—'}</strong>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <article className="radio-perf-detail" id={id} aria-label={selected.name + '帧率详情'}>
                        <div className="radio-perf-display">
                            {keyArt[selected.name] && (
                                <img key={selected.name} className="radio-perf-keyart" src={keyArt[selected.name]} alt=""
                                    onError={event => { event.currentTarget.hidden = true; }} />
                            )}
                            <header className="radio-perf-detail-head">
                                <span aria-hidden="true"><GameIcon name={selected.name} className="radio-detail-icon" /></span>
                                <h3>{selected.name}</h3>
                                <span className="radio-perf-selected-resolution">{resolution}</span>
                            </header>
                            <div className="radio-perf-headlines">
                                <div><span>平均帧率</span><strong>{current?.fps ?? '—'}</strong><small>FPS</small></div>
                                <div><span>1% Low · 低帧</span><strong>{current?.lowFps ?? '—'}</strong><small>FPS</small></div>
                            </div>
                        </div>

                        <section className="radio-perf-matrix" aria-label="分辨率对比">
                            <h4>分辨率对比</h4>
                            <table className="radio-perf-comparison">
                                <thead><tr><th scope="col">分辨率</th><th scope="col">平均 FPS</th><th scope="col">1% Low</th></tr></thead>
                                <tbody>{resolutions.map(({ key }) => {
                                    const row = tiers[key];
                                    return (
                                        <tr key={key} data-current={key === resolution}>
                                            <th scope="row">{key}{row && row.source !== 'both' &&
                                                <small>{row.source === 'gpu' ? '仅显卡' : '仅处理器'}</small>}</th>
                                            {[row?.fps, row?.lowFps].map((value, index) => (
                                                <td key={index}>
                                                    <span className="radio-perf-value">{value ?? '—'}</span>
                                                    <i className="radio-perf-bar" aria-hidden="true"><b style={{width: ((value ?? 0) / maxFps * 100) + '%'}} /></i>
                                                </td>
                                            ))}
                                        </tr>
                                    );
                                })}</tbody>
                            </table>
                            {change && <p className="radio-perf-change">{change}</p>}
                        </section>
                        <p className="radio-perf-basis">{detailNote}</p>
                    </article>
                </div>
            )}

            <dl className="radio-stats">
                <div><dt>预估鲁大师跑分</dt><dd>{score && score > 0 ? <>{Math.round(score / 1000) / 10}<small>万</small></> : '—'}</dd></div>
                <div><dt>整机预估功耗</dt><dd>{draw && draw > 0 ? <>{Math.round(draw)}<small>W</small></> : '—'}</dd></div>
                <div><dt>建议电源额定功率</dt><dd>{power && power > 0 ? <>{Math.round(power)}<small>W</small></> : '—'}</dd></div>
            </dl>
        </section>
    );
}
