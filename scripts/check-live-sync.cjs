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
const old=P.toOrder(saved())
ctx.old=old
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
run('pay=()=>1234;'+desk.slice(desk.indexOf(' function payload('),desk.indexOf(' const reprice=')))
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

// The API already supplies the final unit price. Only the independent service fee belongs here.
run(read('offers'))
run(desk.slice(desk.indexOf(' function standard('),desk.indexOf(' // Bind a spoken price')))
ctx.applyProducts([[...row.slice(0,4),1465,...row.slice(5)]],true)
assert.equal(run("unit('mainboard',old)"),1465)
assert.equal(run("taxLabel(old)"),'含税')
assert.equal(ctx.standard(old),Math.floor(1465*1.06))
assert.equal(run("unit('mainboard',locked)"),1499)
assert.equal(run("unit('mainboard',{...old,prices:{mainboard:1234}})"),1234)
assert.equal(run("cost('mainboard',{...old,own:['mainboard']})"),0)
const taxOrder=ctx.taxOrder=structuredClone(old)
ctx.pinUnits(taxOrder)
ctx.lock(taxOrder)
taxOrder.final=true
ctx.applyProducts([row],false)
assert.equal(run("taxLabel(old)"),'未税')
assert.equal(run("unit('mainboard',old)"),1380)
assert.equal(run("taxLabel(taxOrder)"),'含税')
assert.equal(run("unit('mainboard',taxOrder)"),1465)
assert.equal(ctx.standard(taxOrder),Math.floor(1465*1.06))
console.log('PASS | tax display, independent assembly fee, manual and owned parts, committed quotes')
