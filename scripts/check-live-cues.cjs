// Run after npm run prebuild with jsdom installed (NODE_PATH is supported).
// No network, public writes or real customer data. Each window gets its own timer.
'use strict'
const {JSDOM,VirtualConsole}=require('jsdom')
const assert=require('node:assert/strict'),fs=require('node:fs')
const read=name=>fs.readFileSync('public/live/'+name,'utf8')
const html=read('index.html').replace(/<script src="([^"?]+).*?><\/script>/g,(_,f)=>'<script>'+read(f).replaceAll('</script>','<\\/script>')+'</script>')
let now=1800000000000
const clients=[],errors=[],clock='diyxx-live-call-timer',channel='diyxx-cast-v2'
const vc=new VirtualConsole().on('jsdomError',err=>errors.push(err.detail?.stack||err.message))
function openWindow(view=false,saved={},session=null){
 const dom=new JSDOM(html,{url:'https://diyxx.com/live/'+(view?'?cast=1':''),runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
   w.fetch=async()=>({ok:false})
   w.Date.now=()=>now
   w.HTMLElement.prototype.scrollTo=w.HTMLElement.prototype.scrollIntoView=()=>{}
   w.ResizeObserver=class{observe(){}disconnect(){}}
   w.matchMedia=()=>({matches:false})
   w.structuredClone=structuredClone
   for(const [key,val] of Object.entries(saved))w.localStorage.setItem(key,val)
   if(session)w.sessionStorage.setItem(clock,session)
   w.BroadcastChannel=class{
     constructor(name){this.name=name;clients.push(this);w.pipe=this}
     postMessage(data){for(const target of clients)if(target!==this&&target.name===this.name)target.onmessage?.({data:structuredClone(data)})}
   }
 }})
 const w=dom.window,d=w.document,el=q=>d.querySelector(q)
 const click=a=>{const b=el('[data-act="'+a+'"]');assert(b,a);b.click()}
 const key=k=>d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}))
 const fill=(q,v)=>{const input=el(q);assert(input,q);input.value=v;input.dispatchEvent(new w.Event('input',{bubbles:true}))}
 const budget=v=>{click('meta:budget');fill('.liveMetaInput',v);key('Enter')}
 const price=v=>{click('price');fill('#liveDeal',v);key('Enter')}
 const close=()=>{clients.splice(clients.indexOf(w.pipe),1);w.close()}
 return {w,el,key,click,fill,budget,price,close,tick:()=>d.dispatchEvent(new w.Event('visibilitychange'))}
}
async function test(){
const settled=()=>new Promise(r=>setImmediate(r))
let h=openWindow(),v=openWindow(true)
function advance(ms){now+=ms;h.tick();v.tick()}
function verify(){
 assert.deepEqual(errors,[])
 for(const q of ['.balance','.trialNote','.mc-budget','.picked .priceHint'])
   assert.equal(v.el(q)?.textContent,h.el(q)?.textContent,q)
 for(const a of ['budget','clock','impact'])assert.equal(v.el('#board').dataset[a],h.el('#board').dataset[a],a)
 assert.equal(v.el('#frame').dataset.pace,h.el('#frame').dataset.pace)
 for(const page of [h,v]){
   const frame=page.el('#frame'),glows=frame.querySelectorAll(':scope > .paceGlow')
   assert.equal(glows.length,Number(+frame.dataset.pace>=2))
   if(glows.length)assert.equal(glows[0].getAttribute('aria-hidden'),'true')
 }
 assert(!v.el('#board').textContent.match(/收麦|最后一问|准备定方案|毛利|利润|已超时|手填总成本/))
 assert(!v.el('#board input:not(.onAirInput)'))
}
function state(kind,text){
 verify()
 assert.equal(h.el('#board').dataset.budget,kind)
 assert.equal(h.el('.budgetMark')?.textContent,text)
}
try{
 await settled()
 verify()
 let popup
 h.w.open=url=>{popup=new URL(url);return {}}
 h.click('cast')
 assert.equal(popup.searchParams.get('cast'),'1')
 assert(popup.searchParams.has('view'))
 h.el('.callTimer').click()
 const start=now
 let lastPace,glow
 for(const [seconds,pace,digits] of [[0,1,'00:00'],[179,1,'02:59'],[180,2,'03:00'],[269,2,'04:29'],[270,3,'04:30'],[300,4,'05:00'],[419,4,'06:59'],[420,5,'07:00']]){
   advance(start+seconds*1000-now)
   verify()
   assert.equal(h.el('#frame').dataset.pace,String(pace))
   assert.equal(h.el('#board').dataset.clock,digits)
   assert.equal(h.el('.callTimer b').textContent,digits)
   if(pace>=2)assert(h.el('#callCue').textContent)
   if(glow)assert.equal(h.el('.paceGlow')===glow,lastPace===pace)
   glow=h.el('.paceGlow')
   lastPace=pace
 }
 const legacy={s:'<div>旧版预算</div>'}
 v.w.pipe.onmessage({data:legacy})
 v.w.dispatchEvent(new v.w.StorageEvent('storage',{key:channel,newValue:JSON.stringify(legacy)}))
 verify()
 assert.equal(v.el('#board').dataset.clock,'07:00')
 const saved=JSON.parse(h.w.localStorage.getItem(channel))
 assert(!JSON.stringify(saved).match(/records|尽快换麦|已超时/))
 advance(650)
 v.close();v=openWindow(true,{[channel]:JSON.stringify(saved)})
 verify()
 assert.equal(v.el('#board').dataset.clock,'07:00')
 assert.equal(v.el('.paceGlow').style.getPropertyValue('--wave-delay'),'-650ms')
 assert.equal(h.el('.paceGlow').style.getPropertyValue('--wave-delay'),'0ms')
 h.close();h=openWindow(false,{},JSON.stringify({start}))
 await settled()
 advance(850);verify()
 assert.equal(h.el('#board').dataset.clock,'07:01')
 h.el('.callTimer').click();verify()
 assert.equal(h.el('#board').dataset.clock,undefined)
 assert.equal(v.el('#frame').dataset.pace,'0')
 h.el('.callTimer').click();advance(200000);h.el('.callTimer').click()
 h.click('callStats')
 const stats=h.el('.callStats').textContent
 assert(stats.includes('已结束2 麦')&&stats.includes('5 分钟内1 麦')&&stats.includes('超过 7 分钟1 麦')&&stats.includes('最长用时07:01'),stats)
 h.click('nextSession');assert(h.el('.callStats').textContent.includes('已结束0 麦'))
 h.click('close')
 console.log('PASS | 两端计时、四个提醒、后台恢复、重开窗口、结束和场次统计')
 h.price('6500');h.budget('8k')
 state('safe','还剩 ¥1,500')
 assert.equal(h.el('.balance .budgetMark em').textContent,'¥1,500')
 const header=h.el('.wrap-budget').outerHTML
 h.price('7200');state('near','仅剩 ¥800')
 h.price('7999.99');state('near','仅剩 ¥0.01')
 h.price('8000');state('exact','刚好达标')
 h.price('8000.01');state('over','超预算 ¥0.01')
 assert.equal(v.el('#board').dataset.impact,'exceeded')
 const beat=parseInt(h.el('#board').style.getPropertyValue('--halo-beat'),10)
 assert.equal(beat,760)
 advance(beat+140);h.price('8300');state('over','超预算 ¥300')
 for(const page of [h,v]){
   assert.equal(page.el('#board').dataset.impact,'exceeded')
   assert.equal(page.el('#board').style.getPropertyValue('--cue-delay'),'-900ms')
 }
 advance(beat-140);verify()
 assert.equal(h.el('#board').dataset.impact,undefined)
 assert.equal(v.el('#board').dataset.impact,undefined)
 h.price('9000');state('high','超预算 ¥1,000')
 for(const page of [h,v]){
   assert.equal(page.el('.wrap-budget').outerHTML,header)
   assert.equal(page.el('.balance .budgetMark em').textContent,'¥1,000')
   assert.equal(page.el('#board').style.getPropertyValue('--spent'),'')
 }
 h.price('7800');state('near','仅剩 ¥200')
 assert.equal(v.el('#board').dataset.impact,'back')
 advance(1000);verify()
 assert.equal(v.el('#board').dataset.impact,'back')
 advance(700);verify()
 assert.equal(v.el('#board').dataset.impact,undefined)
 h.price('8300');state('over','超预算 ¥300')
 h.budget('');state(undefined,undefined)
 assert.equal(h.el('#board').dataset.impact,undefined)
 console.log('PASS | 空预算、九成、分位边界、超支、重度超支、优惠回落、无重复提醒')
 h.price('');h.budget('99999')
 const original=Number(h.el('.totalButton b').textContent.replace(/[^0-9.]/g,''))
 assert(original>0)
 h.budget(String(original))
 h.el('.callTimer').click();advance(300000)
 const hostGlow=h.el('.paceGlow'),viewerGlow=v.el('.paceGlow')
 h.click('row:fan')
 const card=h.el('.optionCard.picked')
 h.budget('99999');verify()
 assert.equal(h.el('.optionCard.picked'),card)
 assert(h.el('.picked .priceHint').textContent.startsWith('剩 '))
 h.budget(String(original));verify()
 assert(h.el('.picked .priceHint').textContent.startsWith('超 '))
 for(const key of ['ArrowDown','ArrowDown','ArrowUp']){
   h.key(key);verify()
   assert(h.el('.picked .priceHint').textContent.startsWith('超 '))
   assert(h.el('.trialNote').textContent.includes('试选 · 超预算'))
   assert(v.el('.trialNote .budgetMark em').textContent.startsWith('¥'))
   assert.equal(h.el('#board').dataset.impact,undefined)
   assert.equal(v.el('#board').dataset.budget,'exact')
 }
 h.key('Escape');state('exact','刚好达标')
 h.click('row:fan');h.key('Enter');verify()
 assert.equal(v.el('#board').dataset.impact,'exceeded')
 assert.equal(v.el('#frame').dataset.pace,'4')
 assert.equal(h.el('#query'),h.w.document.activeElement)
 h.key('Escape');h.click('remove:fan');state('exact','刚好达标')
 assert.equal(v.el('#board').dataset.impact,'back')
 advance(2000)
 h.click('meta:notePrice');h.fill('.liveMetaInput','100');h.key('Enter');verify()
 assert.equal(v.el('#board').dataset.impact,'exceeded')
 h.price(String(original-100));state('near','仅剩 ¥100')
 h.click('meta:reveal');h.click('budget');verify()
 assert(h.el('#profit').textContent.includes('利润'))
 assert(!v.el('#board').textContent.includes('利润'))
 h.key('Escape')
 h.click('talk:open:cpu');verify()
 assert(v.el('.tHead'))
 assert.equal(hostGlow,h.el('.paceGlow'))
 assert.equal(viewerGlow,v.el('.paceGlow'))
 assert.equal(v.el('#frame').dataset.pace,'4')
 h.key('Escape');h.el('.callTimer').click();verify()
 h.click('remove:disk');verify()
 assert.equal(v.el('#board').dataset.clock,undefined)
 assert.equal(v.el('#frame').dataset.pace,'0')
 h.el('.callTimer').click();advance(280000)
 const raw=h.w.localStorage.getItem(channel)
 v.w.dispatchEvent(new v.w.StorageEvent('storage',{key:channel,newValue:raw}))
 verify()
 assert.equal(v.el('#frame').dataset.pace,'3')
 h.el('.callTimer').click();verify()
 console.log('PASS | 试选预览、取消、键盘确认、备注、优惠、并发提醒、隐私与焦点')
}finally{await settled();h.close();v.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
