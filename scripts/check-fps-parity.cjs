// Usage: node scripts/check-fps-parity.cjs <path to WeChat miniprogram>
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const cx = {window:{}};
for(const file of ['catalog','fps-reviewed']) {
  vm.runInNewContext(readFileSync('public/live/'+file+'.js','utf8'),cx);
}
const desk = cx.ReviewedFPS;
const wx = require(path.resolve(process.argv[2],'src/data/reviewedFps.js'));
const equal = (left, right, tag) => assert.equal(JSON.stringify(left), JSON.stringify(right), tag);
equal(desk.games, wx.games,'game menu');
equal(desk.deltaRanges, wx.deltaRanges,'Delta Force ranges');
assert.equal(new Set(wx.games.map(g=>g.zh)).size,wx.games.length);
assert.equal(wx.games[127].zh,'三角洲行动');
assert.equal(wx.games[130].zh,'生化危机：安魂曲');
assert(wx.games.some(g=>g.zh==='极限竞速：地平线 6'));
for (const g of desk.games) equal(desk.samples(g.zh),wx.samples(g.zh),g.zh);
const catalog = cx.window.CATALOG.list;
for (const x of catalog) {
  if (x.c === 'cpu') equal(desk.findCpuModel(x.n,desk.cpuList),wx.findCpuModel(x.n,wx.cpuList),x.n);
  if (x.c === 'gpu') equal(desk.findGpuModel(x.n,desk.gpuList),wx.findGpuModel(x.n,wx.gpuList),x.n);
}
let counts = {matched:0,missing:0};
function compare(c,g,n,h) {
  const a = desk.lookup(c,g,n,h), b = wx.lookup(c,g,n,h);
  equal(a,b,[c,g,n,h].join('/'));
  if(a) {
    assert(a.avg > 0 && (a.low == null || a.low > 0 && a.low <= a.avg));
    counts.matched++;
  } else counts.missing++;
}
for (const [cpu,gpu] of [['i5-14600KF散','RTX5070 魔刃OC'],['9800X3D盒','RTX 5070'],['R5 9600X盒包','RTX 5060 Ti 8GB'],['R5 9600X盒包','RTX 5060 Ti 16GB'],['R7 5700X3D','RTX 5070'],['9800X3D',''],...desk.cpuList.map(x=>[x,'']),...desk.gpuList.map(x=>['',x])]) {
  for(const h of [1080,1440,2160]) for(const game of desk.games) compare(cpu,gpu,game.zh,h);
}
for(const card of desk.referenceCards) for(const game of desk.games.filter(g=>g.reference)) {
  compare('R9 9950X3D',card,game.zh,1080);
  assert.equal(wx.lookup('R9 9950X3D',card,game.zh,1080)?.source,'reference');
  assert.equal(wx.lookup('R9 9950X3D',card,game.zh,1440),null);
}
console.log('WeChat ↔ live',counts);
