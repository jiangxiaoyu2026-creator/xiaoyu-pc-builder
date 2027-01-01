'use strict';
// Only the start time and public budget state cross the window boundary.
const LiveCues=(()=>{
 const key='diyxx-live-call-timer'
 const stages=['','配单中','准备定方案','报总价，最后一问','准备收麦','已超时，尽快换麦']
 const milestones=[180000,270000,300000,420000]
 const limit=12*3600000
 const pad=n=>String(n).padStart(2,'0')
 // Each window keeps its own clock, outside saved quotes and broadcast HTML.
 function newYearCountdown(){
   const end=Date.parse('2027-01-01T00:00:00+08:00')
   const from=Date.parse('2026-12-31T18:00:00+08:00')
   if(Date.now()<from||Date.now()>=end)return
   const screen=document.getElementById('board')
   let timer
   function showTime(){
     clearTimeout(timer)
     const ms=end-Date.now()
     if(ms<=0||ms>end-from){
       screen.style.removeProperty('--new-year')
       document.removeEventListener('visibilitychange',showTime)
       return
     }
     const s=Math.ceil(ms/1000)
     const time=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':')
     screen.style.setProperty('--new-year','"跨年倒计时  '+time+'"')
     timer=setTimeout(showTime,ms%1000||1000)
   }
   document.addEventListener('visibilitychange',showTime)
   showTime()
 }
 newYearCountdown()
 const duration=ms=>pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)
 let start=0,elapsed=0,tick,button,records=[],first=0
 function saveTimer(){
   try{sessionStorage.setItem(key,JSON.stringify({start,elapsed,records,first}))}catch{}
 }
 function update(){
   clearTimeout(tick)
   const ms=start?Math.max(0,Date.now()-start):elapsed
   const step=start?1+milestones.filter(at=>ms>=at).length:0
   const frame=$('#frame')
   if(step)board.dataset.clock=duration(ms)
   else delete board.dataset.clock
   if(button)button.firstElementChild.textContent=duration(ms)
   const previousStep=Number(frame.dataset.pace)
   if(previousStep!==step){
     // Never replay a missed warning on reload or when waking a suspended tab.
     if(!cast&&previousStep>0&&step===previousStep+1&&step>=3&&ms-milestones[step-2]<2000){
       window.LiveSound?.play(['ready','close','escape'][step-3])
     }
     frame.dataset.pace=step
     // A fresh wave per threshold, independent of price and search redraws.
     frame.querySelector('.paceGlow')?.remove()
     if(step>=2){
       const glow=document.createElement('div')
       glow.className='paceGlow'
       glow.setAttribute('aria-hidden','true')
       // A late viewer joins the live pulse without replaying a finished cue.
       glow.style.setProperty('--wave-delay',(milestones[step-2]-ms)+'ms')
       glow.innerHTML='<i></i><i></i><i></i><i></i>'
       if(step>=4)glow.insertAdjacentHTML('beforeend','<span class="clockOrigin"></span>')
       frame.append(glow)
     }
     if(button){
       button.dataset.pace=step
       button.classList.toggle('running',!!start)
       button.lastElementChild.textContent=start?'结束计时':'开始计时'
       button.title=start?'结束本次连麦计时':'从零开始连麦计时'
       button.setAttribute('aria-label',button.lastElementChild.textContent)
       const cue=$('#callCue')
       cue.textContent=step>=2?stages[step]:''
       button.dataset.cue=cue.textContent
       cue.dataset.pace=step
     }
   }
   if(start)tick=setTimeout(update,1000-ms%1000)
 }
 function syncClock(value){
   const next=Number.isFinite(value)&&value>0&&value<=Date.now()&&Date.now()-value<limit?value:0
   if(next!==start||!$('#frame').dataset.pace){start=next;update()}
 }
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden)return
   if(start)update()
   if(Date.now()>=impactUntil)delete board.dataset.impact
 })
 function createTimer(){
   try{
     const saved=JSON.parse(sessionStorage.getItem(key))
     if(saved?.start>0&&Number.isFinite(saved.start)&&saved.start<=Date.now()&&Date.now()-saved.start<limit)start=saved.start
     if(saved?.elapsed>=0&&Number.isFinite(saved.elapsed))elapsed=saved.elapsed
     if(Array.isArray(saved?.records))records=saved.records.filter(n=>Number.isFinite(n)&&n>=0)
     if(Number.isInteger(saved?.first)&&saved.first>=0&&saved.first<=records.length)first=saved.first
   }catch{}
   button=document.createElement('button')
   button.type='button'
   button.className='callTimer'
   button.innerHTML='<b role="timer" aria-label="连麦时长"></b><span></span>'
   button.addEventListener('mousedown',e=>e.preventDefault())
   button.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation()})
   button.addEventListener('click',()=>{
     const now=Date.now()
     elapsed=start?Math.max(0,now-start):0
     if(start){records.push(elapsed);window.LiveSound?.stop()}
     start=start?0:now
     saveTimer()
     update()
     broadcastView()
   })
   update()
   return button
 }
 function stats(){
   const list=records.slice(first),n=list.length
   const summary=[['已结束',n+' 麦'],['平均用时',n?duration(Math.round(list.reduce((s,v)=>s+v,0)/n)):'—'],
     ['5 分钟内',list.filter(v=>v<=300000).length+' 麦'],['超过 7 分钟',list.filter(v=>v>420000).length+' 麦'],
     ['最长用时',n?duration(Math.max(...list)):'—']]
   const rows=items=>items.map((v,i)=>'<li><span>第 '+(i+1)+' 麦</span><b>'+duration(v)+'</b></li>').join('')
   dialog('连麦统计','<div class="callStats">'+summary.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div>'+
     '<p class="note">仅统计这个标签页内已结束的连麦，刷新保留。下场开播前点「新一场」分开统计。</p>'+
     (first?'<details><summary>此前记录（'+first+' 麦）</summary><ol class="callRows">'+rows(records.slice(0,first))+'</ol></details>':'')+
     '<ol class="callRows">'+rows(list)+'</ol>',n&&!start?B('nextSession','新一场'):'')
 }
 function newSession(){
   if(!start){first=records.length;saveTimer();stats()}
 }

 // Stay inside the host finder, outside the public board and its snapshots.
 function initChatReminder(){
   if(cast||$('#chatReminder'))return
   const finder=$('#finder')
   const prompt=document.createElement('div')
   prompt.id='chatReminder'
   prompt.innerHTML=`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7L5 21v-3.7a3 3 0 0 1-2-2.8v-8a3 3 0 0 1 3-3Z M8 9h8 M8 13h5"/></svg>看一下弹幕`
   $('#deskNav').before(prompt)
   let repeat,fade
   function hide(){finder.classList.remove('chatDue')}
   function schedule(){
     clearInterval(repeat)
     clearTimeout(fade)
     hide()
     if(document.hidden)return
     repeat=setInterval(()=>{
       finder.classList.add('chatDue')
       fade=setTimeout(hide,4000)
     },30000)
   }
   document.addEventListener('visibilitychange',schedule)
   schedule()
 }

 // Compare in cents to keep exact-budget amounts stable.
 function budget(cap,price,pending=false){
   if(!(cap>0))return null
   const total=Math.round(cap*100),used=Math.round(price*100),left=total-used
   const kind=left<0?(-left*10>=total?'high':'over'):!left?'exact':left*10<=total?'near':'safe'
   const gap=Math.abs(Math.round(cap)-Math.round(price))
   const amount=left&&!gap?'不足1元':money(gap)
   const label=!left?(pending?'预算已用完':'刚好达标'):left<0?'超预算':kind==='near'?'仅剩':'还剩'
   return {kind,label,amount:left?amount:'',short:left?(left<0?'超 ':'剩 ')+amount:'余 ¥0'}
 }
 function mark(info,preview=false){
   const label=(preview?'试选 · ':'')+info.label
   const value=info.amount?' <em>'+info.amount+'</em>':''
   return '<b class="budgetMark '+info.kind+(info.amount.length>9?' long':'')+'">'+label+value+'</b>'
 }
 const haloBeat=760
 let paintedMark
 let previous,impact='',when=0,clearImpact,impactUntil=0
 function snapshot(a){
   const price=pay(a),info=budget(a.budget,price)
   const over=info?.kind==='over'||info?.kind==='high'
   if(!info||previous?.id!==a.id){impact='';when=0}
   else if(previous.over!==over){
     impact=over?'exceeded':'back'
     when=Date.now()
     if(!cast&&board.querySelector('.bill:not(.draftBill) .balance .budgetMark'))window.LiveSound?.play(impact)
   }
   previous={id:a.id,over}
   return {start,kind:info?.kind,impact,when}
 }
 function paint(s){
   if(cast)syncClock(s?.start)
   if(s?.kind)board.dataset.budget=s.kind
   else delete board.dataset.budget
   // A new board can arrive twice, or redraw while an effect is in progress.
   // Keep the original deadline. Highlighting candidates never starts an effect.
   clearTimeout(clearImpact)
   const age=Date.now()-s?.when,life=s?.impact==='back'?1700:2*haloBeat
   const mark=board.querySelector('.bill:not(.draftBill) .balance .budgetMark')
   if(s?.impact&&mark&&age>=0&&age<life){
     // A reused element is already animating. Only seek on a replacement or a new cue.
     if(mark!==paintedMark||impactUntil!==s.when+life||board.dataset.impact!==s.impact){
       board.style.setProperty('--halo-beat',haloBeat+'ms')
       board.style.setProperty('--cue-delay',-age+'ms')
       paintedMark=mark
     }
     impactUntil=s.when+life
     board.dataset.impact=s.impact
     clearImpact=setTimeout(()=>{delete board.dataset.impact},life-age)
   }else{paintedMark=null;delete board.dataset.impact}
 }
 return {createTimer,stats,newSession,initChatReminder,budget,mark,snapshot,paint}
})()
