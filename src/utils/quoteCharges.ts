import type { AIBuildResult } from '../services/aiBuilder';
import type { BuildEntry } from '../types/clientTypes';
import type { QuoteSnapshot } from '../types/adminTypes';

// Store the amounts already in this quote. Catalog unit prices are rounded
// individually, so multiplying the basket by the tax rate would count tax twice.
export function quoteCharges(rows: BuildEntry[], hardwareTotal: number, standardPrice: number, taxIncluded?: boolean) {
    let taxCents = 0;
    let complete = true;
    let manual = false;
    let catalog = false;
    for (const { item, customPrice, quantity } of rows) {
        if (customPrice != null) {
            if (customPrice > 0) manual = true;
            continue;
        }
        if (!item?.price) continue;
        catalog = true;
        if (item.taxIncluded !== taxIncluded) complete = false;
        if (item.taxIncluded === false) continue;
        if (item.taxIncluded !== true || item.priceExTax == null || !Number.isFinite(item.priceExTax)
            || item.priceExTax <= 0 || item.priceExTax > item.price) {
            complete = false;
            continue;
        }
        taxCents += Math.round((item.price - item.priceExTax) * 100) * quantity;
    }
    // The web checkout rounds down its standard price to whole yuan.
    const serviceFee = Math.max(0, Math.round((Math.floor(standardPrice) - hardwareTotal) * 100) / 100);
    const onlyManual = manual && !catalog;
    return {
        taxIncluded: onlyManual || !complete && taxIncluded === false ? undefined : taxIncluded,
        tax: complete && !onlyManual ? taxCents / 100 : undefined,
        serviceFee,
        hasManualPrice: manual || undefined
    };
}

// The AI summary remains visible even if the user edits the basket afterwards.
export function aiCharges(result: AIBuildResult) {
    const budget = result.checks?.budget;
    if (!budget?.hardwareTotal || budget.serviceFeeRate == null) return;
    const rows = Object.values(result.items).flatMap(item => {
        if (!item) return [];
        const quantity = item.category === 'fan' && 'count' in item ? Number(item.count) || 1 : 1;
        return [{ id: item.id, category: item.category, item, quantity }];
    });
    if (!rows.length) return;
    const { hardwareTotal, serviceFeeRate } = budget;
    return quoteCharges(rows, hardwareTotal, hardwareTotal * (1 + serviceFeeRate), rows[0].item.taxIncluded);
}

const yuan = (value: number) => '¥' + Math.round(value).toLocaleString('zh-CN');

export function chargeLabels(quote?: QuoteSnapshot) {
    // Older saved quotes did not capture these amounts. Never reprice them.
    if (quote?.serviceFee == null || !Number.isFinite(quote.serviceFee)) return [];
    const tax = quote.taxIncluded === false ? '税费 ¥0（未税）'
        : quote.tax == null || !Number.isFinite(quote.tax) ? '税费 待核'
        : (quote.hasManualPrice ? '目录税费 ' : '税费 ') + yuan(quote.tax);
    return [tax, '装机服务费 ' + yuan(quote.serviceFee)];
}
