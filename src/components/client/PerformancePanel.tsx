import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowLeftRight, Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { storage } from '../../services/storage';
import { ChipArt, performanceTools, type PerformanceRequest } from './PerformanceButtons';
import { aliases, compact, loadPerformanceData, priority, result, shortName,
    type CpuLibrary, type FpsLibrary, type Game } from '../../services/performanceData';
import './performancePanel.css';

type Props = { request: PerformanceRequest, cpu: string, gpu: string, height: number, onClose: () => void };
type Mode = PerformanceRequest['mode'];
type Option = { value: string, detail?: string, terms?: string };
type Picker = { label: string, selected: string, options: Option[], select: (value: string) => void };
const heights = [1080, 1440, 2160];
const resolution = (h: number) => h === 2160 ? '4K' : h === 1440 ? '2K' : '1080P';
const format = (v?: number | null) => v == null ? '—' : v.toLocaleString('zh-CN');
const standard = (g: Game) => !g.reference && !g.measuredOnly;

function Selection({ picker, close }: { picker: Picker, close: () => void }) {
    const [query, setQuery] = useState('');
    const options = picker.options.filter(o => [o.value, shortName(o.value), o.terms || ''].some(s => compact(s).includes(compact(query))));
    return <section className="perf-select">
        <header><button aria-label="返回" onClick={close}><ArrowLeft /></button><strong>{picker.label}</strong></header>
        <label><Search size={18} /><input type="search" autoFocus placeholder={'搜索' + picker.label} value={query}
            onChange={e => setQuery(e.target.value)} onKeyDown={e => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && options.length) picker.select(options[0].value);
            }}/></label>
        <div className="perf-options" key={query}>
            {options.map(o => <button key={o.value} aria-pressed={picker.selected === o.value} onClick={() => picker.select(o.value)}>
                <span>{shortName(o.value)}</span><small>{o.detail}</small>{picker.selected === o.value && <Check size={17} />}
            </button>)}
            {!options.length && <p>没找到匹配项，试试更短的关键词</p>}
        </div>
    </section>;
}

type GpuOffer = { price: number, image?: string };

function useGpuOffers(active: boolean, data: FpsLibrary) {
    const [offers, setOffers] = useState<Map<string, GpuOffer>>();
    useEffect(() => {
        if (!active || offers) return;
        let cancelled = false;
        storage.getCatalog(false, 'gpu').then(({items}) => {
            if (cancelled) return;
            const next = new Map<string, GpuOffer>();
            for (const item of items) {
                if (item.status !== 'active' || !(item.price > 0) || /询价|电询/.test(item.model)) continue;
                const key = data.findGpuModel(item.model, data.gpuList);
                if (!key) continue;
                const old = next.get(key);
                if (!old || item.price < old.price) next.set(key, {price: item.price, image: item.image});
            }
            setOffers(next);
        }).catch(() => { if (!cancelled) setOffers(new Map()); });
        return () => { cancelled = true; };
    }, [active, data, offers]);
    return offers;
}

function GpuArt({ name, photo }: { name: string, photo?: string }) {
    const [broken, setBroken] = useState(false);
    const examples: Record<string, string> = {
        'RTX 5060': '53ac30ec', 'RTX 5070': '734660c1', 'RTX 5070 Ti': '640ffdee',
    };
    const id = examples[shortName(name)];
    const src = photo || (id && '/live/p/' + id + '.webp');
    return src && !broken ? <img className="perf-gpu-img" alt="" src={src} onError={() => setBroken(true)}/> :
        <span className="perf-gpu-shape" aria-hidden="true"><i/><i/></span>;
}

function useCpuDetails(names: string[], active: boolean) {
    const [library, setLibrary] = useState<CpuLibrary>();
    const [failed, setFailed] = useState(false);
    const [, refresh] = useState(0);
    const pair = useMemo(() => names.map(shortName), [names]);
    useEffect(() => {
        if (!active) return;
        let mounted = true;
        loadPerformanceData('CpuReport').then(data => {
            if (!mounted) return;
            setLibrary(data);
            data.sync(pair, () => { if (mounted) refresh(n => n + 1); });
        }).catch(() => setFailed(true));
        return () => { mounted = false; };
    }, [pair, active]);
    return { library, pair, failed };
}

