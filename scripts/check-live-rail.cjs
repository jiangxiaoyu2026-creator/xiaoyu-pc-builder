// Run after npm run prebuild with node scripts/check-live-rail.cjs
const assert=require('node:assert/strict'),vm=require('vm'),fs=require('fs');
const source=fs.readFileSync('public/live/app.js','utf8')
const talk=fs.readFileSync('public/live/talk.js','utf8')
const ctx={window:{},item:(k,a)=>a[k]?{n:a[k]}:null,state:{},db:{games:[]},cats:{cpu:'CPU',gpu:'显卡'}}
vm.runInNewContext(fs.readFileSync('public/live/fps-reviewed.js','utf8'),ctx)
const lib=ctx.window.ReviewedFPS=ctx.ReviewedFPS
vm.runInNewContext([talk.match(/const liveGameOrder\s*=\s*\[[\s\S]*?\];/)[0],source.match(/const railPriority=.*/)[0],source.slice(source.indexOf('function railTitle('),source.indexOf('function estimateLabel('))].join('\n'),ctx)
const prefer=Array.from(vm.runInNewContext('defaultRailGames',ctx))
let n=0,full=0,empty=0,short=0,replaced=0
const eligible=lib.games.filter(g=>!g.reference||g.measured)
// Keep this check independent of the host browser and saved customer orders.
const partial={cpu:'R5 5600X',gpu:'',res:1}
assert.deepEqual(Array.from(ctx.railGames(partial)),prefer)
const hot=Array.from(vm.runInNewContext('liveGameOrder',ctx))
assert(hot.length>=6&&new Set(hot).size===hot.length)
assert(hot.every(name=>eligible.some(g=>g.zh===name)))
assert.deepEqual(prefer,hot.slice(0,6))
// Simulate gaps independently of the current popularity or test archive.
const titles=[...new Set([...hot,...eligible.map(g=>g.zh)])], hidden=titles[1], extra=titles[8]
ctx.window.ReviewedFPS={games:lib.games,lookup:(c,g,name,h)=>h===1440&&name===hidden?null:{avg:100,source:'both'}}
const draft={cpu:'CPU',gpu:'GPU',res:1}, visible=Array.from(ctx.railGames(draft))
assert.deepEqual(visible,titles.filter(n=>n!==hidden).slice(0,6))
assert.deepEqual(Array.from(ctx.railGames({...draft,res:0})),prefer)
assert.equal(draft.railGames,undefined)
const original=[...prefer].reverse()
ctx.state.railGames=original
assert.deepEqual(Array.from(ctx.railGames(draft)),original.map(n=>n===hidden?titles[6]:n))
assert.deepEqual(Array.from(ctx.railGames({...draft,res:0,railGames:prefer})),prefer)
assert.deepEqual(ctx.state.railGames,[...prefer].reverse())
delete ctx.state.railGames
ctx.db.games=[extra]
assert.equal(ctx.activeGame({...draft,game:0}),extra)
assert.equal(ctx.activeGame({...draft,activeGameName:extra}),extra)
ctx.t=draft
ctx.Talk={pickGame:(shown,select)=>{assert.equal(shown,visible[1]);select(extra)}}
ctx.change=fn=>fn()
ctx.draw=()=>{}
ctx.pickRailGame(1)
assert.equal(ctx.railGames(draft)[1],extra)
assert.equal(draft.game,0)
assert(draft.railGames.includes(hidden))
assert(!draft.railGames.includes(visible[1]))
delete ctx.state.railGames
ctx.db.games=[]
ctx.window.ReviewedFPS=lib
const order={cpu:'i5-14600KF散',gpu:'RTX 5070',res:1,railGames:['三角洲行动',...prefer.filter(name=>name!=='三角洲行动').slice(0,5)]}
assert.equal(ctx.railGames(order)[0],'三角洲行动')
order.res=2
assert(!ctx.railGames(order).includes('三角洲行动'))
order.res=1
assert.equal(ctx.railGames(order)[0],'三角洲行动')
const intervalOrder={cpu:'i5-14400F散',gpu:'RTX5060Ti 8GB',res:1}
assert.equal(ctx.fpsRow(intervalOrder,'三角洲行动').range,'90–120')
assert.equal(ctx.fpsRow(intervalOrder,'三角洲行动').avg,undefined)
assert.equal(ctx.fpsRow(intervalOrder,'绝地求生').range,'150–220')
assert.equal(ctx.fpsRow(intervalOrder,'绝地求生').avg,undefined)
assert.equal(ctx.fpsRow({...intervalOrder,gpu:'RTX 5060 Ti 16GB'},'永劫无间').avg,83)
assert.equal(ctx.fpsRow({...intervalOrder,gpu:'RTX 5060',res:0},'永劫无间').range,'115–130')
assert.equal(ctx.fpsRow(intervalOrder,'永劫无间'),null)
assert.equal(lib.games[139].zh,'2077 · 光追超速')
assert.equal(lib.games[140].zh,'魔兽世界：无限')
assert.equal(lib.reportedRange('14400F','RTX 5060 Ti','绝地求生',1440),undefined)
assert.equal(lib.reportedRange('14400F','RTX 5060 Ti 8GB','绝地求生',2160),undefined)
assert(!ctx.fpsPair(order,intervalOrder,'三角洲行动').values.some(Boolean))
for(const cpu of [...lib.cpuList,'i5-14490F','9950X3D V2'])for(const gpu of ['RTX5060TI魔刃OC','RTX 5060 Ti 16GB','RTX5070 12G','RTX 5070 Ti','RTX 5080','RTX 5090 D V2 24G','RX 7650 GRE 10GB','RX 9070 XT','3050 8G'])for(let res=0;res<3;res++){
 const a={cpu,gpu,res,activeGameName:prefer[0],railGames:[...prefer]}
 const original=JSON.stringify(a)
 const v=Array.from(ctx.railGames(a)),h=[1080,1440,2160][res]
 const readable=name=>lib.lookup(cpu,gpu,name,h)||lib.reportedRange(cpu,gpu,name,h)
 const have=eligible.filter(g=>{let r=readable(g.zh);return r&&r.source!=='reference'}).length
 assert.equal(v.length,6);assert.equal(new Set(v).size,6)
 const used=v.filter(readable)
 const defaults=Array.from(ctx.railGames({cpu,gpu,res}))
 const ranked=hot.filter(readable).slice(0,6)
 assert.deepEqual(defaults.slice(0,ranked.length),ranked)
 assert.equal(defaults.filter(readable).length,Math.min(6,have))
 assert.equal(used.length,Math.min(6,have),JSON.stringify(a))
 assert.equal(JSON.stringify(a),original)
 if(used.length)assert(used.includes(ctx.activeGame(a,v)))
 for(let i=0;i<6;i++)if(readable(prefer[i]))assert.equal(v[i],prefer[i]);else if(v[i]!==prefer[i]){assert(readable(v[i]).avg>0||readable(v[i]).range);replaced++}
 if(have>=6)full++;else if(have>0)short++;else empty++
 n++
}
console.log({n,full,short,empty,replaced,})
