// Run with node scripts/check-live-plaza.cjs. Never contacts the public site.
const assert = require('node:assert/strict')
const fs = require('node:fs'), vm = require('node:vm')
const scope = {window:{CATALOG:{list:[],games:[]}},setTimeout,clearTimeout,AbortController}
vm.runInNewContext(fs.readFileSync('public/live/plaza.js','utf8'),scope)
const P=scope.window.Plaza6
const rows=Array.from({length:503},(_,n)=>({
  id:'id-'+n,title:n===0?'晚场 单子':'同名',serialNumber:'CFG-20261228-'+n.toString(16).toUpperCase().padStart(8,'0'),
  totalPrice:8888+n, status:'published',createdAt:'2026-12-27T16:10:22.001234',
  items:{gpu:{isCustom:true,name:'RTX 5070 Ti',price:7000}}
}))
let fail=0, calls=[], partial=[]
scope.fetch=async(url,{credentials})=>{
  const q=new URL(url).searchParams,i=Number(q.get('page'))
  calls.push(i)
  assert.equal(credentials,'omit')
  assert.equal(q.get('status'),'published')
  assert.equal(q.get('sort_by'),'new')
  if(i===fail)return {ok:false,status:502}
  return {ok:true,json:async()=>({total:rows.length,items:rows.slice((i-1)*100,i*100)})}
}
async function test(){
  const all=await P.refresh({onProgress:items=>partial.push(items.length)})
  assert.equal(partial[0],100)
  assert.equal(all.length,503)
  assert.equal(P.search(all,'晚场 5070ti')[0].id,'id-0')
  assert.equal(P.search(all,'000001F6')[0].id,'id-502')
  assert.equal(all[0].date,'2026-12-28')
  assert.equal(all[0].time,'00:10')
  assert.equal(P.saved({...rows[0],status:'draft'}),null)
  fail=3;partial=[];calls=[]
  await assert.rejects(P.refresh({onProgress:items=>partial.push(items.length)}))
  assert.equal(partial[0],100)
  assert.ok(calls.includes(6))
  assert.ok(partial.includes(403))
  console.log('PASS | 503 public builds, date, title, hardware, serial, privacy, partial sync')
}
test().catch(e=>{console.error(e);process.exitCode=1})

// A second group of fans must not overwrite the first group or a priced note.
const fanId='12341234-abcd-4321-8765-abcdef987654'
P.registerProduct(fanId,{id:'12341234',c:'fan',n:'测试风扇',b:'',p:30})
const note={isCustom:true,name:'理线',price:19,quantity:1}
const saved=P.saved({...rows[0],items:{fan:fanId,accessory:{...note,name:'测试风扇 ×3 + 理线',price:107.5}},
  buildMeta:{liveDesk:{v:1,extraItem:{isCustom:true,name:'测试风扇',price:29.5,quantity:3},
    priceIds:{accessory:fanId},unitPrices:{accessory:29.5},note}}})
const order=P.toOrder(saved)
assert.equal(order.items.fan,'12341234')
assert.equal(order.items.accessory,'12341234')
assert.equal(order.qty.accessory,3)
assert.equal(order.prices.accessory,29.5)
assert.equal(order.noteText,'理线')
assert.equal(order.notePrice,19)
const legacy=P.toOrder(P.saved({...rows[0],items:{accessory:note}}))
assert.equal(legacy.noteText,'理线')
assert.equal(legacy.manual.accessory,undefined)

// A display preference from a previous customer is not a requested game.
const display='永劫无间'
scope.window.CATALOG.games=['英雄联盟',display,'绝地求生']
scope.window.ReviewedFPS={games:['三角洲行动','无畏契约','反恐精英 2','赛博朋克 2077','极限竞速：地平线 5','黑神话：悟空'].map(zh=>({zh}))}
function reload(title,fields={}){
  return P.toOrder(P.saved({...rows[0],title,buildMeta:{liveDesk:{v:1,res:2,game:1,gameName:display,...fields}}}))
}
const gameDraft=P.gameMeta('主玩三角洲，吃鸡 + 三角洲行动 1K 300Hz', display)
assert.equal(gameDraft.displayGameName,display)
assert.equal(gameDraft.gameName,'三角洲行动')
assert.equal(gameDraft.requestedResolution,'1K')
assert.deepEqual([...gameDraft.requestedGames],['三角洲行动','绝地求生'])
for(const [title,game] of [
  ['三角洲 2K','三角洲行动'],['吃鸡直播','绝地求生'],['打瓦','无畏契约'],['瓦 2K','无畏契约'],
  ['2K · 赛博朋克2077','赛博朋克 2077'],['黑神话悟空','黑神话：悟空'],['英雄联盟','英雄联盟'],
  ['ＣＳ２','反恐精英 2'],['地平线5','极限竞速：地平线 5']
]){
  const prior=reload(title)
  assert.equal(prior.title,title)
  assert.equal(prior.activeGameName,game,title)
  assert.equal(prior.res,2,'keep the stored display resolution')
  assert.deepEqual([...prior.requestedGames],[game],title)
}
assert.equal(reload('主玩吃鸡',gameDraft).game,2,'edited public title takes precedence over stale metadata')
assert.equal(reload('直播 3A').activeGameName,display,'legacy preference still works')
assert.deepEqual([...reload('地平线').requestedGames],['地平线'])
assert.equal(reload('地平线').activeGameName,undefined)
assert.equal(reload('地平线6').activeGameName,undefined)
assert.equal(reload('不是地平线5，是地平线6').activeGameName,undefined)
assert.deepEqual([...reload('梦幻五开 流放之路2 崩铁').requestedGames],['梦幻西游','流放之路 2','崩坏：星穹铁道'])
assert.equal(reload('2K瓦').activeGameName,'无畏契约')
assert.deepEqual([...reload('三角洲吃鸡瓦').requestedGames],['三角洲行动','绝地求生','无畏契约'])
const mixed=reload('地平线、吃鸡、瓦罗兰特 1K')
assert.deepEqual([...mixed.requestedGames],['地平线','绝地求生','无畏契约'])
assert.equal(mixed.activeGameName,'绝地求生')
assert.equal(mixed.res,2)
assert.equal(mixed.requestedResolution,'1K')
assert.equal(reload('地平线 6K预算').requestedGames[0],'地平线')
assert.equal(reload('NBA 2K').requestedResolution,undefined)
assert.equal(reload('三角洲 1K/2K').requestedResolution,undefined)
assert.equal(reload('三角洲 2K 360Hz').requestedResolution,'2K')
assert.equal(reload('打瓦 ４Ｋ').requestedResolution,'4K')
for(const title of ['850瓦电源','电源 650 瓦','12K 预算','预算 2K','1.2K','预算2077','不打瓦','不玩吃鸡','瓦数升级','14700KF 4TB','同价 3A']){
  const m=P.gameMeta(title,display)
  assert.deepEqual([...m.requestedGames],[],title)
  assert.equal(m.gameName,undefined,title)
  assert.equal(m.requestedResolution,undefined,title)
  assert.equal(m.displayGameName,display)
}
console.log('PASS | title requests, legacy focus, ambiguous versions, resolution and negative cases')