function CpuDetails({ report }: {report: ReturnType<typeof useCpuDetails>}) {
    const { library, pair: names, failed } = report;
    const [edition, setEdition] = useState(0);
    if (!library) return <p>{failed ? '跑分表暂时无法加载，请重新打开' : '正在读取跑分…'}</p>;
    const chips = library.details(names, edition);
    const fields = [
        ['price', '参考单价', '元'], ['base', '基础频率', ' GHz'], ['boost', '加速频率', ' GHz'],
        ['cores', '核心数', ' 核'], ['threads', '线程数', ' 线程'], ['single', '单核跑分', ''], ['multi', '多核跑分', ''],
    ] as const;
    return <>
        <div className="perf-section"><strong>测试版本</strong><div className="perf-switch">
            {['R23', '2024'].map((n, i) => <button key={n} aria-pressed={i === edition} onClick={() => setEdition(i)}>Cinebench {n}</button>)}
        </div></div>
        <div className="perf-table perf-spec">
            <div><span>指标</span><b className="is-a">{names[0]}</b><b className="is-b">{names[1]}</b><span>差距</span></div>
            {fields.map(([key, title, unit]) => {
                const [a, b] = chips.map(ch => ch[key]);
                const lead = result(a, b, names, unit);
                return <div key={key}><span>{title}</span>{[a,b].map((v, i) =>
                    <b key={i} className={i ? 'is-b' : 'is-a'}>{v ? (key === 'price' ? '¥' + format(v) : format(v) + unit) : '—'}
                        {key === 'price' && v ? <small>{chips[i].sku}</small> : null}
                        {v && a && b && (key === 'single' || key === 'multi') ? <i style={{width: 100 * v / Math.max(a,b) + '%'}}/> : null}</b>)}
                    <span className={lead.side}>{lead.text}</span></div>;
            })}
        </div>
        <p>{library.status(names)}。优先比较散片价，百分比以较低值为基准。跑分越高，代表该项测试表现越好。</p>
    </>;
}

export default function PerformancePanel(props: Props) {
    const dialog = useRef<HTMLDialogElement>(null);
    const [data, setData] = useState<FpsLibrary>();
    const [failed, setFailed] = useState(false);
    const [picker, setPicker] = useState<Picker>();
    useEffect(() => {
        const el = dialog.current!;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        el.showModal();
        loadPerformanceData('ReviewedFPS').then(setData).catch(() => setFailed(true));
        return () => { el.close(); document.body.style.overflow = overflow; };
    }, []);
    return createPortal(<dialog className="perf-panel" aria-label="装机性能工具" ref={dialog}
        onCancel={e => { e.preventDefault(); picker ? setPicker(undefined) : props.onClose(); }}
        onClick={e => { if (e.target === e.currentTarget) props.onClose(); }}>
        <div className="perf-body" ref={el => { if (el) el.inert = !!picker; }}>
            {data ? <PerformanceView {...props} data={data} open={p => setPicker({ ...p, select: v => { p.select(v); setPicker(undefined); } })} />
                : <header><strong>{failed ? '帧率库加载失败，请关闭后重试' : '正在加载帧率库…'}</strong><button onClick={props.onClose}><X /></button></header>}
        </div>
        {picker && <Selection picker={picker} close={() => setPicker(undefined)} />}
    </dialog>, document.body);
}

