// Run after npm run prebuild with jsdom installed (NODE_PATH is supported).
'use strict'
const {JSDOM,VirtualConsole}=require('jsdom')
const assert=require('node:assert/strict'),fs=require('node:fs')
const read=name=>fs.readFileSync('public/live/'+name,'utf8')
const html=read('index.html').replace(/<script src="([^"?]+).*?><\/script>/g,(_,f)=>'<script>'+read(f).replaceAll('</script>','<\\/script>')+'</script>')
const errors=[]
const {window:w}=new JSDOM(html,{url:'https://diyxx.com/live/',runScripts:'dangerously',pretendToBeVisual:true,
 virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.detail?.stack||e.message)),
 beforeParse(w){
  w.fetch=async()=>({ok:false})
  w.HTMLElement.prototype.scrollTo=w.HTMLElement.prototype.scrollIntoView=()=>{}
  w.matchMedia=()=>({matches:false})
  w.structuredClone=structuredClone
 }})
const el=q=>w.document.querySelector(q),all=q=>[...w.document.querySelectorAll(q)]
const click=a=>{const b=el('[data-act="'+a+'"]');assert(b,a);b.click()}
function choose(q,value){
 const input=el(q)
 input.focus();input.value=value
 input.dispatchEvent(new w.Event('input',{bubbles:true}))
 input.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))
}
function gameControl(){
 assert.equal(all('#board .gamePick').length,1)
 const picker=el('#board .gameHead > .gamePick:first-child')
 assert(picker)
 assert(el('#board .tHead > .resTabs:last-child'))
 return picker
}
const scores=()=>all('.gpuBench').map(row=>[...row.querySelectorAll('.tVal')].map(v=>v.textContent.replaceAll(',','')))
const gaps=()=>all('.gpuBench .tGap').map(v=>v.textContent)
async function test(){
 await new Promise(resolve=>setImmediate(resolve))
 const original=el('.part[data-cat=gpu]').textContent
 click('talk:open:gpu')
 assert.deepEqual(errors,[])
 const standard=[['22683','27821'],['10785','13623'],['5944','7859']]
 assert.deepEqual(scores(),standard)
 assert.equal(all('.tGrid button[data-act^="talk:game:"]').length,4)
 function noPrice(){
  assert(!el('.gpuPrice,.gpuGrid .pricePct'))
  assert.doesNotMatch(el('#board').textContent+el('#talkDesk').textContent,/¥|￥|单价|起价|报价|省 [0-9]|贵 [0-9]/)
  assert.match(el('.gpuSummary').textContent,/平均帧.*1% 低帧.*Time Spy/)
 }
 noPrice()
 click('talk:gpuSwap')
 assert.equal(el('#liveField0').value,'RTX 5070 Ti')
 noPrice()
 assert(el('.gpuBench .leftCpu'))
 assert.deepEqual(scores(),standard.map(row=>row.slice().reverse()))
 click('talk:gpuSwap')
 click('talk:fixed')
 choose('#liveField2','9800X3D')
 assert.equal(el('#liveField2').value,'R7 9800X3D')
 assert.equal(el('.pairCap').getAttribute('aria-pressed'),'true')
 assert.deepEqual(scores(),standard)
 click('talk:fixed')
 assert.equal(el('.pairCap').getAttribute('aria-pressed'),'false')
 const fps=()=>el('.vScores').textContent
 function changeFps(action){
  const prev=fps()
  action()
  assert.notEqual(fps(),prev)
  assert.deepEqual(scores(),standard)
 }
 gameControl().click()
 assert(el('#board .liveDrop.chooseGame .gameSearch input'))
 changeFps(()=>choose('.gameSearch input','pubg'))
 assert.match(gameControl().textContent,/绝地求生/)
 changeFps(()=>click('talk:res:0'))
 changeFps(()=>click('talk:metric:low'))
 choose('#liveField0','RTX 5060 Ti 8GB')
 choose('#liveField1','RTX 5060 Ti 16GB')
 assert.deepEqual(scores(),[['15883','16065'],['7371','7486'],['4152','4152']])
 assert.deepEqual(gaps(),['5060 Ti 16G领先 1.1%','5060 Ti 16G领先 1.6%','持平'])
 noPrice()
 assert(el('.gpuBench .rightCpu'))
 choose('#liveField1','RTX 5060 Ti 8GB') // Picking the other column swaps A/B.
 assert.deepEqual(scores()[0],['16065','15883'])
 assert.deepEqual(gaps(),['5060 Ti 16G领先 1.1%','5060 Ti 16G领先 1.6%','持平'])
 assert(el('.gpuBench .leftCpu'))
 choose('#liveField0','RX 7400')
 assert.deepEqual(scores(),[['—','15883'],['—','7371'],['—','4152']])
 assert.deepEqual(gaps(),['暂无数据','暂无数据','暂无数据'])
 noPrice()
 for(const mode of ['cpu','mix']){
  click('talk:open:'+mode)
  assert(!el('.gpuBench'))
  gameControl()
  if(mode==='cpu'){
   choose('#liveField0','7800X3D')
   choose('#liveField1','9800X3D')
   const gap=()=>el('.cpuReport tbody tr:first-child .tGap').textContent
   assert.equal(gap(),'9800X3D贵 760 元46.6%')
   click('talk:cpuSwap')
   assert.equal(gap(),'9800X3D贵 760 元46.6%')
   assert(el('.cpuReport tbody tr:first-child .leftCpu'))
   assert.equal(el('#liveField2').value,'RTX 5070')
  }
 }
 click('talk:open:gpu')
 noPrice()
 gameControl()
 click('talk:exit')
 assert.equal(el('.part[data-cat=gpu]').textContent,original)
 // A retail CPU may be priced without a Cinebench entry. The 8 GB card
 // has a labelled GA107 sample only, never use the 6 GB card's FPS.
 w.eval(`t.items.cpu='e6b7e216';t.items.gpu='f0ece539';t.prices.cpu=760;draw()`)
 click('talk:open:gpu')
 assert.equal(el('#liveField0').value,'RTX 3050 8GB')
 assert.match(el('.gameHead').textContent,/GA107.*暂无帧率/)
 assert.match(el('#talkDesk').textContent,/左上角/)
 assert.deepEqual(scores().map(x=>x[0]),['7384','3391','1621'])
 assert.equal(el('.vScores .tNumber').textContent,'—FPS')
 noPrice()
 choose('#liveField0','3050 6GB')
 assert.deepEqual(scores().map(x=>x[0]),['4853','2182','1123'])
 assert.doesNotMatch(el('.gameHead').textContent,/GA107/)
 choose('#liveField0','3050 8GB')
 click('talk:gpuSwap')
 assert.deepEqual(scores().map(x=>x[1]),['7384','3391','1621'])
 noPrice()
 click('talk:open:cpu')
 const priceRow=()=>el('.cpuReport tbody tr:first-child').textContent
 assert.match(priceRow(),/本单¥760/)
 assert.match(priceRow(),/贵 [0-9,]+ 元/)
 assert.match(el('.cpuReport tbody tr:last-child .tA').textContent,/—/)
 click('talk:cpuSwap')
 assert.match(el('.cpuReport tbody tr:first-child .tB').textContent,/本单¥760/)
 click('talk:exit')
 await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(errors,[])
 // Follow the live game selector through the exact same build at two presets.
 click('talk:open:mix')
 const gameSearch=q=>{gameControl().click();choose('.gameSearch input',q)}
 gameSearch('2077')
 click('talk:res:1')
 choose('#liveField0','9800X3D')
 choose('#liveField1','RTX 5070 Ti')
 assert.match(gameControl().textContent,/赛博朋克 2077/)
 assert.match(el('.mixStats').textContent,/129.9/)
 assert.match(el('.sampleTools').textContent,/关闭光追/)
 gameSearch('光追超速')
 assert.match(el('.mixStats').textContent,/54/)
 gameSearch('三角洲')
 assert.match(el('.mixStats').textContent,/320/)
 assert.match(el('.sampleTools').textContent,/匹配整局/)
 choose('#liveField1','RX 9070 XT')
 assert.match(el('.mixStats').textContent,/138/)
 click('talk:sampleList')
 assert.equal(all('.sampleName').length,5)
 click('talk:choose:1')
 assert.match(el('.mixStats').textContent,/175/)
 click('talk:res:2')
 assert.match(el('.mixStats').textContent,/77/)
 assert.match(el('.sampleTools').textContent,/原生/)
 click('talk:exit')
 assert.deepEqual(errors,[])
 console.log('Live GPU comparison passed')
}
test().finally(()=>w.close())
