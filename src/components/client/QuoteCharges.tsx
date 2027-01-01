import type { QuoteSnapshot } from '../../types/adminTypes';
import { chargeLabels } from '../../utils/quoteCharges';

export function QuoteCharges({ quote, className = '' }: { quote?: QuoteSnapshot; className?: string }) {
    const labels = chargeLabels(quote);
    if (!labels.length) return null;
    return (
        <span className={`inline-flex flex-wrap gap-x-3 text-xs font-semibold leading-4 tabular-nums ${className}`}
            title={quote?.hasManualPrice ? '两项费用已计入标准价，手填价不拆税' : '两项费用已计入优惠前标准价'}>
            {labels.map(label => <span key={label} className="whitespace-nowrap">{label}</span>)}
        </span>
    );
}
