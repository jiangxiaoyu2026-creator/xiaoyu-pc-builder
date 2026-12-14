'use strict';
// The side panel is private. Everything inside #board, including active search,
// is deliberately mirrored to the audience. The original quote is read-only.
const Talk=(()=>{
 const data=TalkData.performance, records=TalkData.market;
 const tools=[
  ['gpu','显卡性能对比','两张显卡在同一款游戏里差几帧','gpu'],
  ['cpu','CPU 性能对比','对比平均帧和 1% 低帧','cpu'],
  ['mix','CPU + 显卡游戏表现','任选一组搭配看预估帧数','monitor'],
  ['market','硬件行情','内存、显卡、CPU、硬盘','time']
 ];
 const days=[7,14,30,90,180,365],periods=['7 天','14 天','30 天','90 天','半年','一年'];
 const hardware={cpu:Object.keys(data.cpu),gpu:Object.keys(data.gpu)};
 const markets=['ram','gpu','cpu','disk'];
 const loaded=new Map(),pending=new Set(),failed=new Set();
 const dateNum=d=>Date.parse(d+'T00:00:00Z')/86400000;
 const dayStr=n=>new Date(n*86400000).toISOString().slice(0,10);
 const mmdd=d=>d.slice(5).replace('-','/');
 const number=n=>n==null?'—':N(n);
 const title=k=>tools.find(s=>s[0]===k)[1];
 let st=null,restore=null,root,picker=null,ramPlot,ramTimer;
 const isOpen=()=>!!st&&mode==='talk';
 const isMarket=()=>isOpen()&&st.kind==='market';
 function fitModels(){
  // Match the browser's actual typeface. A fallback font may be wider on Windows.
  for(const el of board.querySelectorAll('.onAirInput:not(.editing)')){
   if(!el.clientWidth)continue;
   const size=parseFloat(getComputedStyle(el).fontSize);
   if(el.scrollWidth>el.clientWidth+1){
    el.parentElement.style.setProperty('--nameSize',Math.floor(size*(el.clientWidth-4)/el.scrollWidth)+'px')
   }
  }
 }
 const arrow='<svg viewBox="0 0 24 24" aria-hidden="true" width="28" height="28"><path fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" d="m5 9 7 7 7-7"/></svg>';
 function init(){
  root=document.createElement('section');root.id='talkDesk';root.hidden=true;$('#desk').append(root);
  board.addEventListener('focusin',e=>{if(e.target.matches('.onAirInput'))openPick(e.target)});
  board.addEventListener('click',e=>{
   if(!isOpen())return;
   const field=e.target.closest('.onAirField');
   if(field){const input=field.querySelector('input');if(!input)return;
    if(!picker||input!==picker.el){input.focus({preventScroll:true});if(!picker)openPick(input)}
    if(picker&&picker.fresh)input.select();return
   }
   if(!isMarket()||!ramPlot||!e.target.closest('.tPlot'))return;
   const was=st.locked,prev=st.point;pointAt(e);
   st.locked=!(was&&prev===st.point);if(!st.locked)mark(-1);else syncPointer()
  });
  board.addEventListener('input',e=>{if(e.target===picker?.el)searchChanged()});
  board.addEventListener('compositionend',e=>{if(e.target===picker?.el)searchChanged()});
  board.addEventListener('mousedown',e=>{if(e.target.closest('.liveDrop'))e.preventDefault()});
  document.addEventListener('pointerdown',e=>{
   if(picker&&!e.target.closest('.liveDrop,.onAirField,.gamePick'))closePick();
  });
  board.addEventListener('pointermove',e=>{if(!ramPlot||!isMarket()||st.locked||picker||e.pointerType==='touch')return;pointAt(e)});
  board.addEventListener('pointerleave',()=>{if(isMarket()&&!st.locked&&!picker)mark(-1)});
 }
 function choices(active=''){
  return tools.map(([key,n,sub,ic])=>quickItem('talk:open:'+key,n,sub,ic).replace('class="quickItem"','class="quickItem" aria-pressed="'+(key===active)+'"')).join('')
 }
 function shortcuts(){
  const names={gpu:'显卡对比',cpu:'CPU 对比',mix:'游戏表现',market:'硬件行情'}
  return tools.map(([key,n])=>B('talk:open:'+key,names[key],'','toolKey',n)).join('')
 }
 function sidebar(visible){
  $('#desk').classList.toggle('talking',visible);root.hidden=!visible;
  const undo=$('#top [data-act=undo]');if(undo)undo.hidden=visible;
  if(!visible){root.innerHTML='';return}
  const k=isOpen()?st.kind:'';
  const hint=k==='market'?'点左侧型号筛选商品，点曲线定住某一天的价格。':k==='mix'?'直接点 CPU 或显卡改搭配。平均帧和低帧分别取两者参考值中较小的一个。':
   k?st.noSample===k?'候选暂无游戏数据，请在画面上另选型号。':capped(st.game,st.metric==='low')?'两组都取了同一项参考值，无法据此判断实际差距。':'点画面上的 A、B 换型号。点主游戏名称可从 21 款游戏里选。':'选一个工具开始讲解，客户的配置和报价都会保留。';
  root.innerHTML='<div class="talkNav"><strong>主播讲解</strong>'+B('talk:exit','返回配单 <kbd>Esc</kbd>','','returnBtn')+'</div>'+
   '<div class="talkChoices">'+choices(k)+'</div>'+
   '<p class="talkNote">'+hint+'</p><div class="talkQuote"><small>'+(frozen?'观众画面已定格':'原单已保留')+'</small><b>'+esc(t.title)+'</b><strong>'+money(pay())+'</strong></div>';
 }
 function initial(k,p=item(k)){
  const model=TalkData.productChips[p?.id];
  return data[k][model]?model:''
 }
 function start(k){
  if(!tools.some(z=>z[0]===k))return;
  if(!isOpen()){
   restore={mode,scroll:$('#focus').scrollTop};
   const trialItem=mode==='search'?cachedResults[sel]:null;
   const cpu=initial('cpu'),gpu=initial('gpu');
   const gpuB={'RTX 5050':'RTX 5060','RTX 5060':'RTX 5060 Ti','RTX 5060 Ti':'RTX 5070','RTX 5070':'RTX 5070 Ti','RTX 5070 Ti':'RTX 5080','RTX 5080':'RTX 5070 Ti','RTX 5090':'RTX 5080'};
   const category=markets.includes(trialItem?.c)?trialItem.c:markets.includes(cur)&&mode==='item'?cur:'ram';
   const picks={};
   for(const c of markets){
    const id=trialItem?.c===c?trialItem.id:item(c)?.id;
    picks[c]=records[c][id]?id:'avg'
   }
   st={game:t.game,res:t.res,kind:k,category,picks,lastProduct:{...picks},days:30,point:-1,locked:false,
    cpu:[cpu||'R7 7800X3D',cpu==='R7 9800X3D'?'R7 7800X3D':'R7 9800X3D'],
    gpu:[gpu||'RTX 5070',gpu?gpuB[gpu]||'RTX 5070':'RTX 5070 Ti'],mix:[cpu||'R5 9600X',gpu||'RTX 5070'],
    from:{cpu,gpu},metric:'avg',fixed:{cpu:false,gpu:false},trial:{},touched:{},trialCost:null};
   if(trialItem&&hardware[trialItem.c]){
    const type=trialItem.c,chosen=initial(type,trialItem);
    if(chosen&&item(type)?.id!==trialItem.id){
     st.trial[type]=chosen;
     st.mix[type==='cpu'?0:1]=chosen;
     if(st.from[type]||st[type][0]!==chosen)st[type][1]=chosen;
     if(st.from[type]&&trialItem.p>0&&unit(type)>0&&!t.own.includes(type)){
      st.trialCost={type,change:+(pay(trial(trialItem))-pay()).toFixed(2)}
     }
    }else if(!chosen)st.noSample=type;
   }
  }
  picker=null;endDialog();qEl.blur();mode='talk';st.kind=k;st.point=-1;st.locked=false;draw();
  if(isMarket())requestMarket();
  if(innerWidth<=980)$('#frame').scrollIntoView({block:'nearest'})
 }
 function reset(){
  clearTimeout(ramTimer);ramTimer=null;picker=null;ramPlot=null;st=restore=null
 }
 function exit(){
  if(!isOpen())return;
  const prev=restore;reset();mode=prev.mode;draw();$('#focus').scrollTop=prev.scroll;
  if(mode==='search'||mode==='item'){qEl.focus({preventScroll:true});qEl.setSelectionRange(q.length,q.length)}
 }
 function update(){
  picker=null;st.point=-1;st.locked=false;refreshBoard();sidebar(true)
 }
 const names=()=>st[st.kind];
 const slotType=i=>st.kind==='mix'?['cpu','gpu'][i]:st.kind;
 const slotLabel=i=>isMarket()?cats[st.category]+'行情型号':st.kind==='mix'?['CPU','显卡'][i]:cats[st.kind]+' '+(i?'B':'A');
 const marketID=()=>st.picks[st.category];
 const caption=(c,id)=>id==='avg'?cats[c]+'在售型号均价':full(byID[id]);
 function original(i){return isMarket()?caption(st.category,marketID()):names()[i]}
 function field(i){
  const value=original(i),m=isMarket(),mix=st.kind==='mix',label=slotLabel(i),width=[...value].reduce((s,a)=>s+(/[^\x00-\xff]/.test(a)?1:.6),0);
  const size=m?Math.min(39,Math.floor(680/width)):Math.min(38,Math.floor((mix?295:322)/width));
  const prefix=m?I('q',34):'<b class="tIndex">'+(mix?label:i?'B':'A')+'</b>';
  return '<div class="onAirField '+(m?'marketField':i?'bField':'aField')+'" style="--nameSize:'+size+'px">'+prefix+
   '<input class="onAirInput" id="liveField'+i+'" maxlength="65" data-slot="'+i+'" type="text" aria-label="'+label+'" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="liveList" aria-autocomplete="list" value="'+esc(value)+'" placeholder="输入'+(m?'品牌或型号':cats[slotType(i)])+'">'+arrow+'</div>'
 }
 function tabs(cmd,values,selected,cls){
  const active=Array.isArray(selected)?selected:[selected];
  return '<div class="vTabs '+cls+'">'+values.map(([v,l])=>'<button type="button" data-act="talk:'+cmd+':'+v+'" aria-pressed="'+active.includes(v)+'">'+l+'</button>').join('')+'</div>'
 }
 function act(action){
  const [cmd,v]=action.split(':');
  if(cmd==='open')return start(v);
  if(cmd==='exit')return exit();
  if(!isOpen())return;
  if(cmd==='choose')return chooseOption(+v);
  if(cmd==='gameList')return showGames();
  if(cmd==='closePick')return closePick();
  if(cmd==='page'&&picker){picker.cursor=+v*picker.size;return renderDrop()}
  if(cmd==='filter'&&picker){
   const p=picker;
   // Timing and frequency are independent. Changing the frequency keeps C28.
   if(!+v){p.filter=0;p.c28=false}
   else if(p.market&&p.type==='ram'&&p.filters[+v]==='C28')p.c28=!p.c28;
   else p.filter=p.filter===+v?0:+v;
   picker.cursor=0;picker.fresh=false;
   if(!picker.el.value.trim()||picker.el.value===original(picker.i))setQuery('');
   fillOptions();picker.el.focus({preventScroll:true});return
  }
  if(cmd==='clear'&&picker){picker.filter=0;picker.c28=false;setQuery('');searchChanged();picker.el.focus({preventScroll:true});return}
  if(cmd==='avg'){
   const c=st.category;
   if(marketID()==='avg'&&st.lastProduct[c]==='avg')return board.querySelector('#liveField0').focus({preventScroll:true});
   st.picks[c]=marketID()==='avg'?st.lastProduct[c]:'avg';update();return requestMarket()
  }
  if(cmd==='reload')return requestMarket(true);
  if(cmd==='cat'){st.category=v;update();return requestMarket()}
  if(cmd==='res'||cmd==='game'||cmd==='days')st[cmd]=+v;
  if(cmd==='metric')st.metric=v;
  if(cmd==='fixed'&&st.from[st.kind==='cpu'?'gpu':'cpu'])st.fixed[st.kind]=!st.fixed[st.kind];
  update()
 }
 function key(e){
  const k=e.key;
  if(!isOpen())return false;
  if(k==='Escape'){e.preventDefault();if(picker)closePick();else exit();return true}
  if(e.metaKey||e.ctrlKey||e.altKey)return true;
  if(picker){
   if(k==='Tab'){closePick();return true}
   if(['ArrowDown','ArrowUp','Enter','PageDown','PageUp'].includes(k)){
    e.preventDefault();
    if(k==='Enter')chooseOption(picker.cursor);
    else if(picker.list.length){
     const step=k.startsWith('Page')?picker.size:1;
     moveCursor((k.endsWith('Down')?1:-1)*step)
    }
   }
   return true
  }
  if(k==='ArrowDown'||k==='ArrowUp'){
   if(!isMarket()){e.preventDefault();st.game=(st.game+data.games.length+(k==='ArrowDown'?1:-1))%data.games.length;update()}
  }else if(k.length===1&&/[0-9a-zA-Z\u4e00-\u9fff]/.test(k)){
   e.preventDefault();const field=board.querySelector('#liveField'+(['gpu','cpu'].includes(st.kind)?1:0));
   field.focus({preventScroll:true});setQuery(k);searchChanged()
  }
  return true
 }

 // Dropdown pages are rendered in full so even a separate capture tab shows the
 // same highlighted option. Native select menus are not captured by the stream.
 const presets={
  cpu:['全部','X3D','AM5','AM4','LGA1700','LGA1851'],
  gpu:['全部','5060','5060 Ti','5070','5070 Ti','5080'],
  disk:['全部','≤512GB','1TB','2TB','4TB'],
  ram:['全部','DDR4','6000','6400–6800','>6800','C28']
 };
 function attributes(p){
  const s=p.s||{},name=p.n.toUpperCase(),flat=name.replace(/\s/g,'');
  if(p.c==='cpu')return [String(s.socket||'').replace(/\s/g,''),name.includes('X3D')?'X3D':''];
  if(p.c==='gpu')return [(flat.match(/(?:5050|5060|5070|5080|5090)(?:TI|D)?/)||[''])[0].replace('TI',' Ti')];
  if(p.c==='disk'){
   const d=String(s.capacity||name).match(/(?:^|\D)(128|256|500|512|1|2|4)\s*([GT])B?/i);
   return d?[d[2].toUpperCase()==='T'?d[1]+'TB':'≤512GB',d[1]+d[2]+'B']:[]
  }
  const f=+(name.match(/(?:^|\D)([3-8]\d00)(?!\d)/)?.[1]||parseInt(s.frequency||s.speed)||0);
  const cl=name.match(/CL?(\d{2})(?!\d)/)?.[1]||String(s.timing||'').match(/(\d\d)/)?.[1];
  return [String(s.memoryType||''),String(f),f>=6400&&f<=6800?'6400–6800':f>6800?'>6800':'',cl?'C'+cl:'',cl?'CL'+cl:'',parseInt(s.capacity)+'GB']
 }
 const chipFilters={cpu:['全部','X3D','锐龙','酷睿','Ultra'],gpu:['全部','RTX 50','RTX 40','RTX 30','RX']};
 function filterChip(name,tag){
  if(!tag)return true;
  if(tag==='锐龙')return /^R\d/.test(name);
  if(tag==='酷睿')return /^i\d/.test(name);
  return name.includes(tag)
 }
 function openPick(el){
  if(!isOpen()||picker?.el===el)return;
  if(picker)closePick(false);
  const i=+el.dataset.slot;
  picker={el,i,type:isMarket()?st.category:slotType(i),market:isMarket(),cursor:0,filter:0,fresh:true,list:[],size:isMarket()?5:6};
  el.classList.add('editing');el.setAttribute('aria-expanded','true');el.select();
  fillOptions()
 }
 function setQuery(s){
  const f=picker.el;f.value=s;f.setAttribute('value',s)
 }
 function searchChanged(){
  if(!picker?.el)return;
  picker.el.setAttribute('value',picker.el.value);
  picker.fresh=false;picker.cursor=0;fillOptions()
 }
 function fillOptions(){
  const p=picker,c=p.type,items=p.market?db.list.filter(x=>x.c===c&&records[c][x.id]):hardware[c];
  const query=p.fresh?'':p.el.value.trim(),needle=norm(query),tokens=query.split(/\s+/).map(norm).filter(Boolean);
  p.filters=p.market?presets[c]:chipFilters[c];
  const filter=p.filter?p.filters[p.filter]:'',current=p.market?marketID():names()[p.i];
  const other=!p.market&&st.kind!=='mix'?names()[1-p.i]:null;
  const popular=c==='gpu'?['RTX 5070','RTX 5070 Ti','RTX 5060','RTX 5060 Ti','RTX 5080','RX 9070 XT']:['R7 9800X3D','R7 7800X3D','R5 9600X','R7 9700X','i5-14600KF','Ultra 7 265KF'];
  p.list=[];
  for(const x of items){
   const value=p.market?x.id:x,name=p.market?full(x):x,tags=p.market?attributes(x):[];
   if(p.c28&&!tags.includes('C28'))continue;
   if(filter&&!(p.market?tags.includes(filter):filterChip(name,filter)))continue;
   const text=norm(name),extras=p.market?[...tags,brands[x.b]||'',x.s?.protocol||'']:c==='gpu'?[name.startsWith('RX')?'AMD':'NVIDIA 英伟达']:[name.startsWith('R')?'AMD 锐龙':'Intel 酷睿'];
   const hay=[text,...extras.map(norm)];
   if(needle&&!hay.some(h=>h.includes(needle))&&!tokens.every(z=>hay.some(h=>h.includes(z))))continue;
   const price=p.market?series(c,value).at(-1)[1]:0;
   const hit=popular.indexOf(name);
   const rank=needle?(text===needle||text.endsWith(needle)?0:text.includes(needle)?1:2):
    value===current?-3:value===(p.market?item(c)?.id:st.from[c])?-2:hit>=0?hit:8;
   const note=p.market?money(price):value===current?'当前':value===other?'交换 A / B':value===st.from[c]?'本单':'';
   p.list.push({value,name,rank,note,price})
  }
  p.list.sort((a,b)=>a.rank-b.rank||a.price-b.price);
  renderDrop()
 }
 function closePick(sync=true){
  const p=picker;if(!p)return;
  picker=null;
  if(p.el){
   p.el.value=original(p.i);p.el.setAttribute('value',p.el.value);
   p.el.setAttribute('aria-expanded','false');p.el.removeAttribute('aria-activedescendant');
   p.el.classList.remove('editing');p.el.blur()
  }
  board.querySelector('.liveDrop')?.remove();
  board.querySelector('.gamePick')?.setAttribute('aria-expanded','false');
  if(sync){
   if(isMarket()&&st.marketDirty){st.marketDirty=false;refreshBoard()}
   else broadcastView()
  }
 }
 function showGames(){
  if(picker?.games)return closePick();
  closePick(false);
  picker={games:true,list:data.games.map((name,value)=>({value,name})),cursor:st.game,size:data.games.length};
  board.querySelector('.gamePick').setAttribute('aria-expanded','true');renderDrop()
 }
 function moveCursor(step){
  const p=picker,n=p.list.length;
  if(!n)return;
  p.cursor=(p.cursor+step%n+n)%n;renderDrop()
 }
 function renderDrop(){
  const p=picker,n=p.list.length,page=Math.floor(p.cursor/p.size),start=page*p.size,pages=Math.ceil(n/p.size);
  let pop=board.querySelector('.liveDrop');
  if(!pop){
   pop=document.createElement('section');pop.className='liveDrop';board.append(pop);
   pop.addEventListener('wheel',e=>{
    e.preventDefault();if(!picker||picker.games||Math.abs(e.deltaY)<1)return;
    const now=performance.now();if(now-(picker.wheelTime||0)<90)return;
    picker.wheelTime=now;
    const to=picker.cursor+Math.sign(e.deltaY);if(to>=0&&to<picker.list.length){picker.cursor=to;renderDrop()}
   },{passive:false})
  }
  pop.className='liveDrop '+(p.games?'chooseGame':p.market?'chooseProduct':'chooseChip');
  if(p.el){if(n)p.el.setAttribute('aria-activedescendant','pickLine'+p.cursor);else p.el.removeAttribute('aria-activedescendant')}
  const filters=p.games?'':tabs('filter',p.filters.map((tag,i)=>[i,esc(tag)]),p.c28?[p.filter,p.filters.indexOf('C28')].filter(Boolean):p.filter,'pickFilters');
  const rows=p.list.slice(start,start+p.size).map(({name,value,note},j)=>{
   const i=start+j;
   return '<button type="button" id="pickLine'+i+'" role="option" tabindex="-1" data-act="talk:choose:'+i+'" aria-selected="'+(i===p.cursor)+'">'+
    (p.games?gameLabel(i):'<span class="pickText'+(p.market&&name.length>29?' long':'')+'">'+esc(name)+'</span><b>'+esc(note)+'</b>')+'</button>'
  }).join('');
  const counter=p.games?'选择游戏 · '+n+' 款':(p.market?cats[p.type]:slotLabel(p.i))+' · '+n+' 款';
  const pager=pages>1?'<div class="dropPager"><button data-act="talk:page:'+(page-1)+'" '+(page?'':'disabled')+'>上一页</button><span>'+(page+1)+' / '+pages+'</span><button data-act="talk:page:'+(page+1)+'" '+(page+1<pages?'':'disabled')+'>下一页</button></div>':'';
  pop.innerHTML=filters+'<div role="listbox" id="liveList" aria-label="'+counter+'">'+(rows||'<div class="noChoices">没有匹配的型号<button data-act="talk:clear">清空筛选</button></div>')+'</div>'+
   '<div class="dropInfo"><span>'+counter+'</span>'+pager+'<button data-act="talk:closePick">收起</button></div>';
  broadcastView()
 }
 function chooseOption(idx){
  const p=picker;if(!p||!p.list[idx])return;
  const value=p.list[idx].value;
  if(p.games)st.game=value;
  else if(p.market)st.picks[p.type]=st.lastProduct[p.type]=value;
  else{
   const pair=names(),i=p.i;
   if(st.kind!=='mix'&&pair[1-i]===value&&pair[i]!==value){
    pair[1-i]=pair[i];st.touched[st.kind+(1-i)]=st.touched[st.kind+i]
   }
   if(pair[i]!==value)st.touched[st.kind+i]=true;
   pair[i]=value;if(st.noSample===p.type)st.noSample=''
  }
  update();if(p.market)requestMarket()
 }
 function foot(note,caption=''){
  return `<footer class="tFoot"><strong${caption?' class="tPriceGap"':''}>${esc(caption||'小鱼装机')}</strong><span>${note}</span></footer>`
 }
 const icon=g=>g<6?'data:image/webp;base64,'+db.icons[g]:'games/'+g+'.png';
 function art(g){
  return g<6?`<img class="tArt" src="game${g}.webp" alt="">`:''
 }
 function gameLabel(g){
  return `<img alt="" src="${icon(g)}"><span>${esc(data.games[g])}</span>`
 }
 function calculate(g,low=false){
  const k=st.kind,dbase=low?data.low:data;
  const val=(kind,model)=>dbase[kind]?.[model]?.[g]?.[st.res]||null;
  const join=(a,b)=>a&&b?Math.min(a,b):null;
  if(k==='mix')return join(val('cpu',st.mix[0]),val('gpu',st.mix[1]));
  const opp=k==='cpu'?'gpu':'cpu',limit=st.fixed[k]?val(opp,st.from[opp]):null;
  return st[k].map(n=>st.fixed[k]?join(val(k,n),limit):val(k,n))
 }
 // Equal estimates can be a consequence of taking the smaller of two references.
 // This is not evidence that the two cards or processors perform equally.
 function capped(g,low){
  const k=st.kind;
  if(!st.fixed[k]||st[k][0]===st[k][1])return false;
  const base=low?data.low:data,other=k==='cpu'?'gpu':'cpu';
  const limit=base[other][st.from[other]][g][st.res];
  return st[k].every(n=>base[k][n][g][st.res]>=limit)
 }
 const diff=(a,b)=>!a||!b?'—':a===b?'持平':(b>a?'+':'−')+Math.abs(b-a);
 const pct=(a,b)=>!a||!b||a===b?'':(b>a?'+':'−')+N(Math.round(Math.abs(b-a)*1000/a)/10)+'%';
 const num=(v,cl='')=>`<strong class="tNumber ${cl}">${number(v)}<small>FPS</small></strong>`;
 function sampleLine(){
  const k=st.kind,g=st.game,mix=k==='mix',low=!mix&&st.metric==='low',metric=low?'1% 低帧':'平均帧';
  const [a,b]=names(),opp=k==='cpu'?'gpu':'cpu',fixed=st.fixed[k]?st.from[opp]:'';
  const result=calculate(g,low),vs=mix?null:result,inc=mix?0:vs[1]-vs[0];

  const rows=[0,1,2,3,4,5,17,6,7].filter(i=>i!==g).slice(0,7);
  const example=names().some((n,i)=>n!==st.from[slotType(i)]&&!st.touched[k+i]&&st.trial[slotType(i)]!==n);
  const quoted=st.trialCost?.type===k&&a===st.from[k]&&b===st.trial[k]&&!st.touched[k+0]&&!st.touched[k+1];
  const context=quoted?'A 换 B　整单 '+signed(st.trialCost.change):'';
  const label=mix?(example?'示例搭配':'搭配预估'):fixed?'搭配预估':example?'示例对比':'单件参考';
  const detail=mix?'取两项参考值中较低的一个':a===b?'同款芯片 · 未区分品牌散热及超频':fixed?(example?'示例对比 · ':'')+'固定 '+fixed:metric+' · 单件参考';
  const hint=st.from[opp]?
    '<button type="button" data-act="talk:fixed" class="pairCap" aria-pressed="'+!!fixed+'"><i>'+(fixed?I('ok',22):'')+'</i>搭配本单'+cats[opp]+' · '+esc(st.from[opp])+'</button>':
    '<span>本单暂无'+cats[opp]+'参考值</span>';
  const delta=mix?'':capped(g,low)?'<div class="vDelta limit"><b>取'+cats[opp]+'值</b><span>两组同值</span></div>':
    '<div class="vDelta"><b>'+(inc?diff(...vs)+' 帧':'持平')+'</b><span>B 比 A '+pct(...vs)+'</span></div>';
  const scale=mix?Math.max(...rows.map(i=>calculate(i))):0;
  const rowHead=mix?['其他游戏','平均帧','1% 低帧']:['其他游戏','A','B','B 比 A'];
  const controls=mix?'':'<div class="perfOptions">'+hint+tabs('metric',[['avg','平均帧'],['low','1% 低帧']],st.metric,'metricTabs')+'</div>';
  const mainGame='<button type="button" class="gamePick" data-act="talk:gameList" aria-haspopup="listbox" aria-expanded="false" aria-label="选择游戏，当前'+esc(data.games[g])+'">'+gameLabel(g)+arrow+'</button>';
  return '<header class="tHead"><img src="logo.svg" alt="DIYXX"><div class="talkIdentity"><strong>'+(mix?'游戏表现':title(k))+'</strong>'+Quote.invite()+'</div>'+tabs('res',res.map((s,i)=>[i,s]),st.res,'resTabs')+'</header>'+
   '<main class="tPerf '+(mix?'isMix':'')+'"><section class="vHero">'+art(g)+
    '<div class="gameHead">'+mainGame+'<small>'+label+' · '+['1080p','1440p','2160p'][st.res]+'</small></div>'+
    '<div class="vPair">'+field(0)+'<span>'+(mix?'＋':'VS')+'</span>'+field(1)+'</div>'+
    (mix?'<div class="mixStats"><span>预估平均帧</span>'+num(result)+'<i></i><span>1% 低帧</span>'+num(calculate(g,true),'tMint')+'</div>':
    '<div class="vScores">'+num(vs[0])+delta+num(vs[1],'tMint')+'</div>')+
   '</section>'+controls+
   '<div class="tGrid"><div class="tLine tLabels">'+rowHead.map(s=>'<span>'+s+'</span>').join('')+'</div>'+
    rows.map(i=>{
     const [v,w]=mix?[calculate(i),calculate(i,true)]:calculate(i,low),scaleY=mix?scale:Math.max(v,w);
     const cell=(n,color)=>'<span class="tVal '+color+'"><b>'+number(n)+'</b><i style="--w:'+Math.round(n*100/scaleY)+'%"></i></span>';
     const gap=capped(i,low)?'取'+cats[opp]+'值':diff(v,w)+(v===w?'':' 帧');
     return '<button type="button" class="tLine" data-act="talk:game:'+i+'"><span class="tName">'+gameLabel(i)+'</span>'+cell(v,'tA')+cell(w,'tB')+(mix?'':'<span class="tGap '+(w>v?'pos':w<v?'neg':'')+'">'+gap+'</span>')+'</button>'
    }).join('')+'</div></main>'+foot(esc(detail)+(mix||fixed?' · 非整机实测':' · 游戏库估算'),context)
 }
 function series(c,id){return loaded.get(c+':'+id)?.points||records[c][id].points}
 function fetchStatus(c,id){
  const key=c+':'+id;
  return (pending.has(key)?'更新中':failed.has(key)?'已存报价':loaded.has(key)?'已更新':'报价快照')+' · '+series(c,id).at(-1)[0]
 }
 async function requestMarket(force=false){
  const c=st.category,id=marketID(),key=c+':'+id;
  if(pending.has(key)||(!force&&Date.now()-(loaded.get(key)?.ts||0)<300000))return;
  const visible=()=>isMarket()&&st.category===c&&marketID()===id;
  const status=()=>{if(visible()){
   const field=board.querySelector('.quoteStatus');
   if(field){field.textContent=fetchStatus(c,id);broadcastView()}
  }};
  pending.add(key);status();
  const control=new AbortController(),to=setTimeout(()=>control.abort(),9000);
  try{
   const uuid=records[c][id]?.uuid,avg=id==='avg';
   if(!avg&&!uuid)throw Error('missing product');
   const url='https://diyxx.com/api/stats/product-price-history?'+(avg?'category='+c+'&days=90':'hardware_id='+encodeURIComponent(uuid)+'&days=365');
   const response=await fetch(url,{credentials:'omit',signal:control.signal,referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error('unavailable');
   const json=await response.json();
   const raw=avg?json?.categoryTotalAvgTrend:json?.productTrends?.find(r=>r.hardwareId===uuid&&r.category===c)?.points;
   if(!Array.isArray(raw)||!raw.length)throw Error('empty');
   const points=raw.map(v=>[v.date,Number(avg?v.avgPrice:v.price)]);
   const saved=series(c,id);
   if(points.some(([d,p],i)=>!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(dateNum(d))||!Number.isFinite(p)||p<=0||i&&dateNum(d)-dateNum(points[i-1][0])!==1)||
    points.at(-1)[0]<saved.at(-1)[0])throw Error('bad or stale series');
   const older=dateNum(points[0][0])-dateNum(saved.at(-1)[0])<=1?saved.filter(x=>x[0]<points[0][0]):[];
   loaded.set(key,{points:[...older,...points].filter((x,i,all)=>!i||i===all.length-1||x[1]!==all[i-1][1]),ts:Date.now()});
   failed.delete(key);
   if(visible()&&JSON.stringify(saved)!==JSON.stringify(series(c,id)))st.marketDirty=true
  }catch{failed.add(key)}
  finally{
   clearTimeout(to);pending.delete(key);
   if(visible()&&st.marketDirty&&!picker&&!st.locked&&st.point<0)refreshBoard();
   else status()
  }
 }
 function daily(c,id){
  const rec=series(c,id),last=dateNum(rec.at(-1)[0]),start=Math.max(last-st.days,dateNum(rec[0][0]));
  let j=0,days=[];
  for(let d=start;d<=last;d++){
   const date=dayStr(d);while(j<rec.length-1&&rec[j+1][0]<=date)j++;
   days.push([date,rec[j][1]])
  }
  return days
 }
 function lineChart(points,avg){
  const vals=points.map(p=>p[1]),lo=Math.min(...vals),hi=Math.max(...vals),last=vals.length-1;
  const x=i=>Math.round(110+803*i/(last||1)),y=n=>Math.round(264-(n-lo)/(hi-lo||1)*201-(lo===hi?100:0));
  const coords=points.map(([date,v],i)=>({x:x(i),y:y(v),date,v}));
  ramPlot=coords;
  const line=coords.map((p,i)=>(i?avg?'L':'H':'M')+p.x+(i&&!avg?'V':' ')+p.y).join(' ');
  const grid=(lo===hi?[lo]:[(hi+lo)/2,hi,lo]).map(v=>`<path d="M110 ${y(v)} H913" stroke="#d9dcec" stroke-width="2" stroke-dasharray="7 7"/><text x="97" y="${y(v)+8}" text-anchor="end">${number(Math.round(v))}</text>`).join('');
  const dots=coords.map((p,i)=>!i||i===last||!avg&&last<100&&p.v!==coords[i-1].v?`<circle cx="${p.x}" cy="${p.y}" r="${i===last?10:6}" fill="#5242dd" stroke="white" stroke-width="3"/>`:'').join('');
  const dates=[...new Set([0,Math.round(last/3),Math.round(last*2/3),last])].map(i=>`<text x="${x(i)}" y="321" text-anchor="middle">${mmdd(points[i][0])}</text>`).join('');
  return `<svg class="tPlot" viewBox="0 0 972 340" aria-label="报价走势，从 ${money(vals[0])} 到 ${money(vals[last])}" role="img">
   <defs><linearGradient id="talkFill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#6752ff" stop-opacity=".21"/><stop offset="1" stop-color="#725fff" stop-opacity=".02"/></linearGradient></defs>
   ${grid}${dates}<path d="${line}V289H110Z" fill="url(#talkFill)"/><path class="tCurve" d="${line}" pathLength="1" fill="none" stroke="#5947eb" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>${dots}
   <g class="tCross" visibility="hidden"><path stroke="#3824cf" stroke-width="2" stroke-dasharray="5 5" d="M0 12 V290"/><circle r="10" fill="#5140e7" stroke="white" stroke-width="4"/><g><rect x="-122" y="0" width="244" height="49" rx="9" fill="#201855"/><text y="34" text-anchor="middle" fill="white"></text></g></g>
   </svg>`
 }
 function pointAt(e){
  const svg=e.target.closest('.tPlot');if(!svg){mark(-1);return}
  const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*972;
  mark(Math.max(0,Math.min(ramPlot.length-1,Math.round((x-110)/803*(ramPlot.length-1)))))
 }
 function syncPointer(){clearTimeout(ramTimer);ramTimer=null;broadcastView()}
 function mark(i){
  if(st.point===i)return;
  st.point=i;
  const g=board.querySelector('.tCross');if(!g)return;
  g.setAttribute('visibility',i<0?'hidden':'visible');
  if(i>=0){
   const {x,y,date,v}=ramPlot[i];
   g.setAttribute('transform','translate('+x+' 0)');
   g.querySelector('circle').setAttribute('cy',y);
   g.querySelector('g').setAttribute('transform','translate('+Math.min(845-x,Math.max(126-x,0))+' '+(y>98?y-68:y+18)+')');
   g.querySelector('text').textContent=mmdd(date)+'  '+money(v)
  }
  if(!ramTimer)ramTimer=setTimeout(()=>{ramTimer=null;broadcastView()},55);
  if(i<0&&st.marketDirty&&!picker)refreshBoard()
 }
 function market(){
  st.marketDirty=false;
  const c=st.category,id=marketID(),avg=id==='avg',p=byID[id],points=daily(c,id),last=points.length-1,
    [start,a]=points[0],[end,b]=points[last],vals=points.map(r=>r[1]),delta=+(b-a).toFixed(2);
  const changes=points.filter((v,i)=>i&&v[1]!==points[i-1][1]),recent=changes.at(-1);
  const unusual=points.some((v,i)=>i&&Math.abs(v[1]/points[i-1][1]-1)>.25);
  const status=last<st.days?'近 '+last+' 天':({180:'近半年',365:'近一年'})[st.days]||'近 '+st.days+' 天';
  const big=delta===0?'持平':(delta>0?'涨 ':'降 ')+money(Math.abs(delta));
  const variation=delta===0?'':pct(a,b);
  const inquiry=!avg&&/询价|电询/.test(p.n);
  const tail=avg?'在售均价受型号上下架影响':inquiry?'询价商品 · 以实际报价为准':unusual?'单日波动超 25% · 请核实报价':recent?'最近调价 '+mmdd(recent[0])+' · 共 '+changes.length+' 次':'区间内报价未变';
  return '<header class="tHead mHead"><img src="logo.svg" alt="DIYXX"><div class="talkIdentity"><strong>硬件行情</strong>'+Quote.invite()+'</div>'+
   tabs('cat',markets.map(z=>[z,cats[z]]),c,'marketTabs')+'</header>'+
   '<main class="tMarket"><div class="marketTools">'+field(0)+
    '<button class="avgBtn" type="button" data-act="talk:avg" aria-pressed="'+avg+'">'+(avg?'查看单品':'在售均价')+'</button></div>'+
    '<section class="tProduct"><div class="tMarketNumbers">'+
    '<div><span>'+(avg?'在售均价':inquiry?'参考单价':'最新单价')+'</span><b>'+money(b)+'</b></div>'+
    '<div><span>'+status+' · '+(variation||'无涨跌')+'</span><b class="'+(delta>0?'up':delta<0?'down':'')+'">'+big+'</b></div>'+
    '<div><span>期初价格</span><b>'+money(a)+'</b></div></div></section>'+
    tabs('days',days.map((d,i)=>[d,periods[i]]),st.days,'daysTabs')+
    '<div class="tRange"><b>'+mmdd(start)+' — '+mmdd(end)+'</b><span>最低 <b>'+money(Math.min(...vals))+'</b></span><span>最高 <b>'+money(Math.max(...vals))+'</b></span></div>'+
     lineChart(points,avg)+'</main><footer class="tFoot marketFoot"><button title="刷新报价" aria-label="刷新报价" data-act="talk:reload">'+I('time',24)+'<strong class="quoteStatus">'+fetchStatus(c,id)+'</strong></button><span>'+esc(tail)+'</span></footer>'
 }
 function held(){
  const undo=$('#top [data-act=undo]');if(undo)undo.hidden=true;
  const label=root.querySelector('.talkQuote small');if(label)label.textContent=frozen?'观众画面已定格':'原单已保留'
 }
 function screen(){return isMarket()?market():sampleLine()}
 return {init,choices,shortcuts,act,sidebar,screen,reset,key,held,fitModels}
})();
