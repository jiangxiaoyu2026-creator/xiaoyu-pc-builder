import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { fetchProductPriceHistory, type ProductPricePoint } from '../../services/productPriceHistory';
import type { HardwareItem } from '../../types/clientTypes';
import { RadioHistoryChart } from './RadioHistoryChart';
import { RadioPriceChanges } from './RadioPriceChanges';
import './radioProductHistory.css';

const periods = [
    { days: 7, label: '7 天' },
    { days: 14, label: '14 天' },
    { days: 30, label: '30 天' },
    { days: 180, label: '半年' },
    { days: 365, label: '一年' },
];
const amount = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const money = (value: number) => '¥' + amount.format(value);
function periodDates(records: ProductPricePoint[]) {
    const start = records[0].date;
    const end = records[records.length - 1].date;
    if (start === end) return start.replace(/-/g, '/');
    const from = start.slice(0, 4) === end.slice(0, 4) ? 5 : 0;
    return [start, end].map(date => date.slice(from).replace(/-/g, '/')).join(' — ');
}

function MarketSummary({ records, lastKnown, catalogPrice, quotedPrice }: {
    records?: ProductPricePoint[];
    lastKnown?: ProductPricePoint;
    catalogPrice: number;
    quotedPrice?: number;
}) {
    const first = records?.[0];
    const latest = records?.[records.length - 1] ?? lastKnown;
    const price = latest?.price ?? catalogPrice;
    const canCompare = Boolean(records && records.length > 1);
    const delta = first && latest ? Math.round((latest.price - first.price) * 100) / 100 : 0;
    const direction = delta < 0 ? 'down' : delta > 0 ? 'up' : 'flat';
    const Arrow = delta < 0 ? ArrowDownRight : delta > 0 ? ArrowUpRight : Minus;
    const prices = records?.map(record => record.price) ?? [];
    const low = prices.length ? Math.min(...prices) : 0;
    const high = prices.length ? Math.max(...prices) : 0;
    const relativePrice = high > low ? (price - low) / (high - low) : .5;
    const differentQuote = quotedPrice != null && Number.isFinite(quotedPrice) && quotedPrice !== price;
    return (
        <div className="radio-market-summary">
            <div className="radio-market-current">
                <span className="radio-market-label">{latest ? '最新行情单价' : '商品库单价'}</span>
                <strong>{Number.isFinite(price) && price > 0 ? money(price) : '—'}</strong>
                <span className="radio-market-note">
                    {latest && <time dateTime={latest.date}>截至 {latest.date.replace(/-/g, '/')}</time>}
                    {differentQuote && <span>本单报价 {money(quotedPrice)}</span>}
                </span>
            </div>
            <div className="radio-market-move" data-direction={canCompare ? direction : 'flat'}>
                <span className="radio-market-label">较期初涨跌</span>
                <strong>{canCompare ? <><Arrow size={21} aria-hidden="true" />{delta ? (delta < 0 ? '降 ' : '涨 ') + money(Math.abs(delta)) : '持平'}</> : '—'}</strong>
                <span className="radio-market-note">{canCompare && first
                    ? (delta ? (delta < 0 ? '降幅 ' : '涨幅 ') + percent.format(Math.abs(delta) / first.price * 100) + '%' : '0%') + ' · 期初 ' + money(first.price)
                    : records?.length === 1 ? '仅有一天记录' : '暂无可比记录'}</span>
            </div>
            {canCompare && <div className="radio-market-range">
                <div className="radio-market-range-ends"><span>区间最低</span><span>区间最高</span></div>
                <div className="radio-market-range-prices"><b>{money(low)}</b><b>{money(high)}</b></div>
                <div className="radio-market-range-rail" aria-hidden="true"><i style={{ left: relativePrice * 100 + '%' }} /></div>
                <p>{high === low ? '区间内价格持平' : price === low ? '现价处于区间低点' : price === high ? '现价处于区间高点' : '现价比区间最低高 ' + money(Math.round((price - low) * 100) / 100)}</p>
            </div>}
        </div>
    );
}

export function RadioProductHistory({ item, id, quotedPrice }: { item: HardwareItem; id: string; quotedPrice?: number }) {
    const [days, setDays] = useState(30);
    const [playing, setPlaying] = useState(true);
    const [historyByPeriod, setHistoryByPeriod] = useState<Record<string, ProductPricePoint[]>>({});
    const [failedPeriod, setFailedPeriod] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const cacheKey = item.id + '/' + days;
    const records = historyByPeriod[cacheKey];

    useEffect(() => {
        if (records) return;
        const controller = new AbortController();
        fetchProductPriceHistory(item.id, controller.signal, days)
            .then(points => {
                if (!controller.signal.aborted) setHistoryByPeriod(previous => ({ ...previous, [cacheKey]: points }));
            })
            .catch(() => {
                if (!controller.signal.aborted) setFailedPeriod(cacheKey);
            });
        return () => controller.abort();
    }, [item.id, days, cacheKey, records, attempt]);

    const failed = failedPeriod === cacheKey;
    const loading = !records && !failed;
    const lastKnown = loading ? Object.values(historyByPeriod)
        .map(points => points[points.length - 1])
        .filter(Boolean)
        .sort((a, b) => b.date.localeCompare(a.date))[0] : undefined;
    return (
        <section id={id} className="radio-history" aria-label={item.model + '价格走势'}>
            <MarketSummary records={records} lastKnown={lastKnown} catalogPrice={item.price} quotedPrice={quotedPrice} />
            <div className="radio-period-bar">
                <div className="radio-period-dates">{records?.length ? periodDates(records) : '时间范围'}</div>
                <div className="radio-period-options" role="group" aria-label="行情时间范围">
                    {periods.map(period => <button key={period.days} type="button" aria-pressed={period.days === days}
                        onClick={() => { if (period.days !== days) { setFailedPeriod(null); setDays(period.days); } }}>{period.label}</button>)}
                </div>
            </div>
            <div aria-busy={loading}>
                {records?.length ? <>
                    <RadioHistoryChart key={cacheKey} records={records} playing={playing} onPlayingChange={setPlaying} />
                    <RadioPriceChanges key={cacheKey + '-changes'} records={records} />
                </> : <div className="radio-market-status">
                    <p role="status">{failed ? '行情暂时未能读取' : loading ? '正在读取该型号的报价…' : '该型号在所选时段没有报价记录'}</p>
                    {failed && <button type="button" onClick={() => { setFailedPeriod(null); setAttempt(value => value + 1); }}>重新读取</button>}
                </div>}
            </div>
        </section>
    );
}
