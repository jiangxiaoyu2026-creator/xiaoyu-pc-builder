import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fetchProductPriceHistory, type ProductPricePoint } from '../../services/productPriceHistory';
import type { HardwareItem } from '../../types/clientTypes';
import './radioProductHistory.css';

type HistoryResult = { itemId: string; records: ProductPricePoint[] | null };
const priceFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const money = (price: number) => '¥' + priceFormatter.format(price);
const shortDate = (date: string) => date.slice(5, 10).replace('-', '/');
const plotHeight = 163;
const axisY = 140;
const dayMs = 86_400_000;

function chartLayout(records: ProductPricePoint[], width: number) {
    const prices = records.map(record => record.price);
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    const last = records.length - 1;
    const middle = Math.round((high + low) * 50) / 100;
    const tickPrices = high === low ? [high] : middle > low && middle < high ? [high, middle, low] : [high, low];
    const left = 12 + Math.max(...tickPrices.map(price => priceFormatter.format(price).length)) * 6.8;
    const right = Math.max(left + 1, width - 16);
    const start = Date.parse(records[0].date);
    const duration = Date.parse(records[last].date) - start;
    const x = (time: number) => duration ? left + (right - left) * (time - start) / duration : (left + right) / 2;
    const y = (price: number) => high === low ? 71 : 118 - 88 * (price - low) / (high - low);
    const points = records.map(record => ({ x: x(Date.parse(record.date)), y: y(record.price) }));
    const path = points.map((point, i) => i ? 'H' + point.x + 'V' + point.y : 'M' + point.x + ',' + point.y).join(' ');
    const ticks = tickPrices.map(price => ({ price, y: y(price) }));
    const intervals = Math.min(Math.round(duration / dayMs), width >= 440 ? 4 : 2);
    const dates = Array.from({ length: intervals + 1 }, (_, i) => {
        const days = intervals ? Math.round(duration / dayMs * i / intervals) : 0;
        const time = start + days * dayMs;
        return { x: x(time), date: new Date(time).toISOString().slice(0, 10) };
    });

    // Prefer endpoints and extrema. A reversal on a plateau belongs to its first changed date.
    const candidates = new Set([last]);
    if (high !== low) {
        candidates.add(0);
        for (const extreme of [high, low]) {
            if (prices[0] !== extreme && prices[last] !== extreme) candidates.add(prices.indexOf(extreme));
        }
        const changes = prices.map((_, i) => i).filter(i => !i || prices[i] !== prices[i - 1]);
        const turns = changes.slice(1, -1).map((index, i) => {
            const before = prices[index] - prices[changes[i]];
            const after = prices[changes[i + 2]] - prices[index];
            return { index, weight: before * after < 0 ? Math.min(Math.abs(before), Math.abs(after)) : 0 };
        }).filter(turn => turn.weight > 0).sort((a, b) => b.weight - a.weight);
        for (const turn of turns) candidates.add(turn.index);
        const jumps = changes.slice(1).sort((a, b) =>
            Math.abs(prices[b] - prices[b - 1]) - Math.abs(prices[a] - prices[a - 1])
            || Math.abs(a - last / 2) - Math.abs(b - last / 2)
        );
        for (const index of jumps) {
            if (![...candidates].some(previous => prices[previous] === prices[index])) candidates.add(index);
        }
    }

    const labels: { index: number; x: number; y: number; halfWidth: number }[] = [];
    for (const index of candidates) {
        if (labels.length >= 4) break;
        const point = points[index];
        const halfWidth = money(prices[index]).length * 3.9 + 4;
        const away = point.y < 72 ? -1 : 1;
        for (const side of [away, -away]) {
            const labelY = point.y + side * 16;
            const labelX = Math.max(left + halfWidth, Math.min(right - halfWidth, point.x));
            if (labels.some(label =>
                Math.abs(label.x - labelX) < label.halfWidth + halfWidth + 7 && Math.abs(label.y - labelY) < 17
            )) continue;
            labels.push({ index, x: labelX, y: labelY, halfWidth });
            break;
        }
    }
    return { points, path, labels, ticks, dates, left, right };
}

