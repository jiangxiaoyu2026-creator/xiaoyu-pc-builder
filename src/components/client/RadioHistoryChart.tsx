import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Play, RotateCcw, Square } from 'lucide-react';
import type { ProductPricePoint } from '../../services/productPriceHistory';
import './radioHistoryChart.css';

const numbers = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const money = (price: number) => '¥' + numbers.format(price);
const dayMs = 86_400_000;
const chartHeight = 176;
const axisY = 150;
const durationMs = 2200;
const holdMs = 1500;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

type Point = { x: number; y: number };
type Annotation = Point & { index: number; caption: string; halfWidth: number };

function chartLayout(records: ProductPricePoint[], width: number) {
    const prices = records.map(record => record.price);
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    const last = records.length - 1;
    const middle = Math.round((high + low) * 50) / 100;
    const tickPrices = high === low ? [high] : middle > low && middle < high ? [high, middle, low] : [high, low];
    const left = 12 + Math.max(...tickPrices.map(price => numbers.format(price).length)) * 7;
    const right = Math.max(left + 1, width - 13);
    const start = Date.parse(records[0].date);
    const duration = Date.parse(records[last].date) - start;
    const x = (time: number) => duration ? left + (right - left) * (time - start) / duration : (left + right) / 2;
    const y = (price: number) => high === low ? 77 : 107 - 60 * (price - low) / (high - low);
    const points = records.map(record => ({ x: x(Date.parse(record.date)), y: y(record.price) }));
    const ticks = tickPrices.map(price => ({ price, y: y(price) }));
    const days = Math.round(duration / dayMs);
    const intervals = Math.min(days, width >= 640 ? 5 : width >= 420 ? 4 : 2);
    const dates = Array.from({ length: intervals + 1 }, (_, i) => {
        const time = start + (intervals ? Math.round(days * i / intervals) * dayMs : 0);
        const date = new Date(time).toISOString().slice(0, 10);
        const showYear = (i === 0 || i === intervals) && records[0].date.slice(0, 4) !== records[last].date.slice(0, 4);
        return { x: x(time), date, label: date.slice(showYear ? 2 : 5).replace(/-/g, '/') };
    });

    // A price holds until the next observation changes it. Preserve gaps in the time axis.
    let path = 'M' + points[0].x + ',' + points[0].y;
    const changes: number[] = [];
    prices.forEach((price, i) => {
        if (i > 0 && price !== prices[i - 1]) {
            changes.push(i);
            path += 'H' + points[i].x + 'V' + points[i].y;
        }
    });
    if (last > 0) path += 'H' + points[last].x;

    const candidates = new Map<number, string>();
    if (low === high) {
        candidates.set(last, last ? '全段持平' : '单次记录');
    } else {
        const extreme = (price: number) => price === high ? '高点' : price === low ? '低点' : '';
        candidates.set(last, '最新' + extreme(prices[last]));
        candidates.set(0, '期初' + extreme(prices[0]));
        const byChange = changes.sort((a, b) => Math.abs(prices[b] - prices[b - 1]) - Math.abs(prices[a] - prices[a - 1])
            || Math.abs(a - last / 2) - Math.abs(b - last / 2));
        const largest = byChange[0];
        const adjustment = prices[largest] > prices[largest - 1] ? '调涨' : '调降';
        candidates.set(largest, (largest === last ? '最新' : '') + adjustment);
        for (const value of [high, low]) {
            if (![...candidates.keys()].some(i => prices[i] === value)) candidates.set(prices.indexOf(value), '区间' + extreme(value));
        }
        const usedPrices = new Set([...candidates.keys()].map(i => prices[i]));
        for (const i of byChange) {
            if (usedPrices.has(prices[i])) continue;
            candidates.set(i, prices[i] > prices[i - 1] ? '调涨' : '调降');
            usedPrices.add(prices[i]);
        }
    }

    const labels: Annotation[] = [];
    for (const [index, caption] of candidates) {
        if (labels.length === 4) break;
        const point = points[index];
        const halfWidth = Math.max(money(prices[index]).length * 4.8, caption.length * 5.8 + 20) + 3;
        const lanes = point.y <= 77 ? [19, 124] : [124, 19];
        for (const lane of lanes) {
            const positions = [point.x, point.x - halfWidth, point.x + halfWidth]
                .map(candidate => clamp(candidate, left + halfWidth, right - halfWidth));
            const center = positions.find(position => labels.every(label => label.y !== lane
                || Math.abs(label.x - position) >= label.halfWidth + halfWidth + 10));
            if (center === undefined) continue;
            labels.push({ x: center, y: lane, index, caption, halfWidth });
            break;
        }
    }
    return { points, path, labels, ticks, dates, left, right };
}