function PerformanceView({ data, cpu, gpu, request, height, onClose, open }: Props & {data: FpsLibrary, open: (p: Picker) => void}) {
    const scroll = useRef<HTMLDivElement>(null);
    const [mode, setMode] = useState<Mode>(request.mode);
    const mix = mode === 'mix';
    const [res, setRes] = useState(height);
    const [low, setLow] = useState(false);
    const [title, setTitle] = useState(request.game || priority[0]);
    const [sample, setSample] = useState<ReturnType<FpsLibrary['samples']>[number]>();
    const games = useMemo(() => {
        const rank = (g: Game) => priority.includes(g.zh) ? priority.indexOf(g.zh) : 100;
        return [...data.games].sort((a, b) => rank(a) - rank(b));
    }, [data]);
    const delta = title === '三角洲行动';
    const game = games.find(g => g.zh === title) || games[0];
    const cover = game.cover || (title === '黑神话：悟空' ? '/images/games/covers/黑神话：悟空.jpg'
        : game.measuredOnly ? '' : '/live/games/' + title + '.webp');
    const initial = useMemo(() => {
        const a = data.findCpuModel(cpu, data.cpuList) || cpu || 'Ryzen 5 9600X';
        const b = data.findGpuModel(gpu, data.gpuList) || gpu || 'GeForce RTX 5060';
        return {
            cpu: [a, a === 'Ryzen 7 9700X' ? 'Ryzen 5 9600X' : 'Ryzen 7 9700X'],
            gpu: [b, b === 'GeForce RTX 5070' ? 'GeForce RTX 5060' : 'GeForce RTX 5070'],
            mix: [cpu ? a : '', gpu ? b : ''],
        };
    }, [data, cpu, gpu]);
    const [pairs, setPairs] = useState(initial);
    const partners = { cpu: gpu ? initial.mix[1] : '', gpu: cpu ? initial.mix[0] : '' };
    const [fixed, setFixed] = useState(partners);
    const names = pairs[mode];
    const report = useCpuDetails(pairs.cpu, mode === 'cpu');
    const offers = useGpuOffers(mode !== 'cpu', data);
    const offer = (name: string) => offers?.get(data.findGpuModel(name, data.gpuList) || name);
    const prices = mode === 'cpu' ? report.library?.details(report.pair, 0).map(chip => chip.price) || []
        : mode === 'gpu' ? names.map(n => offer(n)?.price) : [];
    const priceGap = result(prices[0], prices[1], names, '元');
    const other = mode === 'cpu' ? 'gpu' : 'cpu';
    const partner = mix ? '' : fixed[mode];
    const models = { cpu: data.cpuList, gpu: data.gpuList };
    const changeGame = (value: string) => {
        setSample(undefined);
        setTitle(value);
        scroll.current?.scrollTo(0, 0);
    };
    const selectGame = () => open({
        label: '游戏', selected: title, select: value => {
            if (!standard(games.find(g => g.zh === value)!)) setMode('mix');
            changeGame(value);
        },
        options: games.map(g => ({
            value: g.zh, terms: g.name + ' ' + (aliases[g.zh] || ''),
            detail: !mix && !standard(g) ? '查看整机帧率 →' : g.measuredOnly ? '仅实测' : g.reference ? (g.measured ? '实测 / 1080P 参考' : '1080P 参考') : mix && g.measured ? '含实测' : '',
        })),
    });
    const metric = low ? 'low' : 'avg';
    const pair = (g:Game) => {
        const rig = (model:string): [string,string] => mode === 'cpu' ? [model,partner] : [partner,model];
        return data.compareBuilds(rig(names[0]),rig(names[1]),g.zh,res);
    };
    const paired = !mix && pair(game);
    const compare = (g: Game) => pair(g).rows.map(r => r?.[metric]);
    const reading = (g: Game) => names[0] && names[1] ? data.lookup(names[0], names[1], g.zh, res) : null;
    const interval = mix && names[0] && names[1] ? data.reportedRange(names[0], names[1], game.zh, res) : undefined;
    const candidate = mix ? sample ? { ...sample, source: 'measured' as const } : reading(game) : null;
    const row = interval && candidate?.source !== 'measured' ? null : candidate;
    const measured = row?.source === 'measured' && 'settings' in row ? row : null;
    const [a, b] = mix ? [row?.avg, row?.low] : compare(game);
    const lead = result(a, b, names);
    const samples = useMemo(() => {
        if (!mix || !game.measured) return [];
        const match = (s: ReturnType<FpsLibrary['samples']>[number]) =>
            Number(s.cpu === names[0] || data.findCpuModel(s.cpu, data.cpuList) === names[0]) +
            Number(s.gpu === names[1] || data.findGpuModel(s.gpu, data.gpuList) === names[1]);
        return data.samples(title, '', '', res).filter(r => !r.review && !r.generation && r.avg > 0)
            .sort((a, b) => match(b) - match(a));
    }, [data, mix, game, title, res, names]);
    const optionsForBuild = delta ? (mix && names.every(Boolean) ?
        data.samples(title, names[0], names[1], res).filter(r => !r.review && !r.generation) : []) : samples;
    const references = mix && game.reference ? data.referenceCards.filter(card =>
        data.estimate('Ryzen 9 9950X3D', card, title, 1080)) : [];
    const hasEstimate = (type: 'cpu' | 'gpu', value: string) => !!(type === 'cpu'
        ? data.estimate(value, '', title, res) : data.estimate('', value, title, res));
    const missing = [];
    if (standard(game) && title !== '赛博朋克 2077' && (mix ? !row : !a || !b)) {
        if (mix) {
            if (!hasEstimate('cpu', names[0])) missing.push('CPU');
            if (!hasEstimate('gpu', names[1])) missing.push('显卡');
        } else {
            if (!hasEstimate(mode, names[0])) missing.push('A');
            if (!hasEstimate(mode, names[1])) missing.push('B');
            if (partner && !hasEstimate(other, partner)) missing.push(mode === 'cpu' ? '搭配显卡' : '搭配 CPU');
        }
    }
    const pick = (index: number) => {
        const type = index === 2 ? other : mix ? (index ? 'gpu' : 'cpu') : mode;
        const current = type === 'cpu' ? cpu && initial.mix[0] : gpu && initial.mix[1];
        const compatible = delta && mix ? data.samples(title, index === 1 ? names[0] : '', index === 0 ? names[1] : '', res) : [];
        const checked = new Set((compatible.length ? compatible : samples).map(s => type === 'cpu'
            ? data.findCpuModel(s.cpu, data.cpuList) || s.cpu : data.findGpuModel(s.gpu, data.gpuList) || s.gpu));
        // Rank compatible parts first, but allow switching both parts without a dead end.
        const available = samples.map(s => type === 'cpu' ? data.findCpuModel(s.cpu,data.cpuList) || s.cpu
            : data.findGpuModel(s.gpu,data.gpuList) || s.gpu);
        const pool = game.measuredOnly && checked.size ? new Set([...checked, ...available]) : new Set([...models[type], ...checked]);
        const options = [...pool].map(value => {
            const measuredHere = checked.has(value);
            const hasData = measuredHere || (standard(game) ? hasEstimate(type, value) :
                game.reference && res === 1080 && (type === 'cpu' ? value === 'Ryzen 9 9950X3D' :
                    !!data.estimate('Ryzen 9 9950X3D', value, title, 1080)));
            const info = measuredHere ? '有实测搭配' : hasData ? '' : '该条件暂无帧率';
            return { value, detail: [value === current && '当前配置', info].filter(Boolean).join(' · '), hasData };
        }).sort((a, b) => Number(b.hasData) - Number(a.hasData) || Number(b.value === current) - Number(a.value === current));
        if (index === 2) options.unshift({ value: '不固定搭配', detail: '单件预估', hasData: true });
        open({ label: type === 'cpu' ? 'CPU' : '显卡', options, selected: index === 2 ? partner : names[index],
            select: value => {
                setSample(undefined);
                if (index === 2) setFixed({ ...fixed, [mode]: value === '不固定搭配' ? '' : value });
                else setPairs({ ...pairs, [mode]: names.map((name, i) => i === index ? value : name) });
            },
        });
    };
    const example = mix ? (!cpu && names[0] === initial.mix[0]) || (!gpu && names[1] === initial.mix[1])
        : !(mode === 'cpu' ? cpu : gpu) && names === initial[mode];
    const sameBuild = mix ? cpu && gpu && names.every((n,i) => n === initial.mix[i]) :
        (mode === 'cpu' ? cpu : gpu) && names[0] === initial[mode][0];
    const held = mix && !row && data.pendingReview(title,names[1],res);
    const preset = paired && paired.measured ? paired.settings : !measured && 'preset' in game ? game.preset : '';
    const source = measured?.clip ? '片段实测' : paired && paired.measured ? '同条件实测' : measured ? (measured.limited ? '同系列实测参考' : '整机实测') :
        mix ? (row ? '搭配预估' : delta ? '暂无对应实测' : held ? '预估异常，待核实' : '暂无匹配数据') : partner ? '搭配预估' : '单件预估';
    const related = games.filter(g => g.zh !== title && (mix ? reading(g) : compare(g).every(Boolean))).slice(0, 8);
    const restore = () => { changeGame(mix ? request.game || priority[0] : priority[0]); setPairs(initial); setRes(height); setFixed(partners); setLow(false); };
    return <>
        <header>
            <nav>{performanceTools.map(({ mode: m, name, icon: Icon }) =>
                <button key={m} aria-pressed={m === mode} onClick={() => {
                    setMode(m);
                    changeGame(m !== 'mix' && !standard(game) ? priority[0] : title);
                }}><Icon size={17}/>{name}</button>)}</nav>
            <button onClick={onClose} aria-label="关闭并返回配置单"><X size={21}/></button>
        </header>
        <div className="perf-scroll" ref={scroll}>
            <div className="perf-context">
                <span>{mix && !names.every(Boolean) ? '请选择完整搭配' : example ? '含示例型号' : sameBuild ? (mix ? '当前配置' : 'A 为当前配置') : '试选型号'} · 不影响配置单</span>
                <button onClick={restore}>恢复初始选择</button>
            </div>
            <div className="perf-pair">
                {names.map((n, i) => <button key={i} onClick={() => pick(i)} title={n}
                    aria-label={'选择' + (mix ? (i ? '显卡' : 'CPU') : (i ? 'B' : 'A')) + '，当前' + shortName(n)}>
                    <small>{mix ? (i ? '显卡' : 'CPU') : (i ? 'B' : 'A')}</small>
                    <div className="perf-art">
                        {mode === 'cpu' || (mix && !i) ? <ChipArt name={shortName(n)}/> :
                            <GpuArt key={n + offer(n)?.image} name={n} photo={offer(n)?.image}/>}
                    </div>
                    <div className="perf-product">
                        <strong>{shortName(n) || (i ? '选择显卡' : '选择 CPU')}<ChevronDown size={16}/></strong>
                        {!mix && <span>{prices[i] ? '¥' + format(prices[i]) + (mode === 'gpu' ? ' 起' : '') : '暂无报价'}</span>}
                    </div>
                </button>)}
                {mix ? <Plus size={18}/> : <button aria-label="交换左右型号" onClick={() => setPairs({ ...pairs, [mode]: [names[1],names[0]] })}><ArrowLeftRight size={18}/></button>}
            </div>
            {!mix && <div className="perf-judgement" aria-live="polite">
                <div><small>{resolution(res)} · {low ? '1% 低帧' : '平均帧'} · {source}{preset && ' · ' + preset}</small>
                    <strong className={lead.side}>{lead.text === '持平' ? '两款帧率持平' : lead.text}</strong>
                    {!!a && !!b && a !== b && <em>多 {+Math.abs(a - b).toFixed(1)} 帧</em>}
                </div>
                <div><small>{mode === 'cpu' ? 'CPU 参考单价' : '同芯片显卡参考起价'}</small>
                    <strong className={priceGap.side}>{priceGap.text === '持平' ? '两款同价' : priceGap.text.split(' · ')[0]}</strong>
                    {priceGap.side && <em>{priceGap.text.split(' · ')[1]}</em>}
                </div>
            </div>}
            <section className="perf-hero" style={{ backgroundImage: 'linear-gradient(105deg,#10172f 0%,rgba(24,24,55,.76) 45%,rgba(10,20,46,.45))' + (cover ? ',url("' + cover + '")' : '') }}>
                <div className="perf-controls">
                    <button onClick={selectGame} aria-label={'选择游戏，当前' + title}><Search size={17}/><span>{title}</span><ChevronDown size={16}/></button>
                    <div className="perf-switch">{heights.map(h =>
                        <button key={h} aria-pressed={res === h} onClick={() => { setSample(undefined); setRes(h); }}>{resolution(h)}</button>)}</div>
                </div>
                <div className="perf-scores" aria-live="polite">
                    {[a, b].map((v,i) => <div key={i}>
                        <small>{mix ? (i ? '1% 低帧' : '平均帧') : shortName(names[i])}</small>
                        <div><strong>{format(v)}</strong> {v ? 'FPS' : a && mix ? '未记录' : ''}</div>
                        {v && a && b ? <span><i style={{width: 100 * v / Math.max(a,b) + '%'}}/></span> : null}
                    </div>)}
                </div>
                {mix && <div className="perf-verdict">
                    {interval && !row ? '仅有区间，未报告均帧' : source + (measured ? ' · ' + measured.settings : (preset ? ' · ' + preset : '') + (row ? ' · HowManyFPS' : '，可更换型号或分辨率'))}
                </div>}
            </section>
            {!mix && <div className="perf-section perf-metric">
                <button onClick={() => pick(2)}>{partner ? '搭配 ' + shortName(partner) : '单件预估 · 选搭配' + (mode === 'cpu' ? '显卡' : 'CPU')}<ChevronDown size={14}/></button>
                <div className="perf-switch">{['平均帧', '1% 低帧'].map((n,i) =>
                    <button key={n} aria-pressed={!!i === low} onClick={() => setLow(!!i)}>{n}</button>)}</div>
            </div>}
            {missing.length > 0 && <p>{missing.join('、')} 缺少该游戏在 {resolution(res)} 下的预估数据，点型号可查看有数据的选项。</p>}
            {measured && <p>{measured.sourceLabel} · {measured.notes}</p>}
            {interval && <p><a href={interval.url} target="_blank" rel="noreferrer">实测区间 {interval.range} FPS · {interval.settings} · {interval.sourceLabel}</a> · {interval.notes}</p>}
            {mix && game.reference && <p>此游戏的预估仅支持 R9 9950X3D 搭配指定显卡，分辨率为 1080P。{'preset' in game && '画质 ' + String(game.preset)}</p>}
            {mix && game.measuredOnly && !samples.length && <p>该分辨率暂无实测，请切换到
                {heights.filter(h => data.samples(title, '', '', h).some(r => !r.review && !r.generation)).map(resolution).join(' 或 ')} 查看。</p>}
            {mix && (optionsForBuild.length > (delta ? 1 : 0) || references.length > 0) && <details className="perf-rigs" key={title + res} open={!row}>
                <summary>{delta ? '切换画质' : '查看有数据的搭配'} · {optionsForBuild.length ? resolution(res) + ' 实测 ' + optionsForBuild.length + ' 条' : '1080P 参考'}</summary>
                {optionsForBuild.map((s,i) => <button key={i} onClick={() => {
                    setSample(s);
                    setRes(s.height);
                    setPairs({ ...pairs, mix: [data.findCpuModel(s.cpu, data.cpuList) || s.cpu, s.gpu] });
                    scroll.current?.scrollTo(0,0);
                }}><span>{s.cpu} + {s.gpu} · {resolution(s.height)}<small>{s.settings}{s.limited && ' · 同系列参考'}</small></span><b>{s.avg} FPS</b></button>)}
                {references.map(card => <button key={card} onClick={() => {
                    setSample(undefined);
                    setRes(1080);
                    setPairs({ ...pairs, mix: ['Ryzen 9 9950X3D', card] });
                    scroll.current?.scrollTo(0,0);
                }}>9950X3D + {card}<small>1080P 预估</small></button>)}
            </details>}
            {mode === 'cpu' && <details className="perf-specs" open={window.matchMedia('(min-width: 641px)').matches}>
                <summary>查看规格与跑分 <ChevronDown size={17}/></summary>
                <CpuDetails report={report}/>
            </details>}
            {mode === 'gpu' && <p>按同芯片在售显卡的最低单价比较。图片仅作外观参考，具体品牌和版本以配置单为准。</p>}
            {mode !== 'cpu' && related.length > 0 && <>
                <div className="perf-section"><strong>更多游戏</strong><button onClick={selectGame}>搜索游戏 <Search size={15}/></button></div>
                <div className="perf-table perf-more">
                    <div><span>{resolution(res)}</span><b className="is-a">{mix ? '平均帧' : 'A'}</b><b className="is-b">{mix ? '1% 低帧' : 'B'}</b><span>{mix ? '来源' : '差距'}</span></div>
                    {related.map(g => {
                        const r = mix ? reading(g) : null;
                        const [x,y] = mix ? [r?.avg, r?.low] : compare(g);
                        const gap = result(x,y,names);
                        return <button key={g.zh} onClick={() => changeGame(g.zh)}>
                            <span>{g.zh}</span>{[x,y].map((v,i) => <b key={i} className={i ? 'is-b' : 'is-a'}>{format(v)}
                                {v && <i style={{width: (v / Math.max(x || 0,y || 0) * 100) + '%'}}/>}</b>)}
                            <span className={mix ? '' : gap.side}>{mix ? (r?.source === 'measured' ? ('clip' in r && r.clip ? '片段实测' : 'limited' in r && r.limited ? '同系列' : '实测') : 'preset' in g && g.preset.includes('光追') ? '光追预估' : '预估') : gap.text}</span>
                        </button>;
                    })}
                </div>
            </>}
            <p>1% 低帧反映游戏掉帧时的流畅度。预估来自 HowManyFPS，实际帧率受画质、场景和驱动影响。“—”表示缺少对应数据。</p>
        </div>
    </>;
}