function HistoryChart({ records }: { records: ProductPricePoint[] }) {
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const plotRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(560);
    const uid = useId().replace(/:/g, '');
    const clipId = 'radio-history-clip-' + uid;
    const washId = 'radio-history-wash-' + uid;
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

    const { points, path, labels, ticks, dates, left, right } = useMemo(() => chartLayout(records, width), [records, width]);
    const last = records.length - 1;
    const selected = selectedIndex ?? last;
    const current = records[selected];
    const mark = points[selected];
    const change = Math.round((records[last].price - records[0].price) * 100) / 100;

    function readPointer(event: PointerEvent<HTMLDivElement>) {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (!bounds.width) return;
        const x = width * (event.clientX - bounds.left) / bounds.width;
        const index = points.reduce((nearest, point, i) =>
            Math.abs(point.x - x) < Math.abs(points[nearest].x - x) ? i : nearest, 0);
        setSelectedIndex(index);
    }

    function readKey(event: KeyboardEvent<HTMLDivElement>) {
        const positions: Record<string, number> = {
            ArrowLeft: selected - 1, ArrowDown: selected - 1, Home: 0,
            ArrowRight: selected + 1, ArrowUp: selected + 1, End: last,
        };
        const next = positions[event.key];
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        setSelectedIndex(Math.max(0, Math.min(last, next)));
    }

    return (
        <>
            <header className="radio-history-head">
                <div>
                    <h4>近 30 天 · 单价（元）</h4>
                    <div className="radio-history-reading">
                        <strong>{money(current.price)}</strong>
                        <span>{selected === last ? '最近记录' : '历史记录'} <time dateTime={current.date}>{current.date.replace(/-/g, '/')}</time></span>
                    </div>
                </div>
                <div className="radio-history-change">
                    <span>{last ? '期内变化' : '价格记录'}</span>
                    <strong>{last ? (change < 0 ? '−' : change > 0 ? '+' : '') + money(Math.abs(change)) : '1 条'}</strong>
                </div>
            </header>
            <div
                ref={plotRef}
                className="radio-history-plot"
                role={last ? 'slider' : 'img'}
                tabIndex={last ? 0 : undefined}
                aria-label={last ? '按日期查看历史单价' : current.date + ' 单价 ' + money(current.price)}
                aria-valuemin={last ? 1 : undefined}
                aria-valuemax={last ? records.length : undefined}
                aria-valuenow={last ? selected + 1 : undefined}
                aria-valuetext={last ? current.date + '，' + money(current.price) : undefined}
                onPointerMove={readPointer}
                onPointerDown={readPointer}
                onPointerLeave={() => setSelectedIndex(null)}
                onKeyDown={readKey}
                onBlur={() => setSelectedIndex(null)}
            >
                <svg width="100%" height={plotHeight} viewBox={'0 0 ' + width + ' ' + plotHeight} aria-hidden="true">
                    <defs>
                        <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
                            <rect className="radio-history-reveal" x={left - 4} y={0} width={right - left + 8} height={plotHeight} style={{ transformOrigin: (left - 4) + 'px 0' }} />
                        </clipPath>
                        <linearGradient id={washId} x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
                            <stop offset="0" stopColor="#bc6447" stopOpacity=".17" />
                            <stop offset="1" stopColor="#bc6447" stopOpacity=".015" />
                        </linearGradient>
                    </defs>
                    {ticks.map(tick => (
                        <g key={tick.price}>
                            <line className="radio-history-rule" x1={left} x2={right} y1={tick.y} y2={tick.y} />
                            <text className="radio-history-axis" x={left - 8} y={tick.y + 3.5} textAnchor="end">{priceFormatter.format(tick.price)}</text>
                        </g>
                    ))}
                    <line className="radio-history-baseline" x1={left} x2={right} y1={axisY} y2={axisY} />
                    {dates.map((tick, i) => (
                        <g key={tick.date} className="radio-history-date">
                            <line className="radio-history-baseline" x1={tick.x} x2={tick.x} y1={axisY} y2={axisY + 4} />
                            <text className="radio-history-axis" x={tick.x} y={axisY + 19} textAnchor={!last ? 'middle' : i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'}>{shortDate(tick.date)}</text>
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
                        const fraction = last ? (point.x - left) / (right - left) : 0;
                        return (
                            <g key={label.index} className="radio-history-annotation" data-index={label.index} style={{ animationDelay: fraction * 2.2 + 's' }}>
                                <circle cx={point.x} cy={point.y} r="3.3" />
                                <text x={label.x} y={label.y + 4} textAnchor="middle">{money(records[label.index].price)}</text>
                            </g>
                        );
                    })}
                    {selectedIndex !== null && (
                        <g>
                            <line className="radio-history-cursor" x1={mark.x} x2={mark.x} y1="6" y2={axisY} />
                            <circle className="radio-history-dot" cx={mark.x} cy={mark.y} r="4.7" />
                        </g>
                    )}
                </svg>
            </div>
        </>
    );
}

export function RadioProductHistory({ item, id }: { item: HardwareItem; id: string }) {
    const [result, setResult] = useState<HistoryResult | null>(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        fetchProductPriceHistory(item.id, controller.signal)
            .then(records => {
                if (!controller.signal.aborted) setResult({ itemId: item.id, records });
            })
            .catch(() => {
                if (!controller.signal.aborted) setResult({ itemId: item.id, records: null });
            });
        return () => controller.abort();
    }, [item.id, attempt]);

    const response = result?.itemId === item.id ? result : null;
    return (
        <section id={id} className="radio-history" aria-label={item.model + '近 30 天价格走势'} aria-busy={!response}>
            {response?.records?.length ? <HistoryChart key={item.id} records={response.records} /> : (
                <>
                    <h4>近 30 天 · 单价（元）</h4>
                    <div className="radio-history-state">
                        <p role="status">{!response ? '正在读取价格记录…' : response.records ? '该型号近 30 天暂无价格记录' : '暂时无法读取价格记录'}</p>
                        {response?.records === null && (
                            <button type="button" onClick={() => { setResult(null); setAttempt(value => value + 1); }}>重试</button>
                        )}
                    </div>
                </>
            )}
        </section>
    );
}
