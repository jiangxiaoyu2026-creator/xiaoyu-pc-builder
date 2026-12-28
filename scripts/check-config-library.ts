// node --import tsx scripts/check-config-library.ts
import assert from 'node:assert/strict';
import { configPages } from '../src/services/configLibrary';

const rows = Array.from({ length: 503 }, (_, i) => ({
    id: String(i), userId: i === 1 ? 'other' : 'host', title: '同名配单',
    status: i === 2 ? 'hidden' : i <= 1 ? 'draft' : 'published',
    serialNumber: 'CFG-20261228-' + String(i).padStart(8, '0'),
    items: { gpu: { isCustom: true, name: 'RTX 5070 Ti' } }, totalPrice: 9000 + i
}));
let fail = 0;
const calls: string[] = [];
globalThis.fetch = async (url) => {
    const query = new URL(String(url), 'https://fixture.invalid').searchParams;
    const page = Number(query.get('page'));
    assert.equal(query.get('sort_by'), 'new');
    assert.equal(query.get('page_size'), '100');
    calls.push(query.get('mine') || query.get('status') || '');
    if (page === fail) return new Response('{}', { status: 502 });
    return Response.json({ total: rows.length, items: rows.slice((page - 1) * 100, page * 100) });
};
const published = [];
for await (const page of configPages()) published.push(...page);
assert.equal(published.length, 500);
assert.equal(published.at(-1)?.serialNumber, 'CFG-20261228-00000502');
assert.ok(published.every(row => !row.isDraft));
assert.deepEqual(calls, Array(6).fill('published'));
calls.length = 0;
const mine = [];
for await (const page of configPages('host')) mine.push(...page);
assert.deepEqual(calls, Array(6).fill('true'));
assert.equal(mine.length, 501);
assert.equal(mine[0].isDraft, true);
assert.equal(mine[0].items.gpu.name, 'RTX 5070 Ti');
assert.ok(mine.every(row => row.userId === 'host'));
fail = 2;
const partial = configPages('host');
assert.equal((await partial.next()).value.length, 98);
await assert.rejects(partial.next(), /502/);
console.log('PASS | public vs. owned, 503 rows, drafts, hidden, IDs, page failure');
