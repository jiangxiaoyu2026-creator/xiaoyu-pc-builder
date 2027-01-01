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
function openWindow(view=false,saved={},session=null,audio=false){
 const sounds=[]
 let contexts=0
 const dom=new JSDOM(html,{url:'https://diyxx.com/live/'+(view?'?cast=1':''),runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
   if(audio)w.AudioContext=class{
     constructor(){contexts++;this.state='running';this.currentTime=0}
     createBuffer(_,n,rate){const arr=new Float32Array(n);return {getChannelData:()=>arr,duration:n/rate}}
     createGain(){return {connect(){},disconnect(){},gain:{setTargetAtTime(){}}}}
     createBufferSource(){
       return {connect(gain){this.gain=gain.gain},disconnect(){},stop(){this.stopped=true},start(){sounds.push(this)}}
     }
   }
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
 return {w,el,key,click,fill,budget,price,close,sounds,contexts:()=>contexts,tick:()=>d.dispatchEvent(new w.Event('visibilitychange'))}
}
async function testChatReminder(){
 const {timers}=require('node:test').mock
 timers.enable({apis:['setTimeout']})
 const host=openWindow(false,{},null,true),view=openWindow(true)
 try{
   const query=host.el('#query'),finder=host.el('#finder')
   const tint='body:not(.cast) #work:has(#finder.chatDue) #captureBounds'
   const bounds=host.el('#captureBounds')
   assert.equal(bounds.firstElementChild,host.el('#frame'))
   assert.equal(bounds.childElementCount,1)
   const after=(ms,visible=false)=>{
     timers.tick(ms)
     assert.equal(finder.classList.contains('chatDue'),visible)
     assert.equal(host.el(tint),visible?bounds:null)
     assert.equal(view.el(tint),null)
   }
   assert.equal(finder.querySelector('#chatReminder').textContent,'看一下弹幕')
   assert(!view.el('#chatReminder'))
   after(29000)
   query.focus();host.fill('#query','B850')
   const before=host.w.localStorage.getItem(channel),picture=host.el('#frame').outerHTML
   after(999);after(1,true)
   assert.equal(host.w.localStorage.getItem(channel),before)
   assert.equal(host.el('#frame').outerHTML,picture)
   assert.equal(host.w.document.activeElement,query)
   assert.equal(query.value,'B850')
   host.key('ArrowDown');host.key('Enter')
   assert.equal(host.w.document.activeElement,query)
   assert(!view.el('.chatDue'))
   assert(!host.w.localStorage.getItem(channel).match(/chatDue|chatReminder|看一下弹幕/))
   after(3999,true);after(1)
   after(25999);after(1,true);after(4000);after(26000,true)
   Object.defineProperty(host.w.document,'hidden',{value:true,configurable:true})
   host.tick();after(30000);after(30000)
   delete host.w.document.hidden
   host.tick();after(29999);after(1,true);after(4000)
   assert.equal(host.sounds.length,0)
   assert.deepEqual(errors,[])
   console.log('PASS | 每 30 秒提醒、4 秒恢复、后台暂停、输入焦点、主播背景与观众画面隔离')
 }finally{await new Promise(resolve=>setImmediate(resolve));host.close();view.close();timers.reset()}
}
async function test(){
 await testChatReminder()
const settled=()=>new Promise(r=>setImmediate(r))
let h=openWindow(false,{},null,true),v=openWindow(true,{},null,true)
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
   assert.equal(frame.querySelectorAll(':scope > .paceGlow > .clockOrigin').length,Number(+frame.dataset.pace>=4))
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
 assert.equal(h.contexts(),0)
 assert.equal(v.el('#soundToggle'),null)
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
   if(seconds===300){
     const origin=glow.querySelector('.clockOrigin')
     h.fill('#query','B850')
     h.fill('#query','')
     verify()
     assert.equal(h.el('.clockOrigin'),origin,'typing should not restart the red pulse')
     assert(!JSON.parse(h.w.localStorage.getItem(channel)).s.includes('clockOrigin'))
   }
   lastPace=pace
 }
 assert.deepEqual(h.sounds.map(s=>s.buffer.duration),[.22,.405,1.36])
 assert.equal(v.contexts(),0)
 assert.equal(v.sounds.length,0)
 h.price('6500');h.budget('5000')
 assert.equal(h.sounds.length,3,'timer must win over a simultaneous budget change')
 assert.equal(h.sounds[2].stopped,undefined)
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
 h.el('.callTimer').click()
 assert.equal(h.sounds[2].stopped,true)
 h.close();h=openWindow(false,{},JSON.stringify({start}),true)
 await settled()
 advance(850);verify()
 assert.equal(h.sounds.length,0,'no playback on reload')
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
 assert.equal(h.sounds.length,0,'no catch-up after a suspended tab')
 h.budget('');h.price('6500');h.budget('8k')
 state('safe','还剩 ¥1,500')
 assert.equal(h.el('.balance .budgetMark em').textContent,'¥1,500')
 const header=h.el('.wrap-budget').outerHTML
 h.price('7200');state('near','仅剩 ¥800')
 h.price('7999.99');state('near','仅剩 不足1元')
 h.price('8000');state('exact','刚好达标')
 assert.equal(h.sounds.length,0)
 h.price('8000.01');state('over','超预算 不足1元')
 assert.equal(h.sounds.length,1)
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
 assert.equal(h.sounds.length,1,'no duplicate on further overspend')
 h.price('7800');state('near','仅剩 ¥200')
 assert.equal(h.sounds.length,2)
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
 const original=h.w.eval('pay()')
 assert.equal(h.el('.totalButton b').textContent,'¥'+Math.round(original).toLocaleString('zh-CN'))
 assert(original>0)
 h.budget(String(original))
 h.el('.callTimer').click();advance(300000)
 const hostGlow=h.el('.paceGlow'),viewerGlow=v.el('.paceGlow')
 const count=h.sounds.length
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
 assert.equal(h.sounds.length,count)
 h.click('row:fan');h.key('Enter');verify()
 assert.equal(h.sounds.length,count+1)
 assert.equal(v.el('#board').dataset.impact,'exceeded')
 assert.equal(v.el('#frame').dataset.pace,'4')
 assert.equal(h.el('#query'),h.w.document.activeElement)
 h.key('Escape');h.click('remove:fan');state('exact','刚好达标')
 assert.equal(h.sounds.length,count+1,'do not chatter on rapid corrections')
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
 h.el('#soundOptions').click()
 assert(!h.el('#soundPanel').hidden)
 for(const name of ['ready','close','escape','exceeded','back']){
   h.el('[data-hear="'+name+'"]').click()
   const {buffer,gain}=h.sounds.at(-1),data=buffer.getChannelData(0)
   const peak=data.reduce((x,y)=>Math.max(x,Math.abs(y)),0)
   assert(peak>.1&&peak*.4<.95&&gain.value===.14)
   assert.equal(Math.abs(data[0])+Math.abs(data.at(-1)),0)
 }
 h.fill('#soundPanel input[type=range]','27')
 h.el('#soundPanel input[type=checkbox]').click()
 const total=h.sounds.length
 advance(3000);h.price('6400');h.budget('5000');advance(500);h.budget('8000')
 assert.equal(h.sounds.length,total)
 h.el('[data-hear=escape]').click()
 h.el('#soundToggle').click()
 assert(h.sounds.at(-1).stopped)
 const pref='diyxx-live-sound-v1',settings=h.w.localStorage.getItem(pref)
 h.close();h=openWindow(false,{[pref]:settings},null,true)
 await settled()
 assert.equal(h.el('#soundPanel output').textContent,'27%')
 assert(!h.el('#soundPanel input[type=checkbox]').checked)
 h.el('.callTimer').click();advance(180000);advance(90000);advance(30000);advance(120000)
 assert.equal(h.sounds.length,0)
 assert.equal(h.contexts(),0)
 h.el('#soundToggle').click();h.el('[data-hear=escape]').click()
 assert.equal(h.sounds[0].gain.value,.108)
 assert(!JSON.stringify(h.w.localStorage.getItem(channel)).includes('soundPanel'))
 h.close();h=openWindow()
 h.el('[data-hear=escape]').click();await settled()
 assert(h.el('#soundPanel [role=status]').textContent.includes('未播放'))
 h.el('.callTimer').click();advance(180000);advance(90000);verify()
 console.log('PASS | 撤离音效、双端去重、静音、试听、音量记忆、预算防连响、音频不可用降级')
}finally{await settled();h.close();v.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
