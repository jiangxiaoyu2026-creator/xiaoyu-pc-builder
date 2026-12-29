'use strict';
// Sound stays on the desk. No audio objects are created on load or in the cast window.
window.LiveSound=(()=>{
 const storageKey='diyxx-live-sound-v1'
 const labels={ready:'准备报价',close:'准备收麦',escape:'紧急撤离',exceeded:'超预算',back:'回到预算内'}
 const timing={ready:'04:30',close:'05:00',escape:'07:00'}
 const settings={volume:35,muted:false,budget:true}
 let ctx,active,box,serial=0,lastBudget=-Infinity,lastInput=-Infinity
 const cache=new Map()

 // Use the same 300 ms particle sound as src/components/client/clearParticleSound.ts.
 // Filter short pieces of it into a radio click, a low impact and a resonant sweep.
 function particle(){
   const raw=new Float32Array(14400)
   let seed=0x19b37a9,smooth=0
   for(let i=0;i<raw.length;i++){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     const t=i/48000,noise=seed/2147483648-1
     smooth+=.17*(noise-smooth)
     raw[i]=(.52*(noise-smooth)+.48*smooth)*Math.min(1,t/.008)*(1-t/.3)**1.85*
       (.78+.22*Math.sin(2*Math.PI*(31*t-19*t*t)))
   }
   return raw
 }
 function clip(name){
   if(cache.has(name))return cache.get(name)
   const raw=particle(),mix=new Float32Array(72000)
   let length=0
   function hit(at,from,to,seconds,level,bandwidth){
     const offset=Math.round(at*48000),size=Math.round(seconds*48000)
     const decay=Math.exp(-Math.PI*bandwidth/48000)
     let y=0,z=0,peak=0
     const part=new Float32Array(size)
     for(let i=0;i<size;i++){
       const p=i/size,f=from+(to-from)*(1-(1-p)**3)
       const v=raw[i]+2*decay*Math.cos(2*Math.PI*f/48000)*y-decay*decay*z
       z=y;y=v
       part[i]=v*Math.min(1,i/300,(size-i-1)/1300)
       peak=Math.max(peak,Math.abs(part[i]))
     }
     for(let i=0;i<size;i++)mix[offset+i]+=part[i]*level/peak
     length=Math.max(length,offset+size)
   }
   if(name==='exceeded'){
     hit(0,590,535,.125,.43,42)
     hit(.115,420,380,.16,.53,32)
     hit(.115,840,760,.135,.14,40)
   }else if(name==='back'){
     hit(0,920,918,.15,.38,9)
     hit(.076,1310,1315,.21,.31,11)
   }else if(name==='ready'){
     hit(0,832,829,.22,.46,9)
     hit(0,1664,1658,.14,.11,22)
   }else{
     // The second red wave lands at 800 ms. Compress the spacing as it approaches.
     const urgent=name==='escape'
     function pulse(at,f,d){
       hit(at,f,f*1.008,d,.47,5)
       hit(at,f*1.03,f*1.038,d,.20,12)
       hit(at,2*f,2.016*f,d*.93,.26,10)
       hit(at,3*f,3.02*f,d*.85,.14,22)
       hit(at,f/2,f*.51,d,.32,32)
       hit(at,2800,1080,.13,.16,525)
     }
     hit(0,200,105,.27,.78,22)
     hit(.145,136,88,.22,.54,18)
     if(urgent){
       hit(.12,330,1040,.30,.35,320)
       pulse(.025,696,.27)
       pulse(.33,698,.215)
       pulse(.58,699,.185)
       pulse(.8,847,.153)
       pulse(.985,847,.153)
       hit(.80,226,100,.29,.74,21)
       hit(1.13,1760,580,.20,.21,570)
       hit(1.13,340,127,.23,.42,70)
     }else{
       pulse(.025,520,.165)
       pulse(.24,520,.165)
     }
   }
   const buf=ctx.createBuffer(1,length,48000)
   buf.getChannelData(0).set(mix.subarray(0,length))
   cache.set(name,buf)
   return buf
 }
 function unlock(){
   if(settings.muted||cast)return
   try{
     if(!ctx||ctx.state==='closed'){
       const Audio=window.AudioContext||window.webkitAudioContext
       if(!Audio)return
       ctx=new Audio()
       cache.clear()
     }
     if(ctx.state!=='running')return ctx.resume()
   }catch{}
 }
 function stop(){
   serial++
   if(!active)return
   const {gain,source}=active
   active=null
   try{
     gain.gain.setTargetAtTime(0,ctx.currentTime,.004)
     source.stop(ctx.currentTime+.02)
   }catch{}
 }
 function volume(){return settings.volume*.004}
 function play(name,preview=false){
   if(cast||!box||settings.muted||!labels[name])return
   const now=Date.now(),timer=!!timing[name]
   if(!preview&&!timer){
     if(!settings.budget||now-lastInput>1500||now-lastBudget<450||(active?.timer&&active.until>now))return
     lastBudget=now
   }
   stop()
   const token=serial
   function unavailable(){
     if(preview&&token===serial)box.querySelector('[role=status]').textContent='声音未播放，请检查浏览器的声音权限'
   }
   function start(){
     if(token!==serial)return
     if(ctx?.state!=='running'||Date.now()-now>350)return unavailable()
     try{
       const source=ctx.createBufferSource(),gain=ctx.createGain()
       source.buffer=clip(name)
       gain.gain.value=volume()
       source.connect(gain)
       gain.connect(ctx.destination)
       active={source,gain,timer,until:now+source.buffer.duration*1000}
       source.onended=()=>{
         if(active?.source===source)active=null
         source.disconnect();gain.disconnect()
       }
       source.start()
     }catch{unavailable()}
   }
   if(preview)box.querySelector('[role=status]').textContent=''
   if(ctx?.state==='running')start()
   else if(preview||ctx)Promise.resolve(unlock()).then(start,unavailable)
 }
 function init(){
   if(cast||box)return
   try{
     const saved=JSON.parse(localStorage.getItem(storageKey))
     if(saved?.volume>=1&&saved.volume<=100&&Number.isInteger(saved.volume))settings.volume=saved.volume
     settings.muted=saved?.muted===true
     settings.budget=saved?.budget!==false
   }catch{}
   box=document.createElement('div')
   box.className='soundControl'
   const row=k=>'<button type="button" data-hear="'+k+'" aria-label="试听'+labels[k]+'"><small>'+(timing[k]||'预算')+'</small>'+labels[k]+'<span>▶ 试听</span></button>'
   box.innerHTML=`<button type="button" id="soundToggle" aria-label="音效" title="切换静音">
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="wave" d="M16 9q3 3 0 6M19 6q6 6 0 12"/><path class="mute" d="m16 10 5 5m0-5-5 5"/></svg>
    <span>音效</span></button>
    <button id="soundOptions" type="button" title="音效设置与试听" aria-label="音效设置与试听" aria-controls="soundPanel" aria-expanded="false"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg></button>
    <section id="soundPanel" hidden aria-label="直播提示音">
     <label>音量<input type="range" min="1" max="100" value="${settings.volume}"><output></output></label>
     ${row('ready')+row('close')+row('escape')}
     <label class="budgetAudio">预算提示音<input type="checkbox"></label>
     ${row('exceeded')+row('back')}
     <p role="status"></p><p>仅配单台发声。直播采集系统声音时，观众也能听到。</p>
    </section>`
   $('#top .cluster').prepend(box)
   const toggle=$('#soundToggle'),options=$('#soundOptions'),panel=$('#soundPanel')
   const slider=panel.querySelector('input'),check=panel.querySelector('[type=checkbox]')
   function sync(){
     toggle.setAttribute('aria-pressed',String(!settings.muted))
     toggle.querySelector('span').textContent=settings.muted?'静音':'音效'
     toggle.title=settings.muted?'开启提示音':'关闭提示音'
     panel.querySelector('output').textContent=settings.volume+'%'
     check.checked=settings.budget
     for(const b of panel.querySelectorAll('button'))b.disabled=settings.muted
     panel.querySelector('[role=status]').textContent=settings.muted?'已静音，点上方喇叭开启':''
   }
   function save(){
     sync()
     try{localStorage.setItem(storageKey,JSON.stringify(settings))}catch{}
   }
   function open(on){
     options.setAttribute('aria-expanded',String(on))
     panel.hidden=!on
   }
   sync()
   const arm=()=>{lastInput=Date.now();if(ctx?.state!=='running')unlock()?.catch(()=>{})}
   for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,arm,true)
   document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!box.contains(e.target))open(false)})
   document.addEventListener('focusin',e=>{if(!panel.hidden&&!box.contains(e.target))open(false)})
   document.addEventListener('keydown',e=>{
     if(e.key==='Escape'&&!panel.hidden){
       e.stopPropagation();e.preventDefault();open(false)
       if(box.contains(e.target))options.focus({preventScroll:true})
     }else if(!panel.hidden&&!box.contains(e.target))open(false)
   },true)
   box.addEventListener('keydown',e=>e.stopPropagation())
   box.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()})
   toggle.onclick=()=>{settings.muted=!settings.muted;stop();save();arm()}
   options.onclick=()=>open(panel.hidden)
   slider.oninput=()=>{
     settings.volume=Number(slider.value)
     if(active)active.gain.gain.setTargetAtTime(volume(),ctx.currentTime,.012)
     save()
   }
   check.onchange=()=>{settings.budget=check.checked;if(!settings.budget&&!active?.timer)stop();save()}
   for(const b of panel.querySelectorAll('button'))b.onclick=()=>play(b.dataset.hear,true)
   window.addEventListener('pagehide',stop)
 }
 return {init,play,stop}
})()
