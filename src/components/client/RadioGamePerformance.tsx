import { useId, useState, type ComponentType, type CSSProperties } from 'react';
import { Gauge, Zap } from 'lucide-react';
import type { FpsMetrics, Resolution } from '../../data/gameFpsData';

const resolutions = [
    { key: '1080p', height: 1080 }, { key: '1440p', height: 1440 }, { key: '4K', height: 2160 },
] as const;

type FrameSource = 'cpu' | 'gpu' | 'both' | 'sample';
type Estimate = { fps: number; lowFps?: number; source: FrameSource; label?: string; detail?: string };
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
    if (!start || !end || start.source === 'sample' || start.source !== end.source || start.fps <= 0 || end.fps <= 0) return null;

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
    const [failedArt, setFailedArt] = useState('');
    const resolution = resolutions.find(item => item.height === height)?.key ?? '1080p';
    const firstWithSamples = games.find(game => Object.keys(game.estimates || {}).length > 0);
    const selected = games.find(game => game.name === selection) || firstWithSamples || games[0];
    const tiers = selected?.estimates || {};
    const current = tiers[resolution];
    const maxFps = Math.max(0, ...Object.values(tiers).map(tier => tier.fps));
    const change = resolutionChange(tiers, resolution);
    const hasArt = Boolean(selected && keyArt[selected.name] && selected.name !== failedArt);
    const score = simulation?.totalLuScore;
    const draw = simulation?.totalPowerDraw;
    const power = simulation?.recommendedPower;
    const detailNote = !current ? (Object.keys(tiers).length ? '当前分辨率暂无基准数据。' : '该游戏暂无这套硬件的帧率数据。')
        : current.source === 'sample' ? current.detail
        : current.source === 'cpu' ? '当前读数仅依据处理器基准。'
        : current.source === 'gpu' ? '当前读数仅依据显卡基准。'
        : null;

    return (
        <section className="radio-performance" aria-label="游戏性能">
            <dl className="radio-stats" aria-label="整机性能预估">
                <div>
                    <dt><Gauge aria-hidden="true" size={15} />鲁大师预估跑分</dt>
                    <dd title={score && score > 0 ? `${Math.round(score).toLocaleString('zh-CN')} 分` : undefined}>{score && score > 0
                        ? <>{score >= 10000 ? Math.round(score / 1000) / 10 : Math.round(score)}<small>{score >= 10000 ? '万分' : '分'}</small></>
                        : '—'}</dd>
                </div>
                <div className="radio-stats-power">
                    <dt><Zap aria-hidden="true" size={15} />预估整机功耗</dt>
                    <dd>{draw && draw > 0 ? <>{Math.round(draw)}<small>W</small></> : '—'}</dd>
                </div>
                <div className="radio-stats-psu">
                    <dt>建议电源额定功率</dt>
                    <dd>{power && power > 0 ? <><small>≥</small>{Math.round(power)}<small>W</small></> : '—'}</dd>
                </div>
            </dl>
            {!models.length || loading || !firstWithSamples || !selected ? (
                <p className="radio-fps-state" role="status">
                    {!models.length ? '选入处理器或显卡，即可查看游戏帧率。' : loading ? '正在读取帧率数据…' : '当前配置暂无可匹配的游戏帧率数据。'}
                </p>
            ) : (
                <>
                    <article className="radio-poster" id={id} aria-label={selected.name + '三档分辨率帧率预估'} data-has-art={hasArt}>
                        {hasArt ? (
                            <img className="radio-perf-keyart" key={selected.name} src={keyArt[selected.name]} alt=""
                                onError={() => setFailedArt(selected.name)} />
                        ) : (
                            <span className="radio-poster-emblem" aria-hidden="true">
                                <GameIcon name={selected.name} className="radio-poster-game-icon" />
                            </span>
                        )}
                        <header className="radio-poster-copy">
                            <span className="radio-poster-label">{current?.label || '游戏帧率预估'}</span>
                            <h3>{selected.name}</h3>
                            <p className="radio-poster-models">{models.join(' / ')}</p>
                        </header>
                        <div className="radio-poster-tiers" role="group" aria-label="选择游戏速查分辨率">
                            {resolutions.map(({ key, height: tierHeight }) => {
                                const row = tiers[key];
                                return (
                                    <button key={key} type="button" className="radio-poster-tier" aria-pressed={resolution === key}
                                        data-has-fps={Boolean(row)} aria-controls={id + '-library'}
                                        style={row && maxFps > 0 ? { '--fps-width': `${row.fps / maxFps * 100}%` } as CSSProperties : undefined}
                                        onClick={() => setHeight(tierHeight)}>
                                        <span className="radio-tier-label">{key === '1440p' ? '2K' : key}</span>
                                        <span className="radio-tier-reading"><strong>{row?.fps ?? '—'}</strong><small>平均 FPS</small></span>
                                        <span className="radio-tier-low"><b>{row?.lowFps ?? '—'}</b><small>1% Low</small></span>
                                        {row && row.source !== 'both' && <small className="radio-tier-source">{row.label || (row.source === 'gpu' ? '仅显卡' : '仅处理器')}</small>}
                                        {row && <i className="radio-tier-meter" aria-hidden="true"><b /></i>}
                                    </button>
                                );
                            })}
                        </div>
                    </article>

                    {(change || detailNote) && <div className="radio-reading-note">
                        {change && <p className="radio-perf-change">{change}</p>}
                        {detailNote && <p className="radio-perf-basis">{detailNote}</p>}
                    </div>}

                    <section className="radio-perf-library" id={id + '-library'} aria-label="游戏速查">
                        <header className="radio-perf-list-head"><h4>游戏速查</h4><span>{resolution === '1440p' ? '2K' : resolution} · 平均 FPS</span></header>
                        <div className="radio-perf-game-list">
                            {games.map(game => {
                                const estimate = game.estimates?.[resolution];
                                return (
                                    <button key={game.name} type="button" className="radio-perf-game"
                                        aria-pressed={game === selected} aria-controls={id} onClick={() => setSelection(game.name)}>
                                        <span aria-hidden="true"><GameIcon name={game.name} className="radio-game-icon" /></span>
                                        <span className="radio-perf-game-name">{game.name}
                                            {estimate && estimate.source !== 'both' && <small>{estimate.label || (estimate.source === 'gpu' ? '仅显卡' : '仅处理器')}</small>}
                                        </span>
                                        <strong className="radio-perf-game-avg">{estimate?.fps ?? '—'}</strong>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                </>
            )}
        </section>
    );
}
