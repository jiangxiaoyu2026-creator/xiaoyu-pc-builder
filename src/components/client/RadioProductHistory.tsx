import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fetchProductPriceHistory, type ProductPricePoint } from '../../services/productPriceHistory';
import type { HardwareItem } from '../../types/clientTypes';
import './radioProductHistory.css';

type HistoryResult = { itemId: string; records: ProductPricePoint[] | null };
const priceFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const money = (price: number) => '¥' + priceFormatter.format(price);
const shortDate = (date: string) => date.slice(5, 10).replace('-', '/');

function HistoryChart({ records }: { records: ProductPricePoint[] }) {
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const last = records.length - 1;
    const selected = selectedIndex ?? last;
    const current = records[selected];
    const minimum = Math.min(...records.map(record => record.price));
    const maximum = Math.max(...records.map(record => record.price));
    const start = Date.parse(records[0].date);
    const duration = Date.parse(records[last].date) - start;
    // Preserve the spacing between actual observation dates, including gaps.
    const points = records.map(({ date, price }) => ({
        x: duration ? 1 + 98 * (Date.parse(date) - start) / duration : 50,
        y: maximum > minimum ? 88 - 76 * (price - minimum) / (maximum - minimum) : 50,
    }));
    const mark = points[selected];
    const line = points.map(point => point.x + ',' + point.y).join(' ');

    function readPointer(event: PointerEvent<HTMLDivElement>) {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (!bounds.width) return;
        const x = 100 * (event.clientX - bounds.left) / bounds.width;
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
                <h4>近 30 天价格走势</h4>
                <div className="radio-history-reading">
                    <span>{selected === last ? '最近记录' : '历史记录'}</span>
                    <time dateTime={current.date}>{shortDate(current.date)}</time>
                    <strong>{money(current.price)}</strong>
                </div>
            </header>
            <div className="radio-history-chart">
                <div className="radio-history-scale" aria-hidden="true">
                    <span style={{ top: maximum === minimum ? '50%' : '12%' }}>{money(maximum)}</span>
                    {maximum > minimum && <span style={{ top: '88%' }}>{money(minimum)}</span>}
                </div>
                <div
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
                    <svg width="100%" height="100%" aria-hidden="true">
                        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                            <path className="radio-history-gridline" d="M0 12H100 M0 50H100 M0 88H100" />
                            {last > 0 && <polyline className="radio-history-line" points={line} />}
                        </svg>
                        <line className="radio-history-cursor" x1={mark.x + '%'} x2={mark.x + '%'} y1="2%" y2="98%" />
                        <circle className="radio-history-dot" cx={mark.x + '%'} cy={mark.y + '%'} r="3.7" />
                    </svg>
                </div>
                <div className="radio-history-dates" data-single={last === 0} aria-hidden="true">
                    <span>{shortDate(records[0].date)}</span>
                    {last > 0 && <span>{shortDate(records[last].date)}</span>}
                </div>
            </div>
        </>
    );
}

export function RadioProductHistory({ item, id }: { item: HardwareItem; id: string }) {
    const panelRef = useRef<HTMLElement>(null);
    const [result, setResult] = useState<HistoryResult | null>(null);
    const [attempt, setAttempt] = useState(0);

    useLayoutEffect(() => {
        const list = panelRef.current?.closest<HTMLElement>('.live-config-rows');
        const row = panelRef.current?.parentElement;
        if (!list || !row || !/auto|scroll/.test(getComputedStyle(list).overflowY)) return;
        const frame = requestAnimationFrame(() => {
            if (!list.clientHeight || list.scrollHeight <= list.clientHeight) return;
            // Layout offsets ignore the row's entrance animation and keep the page stationary.
            function layoutTop(element: HTMLElement) {
                let top = 0;
                for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) {
                    top += node.offsetTop;
                }
                return top;
            }
            const top = layoutTop(row) - layoutTop(list);
            const bottom = top + row.offsetHeight;
            if (top < list.scrollTop) list.scrollTop = top;
            else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = Math.min(top, bottom - list.clientHeight);
        });
        return () => cancelAnimationFrame(frame);
    }, []);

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
        <section id={id} ref={panelRef} className="radio-history" aria-label={item.model + '近 30 天价格走势'} aria-busy={!response}>
            {response?.records?.length ? <HistoryChart key={item.id} records={response.records} /> : (
                <div className="radio-history-state">
                    <h4>近 30 天价格走势</h4>
                    <p role="status">{!response ? '正在读取价格记录…' : response.records ? '该型号近 30 天暂无价格记录' : '暂时无法读取价格记录'}</p>
                    {response?.records === null && (
                        <button type="button" onClick={() => { setResult(null); setAttempt(value => value + 1); }}>重试</button>
                    )}
                </div>
            )}
        </section>
    );
}
