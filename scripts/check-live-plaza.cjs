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
