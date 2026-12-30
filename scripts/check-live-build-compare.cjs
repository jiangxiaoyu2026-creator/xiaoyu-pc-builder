// Run after npm run prebuild with jsdom installed (NODE_PATH is supported).
// Two independent windows, synthetic published orders and no public requests.
'use strict'
const {JSDOM,VirtualConsole}=require('jsdom')
const assert=require('node:assert/strict'),fs=require('node:fs')
const read=name=>fs.readFileSync('public/live/'+name,'utf8')
const html=read('index.html').replace(/<script src="([^"?]+).*?><\/script>/g,(_,f)=>'<script>'+read(f).replaceAll('</script>','<\\/script>')+'</script>')
const manual=(name,price)=>({isCustom:true,name,price,quantity:1})
const orders=[['9800X3D','RTX 5060 Ti 8GB','B850M',10564],['i5-14600KF','RTX 5070 12GB','B760M',10686]].map(([cpu,gpu,mb,totalPrice],i)=>({
 id:'build-'+i,title:'晚场同名',status:'published',serialNumber:'CFG-20261230-ACED000'+i,
 createdAt:'2026-12-30T02:0'+i+':00Z',totalPrice,userName:'私有账号',
 items:{cpu:manual(cpu,2100),gpu:manual(gpu,4800),mainboard:manual(mb,950)},
 buildMeta:{liveDesk:{v:1,taxIncluded:true,quotedTotal:totalPrice,res:1,quotedPrices:{cpu:2100,gpu:4800,mainboard:950}}}
}))
const errors=[],writes=[],clients=[],stateKey='diyxx-live-26-v2',castKey='diyxx-cast-v2'
function open(view=false){
 const {window:w}=new JSDOM(html,{url:'https://diyxx.com/live/'+(view?'?cast=1':''),runScripts:'dangerously',pretendToBeVisual:true,
  virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.detail?.stack||e.message)),
  beforeParse(w){
   w.fetch=async(url,opts={})=>{
    const path=new URL(url,w.location.href).pathname
    if(path.startsWith('/api/configs')&&opts.method&&opts.method!=='GET')writes.push(path)
    return path==='/api/configs'?{ok:true,json:async()=>({total:orders.length,items:structuredClone(orders)})}:{ok:false}
   }
   w.HTMLElement.prototype.scrollTo=w.HTMLElement.prototype.scrollIntoView=()=>{}
   w.matchMedia=()=>({matches:false})
   w.structuredClone=structuredClone
   w.BroadcastChannel=class{
    constructor(name){this.name=name;clients.push(this)}
    postMessage(data){for(const other of clients)if(other!==this&&other.name===this.name)other.onmessage?.({data:structuredClone(data)})}
   }
  }})
 return w
}
async function test(){
 const host=open(),view=open(true),d=host.document
 const el=q=>d.querySelector(q),all=q=>[...d.querySelectorAll(q)]
 const click=a=>{const b=el('[data-act="'+a+'"]');assert(b,a);b.click()}
 const key=key=>d.activeElement.dispatchEvent(new host.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
 function fill(q,value){
  const input=el(q);assert(input,q);input.focus();input.value=value
  input.dispatchEvent(new host.Event('input',{bubbles:true}))
 }
 // The asynchronous benchmark may finish while we pick. It is not part of the order.
 const cast=()=>{
  const board=view.document.querySelector('#board').cloneNode(true)
  board.querySelector('[data-lu]')?.remove()
  return board.textContent
 }
 const settled=()=>new Promise(resolve=>setImmediate(resolve))
 const prices=()=>all('#board .abTotal').map(n=>n.textContent.replace(/[^0-9.]/g,''))
 function checkCast(){
  assert.deepEqual(errors,[])
  assert.equal(cast(),el('#board .abScene').textContent)
  assert.doesNotMatch(host.localStorage.getItem(castKey),/abQuery|abOption|私有账号|毛利|手填总成本/)
 }
 try{
  await settled()
  click('price');fill('#liveDeal','12345');key('Enter')
  const original=cast(),saved=host.localStorage.getItem(stateKey)
  assert(saved)
  click('desk:ab');await settled()
  fill('#abQuery','晚场同名')
  assert.equal(all('.abOption').length,2)
  key('ArrowDown');key('ArrowUp')
  fill('#abQuery','9800X3D');key('Enter')
  assert(!el('#board .abScene'))
  fill('#abQuery','9800X3D')
  assert.equal(all('.abOption').length,0,'same id cannot be selected twice')
  fill('#abQuery','不会上屏')
  assert.equal(cast(),original)
  assert.doesNotMatch(host.localStorage.getItem(castKey),/不会上屏|abQuery|abOption/)
  fill('#abQuery','14600KF')
  const b=el('.abOption:not(:disabled)');assert(b);b.click()
  checkCast()
  assert.deepEqual(prices(),['10564','10686'])
  assert.match(el('.abGap').textContent,/122/)
  const hero=all('#board .abHero').map(n=>n.textContent).join('')
  for(const part of [/9800X3D/i,/5060\s*Ti/i,/14600KF/i,/5070/])assert.match(hero,part)
  assert.match(cast(),/B850M/);assert.match(cast(),/B760M/)
  const gpuNames=()=>all('.abHero .abRow:last-child .abCore>b').map(n=>n.textContent)
  assert.deepEqual(gpuNames(),['RTX 5060 Ti 8G','RTX 5070 12G'])
  assert.match(el('.abPart.ab0').textContent,/B850M¥950/)
  assert.match(el('.abPart.ab1').textContent,/B760M¥950/)
  click('desk:abFPS');checkCast()
  assert(el('#board .abGame'));assert.match(cast(),/预估|估算/)
  const checkLead=side=>{
   const first=el('.abGame')
   assert.equal(first.querySelector('.abGameName small').textContent,'2K · 预估')
   assert.equal(first.querySelectorAll('.abLead').length,1)
   assert.equal(first.querySelector('.abMeter.ab'+side+' .abLead').textContent,'+29 帧')
   const tie=all('.abGame').find(g=>g.textContent.includes('艾尔登法环'))
   assert.match(tie.querySelector('.abGameName small').textContent,/同帧/)
   assert(!tie.querySelector('.abLead'))
  }
  checkLead(1)
  click('desk:abSwap');checkCast();checkLead(0)
  click('desk:abSwap');checkCast();checkLead(1)
  assert.doesNotMatch(cast(),/赛博朋克|三角洲行动/)
  click('desk:abPage:1');checkCast()
  click('desk:abRes:2');checkCast();assert.doesNotMatch(cast(),/2K · /)
  click('desk:abScene:1');click('desk:abRes:1')
  assert.doesNotMatch(cast(),/三角洲行动/)
  click('desk:abParts');checkCast();assert.match(cast(),/B850M/)
  click('desk:abSwap');checkCast();assert.deepEqual(prices(),['10686','10564'])
  const onAir=cast()
  click('desk:abPick:0');fill('#abQuery','仅主播可见')
  assert.equal(cast(),onAir)
  fill('#abQuery','14600KF');key('Enter')
  key('Escape');await settled()
  assert.equal(cast(),original)
  assert.equal(host.localStorage.getItem(stateKey),saved)
  assert.deepEqual(writes,[])
  // A public store quote keeps its own prices and tax flag, even for catalog products.
  const cpuId=host.Plaza6.uuid('c954ba64')
  orders[0].items.cpu=cpuId
  orders[0].items.gpu=host.Plaza6.uuid('365320d1')
  orders[1].items.gpu=host.Plaza6.uuid('e56bb1af')
  orders[0].items.cooling=manual('雅浚 E6V2 双塔双扇六热管 12CM 6色彩光风扇',129)
  orders[0].buildMeta={catalogQuote:{quotedPrices:{cpu:1789},taxIncluded:false}}
  orders[0].totalPrice=10686
  orders[0].items.fan={...manual('机箱扇',27),quantity:3}
  orders[0].items.accessory=manual('电话 13800138000',18)
  orders[1].items.power=manual('自带 电源',0)
  orders[1].items.monitor=manual('显示器',1500)
  orders[1].items.cooling=manual('静音散热器'.repeat(22),215)
  orders[1].items.case=manual('机箱',240)
  orders[1].items.ram=manual('DDR5',300)
  orders[1].items.disk=manual('SSD',500)
  orders[1].items.keyboard=manual('外设键盘',260)
  click('desk:load');await settled();click('desk:ab');await settled()
  for(const id of ['ACED0000','ACED0001']){fill('#abQuery',id);key('Enter')}
  checkCast();assert.match(cast(),/¥1,789/);assert.doesNotMatch(cast(),/13800138000/)
  assert.deepEqual(gpuNames(),['RTX 5060 Ti 8G','RTX 5070 12G'])
  assert.match(cast(),/雅浚 E6V2 双塔六热管/)
  assert.doesNotMatch(cast(),/6色彩光风扇/)
  assert(el('.abPart [title*="6色彩光风扇"]'))
  assert.match(cast(),/同价/);assert.match(cast(),/税价和配件范围不同/)
  assert.match(cast(),/机箱扇 ×3¥81/);assert.match(cast(),/自带/)
  click('desk:abPage:1');assert.match(cast(),/外设键盘/)
  key('Escape')
  assert.equal(host.localStorage.getItem(stateKey),saved)
  fill('#query','9800X3D');key('ArrowDown')
  const before=el('#query').value
  click('desk:ab');click('desk:abSource:2')
  el('.abOption').click();el('.abOption').click();checkCast()
  key('Escape')
  assert.equal(d.activeElement,el('#query'))
  assert.equal(el('#query').value,before)
  assert.equal(host.localStorage.getItem(stateKey),saved)
  assert.deepEqual(writes,[])
  key('Enter')
  assert.equal(d.activeElement,el('#query'))
  assert.match(el('.part[data-cat="cpu"]').textContent,/9800X3D/i)
  assert.deepEqual(errors,[])
  console.log('PASS | 同名双单、主播私选、保存价差、游戏帧率、互换、换单、观众同步、原单恢复与继续配单')
 }finally{host.close();view.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