// Select the latest observed price at or before the playback position.
function indexAt(points: Point[], x: number) {
    let lo = 0;
    let hi = points.length - 1;
    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (points[mid].x <= x) lo = mid;
        else hi = mid - 1;
    }
    return lo;
}

function PricePlot({ records, playing, onPlayingChange }: { records: ProductPricePoint[]; playing: boolean; onPlayingChange: (playing: boolean) => void }) {
    const plotRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(748);
    const [selected, setSelected] = useState<number | null>(null);
    const [replay, setReplay] = useState(0);
    const [progress, setProgress] = useState(1);
    const uid = useId().replace(/:/g, '');
    const clipId = 'radio-price-clip-' + uid;
    const washId = 'radio-price-wash-' + uid;
    const last = records.length - 1;
    const { points, path, labels, ticks, dates, left, right } = useMemo(() => chartLayout(records, width), [records, width]);

    useLayoutEffect(() => {
        const plot = plotRef.current;
        if (!plot) return;
        function measure() {
            if (plot && plot.clientWidth > 0) setWidth(plot.clientWidth);
        }
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(plot);
        return () => observer.disconnect();
    }, []);

    useLayoutEffect(() => {
        const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
        let frame = 0;
        let holdTimer = 0;
        function stop() {
            if (frame) cancelAnimationFrame(frame);
            window.clearTimeout(holdTimer);
            frame = 0;
            holdTimer = 0;
        }
        function play() {
            stop();
            if (!playing || !last || media?.matches || typeof requestAnimationFrame !== 'function') {
                setProgress(1);
                return;
            }
            const start = performance.now();
            setProgress(0);
            function tick(time: number) {
                const fraction = clamp((time - start) / durationMs, 0, 1);
                setProgress(fraction);
                if (fraction < 1) frame = requestAnimationFrame(tick);
                else {
                    frame = 0;
                    holdTimer = window.setTimeout(play, holdMs);
                }
            }
            frame = requestAnimationFrame(tick);
        }
        setSelected(null);
        play();
        media?.addEventListener?.('change', play);
        return () => {
            stop();
            media?.removeEventListener?.('change', play);
        };
    }, [records, last, replay, playing]);

    const index = clamp(selected ?? last, 0, last);
    const current = records[index];
    const mark = points[index];
    const tipX = last ? left + progress * (right - left) : points[0].x;
    const playbackIndex = indexAt(points, tipX);
    const tip = points[playbackIndex];
    const tipPrice = money(records[playbackIndex].price);
    const tipWidth = tipPrice.length * 8.4 + 18;
    const tipLeft = clamp(tipX - tipWidth / 2, left, width - tipWidth - 1);
    const tooltipWidth = Math.max(111, money(current.price).length * 11 + 23);
    const tooltipLeft = mark.x + tooltipWidth + 13 < width ? mark.x + 11 : Math.max(0, mark.x - tooltipWidth - 11);
    const tooltipTop = mark.y >= 77 ? mark.y - 57 : mark.y + 10;

    function inspect(i: number | null) {
        setSelected(previous => i ?? previous ?? last);
    }
    function readPointer(event: PointerEvent<HTMLDivElement>) {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (!bounds.width) return;
        const x = width * (event.clientX - bounds.left) / bounds.width;
        const before = indexAt(points, x);
        const after = Math.min(before + 1, last);
        inspect(Math.abs(points[before].x - x) <= Math.abs(points[after].x - x) ? before : after);
    }
    function readKey(event: KeyboardEvent<HTMLDivElement>) {
        const positions: Record<string, number> = {
            ArrowLeft: index - 1, ArrowDown: index - 1, Home: 0,
            ArrowRight: index + 1, ArrowUp: index + 1, End: last,
        };
        const next = positions[event.key];
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        inspect(clamp(next, 0, last));
    }

    return (
        <figure className="radio-price-chart">
            <figcaption>
                <span>单价走势 <small>元</small></span>
                {last > 0 && (
                    <div className="radio-price-playback-controls">
                        <button type="button" aria-label={playing ? '停止走势动画' : '播放走势动画'} onClick={() => onPlayingChange(!playing)}>
                            {playing ? <><Square size={12} aria-hidden="true" />停止</> : <><Play size={12} aria-hidden="true" />播放</>}
                        </button>
                        <button type="button" aria-label="重播走势" onClick={() => { onPlayingChange(true); setReplay(n => n + 1); }}><RotateCcw size={13} aria-hidden="true" />重播</button>
                    </div>
                )}
            </figcaption>
            <div
                className="radio-history-plot" ref={plotRef} role={last ? 'slider' : 'img'}
                tabIndex={last ? 0 : undefined}
                aria-label={last ? '按日期查看历史单价' : current.date + ' 单价 ' + money(current.price)}
                aria-valuemin={last ? 1 : undefined} aria-valuemax={last ? records.length : undefined}
                aria-valuenow={last ? index + 1 : undefined} aria-valuetext={last ? current.date + '，' + money(current.price) : undefined}
                onPointerMove={readPointer} onPointerDown={readPointer} onPointerLeave={() => setSelected(null)}
                onFocus={() => inspect(null)} onKeyDown={readKey} onBlur={() => setSelected(null)}
            >
                <svg width="100%" height={chartHeight} viewBox={'0 0 ' + width + ' ' + chartHeight} aria-hidden="true">
                    <defs>
                        <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
                            <rect className="radio-history-reveal" x={left - 4} width={tipX - left + (progress === 1 ? 8 : 4)} height={chartHeight} />
                        </clipPath>
                        <linearGradient id={washId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="var(--radio-accent, #b95638)" stopOpacity=".17" />
                            <stop offset="1" stopColor="var(--radio-accent, #b95638)" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    {ticks.map(tick => (
                        <g key={tick.price}>
                            <line className="radio-price-rule" x1={left} x2={right} y1={tick.y} y2={tick.y} />
                            <text className="radio-price-axis" x={left - 8} y={tick.y + 4} textAnchor="end">{numbers.format(tick.price)}</text>
                        </g>
                    ))}
                    <path className="radio-price-baseline" d={'M' + left + ',' + axisY + 'H' + right} />
                    {dates.map((tick, i) => (
                        <g key={tick.date}>
                            <line className="radio-price-baseline" x1={tick.x} x2={tick.x} y1={axisY} y2={axisY + 4} />
                            <text className="radio-price-axis" x={tick.x} y={axisY + 19} textAnchor={!last ? 'middle' : i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'}>{tick.label}</text>
                        </g>
                    ))}
                    {last > 0 && (
                        <g clipPath={'url(#' + clipId + ')'}>
                            <path d={path + 'V' + axisY + 'H' + left + 'Z'} fill={'url(#' + washId + ')'} />
                            <path className="radio-history-line" d={path} />
                        </g>
                    )}
                    {labels.map(label => {
                        const point = points[label.index];
                        const upper = label.y < point.y;
                        return (
                            <g key={label.index} className="radio-history-annotation" data-index={label.index} data-pending={last > 0 && point.x > tipX}>
                                <path className="radio-price-leader" d={'M' + point.x + ',' + point.y + 'L' + label.x + ',' + (label.y + (upper ? 17 : -15))} />
                                <circle cx={point.x} cy={point.y} r="3.8" />
                                <text className="radio-price-node-label" x={label.x} y={label.y - 3} textAnchor="middle">{label.caption} · {records[label.index].date.slice(5, 10).replace('-', '/')}</text>
                                <text className="radio-price-node-value" x={label.x} y={label.y + 13} textAnchor="middle">{money(records[label.index].price)}</text>
                            </g>
                        );
                    })}
                    {progress < 1 && (
                        <g className="radio-price-tip" data-index={playbackIndex}>
                            <circle cx={tipX} cy={tip.y} r="5" />
                            <rect x={tipLeft} y={tip.y - 31} width={tipWidth} height="23" rx="3" />
                            <text x={tipLeft + tipWidth / 2} y={tip.y - 15} textAnchor="middle">{tipPrice}</text>
                        </g>
                    )}
                    {selected !== null && (
                        <g className="radio-price-tooltip" data-index={index}>
                            <path className="radio-price-crosshair" d={'M' + left + ',' + mark.y + 'H' + right + 'M' + mark.x + ',6V' + axisY} />
                            <circle className="radio-history-dot" cx={mark.x} cy={mark.y} r="4.9" />
                            <rect x={tooltipLeft} y={tooltipTop} width={tooltipWidth} height="47" rx="4" />
                            <text className="radio-price-tooltip-date" x={tooltipLeft + 10} y={tooltipTop + 15}>{current.date.replace(/-/g, '/')}</text>
                            <text className="radio-price-tooltip-value" x={tooltipLeft + 10} y={tooltipTop + 35}>{money(current.price)}</text>
                        </g>
                    )}
                </svg>
            </div>
        </figure>
    );
}

export function RadioHistoryChart({ records, playing, onPlayingChange }: { records: ProductPricePoint[]; playing: boolean; onPlayingChange: (playing: boolean) => void }) {
    return records.length ? <PricePlot records={records} playing={playing} onPlayingChange={onPlayingChange} /> : null;
}
