// Exercise real catalog, quote serializer and plaza adapter without publishing a test order.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync('public/live/'+name+'.js','utf8')
const ctx={window:null,location:{href:'https://diyxx.com/live/',search:''},URL,URLSearchParams,
  document:{querySelector:()=>null},setTimeout,clearTimeout,AbortController}
ctx.window=ctx
const run=code=>vm.runInNewContext(code,ctx)
for(const f of ['catalog','product-photos','plaza'])run(read(f))
const app=read('app'),desk=read('desk')
run(app.slice(0,app.indexOf('function railTitle('))+
    app.slice(app.indexOf('const prettyName='),app.indexOf('function productImage('))+
    app.slice(app.indexOf('const brands='),app.indexOf('function norm('))+
    app.slice(app.indexOf('const productsKey='),app.indexOf('async function syncProducts(')))
const P=ctx.Plaza6,key='b1cde6e1',id=P.uuid(key)
const row=[id,'mainboard','华硕','ROG STRIX B850-G WIFI S',1380,'/uploads/fffd349c-f91b-4c2c-9911-a9cc503e91b8.png',{socket:'AM5',power_draw:22}]
const board=()=>run('byID.b1cde6e1')
const saved=()=>P.saved({id:'sample',status:'published',totalPrice:1499,items:{mainboard:id}})
const old=ctx.old=run('base')(P.toOrder(saved()))
const locked=ctx.locked=P.toOrder(saved())
ctx.pinUnits(locked)
ctx.applyProducts([row])
assert.equal(ctx.photoURL(board()),'https://diyxx.com'+row[5])
assert.equal(run("unit('mainboard',old)"),1380)
assert.equal(run("unit('mainboard',locked)"),1499)
assert.equal(board().s.formFactor,undefined)
assert.equal(board().watts,22)
assert.equal(saved().price,1499)
assert.equal(saved().parts[0].p,1380)
for(const src of ['/uploads/new.webp','','/uploads/replaced.png','https://untrusted.invalid/a.png']){
  ctx.applyProducts([[...row.slice(0,5),src,{}]])
  assert.equal(ctx.photoURL(board()),src.startsWith('/')?'https://diyxx.com'+src:'')
}
const before=board()
assert.throws(()=>ctx.applyProducts([row,row]))
assert.equal(board(),before)
const refId=Object.keys(ctx.liveSupersededPhotos)[0]
assert.equal(ctx.catalogPhoto(refId,ctx.liveSupersededPhotos[refId]),'')
ctx.applyProducts([row])
run(read('offers'))
run(desk.slice(desk.indexOf(' const round='),desk.indexOf(' function edit('))+
    'const Desk={amount,standard,breakdown};')
run(desk.slice(desk.indexOf(' function payload('),desk.indexOf(' const reprice=')))
run(desk.slice(desk.indexOf(' function sameBuild('),desk.indexOf(' async function verifyReceipt(')))
const draft=ctx.payload({...old,prices:{mainboard:1380},qty:{mainboard:2}},'回读核对')
const data=JSON.parse(JSON.stringify({...draft,id:'saved'}))
assert.ok(ctx.sameBuild(data,draft))
assert.ok(ctx.sameBuild({...data,items:Object.fromEntries(Object.entries(data.items).reverse())},draft))
const restored=P.toOrder(P.saved(data))
assert.equal(restored.prices.mainboard,1380)
assert.equal(restored.qty.mainboard,2)
assert.equal(restored.items.mainboard,key)
data.items.mainboard.quantity=3
assert.equal(ctx.sameBuild(data,draft),false)
assert.equal(ctx.sameBuild({...draft,buildMeta:{}},draft),false)
console.log('PASS | replaced and removed photos, specs, offline orders, pinned and manual prices, saved parts and metadata')

// Both fees are calculated from the original sale price, never the rounded catalog price.
assert.equal(ctx.liveUnitPrice({price:1465,priceExTax:1380,taxIncluded:true}),1380)
assert.throws(()=>ctx.liveUnitPrice({price:1465,taxIncluded:true}))
assert.equal(ctx.liveUnitPrice({price:1380,taxIncluded:false}),1380)
ctx.applyProducts([row],0.06)
assert.equal(run("unit('mainboard',old)"),1380)
assert.equal(run("taxLabel(old)"),'含税')
assert.equal(ctx.standard(old),1545.6)
assert.equal(run("unit('mainboard',locked)"),1499)
assert.equal(run("unit('mainboard',{...old,prices:{mainboard:1234}})"),1234)
assert.equal(ctx.standard({...old,own:['mainboard']}),0)
const example=ctx.example={...old,prices:{mainboard:4900},qty:{mainboard:2},notePrice:200}
const q=ctx.breakdown(example)
assert.deepEqual([q.subtotal,q.tax,q.fee,q.standard],[10000,600,600,11200])
assert.equal(q.tiers.find(x=>x.multiplier===0.98).price,10976)
const html=ctx.footer(example,{count:0,e:[]},11200,'','',null,false)
assert.doesNotMatch(html,/配件小计|¥10,000|6%/)
assert.match(html,/含税总价.*11,200.*税费 ¥600 · 装机服务费 ¥600/)
const partial=ctx.footer(example,{count:2,e:[]},11200,'','',null,false)
assert.match(partial,/>含税价</)
assert.doesNotMatch(partial,/当前|小计/)
const demo={...old,prices:{mainboard:4805}}
const bill=ctx.footer(demo,{count:2,e:[]},ctx.standard(demo),'','',null,false)
assert.match(bill,/含税价.*5,382.*税费 ¥288 · 装机服务费 ¥288/)
assert.doesNotMatch(bill.replace(/<[^>]+>/g,''),/\d\.\d/)
assert.equal(ctx.standard(demo),5381.6)
assert.equal(ctx.payload(demo,'保留精确金额').totalPrice,5381.6)
example.deal=10900
example.dealKey=ctx.signature(example)
const savedExample=ctx.payload(example,'费用测试')
assert.equal(savedExample.totalPrice,10900)
assert.equal(savedExample.buildMeta.liveDesk.quotedPrices.mainboard,4900)
assert.equal(savedExample.buildMeta.liveDesk.tax,600)
assert.equal(ctx.standard(P.toOrder(P.saved({...savedExample,id:'example'}))),11200)
const taxOrder=ctx.taxOrder=structuredClone(old)
ctx.pinUnits(taxOrder)
ctx.lock(taxOrder)
taxOrder.final=true
ctx.applyProducts([row],0)
assert.equal(run("taxLabel(old)"),'未税')
assert.equal(ctx.standard(old),1462.8)
assert.equal(run("taxLabel(taxOrder)"),'含税')
assert.equal(run("unit('mainboard',taxOrder)"),1380)
assert.equal(ctx.standard(taxOrder),1545.6)
const legacy={...taxOrder,prices:{mainboard:1465},lockedStandard:1552}
delete legacy.lockedTaxRate
assert.equal(ctx.standard(legacy),1552)
assert.equal(ctx.breakdown(legacy).tax,0)
assert.equal(ctx.breakdown(legacy).fee,87)
assert.equal(run("Offer6.quote(10000,0.03,0.05).standard"),10800)
console.log('PASS | untaxed units, independent fees, discounts, overrides, self-supplied parts, reload and locked history')
