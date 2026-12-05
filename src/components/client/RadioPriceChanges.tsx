import { useId, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ProductPricePoint } from '../../services/productPriceHistory';
import './radioPriceChanges.css';

const priceFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const money = (price: number) => '¥' + priceFormatter.format(price);

interface PriceChange {
    previous: ProductPricePoint;
    current: ProductPricePoint;
    delta: number;
}

function PriceChangeRow({ previous, current, delta }: PriceChange) {
    const rising = delta > 0;
    return (
        <div className="radio-price-change-row">
            <span className="radio-price-change-date" title={`前次报价 ${previous.date}，本次报价 ${current.date}`}>
                <time dateTime={current.date}>{current.date.replace(/-/g, '/')}</time> 报价
            </span>
            <span className="radio-price-change-prices">
                <span>{money(previous.price)}</span>
                <span className="radio-price-change-arrow" aria-label="变为">→</span>
                <strong>{money(current.price)}</strong>
            </span>
            <strong className="radio-price-change-delta" data-direction={rising ? 'up' : 'down'}>
                {rising ? '涨' : '降'} {money(Math.abs(delta))}
            </strong>
        </div>
    );
}

export function RadioPriceChanges({ records }: { records: ProductPricePoint[] }) {
    const [expanded, setExpanded] = useState(false);
    const sectionId = useId();
    const changes = useMemo(() => {
        const changes: PriceChange[] = [];
        for (let i = records.length - 1; i > 0; i--) {
            const current = records[i];
            const previous = records[i - 1];
            const delta = Math.round(current.price * 100) - Math.round(previous.price * 100);
            if (delta !== 0) changes.push({ previous, current, delta: delta / 100 });
        }
        return changes;
    }, [records]);
    const [latest, ...earlier] = changes;

    return (
        <section className="radio-price-changes" aria-labelledby={sectionId + '-title'}>
            <header className="radio-price-changes-head">
                <h3 id={sectionId + '-title'}>调价记录</h3>
                {earlier.length > 0 && (
                    <button type="button" className="radio-price-changes-toggle" aria-expanded={expanded}
                        aria-controls={sectionId + '-earlier'} onClick={() => setExpanded(!expanded)}>
                        {expanded ? '收起' : '更早'} {earlier.length} 次
                        <ChevronDown size={14} aria-hidden="true" />
                    </button>
                )}
            </header>
            {latest ? <PriceChangeRow {...latest} /> : (
                <p className="radio-price-changes-empty">
                    {records.length > 1 ? '所选时段内，各次报价相同。'
                        : records.length === 1 ? '所选时段仅有一次报价，暂无可比调价。' : '所选时段暂无报价记录。'}
                </p>
            )}
            {earlier.length > 0 && (
                <ol className="radio-price-changes-earlier" id={sectionId + '-earlier'} hidden={!expanded}
                    aria-label="更早的调价记录" tabIndex={0}>
                    {earlier.map(change => <li key={change.current.date}><PriceChangeRow {...change} /></li>)}
                </ol>
            )}
        </section>
    );
}
