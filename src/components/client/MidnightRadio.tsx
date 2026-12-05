import { ArrowUpRight, Check, ChevronDown } from 'lucide-react';

type View = 'build' | 'performance';
const currency = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });

export function RadioCover() {
    return (
        <header className="live-radio-cover">
            <div className="live-radio-cover-top">
                <div className="live-radio-signature"><b>GTA6</b><span>午夜电台</span></div>
                <h2 aria-label="Midnight FM">MIDNIGHT <em>FM</em></h2>
                <div className="live-radio-dial" aria-hidden="true">
                    <div className="live-radio-ticks"><i /></div>
                    <div className="live-radio-scale"><span>88</span><span>92</span><span>96</span><span>100</span><span>104</span><span>108 MHz</span></div>
                </div>
            </div>
        </header>
    );
}

export function RadioServiceTotal({ price, discount }: { price: number; discount: number }) {
    const amount = `¥${currency.format(Math.floor(price))}`;
    return <span className="live-radio-service-total">
        <span>整机合计</span><strong>{price > 0 && discount < 1 ? <s>{amount}</s> : amount}</strong>
    </span>;
}

export function RadioQuote({ view, price, originalPrice, serviceFeeRate, discount, discounts, onDiscountChange }: {
    view: View;
    price: number;
    originalPrice: number;
    serviceFeeRate: number;
    discount: number;
    discounts: { value: number; label: string }[];
    onDiscountChange: (value: number) => void;
}) {
    const feePercent = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 4 }).format(serviceFeeRate);
    const standard = Math.floor(originalPrice);
    const final = Math.floor(price);
    const savings = Math.max(0, standard - final);
    return (
        <footer className="live-radio-quote" aria-label="配置报价结算">
            <div className="live-radio-quote-details">
                <label><span>优惠方案</span>
                    <select aria-label="优惠方案" value={discount} onChange={event => onDiscountChange(Number(event.target.value))}>
                        {discounts.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                        {!discounts.some(option => option.value === discount) && <option value={discount}>{discount === 1 ? '标准报价' : `${Number((discount * 10).toFixed(2))} 折`}</option>}
                    </select>
                    <ChevronDown size={13} aria-hidden="true" />
                </label>
                {view === 'performance' && <div className="live-radio-standard">
                    <span>整机合计<small>（含 {feePercent} 装机服务费）</small></span>
                    <strong>¥{currency.format(standard)}</strong>
                </div>}
                <div className="live-radio-savings" data-discounted={savings > 0}>
                    <span>已省</span><strong>¥{currency.format(savings)}</strong>
                </div>
            </div>
            <div className="live-radio-total">
                <span className="live-radio-quote-caption">折后价</span>
                <strong className="live-radio-quote-value"><span>¥</span>{currency.format(final)}</strong>
            </div>
        </footer>
    );
}

export function RadioPanelHeader({ tab, onTabChange, onOpenLibrary, id }: {
    tab: View; onTabChange: (view: View) => void; onOpenLibrary: () => void; id: string;
}) {
    const views = [{ key: 'build', label: '装机清单' }, { key: 'performance', label: '游戏性能' }] as const;
    return (
        <div className="live-radio-panel-head">
            <div className="live-radio-imprint">
                <div><b>DIYXX</b><span>主播工作台</span></div>
                <button type="button" onClick={onOpenLibrary}>载入配置 <ArrowUpRight size={16} aria-hidden="true" /></button>
            </div>
            <div className="live-radio-tabs" role="tablist" aria-label="工作台视图">
                {views.map(({ key, label }) => (
                    <button key={key} type="button" id={`${id}-${key}-tab`} role="tab" aria-selected={tab === key}
                        aria-controls={`${id}-${key}`} tabIndex={tab === key ? 0 : -1}
                        onClick={() => onTabChange(key)}
                        onKeyDown={event => {
                            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                            event.preventDefault();
                            const next = event.key === 'Home' ? 'build' : event.key === 'End' ? 'performance' : key === 'build' ? 'performance' : 'build';
                            onTabChange(next);
                            document.getElementById(`${id}-${next}-tab`)?.focus();
                        }}>
                        {label}
                    </button>
                ))}
            </div>
        </div>
    );
}

export function RadioBuildControls({ budget, customer, selected, scenarios, onBudget, onCustomer, onScenario }: {
    budget: string; customer: string; selected: string[]; scenarios: string[];
    onBudget: (value: string) => void; onCustomer: (value: string) => void; onScenario: (value: string) => void;
}) {
    return (
        <div className="live-radio-controls">
            <div className="live-radio-inputs">
                <label><span>姓名</span><input aria-label="姓名" placeholder="填写姓名" value={customer} onChange={event => onCustomer(event.target.value)} /></label>
                <label><span>预算</span><span className="live-radio-budget"><b>¥</b><input aria-label="预算" inputMode="decimal" placeholder="填写金额" value={budget} onChange={event => onBudget(event.target.value)} /></span></label>
            </div>
            <div className="live-radio-scenarios" role="group" aria-label="装机用途">
                {scenarios.map(name => <button type="button" key={name} aria-pressed={selected.includes(name)} onClick={() => onScenario(name)}>
                    {selected.includes(name) && <Check size={12} strokeWidth={3} aria-hidden="true" />}{name}
                </button>)}
            </div>
        </div>
    );
}
