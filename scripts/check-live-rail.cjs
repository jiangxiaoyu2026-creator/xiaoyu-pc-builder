// Run after npm run prebuild with node scripts/check-live-rail.cjs
const assert=require('node:assert/strict'),vm=require('vm'),fs=require('fs');
const source=fs.readFileSync('public/live/app.js','utf8')
const ctx={window:{},item:(k,a)=>a[k]?{n:a[k]}:null,state:{},db:{games:[]},cats:{cpu:'CPU',gpu:'显卡'}}
vm.runInNewContext(fs.readFileSync('public/live/fps-reviewed.js','utf8'),ctx)
const lib=ctx.window.ReviewedFPS=ctx.ReviewedFPS
vm.runInNewContext([source.match(/const defaultRailGames=.*/)[0],source.slice(source.indexOf('function railTitle('),source.indexOf('function estimateLabel('))].join('\n'),ctx)
const prefer=Array.from(vm.runInNewContext('defaultRailGames',ctx))
let n=0,full=0,empty=0,short=0,replaced=0
const eligible=lib.games.filter(g=>!g.reference||g.measured)
// Keep this check independent of the host browser and saved customer orders.
const partial={cpu:'R5 5600X',gpu:'',res:1}
assert.deepEqual(Array.from(ctx.railGames(partial)),prefer)
const order={cpu:'i5-14600KF散',gpu:'RTX 5070',res:1}
assert.equal(ctx.railGames(order)[0],'三角洲行动')
order.res=2
assert(!ctx.railGames(order).includes('三角洲行动'))
order.res=1
assert.equal(ctx.railGames(order)[0],'三角洲行动')
const intervalOrder={cpu:'i5-14400F散',gpu:'RTX5060Ti 8GB',res:1}
assert.equal(ctx.fpsRow(intervalOrder,'三角洲行动').range,'90–120')
assert.equal(ctx.fpsRow(intervalOrder,'三角洲行动').avg,undefined)
assert(!ctx.fpsPair(order,intervalOrder,'三角洲行动').values.some(Boolean))
for(const cpu of [...lib.cpuList,'i5-14490F','9950X3D V2'])for(const gpu of ['RTX5060TI魔刃OC','RTX 5060 Ti 16GB','RTX5070 12G','RTX 5070 Ti','RTX 5080','RTX 5090 D V2 24G','RX 7650 GRE 10GB','RX 9070 XT','3050 8G'])for(let res=0;res<3;res++){
 const a={cpu,gpu,res,activeGameName:prefer[0],railGames:[...prefer]}
 const original=JSON.stringify(a)
 const v=Array.from(ctx.railGames(a)),h=[1080,1440,2160][res]
 const readable=name=>lib.lookup(cpu,gpu,name,h)||(name==='三角洲行动'&&lib.deltaRange(cpu,gpu,h))
 const have=eligible.filter(g=>{let r=readable(g.zh);return r&&r.source!=='reference'}).length
 assert.equal(v.length,6);assert.equal(new Set(v).size,6)
 const used=v.filter(readable)
 assert.equal(used.length,Math.min(6,have),JSON.stringify(a))
 assert.equal(JSON.stringify(a),original)
 if(used.length)assert(used.includes(ctx.activeGame(a,v)))
 for(let i=0;i<6;i++)if(readable(prefer[i]))assert.equal(v[i],prefer[i]);else if(v[i]!==prefer[i]){assert(readable(v[i]).avg>0||readable(v[i]).range);replaced++}
 if(have>=6)full++;else if(have>0)short++;else empty++
 n++
}
console.log({n,full,short,empty,replaced,})
