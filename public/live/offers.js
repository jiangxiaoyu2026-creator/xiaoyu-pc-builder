'use strict';
// Live desk pricing. Only these fields of the anonymous settings response
// are needed here. Keep all tier labels and suggestions on the host desk.
const Offer6 = (() => {
  const endpoint = 'https://diyxx.com/api/settings';
  let current = {
    source: 'snapshot', asOf: '2026-12-14', rate: 0.06,
    tiers: [
      {name:'标准售价', multiplier:1},
      {name:'优惠活动', multiplier:0.99},
      {name:'618专属优惠', multiplier:0.98}
    ]
  };
  let pending;

  // Both charges use the same untaxed subtotal. Round each once to fen so
  // the amounts on the board add up, even for custom prices and quantities.
  function quote(subtotal, taxRate = 0, rate = current.rate) {
    const {source,asOf,tiers} = current;
    const cents = Number.isFinite(subtotal) && subtotal > 0 ? Math.round(subtotal * 100) : 0;
    const tax = Math.round(cents * taxRate), fee = Math.round(cents * rate);
    const total = cents + tax + fee;
    const rows = tiers.map(({name,multiplier}) => {
      // Keep the existing whole-yuan discount tiers. Manual final quotes are separate.
      const price = multiplier === 1 ? total / 100 : Math.floor(total * multiplier / 100);
      return {name, multiplier, price, saved:(total - Math.round(price * 100)) / 100};
    });
    return {rate, taxRate, subtotal:cents / 100, tax:tax / 100, fee:fee / 100, standard:total / 100, tiers:rows, source, asOf};
  }

  async function load() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(endpoint, {
        credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store', signal:controller.signal
      });
      if (!response.ok) return false;
      const {pricingStrategy} = await response.json();
      const {serviceFeeRate:rate,discountTiers:tiers} = pricingStrategy || {};
      if (!Number.isFinite(rate) || rate < 0 || !Array.isArray(tiers)) return false;
      if (!tiers.every(t => t && typeof t.name === 'string' && t.name.trim() &&
          Number.isFinite(t.multiplier) && t.multiplier > 0 && t.multiplier <= 1)) return false;
      const asOf = new Date(Date.now()+8*3600000).toISOString().slice(0,10);
      current = {
        rate, asOf, source:'live',
        tiers:tiers.slice().sort((a,b)=>a.sortOrder-b.sortOrder)
          .map(({name,multiplier})=>({name:name.trim(),multiplier}))
      };
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
  // Call once on opening the desk. Recompute only the recommendation panel
  // when the promise resolves to avoid clobbering an in-progress manual price.
  function refresh() {
    if (!pending) pending = load().then(ok => {
      if (!ok && current.source === 'live') current.source='cached';
      return ok;
    }).finally(()=>{pending=null});
    return pending;
  }
  return {quote,refresh};
})();
