// node --import tsx scripts/check-product-sync.mjs
import assert from 'node:assert/strict'
global.window=new EventTarget()
global.window.location={hostname:'diyxx.com'}
const notifications=[]
global.localStorage={getItem:()=>null,setItem:key=>notifications.push(key)}
const {storage}=await import('../src/services/storage.ts')
let calls=0,duplicate=false
global.fetch=async (url,options)=>{
    const page=Number(new URL(url,'https://diyxx.com').searchParams.get('page'))
    if (options.method==='PUT') {
        assert.deepEqual(JSON.parse(options.body),{image:'/uploads/photo.png',imageSource:'user'})
        return Response.json({id:'item'})
    }
    assert.equal(options.cache,'no-store')
    calls++
    const items=Array.from({length:page===1?2000:5},(_,i)=>({id:String(i+(duplicate?0:(page-1)*2000))}))
    return Response.json({items,total:2005})
}
for(const admin of [true,false]){
    const result=await storage.getCatalog(admin)
    assert.equal(result.items.length,2005)
    assert.equal(result.items.at(-1).id,'2004')
}
assert.equal(calls,4)
await storage.patchProduct('item',{image:'/uploads/photo.png',imageSource:'user'})
assert.deepEqual(notifications,['diyxx-products-changed'])
duplicate=true
await assert.rejects(storage.getCatalog(),/目录变动/)
assert.equal(calls,6)
console.log('PASS | 2005 public and admin products, partial edit, invalidation, overlapping pages')
