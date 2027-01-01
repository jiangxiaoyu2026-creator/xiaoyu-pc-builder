// node --import tsx scripts/check-quote-charges.ts
import assert from 'node:assert/strict';
import type { BuildEntry } from '../src/types/clientTypes';
import { aiCharges, quoteCharges, chargeLabels } from '../src/utils/quoteCharges';

const part = (price: number, priceExTax?: number, quantity = 1, taxIncluded = true): BuildEntry => ({
    id: 'row-fan', category: 'fan', quantity,
    item: { id: 'fan', category: 'fan', brand: 'Test', model: 'Fan', specs: {}, price, priceExTax, taxIncluded }
});
const summary = (rows: BuildEntry[], rate = .06, taxIncluded: boolean | undefined = true) => {
    const hardware = rows.reduce((n, row) => n + (row.customPrice ?? row.item?.price ?? 0) * row.quantity, 0);
    return quoteCharges(rows, hardware, hardware * (1 + rate), taxIncluded);
};

// Unit tax includes the catalog rounding step, while web service fees
// reconcile against the displayed standard price, before discounts.
const standard = summary([part(1465, 1380)]);
assert.deepEqual(chargeLabels(standard), ['税费 ¥85', '装机服务费 ¥87']);
assert.equal(1380 + standard.tax! + standard.serviceFee, 1552);
assert.deepEqual(chargeLabels(summary([part(135, 125, 3)], .08)), ['税费 ¥30', '装机服务费 ¥32']);
assert.deepEqual(chargeLabels(summary([part(125, 125, 1, false)], 0, false)), ['税费 ¥0（未税）', '装机服务费 ¥0']);
assert.equal(summary([part(850, 799.99, 2)]).tax, 100.02);
assert.equal(summary([part(850)]).tax, undefined);
assert.equal(summary([part(5, 6)]).tax, undefined);
assert.equal(quoteCharges([part(135, 125), part(125, 125, 1, false)], 260, 275.6).tax, undefined);
const custom = { ...part(1465, 1380), customPrice: 1000 };
assert.deepEqual(chargeLabels(summary([custom])), ['税费 待核', '装机服务费 ¥60']);
assert.deepEqual(chargeLabels(summary([custom, part(135, 125)])), ['目录税费 ¥10', '装机服务费 ¥68']);
assert.equal(summary([{ ...custom, customPrice: 0 }, part(135, 125)]).tax, 10);
assert.deepEqual(chargeLabels(JSON.parse(JSON.stringify(standard))), chargeLabels(standard));
assert.deepEqual(chargeLabels({ taxIncluded: true, tax: 288.3, serviceFee: 288.3 }), ['税费 ¥288', '装机服务费 ¥288']);
assert.deepEqual(chargeLabels({ taxIncluded: true, quotedPrices: { cpu: 100 } }), []);
assert.deepEqual(chargeLabels(), []);
const fan = { ...part(135, 125).item!, count: 3 };
const ai = aiCharges({ items: { fan }, totalPrice: 405, logs: [], description: '',
    checks: { budget: { actual: 405, ok: true, hardwareTotal: 405, serviceFeeRate: .08, limit: 500 } } });
assert.deepEqual(chargeLabels(ai), ['税费 ¥30', '装机服务费 ¥32']);
console.log('PASS | catalog rounding, quantities, tax toggle, manual prices, missing data, stored and live quotes');
