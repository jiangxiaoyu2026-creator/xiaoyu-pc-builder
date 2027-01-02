'use strict';
// 2026-12-26 to 2027-01-01, ten streams. One request per viewer, game and stream.
// Only display order changes. Skip missing titles (including CF), keep stored IDs.
const liveGameOrder=[
 '三角洲行动','绝地求生','无畏契约','魔兽世界','永劫无间','英雄联盟',
 '魔兽世界：无限','反恐精英 2','Apex 英雄','使命召唤：战区 2.0','刀塔 2','燕云十六声','黑神话：悟空',
 '赛博朋克 2077','侠盗猎车手 5','腐蚀','极限竞速：地平线 6','坦克世界','战地风云 6',
 '守望先锋 2','逃离塔科夫','我的世界'
];
// The side panel is private. Everything inside #board, including active search,
// is deliberately mirrored to the audience. The original quote is read-only.
const Talk=(()=>{
 const records=TalkData.market;
 const tools=[
  ['gpu','显卡性能对比','比较 3DMark 跑分和游戏帧率','gpu'],
  ['cpu','CPU 性能对比','比较游戏帧率、价格和跑分','cpu'],
  ['mix','CPU + 显卡游戏表现','查整机实测和搭配预估','monitor'],
  ['market','硬件行情','内存、显卡、CPU、硬盘','time']
 ];
 const days=[7,14,30,90,180,365],periods=['7 天','14 天','30 天','90 天','半年','一年'];
 const reviewed=window.ReviewedFPS;
 // Orders use the original numeric game IDs. Append new games without changing those IDs.
 const legacy=TalkData.performance.games, library=reviewed?.games||[];
 const gameInfo=legacy.map(zh=>library.find(g=>g.zh===zh)||{zh,name:zh,reference:false})
  .concat(library.filter(g=>!legacy.includes(g.zh)));
 const data={games:gameInfo.map(g=>g.zh)};
 const gameAliases={
  '三角洲行动':'三角洲 三角州 三角洲部队 三角洲行动 烽火地带 摸金 delta deltaforce df sjz sanjiaozhou',
  '永劫无间':'永劫 劫 yjwj yongjie naraka narakabladepoint','绝区零':'zzz zenlesszonezero','生化危机：安魂曲':'生化9 re9 requiem',
  '反恐精英 2':'cs cs2 csgo 反恐精英2 反恐 CSGO2','无畏契约':'瓦 瓦罗兰特 valorant val','绝地求生':'pubg 吃鸡 绝地',
  '极限竞速：地平线 6':'fh6 地平线6 forza horizon 6 forzahorizon6','2077 · 光追超速':'rt overdrive 光追超速',
  '黑神话：悟空':'黑猴 黑悟空 大圣 bmw','赛博朋克 2077':'赛博 2077 cp2077','Apex 英雄':'apex 派派',
  '使命召唤：战区 2.0':'cod codwz 战区2 wz2','侠盗猎车手 5':'gta5 gtav gta 侠盗飞车 给他爱',
  'GTA 5 增强版':'gta5e gta5增强版 gtav增强版','刀塔 2':'dota2 刀塔 刀2','守望先锋 2':'ow ow2 守望',
  '彩虹六号：围攻':'彩六 r6 r6s','我的世界':'mc','艾尔登法环':'老头环 法环 er','英雄联盟':'lol 撸啊撸',
  '荒野大镖客：救赎 2':'rdr2 大表哥 大表哥2 大镖客2 荒野大镖客2','逃离塔科夫':'eft 塔科夫','魔兽世界':'wow 魔兽 正式服','魔兽世界：无限':'wow 魔兽无限 无限服 魔兽世界无限 wow无限',
  '战地风云 6':'战地6 bf6','暗黑破坏神 IV':'暗黑4 暗黑破坏神4 d4','绝地潜兵 2':'地狱潜者2 hd2','坦克世界':'wot',
  '博德之门 3':'bg3 博德3','光与影：33号远征队':'光与影33 远征队33 e33','战争雷霆':'wt',
  '怪物猎人：荒野':'怪猎荒野 mhwilds','怪物猎人：世界':'怪猎世界 mhw','巫师 3：狂猎':'巫师3 tw3',
  '使命召唤：黑色行动 6':'cod21 bo6 codbo6','战神':'gow 战神4','战神：诸神黄昏':'gow5 战神5',
  '最后生还者 第一部':'美末1 美国末日1 tlou1','最后生还者 第二部':'美末2 美国末日2 tlou2',
  '极限竞速：地平线 5':'fh5 地平线5','极限竞速：地平线 4':'fh4 地平线4','天国：拯救 2':'天国拯救2 kcd2',
  '生化危机 8：村庄':'生化8 re8','生化危机 4':'生化4 re4','使命召唤：现代战争 II':'cod19 mw2 现代战争2',
  '战地 2042':'bf2042','战地 1':'bf1','战地 4':'bf4','战地 5':'bf5 bfv','城市：天际线 2':'都市天际线2'
 };
 const gameKey=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'');
 const gameChoices=gameInfo.map(({zh,name,reference},value)=>({
  value,name:zh,reference,terms:[zh,name,...(gameAliases[zh]||'').split(' ')].map(gameKey)
 }));
 const canCompare=g=>!gameInfo[g].measuredOnly||['三角洲行动','极限竞速：地平线 6'].includes(data.games[g]);
 const normalGames=gameChoices.filter(g=>!g.reference&&canCompare(g.value)),referenceGames=gameChoices.filter(g=>g.reference);
 // The picker and arrow keys share one list. Stored game IDs never change.
 const mixGames=gameChoices.filter(g=>!g.reference||gameInfo[g.value].measured);
 const rank=g=>liveGameOrder.includes(g.name)?liveGameOrder.indexOf(g.name):liveGameOrder.length;
 for(const list of [mixGames,normalGames])list.sort((a,b)=>rank(a)-rank(b));
 const regularGames=()=>st.kind==='mix'?mixGames:normalGames;
 const heights=[1080,1440,2160];
 const isReference=()=>!!gameInfo[st.game]?.reference&&!st.measured;
 const gameGroup=()=>isReference()?1:0;
 const chipLabel=name=>name.replace(/^Ryzen (\d) /,'R$1 ').replace(/^(?:Core|GeForce|Radeon) /,'').replace(/ GB$/,'GB');
 const hardware={cpu:(reviewed?.cpuList||[]).map(chipLabel),gpu:(reviewed?.gpuList||[]).map(chipLabel)};
 const boardRefs=Object.assign({},...(reviewed?.gpuBoards||[]).map(b=>b.references));
 const referenceModels=Object.keys(boardRefs);
 // Filter the existing hardware fields without changing the selected pair.
 const delta='三角洲行动';
 const inDelta=()=>st?.kind==='mix'&&st.measured&&data.games[st.game]===delta;
 const deltaTests=[...(reviewed?.samples(delta)||[]).filter(r=>!r.review&&!r.generation&&!r.variant&&r.avg>0),
  ...(reviewed?.deltaRanges||[])].map(row=>{
  const cpu=chipLabel(reviewed.findCpuModel(row.cpu,reviewed.cpuList)||row.cpu);
  const gpu=chipLabel(reviewed.findGpuModel(row.gpu,reviewed.gpuList)||row.gpu);
  return {row,pair:[cpu,gpu]}
 }).filter(({row,pair})=>{
  const reading=reviewed.lookup(...pair,delta,row.height);
  if(row.range)return !reading&&reviewed.deltaRange(...pair,row.height)===row;
  return reading?.source==='measured'&&reading.avg===row.avg
 });
 const deltaRows=()=>deltaTests.filter(x=>x.row.height===heights[st.res]);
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
  const summary=board.querySelector('.duoSummary');
  if(summary){
   for(const r of board.querySelectorAll('.namedResult')){
    if(r.scrollWidth>r.clientWidth+1)r.classList.add('compactGap');
    if(r.scrollWidth>r.clientWidth+1)r.classList.add('fitGap')
   }
   const overflows=()=>[...summary.children].some(el=>el.scrollWidth>el.clientWidth+1);
   if(overflows())summary.classList.add('compact');
   if(overflows())summary.classList.add('smaller')
  }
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
  board.addEventListener('input',e=>{if(e.target===picker?.el&&!e.isComposing)searchChanged()});
  board.addEventListener('compositionend',e=>{if(e.target===picker?.el)searchChanged()});
  board.addEventListener('mousedown',e=>{if(e.target.closest('.liveDrop')&&!e.target.matches('input'))e.preventDefault()});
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
  if(!visible){root.innerHTML='';return}
  const k=isOpen()?st.kind:'';
  const hint=st?.railPick?'搜索或选择游戏，替换配单上的这一行。按 Esc 取消。':
   k==='cpu'?'点型号可搜索，点 VS 交换。固定搭配优先比较同条件实测，取消后看单件预估。':
   k==='market'?'总览看四类均价。悬停看涨跌，点曲线锁定，点调价次数看明细。':
   k&&isReference()?'仅参考 9950X3D 搭配指定显卡的 1080p 预估。点显卡可换成支持的型号，返回多分辨率可恢复原搭配。':
   inDelta()?'只显示这套配置在当前分辨率的实测。点型号可换件，原配单不变。':
   k==='mix'?'点游戏名或用上下键切换。实测优先，三角洲没有对应实测时显示「—」。':
   k?'点左上角游戏名或按上下键切换游戏。点 VS 交换显卡，可固定同一颗 CPU。跑分来自 3DMark。固定搭配时优先比较同条件实测。':'选一个工具开始讲解，客户的配置和报价都会保留。';
  const cpuTools=k==='cpu'?'<div class="cpuHost">'+
   tabs('bench',[[0,'R23'],[1,'2024']],st.edition,'benchTabs')+
   '<button type="button" data-act="talk:cpuHelp">'+(st.cpuHelp?'返回对比':'数据说明')+'</button>'+
   '<small class="cpuStatus">'+CpuReport.status(st.cpu)+'</small></div>':'';
  root.innerHTML='<div class="talkNav"><strong>主播讲解</strong>'+B('talk:exit','返回配单 <kbd>Esc</kbd>','','returnBtn')+'</div>'+
   '<div class="talkChoices">'+choices(k)+'</div>'+
   cpuTools+'<p class="talkNote">'+hint+'</p><div class="talkQuote"><small>原单已保留</small><b>'+esc(t.title)+'</b>'+(k==='gpu'?'':'<strong>'+money(pay())+'</strong>')+'</div>';
 }
 function initial(k,p=item(k)){
  if(!p?.n)return '';
  const model=k==='cpu'?reviewed?.findCpuModel(p.n,reviewed.cpuList):reviewed?.findGpuModel(fpsGpu(p),reviewed.gpuList);
  if(!model&&k==='gpu'&&referenceModels.length){
   const ref=reviewed.findGpuModel(fpsGpu(p),referenceModels);
   if(ref)return ref
  }
  // Keep an unmatched product visible instead of substituting a demonstration model.
  return model?chipLabel(model):k==='gpu'?fpsGpu(p):p.n
 }
 function openGame(zh,resolution=t.res){
  start('mix',zh,resolution);
  if(!zh)showGames()
 }
 function pickGame(zh,callback){
  start('mix',zh,t.res,callback);
  showGames()
 }
 function start(k,zh,resolution,railPick){
  if(!tools.some(z=>z[0]===k))return;
  if(!isOpen()){
   restore={mode,scroll:$('#focus').scrollTop};
   const trialItem=mode==='search'?cachedResults[sel]:null;
   const cpu=initial('cpu'),gpu=initial('gpu');
   const gpuB={'RTX 5050':'RTX 5060','RTX 5060':'RTX 5060 Ti 8GB','RTX 5070':'RTX 5070 Ti','RTX 5070 Ti':'RTX 5080','RTX 5080':'RTX 5070 Ti','RTX 5090':'RTX 5080'};
   const category=markets.includes(trialItem?.c)?trialItem.c:markets.includes(cur)&&mode==='item'?cur:'ram';
   const picks={};
   for(const c of markets){
    const id=trialItem?.c===c?trialItem.id:item(c)?.id;
    picks[c]=records[c][id]?id:'avg'
   }
   st={game:t.game,res:t.res,kind:k,category,picks,lastProduct:{...picks},days:30,point:-1,locked:false,
    cpu:[cpu||'R7 7800X3D',cpu==='R7 9800X3D'?'R7 7800X3D':'R7 9800X3D'],
    gpu:[gpu||'RTX 5070',gpu?gpuB[gpu]||'RTX 5070':'RTX 5070 Ti'],mix:[cpu,gpu],
    edition:0,cpuHelp:false,
    partner:{cpu:hardware.gpu.includes(gpu)?gpu:'',gpu:hardware.cpu.includes(cpu)?cpu:''},
    from:{cpu,gpu},metric:'avg',fixed:{cpu:false,gpu:false},trial:{},touched:{}};
   if(trialItem&&hardware[trialItem.c]){
    const type=trialItem.c,chosen=initial(type,trialItem);
    if(chosen&&item(type)?.id!==trialItem.id){
     st.trial[type]=chosen;
     st.mix[type==='cpu'?0:1]=chosen;
     if(st.from[type]||st[type][0]!==chosen)st[type][1]=chosen;
    }
   }
  }
  st.railPick=railPick;
  if(k==='mix'&&(!isOpen()||zh)){
   const g=data.games.indexOf(zh||(typeof activeGame==='function'?activeGame(t):''));
   if(g>=0){
    st.game=g;
    st.measured=!!(gameInfo[g].measuredOnly||gameInfo[g].reference&&gameInfo[g].measured);
    st.sample=null
   }
   if(heights[resolution])st.res=resolution
  }
  if(k!=='mix'){st.measured=false;st.sample=null}
  else if(gameInfo[st.game]?.measuredOnly)st.measured=true;
  if(!gameInfo[st.game]||!canCompare(st.game)&&!st.measured||
    isReference()&&(!st.referencePair||k==='cpu'||k==='market'))st.game=normalGames.some(g=>g.value===st.standardGame)?st.standardGame:0;
  picker=null;endDialog();qEl.blur();mode='talk';st.kind=k;st.ledger=false;st.point=-1;st.locked=false;draw();
  if(k==='cpu')CpuReport.sync(st.cpu,cpuChanged);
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
 function cpuChanged(key){
  if(!isOpen()||st.kind!=='cpu'||(key&&key!==CpuReport.pairKey(st.cpu)))return;
  const status=root.querySelector('.cpuStatus');
  if(status)status.textContent=CpuReport.status(st.cpu);
  if(picker){st.cpuDirty=true;return}
  st.cpuDirty=false;refreshBoard()
 }
 function update(){
  st.cpuDirty=false;picker=null;st.point=-1;st.locked=false;refreshBoard();sidebar(true)
 }
 const names=()=>isReference()?st.referencePair[st.kind]:st[st.kind];
 const slotType=i=>i===2?(st.kind==='cpu'?'gpu':'cpu'):st.kind==='mix'?['cpu','gpu'][i]:st.kind;
 const slotLabel=i=>i===2?'搭配'+cats[slotType(i)]:isMarket()?cats[st.category]+'行情型号':st.kind==='mix'?['CPU','显卡'][i]:cats[st.kind]+' '+(i?'B':'A');
 const marketID=()=>st.picks[st.category];
 const caption=(c,id)=>id==='avg'?cats[c]+'在售型号均价':full(byID[id]);
 function original(i){return i===2?st.partner[st.kind]:isMarket()?caption(st.category,marketID()):names()[i]}
 function field(i){
  const value=original(i),m=isMarket(),mix=st.kind==='mix',label=slotLabel(i),width=[...value].reduce((s,a)=>s+(/[^\x00-\xff]/.test(a)?1:.6),0);
  if(i===2)return '<div class="onAirField cpuGpu" style="--nameSize:25px">'+
   '<input class="onAirInput" id="liveField2" data-slot="2" type="text" aria-label="'+label+'" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="liveList" aria-autocomplete="list" value="'+esc(value)+'" placeholder="选'+cats[slotType(i)]+'">'+arrow+'</div>';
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
  if(st.kind==='cpu'){
   if(cmd==='bench'){st.edition=+v;st.cpuHelp=false;return update()}
   if(cmd==='cpuHelp'){st.cpuHelp=!st.cpuHelp;return update()}
  }
  if((cmd==='cpuSwap'&&st.kind==='cpu')||(cmd==='gpuSwap'&&st.kind==='gpu')){
   names().reverse();
   if(!isReference())st.touched[st.kind+0]=st.touched[st.kind+1]=true;
   return update()
  }
  if(cmd==='fixed'&&!isReference()&&['cpu','gpu'].includes(st.kind)){
   if(st.fixed[st.kind]){st.fixed[st.kind]=false;return update()}
   st.fixed[st.kind]=!!st.partner[st.kind];
   update();board.querySelector('#liveField2')?.focus({preventScroll:true});return
  }
  if(cmd==='choose')return chooseOption(+v);
  if(cmd==='gameList')return showGames();
  if(cmd==='sampleList')return showSamples();
  if(cmd==='gameGroup'&&picker?.games){picker.group=+v;picker.cursor=0;return fillGames()}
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
   st.ledger=false;
   const c=st.category;
   if(marketID()==='avg'&&st.lastProduct[c]==='avg')return board.querySelector('#liveField0').focus({preventScroll:true});
   st.picks[c]=marketID()==='avg'?st.lastProduct[c]:'avg';update();return requestMarket()
  }
  if(cmd==='reload')return requestMarket(true);
  if(cmd==='cat'||cmd==='sector'){
   if(v!=='all'&&!markets.includes(v))return;
   st.overview=v==='all';st.ledger=false;
   if(!st.overview)st.category=v;
   if(cmd==='sector')st.picks[v]='avg';
   update();return requestMarket()
  }
  if(cmd==='ledger'||cmd==='chart'||cmd==='locate'){
   st.ledger=cmd==='ledger';st.movePage=st.ledger?+v||0:0;update();
   if(cmd==='locate'&&ramPlot?.[+v]){st.locked=true;mark(+v);syncPointer()}
   return
  }
  if(cmd==='days'){st.ledger=false;st.days=+v;update();return requestMarket()}
  if(cmd==='game')selectGame(+v);
  if(cmd==='res'&&+v!==st.res)st.sample=null;
  if(cmd==='res')st.res=+v;
  if(cmd==='metric')st.metric=v;
  update()
 }
 function key(e){
  const k=e.key;
  if(!isOpen())return false;
  if(isMarket()&&!picker&&k==='Escape'&&(st.ledger||st.locked)){
   e.preventDefault();st.ledger=false;st.locked=false;update();return true
  }
  if(isMarket()&&st.overview&&k!=='Escape')return true;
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
   if(!isMarket()){
    e.preventDefault();const list=[regularGames(),referenceGames][gameGroup()],i=list.findIndex(g=>g.value===st.game);
    selectGame(list[(i+list.length+(k==='ArrowDown'?1:-1))%list.length].value,gameGroup());update()
   }
  }else if(k.length===1&&/[0-9a-zA-Z\u4e00-\u9fff]/.test(k)){
   e.preventDefault();const field=board.querySelector('#liveField'+(isMarket()||(st.kind==='mix'&&!isReference())?0:1));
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
  picker={el,i,type:isMarket()?st.category:slotType(i),market:isMarket(),cursor:0,filter:0,fresh:true,list:[],size:isMarket()||i===2?5:6};
  el.classList.add('editing');el.setAttribute('aria-expanded','true');el.select();
  fillOptions()
 }
 function setQuery(s){
  const f=picker.el;f.value=s;f.setAttribute('value',s)
 }
 function searchChanged(){
  if(!picker?.el)return;
  picker.el.setAttribute('value',picker.el.value);
  picker.fresh=false;picker.cursor=0;
  if(picker.samples)return fillSamples();
  if(picker.games)return fillGames(true);
  fillOptions()
 }
 function fillOptions(){
  const p=picker,c=p.type;
  const partner=inDelta()?names()[1-p.i]:'';
  const compatible=inDelta()?deltaRows().filter(x=>!partner||x.pair[1-p.i]===partner):null;
  // Show compatible models first; changing both components must never
  // require clearing the whole order. Other rigs get counts, never this pair's FPS.
  const available=inDelta()?deltaRows():null;
  const items=available?[...new Set(available.map(x=>x.pair[p.i]))]:
   p.market?db.list.filter(x=>x.c===c&&records[c][x.id]):
   st.kind==='gpu'&&c==='gpu'?[...hardware.gpu,...referenceModels]:hardware[c];
  const query=p.fresh?'':p.el.value.trim(),needle=norm(query),tokens=query.split(/\s+/).map(norm).filter(Boolean);
  const limited=!p.market&&isReference();
  p.filters=p.market?presets[c]:limited?['全部','RTX 50','RX']:chipFilters[c];
  if(available)p.filters=p.filters.filter((tag,i)=>!i||items.some(name=>filterChip(name,tag)));
  const filter=p.filter?p.filters[p.filter]:'',current=p.market?marketID():original(p.i);
  const other=!p.market&&st.kind!=='mix'?names()[1-p.i]:null;
  const popular=p.i===2&&c==='gpu'?['RTX 5060','RTX 5060 Ti 8GB','RTX 5060 Ti 16GB','RTX 5070','RTX 5070 Ti']:
   c==='gpu'?['RTX 5070','RTX 5070 Ti','RTX 5060','RTX 5060 Ti 8GB','RTX 5060 Ti 16GB','RTX 5080','RX 9070 XT']:['R7 9800X3D','R7 7800X3D','R5 9600X','R7 9700X','i5-14600KF','Ultra 7 265KF'];
  p.list=[];
  for(const x of items){
   const value=p.market?x.id:x,name=p.market?full(x):x,tags=p.market?attributes(x):[];
   if(limited&&!reviewed.referenceCards.some(card=>chipLabel(card)===name))continue;
   if(p.c28&&!tags.includes('C28'))continue;
   if(filter&&!(p.market?tags.includes(filter):filterChip(name,filter)))continue;
   const text=norm(name),extras=p.market?[...tags,brands[x.b]||'',x.s?.protocol||'']:c==='gpu'?[name.startsWith('RX')?'AMD':name.startsWith('Arc')?'Intel 英特尔':'NVIDIA 英伟达']:[name.startsWith('R')?'AMD 锐龙':'Intel 酷睿'];
   const hay=[text,...extras.map(norm)];
   if(needle&&!hay.some(h=>h.includes(needle))&&!tokens.every(z=>hay.some(h=>h.includes(z))))continue;
   const price=p.market?series(c,value).at(-1)[1]:0;
   const hit=popular.indexOf(name);
   const rank=needle?(text===needle||text.endsWith(needle)?0:text.includes(needle)?1:2):
    p.i===2?(hit>=0?hit:value===current?4:8):value===current?-3:value===(p.market?item(c)?.id:st.from[c])?-2:hit>=0?hit:8;
   let note=p.market?money(price):value===current?'当前':value===other?'交换 A / B':value===st.from[c]?'本单':'';
   if(!p.market&&c==='gpu'&&boardRefs[value])note=boardRefs[value].variant+' 跑分参考';
   if(available){
    const matches=available.filter(x=>x.pair[p.i]===value);
    const exact=partner&&compatible.find(x=>x.pair[p.i]===value);
    const result=exact?(exact.row.range?'区间 '+exact.row.range:exact.row.clip?'片段 '+number(exact.row.avg):number(exact.row.avg))+' FPS':matches.length+' 组搭配';
    note=[note,value==='RTX 5060 Ti'?'显存未注明':'',result].filter(Boolean).join(' · ')
   }
   p.list.push({value,name,rank:available&&partner&&!compatible.some(x=>x.pair[p.i]===value)?rank+20:rank,note,price})
  }
  // Prefer a known capacity over the ambiguous legacy Ti label on broad searches.
  if(available&&c==='gpu')for(const item of p.list)if(item.value==='RTX 5060 Ti')item.rank+=10;
  p.list.sort((a,b)=>a.rank-b.rank||a.price-b.price);
  renderDrop()
 }
 function closePick(sync=true){
  const p=picker;if(!p)return;
  picker=null;
  if(st.railPick&&sync)return exit();
  if(p.el&&!p.games){
   p.el.value=original(p.i);p.el.setAttribute('value',p.el.value);
   p.el.setAttribute('aria-expanded','false');p.el.removeAttribute('aria-activedescendant');
   p.el.classList.remove('editing');p.el.blur()
  }
  board.querySelector('.liveDrop')?.remove();
  board.querySelector('.gamePick')?.setAttribute('aria-expanded','false');
  if(sync){
   if(st.cpuDirty)setTimeout(()=>{if(st?.cpuDirty)cpuChanged()},100);
   if(isMarket()&&st.marketDirty){st.marketDirty=false;refreshBoard()}
   else broadcastView()
  }
 }
 function showGames(){
  if(picker?.games)return closePick();
  closePick(false);
  picker={games:true,group:gameGroup(),cursor:0,size:18};
  board.querySelector('.gamePick').setAttribute('aria-expanded','true');
  fillGames();
  picker.el.focus({preventScroll:true})
 }
 function fillGames(search=false){
  const p=picker,q=p.el?.value.trim()||'',needle=gameKey(q),words=q.split(/\s+/).map(gameKey).filter(Boolean);
  const matches=group=>!needle?group:group.filter(g=>g.terms.some(s=>s.includes(needle))||
   words.every(word=>g.terms.some(s=>s.includes(word)))).sort((a,b)=>Number(b.terms.includes(needle))-Number(a.terms.includes(needle)));
  // Searching for a measured-only game from A/B opens the same rig, without a second search.
  const regular=matches(needle&&st.kind!=='mix'?mixGames.filter(g=>!g.reference):regularGames()),extra=st.kind==='cpu'||st.railPick?[]:matches(referenceGames);
  if(search)p.group=!needle?gameGroup():regular.length?0:extra.length?1:0;
  p.list=[regular,extra][p.group];
  p.counts=[regular.length,extra.length];
  if(!p.el)p.cursor=Math.max(0,p.list.findIndex(x=>x.value===st.game));
  renderDrop()
 }
 function selectGame(g,group=0){
  const measured=!!(gameInfo[g].measuredOnly&&(st.kind==='mix'||!canCompare(g))||group===0&&gameInfo[g].reference&&gameInfo[g].measured);
  if(!measured&&gameInfo[g].reference&&!isReference()){
   // Isolate the fixed reference setup from both the live quote and the editable comparison.
   st.standardGame=st.game;
   st.referencePair={gpu:st.gpu.slice(),mix:['R9 9950X3D',st.mix[1]]}
  }
  st.game=g;st.measured=measured;st.sample=null;
  if(measured)st.kind='mix';
 }
 function showSamples(){
  closePick(false);
  const game=data.games[st.game], [cpu,gpu]=st.mix;
  const models=new Set(reviewed.samples(game,cpu||undefined).map(r=>r.cpu));
  const cards=new Set(reviewed.samples(game,undefined,gpu||undefined).map(r=>r.gpu));
  const rows=(inDelta()?reviewed.samples(game,cpu,gpu,heights[st.res]):reviewed.samples(game)).filter(r=>!r.review);
  const samples=rows.map(row=>{
   const resolution=res[heights.indexOf(row.height)];
   const name=row.cpu+' + '+row.gpu+' · '+resolution;
   const terms=gameKey(name+' '+row.height+'p '+row.settings+(row.generation?' '+row.generation+'x':''));
   const rank=(models.has(row.cpu)?0:4)+(cards.has(row.gpu)?0:2)+(row.height===heights[st.res]?0:1);
   return {value:row,name,terms,rank}
  }).sort((a,b)=>a.rank-b.rank);
  if(!samples.length)return;
  picker={games:true,samples,cursor:0,size:6};
  fillSamples();
  picker.el.focus({preventScroll:true})
 }
 function fillSamples(){
  const p=picker,words=(p.el?.value||'').split(/\s+/).map(gameKey).map(w=>w.replace(/^[ri][3579](?=\d{4})/,'')).filter(Boolean);
  p.list=p.samples.filter(r=>words.every(w=>r.terms.includes(w)));
  renderDrop()
 }
 function sampleLabel({name,value:r}){
  const settings=[r.settings,r.generation&&r.generation+'× 帧生成',r.limited&&r.notes].filter(Boolean).join(' · ');
  return '<span class="sampleName">'+esc(name)+'<small>'+esc(settings)+'</small></span><b>'+number(r.avg)+' FPS</b>'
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
    e.preventDefault();if(!picker||Math.abs(e.deltaY)<1)return;
    const now=performance.now();if(now-(picker.wheelTime||0)<90)return;
    picker.wheelTime=now;
    if(picker.games){
     const page=Math.floor(picker.cursor/picker.size)+Math.sign(e.deltaY);
     if(page>=0&&page*picker.size<picker.list.length){picker.cursor=page*picker.size;renderDrop()}
     return
    }
    const to=picker.cursor+Math.sign(e.deltaY);if(to>=0&&to<picker.list.length){picker.cursor=to;renderDrop()}
   },{passive:false})
  }
  pop.className='liveDrop '+(p.samples?'chooseSample':p.games?'chooseGame':p.market?'chooseProduct':p.i===2?'chooseFixedGpu':'chooseChip');
  // Replace only results while typing so the caret and Chinese IME stay intact.
  if(p.games&&!p.el){
   pop.innerHTML='<div class="gameSearch">'+I('q',30)+'<input type="text" role="combobox" aria-label="'+(p.samples?'搜索实测搭配':'搜索游戏')+'" aria-controls="liveList" aria-expanded="true" aria-autocomplete="list" placeholder="'+(p.samples?'搜实测搭配，如 14600KF 5070 2K':'搜游戏名或简称，如 三角洲、吃鸡、CS2')+'" autocomplete="off" spellcheck="false" maxlength="80">'+
    '<button type="button" data-act="talk:clear" aria-label="清空游戏搜索">'+I('close',27)+'</button></div><div class="gameResults"></div>';
   p.el=pop.querySelector('input')
  }
  if(p.games)pop.querySelector('.gameSearch button').hidden=!p.el.value;
  if(p.el){if(n)p.el.setAttribute('aria-activedescendant','pickLine'+p.cursor);else p.el.removeAttribute('aria-activedescendant')}
  const groups=p.games&&!p.samples&&[
   [0,'多分辨率 · '+p.counts[0]],
   !st.railPick&&st.kind!=='cpu'&&referenceGames.length&&[1,'9950X3D · 1080p 参考 · '+p.counts[1]]
  ].filter(Boolean);
  const filters=p.samples?'':p.games?(groups.length<2?'':tabs('gameGroup',groups,p.group,'gameGroup')):
   tabs('filter',p.filters.map((tag,i)=>[i,esc(tag)]),p.c28?[p.filter,p.filters.indexOf('C28')].filter(Boolean):p.filter,'pickFilters');
  const rows=p.list.slice(start,start+p.size).map(({name,value,note},j)=>{
   const i=start+j;
   return '<button type="button" id="pickLine'+i+'" role="option" tabindex="-1" data-act="talk:choose:'+i+'" aria-selected="'+(i===p.cursor)+'">'+
    (p.samples?sampleLabel({name,value}):p.games?gameLabel(value):'<span class="pickText'+(p.market&&name.length>29?' long':'')+'">'+esc(name)+'</span><b>'+esc(note)+'</b>')+'</button>'
  }).join('');
  const counter=p.samples?'整机实测 · '+n+' 条':p.games?'选择游戏 · '+n+' 款':(inDelta()?res[st.res]+' 实测 · ':'')+(p.market?cats[p.type]:slotLabel(p.i))+' · '+n+' 款';
  const pager=pages>1?'<div class="dropPager"><button data-act="talk:page:'+(page-1)+'" '+(page?'':'disabled')+'>上一页</button><span>'+(page+1)+' / '+pages+'</span><button data-act="talk:page:'+(page+1)+'" '+(page+1<pages?'':'disabled')+'>下一页</button></div>':'';
  const body=p.games?pop.querySelector('.gameResults'):pop;
  const none=p.samples?'没有符合条件的实测':p.games?'当前分类没有匹配的游戏':inDelta()?'当前条件下没有该型号实测':'没有匹配的型号';
  const empty=none+'<button data-act="talk:clear">清空筛选</button>';
  body.innerHTML=filters+'<div role="listbox" id="liveList" aria-label="'+counter+'">'+(rows||'<div class="noChoices">'+empty+'</div>')+'</div>'+
   '<div class="dropInfo"><span>'+counter+'</span>'+pager+'<button data-act="talk:closePick">收起</button></div>';
  broadcastView()
 }
 function chooseOption(idx){
  const p=picker;if(!p||!p.list[idx])return;
  const value=p.list[idx].value;
  if(p.i===2){
   st.partner[st.kind]=value;st.fixed[st.kind]=true;return update()
  }
  if(st.railPick&&p.games){
   const callback=st.railPick;
   exit();return callback(data.games[value])
  }
  if(p.samples){
   st.measured=true;
   st.sample={...value,source:'measured'};
   st.mix=[chipLabel(reviewed.findCpuModel(value.cpu,reviewed.cpuList)||value.cpu),
    chipLabel(reviewed.findGpuModel(value.gpu,reviewed.gpuList)||value.gpu)];
   st.res=heights.indexOf(value.height);
   st.touched.mix0=st.touched.mix1=true
  }
  else if(p.games){
   if(st.kind!=='mix'&&p.group===0&&!canCompare(value))return start('mix',data.games[value],st.res);
   selectGame(value,p.group)
  }
  else if(p.market){st.ledger=false;st.picks[p.type]=st.lastProduct[p.type]=value}
  else{
   const pair=names(),i=p.i;
   if(st.kind!=='mix'&&pair[1-i]===value&&pair[i]!==value){
    pair[1-i]=pair[i];if(!isReference())st.touched[st.kind+(1-i)]=st.touched[st.kind+i]
   }
   if(pair[i]!==value&&!isReference()){st.touched[st.kind+i]=true;st.sample=null}
   pair[i]=value;
  }
  update();if(p.market)requestMarket();
  if(st.kind==='cpu'&&!p.games)CpuReport.sync(st.cpu,cpuChanged)
 }
 function foot(note,caption=''){
  return `<footer class="tFoot"><strong${caption?' class="tPriceGap"':''}>${esc(caption||'小鱼装机')}</strong><span>${note}</span></footer>`
 }
 // Fixed-CPU samples have no cover in the archive. Use genre art, never a different game's cover.
 function theme(g){
  const title=gameInfo[g].zh
  if(/竞速|赛车|房车|尘埃|F1\b/.test(title))return 'circuit'
  if(/星|太空|飞行|深空|空间|家园|银河|装甲核心|木卫|质量效应/.test(title))return 'orbit'
  if(/战地|危机|使命|地铁|寂静|消逝|看门狗|城市|GTA|蜘蛛侠|黑道|严阵|控制/.test(title))return 'city'
  return 'ridge'
 }
 function art(g){
  const cover=g<6?'game'+g+'.webp':gameInfo[g].cover
  if(!cover)return '<div class="tArt gameScene '+theme(g)+'" aria-hidden="true"></div>'
  const portrait=cover.includes('fallback-cover')
  return '<div aria-hidden="true" class="tArt'+(portrait?' portrait':'')+'" style="background-image:url(&quot;'+esc(cover)+'&quot;)"></div>'
 }
 function gameIcon(zh){
  const g=data.games.indexOf(zh);
  if(zh==='三角洲行动')return '<img alt="" src="/images/games/icons/'+encodeURIComponent(zh)+'.png">';
  if(g<0||gameInfo[g].measuredOnly){
   const mark={'极限竞速：地平线 6':'FH6','永劫无间':'永劫','绝区零':'ZZZ','生化危机：安魂曲':'RE9'}[zh]||zh.slice(0,2);
   return '<i class="tGameMark" aria-hidden="true">'+esc(mark)+'</i>'
  }
  // Only the original games have fixed numeric IDs. Match additions by their unique title.
  if(zh==='2077 · 光追超速')return gameIcon('赛博朋克 2077');
  const icon=g<6?'data:image/webp;base64,'+db.icons[g]:
   g<legacy.length?'games/'+g+'.png':'games/'+encodeURIComponent(zh)+'.webp'
  return '<img alt="" src="'+icon+'">'
 }
 function gameLabel(g){
  const zh=data.games[g];
  return gameIcon(zh)+'<span>'+esc(zh)+'</span>'
 }
 // Only compare measurements from the same test series and settings.
 const estimate=reviewed?.estimate||reviewed?.lookup;
 function mixReading(g){
  if(g===st.game&&st.sample)return st.sample;
  const [cpu,gpu]=names();
  if(!cpu||!gpu)return null;
  if(isReference())return estimate?.(cpu,gpu,data.games[g],1080);
  const row=reviewed?.lookup(cpu,gpu,data.games[g],heights[st.res]);
  if(row?.source!=='measured'&&((g===st.game&&st.measured)||reviewed?.reportedRange?.(cpu,gpu,data.games[g],heights[st.res])))return null;
  return row
 }
 function pairResult(g){
  const k=st.kind,partner=st.fixed[k]?st.partner[k]:'';
  const rig=model=>k==='cpu'?[model,partner]:[partner,model];
  return reviewed.compareBuilds(rig(st[k][0]),rig(st[k][1]),data.games[g],heights[st.res])
 }
 function calculate(g,low=false){
  if(st.kind==='mix')return mixReading(g)?.[low?'low':'avg']??null;
  if(gameInfo[g].reference){
   const read=gpu=>estimate?.('R9 9950X3D',gpu,data.games[g],1080)?.[low?'low':'avg']??null;
   return names().map(read)
  }
  return pairResult(g).rows.map(r=>r?.[low?'low':'avg']??null)
 }
 const pct=(a,b)=>!a||!b||a===b?'':(b>a?'+':'−')+N(Math.round(Math.abs(b-a)*1000/a)/10)+'%';
 const num=(v,cl='')=>`<strong class="tNumber ${cl}">${number(v)}<small>FPS</small></strong>`;
 function valueCell(n,color,scale){
  return '<span class="tVal '+color+'"><b>'+number(n)+'</b><i style="--w:'+(n&&scale?Math.round(n*100/scale):0)+'%"></i></span>'
 }
 function gpuLabels(pair){
  const labels=pair.map(n=>n.replace(/^RTX /,'').replace(' GDDR6X',' G6X').replace(/ (\d+)GB$/,' $1G'));
  return labels.map((n,i)=>labels[0]===labels[1]||n.length>15?(i?'显卡 B':'显卡 A'):n)
 }
 function gpuReport(pair,vs,rows,low){
  const {names:labels,lead,compared,summaryItem}=CpuReport.comparison(gpuLabels(pair));
  const ids=pair.map(name=>hardware.gpu.indexOf(name));
  const boards=(reviewed?.gpuBoards||[]).map(({name,scores,references})=>({
   name,values:ids.map((i,j)=>i>=0?scores[i]??null:references?.[pair[j]]?.score??null)
  }));
  function line(label,values,game){
   const [a,b]=values,scale=a&&b?Math.max(a,b):0,result=CpuReport.match(a,b);
   const gap=game==null?lead(result):compared(result,r=>'多 '+number(r.d)+' 帧');
   const start=game==null?'<div class="tLine gpuBench">':'<button type="button" class="tLine gpuGame" data-act="talk:game:'+game+'">';
   return start+'<span class="tName">'+label+'</span>'+valueCell(a,'tA',scale)+valueCell(b,'tB',scale)+
    '<span class="tGap">'+gap+'</span>'+(game==null?'</div>':'</button>')
  }
  const table='<div class="tGrid gpuGrid duoReport"><div class="tLine tLabels"><span>对比项目</span>'+
    '<span class="tA">'+labels[0]+'</span><span class="tB">'+labels[1]+'</span><span>差距对比</span></div>'+
   boards.map(({name,values},i)=>line(esc(name)+(i?'':'<small>3DMark</small>'),values)).join('')+
   rows.map(i=>{
    const pair=!gameInfo[i].reference&&pairResult(i);
    const badge=pair?.measured?(data.games[i]==='赛博朋克 2077'&&pair.settings.includes('Ultra')?'超级实测':pair.settings.includes('靶场')?'靶场实测':'实测'):
      gameInfo[i].preset?.includes('光追')?'光追预估':'预估';
    return line(gameLabel(i)+'<small>'+badge+'</small>',calculate(i,low),i)
   }).join('')+'</div>';
  const ts=boards.find(b=>b.name==='Time Spy');
  const other=calculate(st.game,!low);
  const avg=CpuReport.match(...(low?other:vs)),low1=CpuReport.match(...(low?vs:other));
  return table+'</main><footer class="viewerSummary duoSummary gpuSummary" aria-live="polite">'+
   summaryItem(avg,'平均帧')+summaryItem(low1,'1% 低帧')+summaryItem(CpuReport.match(...(ts?.values||[])),'Time Spy')+'</footer>'
 }
 function sampleLine(){
  const k=st.kind,g=st.game,mix=k==='mix',gpu=k==='gpu',low=!mix&&st.metric==='low',metric=low?'1% 低帧':'平均帧';
  const [a,b]=names(),opp=k==='cpu'?'gpu':'cpu',fixed=st.fixed[k]?st.partner[k]:'';
  const reading=mix?mixReading(g):null,measured=reading?.source==='measured';
  const vs=mix?null:calculate(g,low),missing=mix?!reading:vs.includes(null);
  const reference=isReference(),hasSamples=mix&&gameInfo[g].measured;
  // Fill the extra rows in picker order, keeping data for this setup first.
  const candidates=reference?referenceGames:regularGames(),limit=gpu?4:7;
  const rows=[],missingRows=[],readings=new Map();
  if(mix||gpu)for(const {value:i} of candidates){
   if(i===g||data.games[i]==='2077 · 光追超速')continue;
   if(mix)readings.set(i,mixReading(i));
   if(mix?readings.get(i)?.avg:calculate(i,low).every(Boolean))rows.push(i);
   else if(missingRows.length<limit)missingRows.push(i);
   if(rows.length===limit)break;
  }
  rows.push(...missingRows.slice(0,limit-rows.length));
  const example=names().some((n,i)=>n!==st.from[slotType(i)]&&!st.touched[k+i]&&st.trial[slotType(i)]!==n);
  const pair=!mix&&!reference&&pairResult(g);
  const strict=gameInfo[g].measuredOnly||data.games[g]==='赛博朋克 2077';
  const interval=mix&&!reference&&a&&b&&reviewed?.reportedRange?.(a,b,data.games[g],heights[st.res]);
  const rangeOnly=interval&&!reading;
  const held=inDelta()&&a&&b&&!reading&&!interval&&reviewed.samples(data.games[g],a,b,heights[st.res]).find(r=>r.review);
  const label=rangeOnly?'实测区间':reading?.clip?'片段实测':pair?.measured?'同条件实测':!mix&&strict&&missing?(fixed?'暂无同条件实测':'请固定'+cats[opp]):mix&&strict&&missing?'暂无同配置数据':k==='cpu'?(fixed?'搭配预估':'单件预估'):measured?(reading.limited?'同系列实测参考':reading.settings.includes('靶场')?'靶场实测':'整机实测'):st.measured?'仅实测':reference?'9950X3D 参考':mix?'搭配预估':fixed?'搭配预估':example?'示例对比':'单件参考';
  const detail=held?held.sourceLabel+' · '+held.review:rangeOnly?interval.sourceLabel+' · '+interval.notes:mix&&strict&&missing?'当前搭配缺少对应实测':measured?[reading.sourceLabel,reading.notes].filter(Boolean).join(' · '):
   inDelta()?'— 表示这套配置在当前分辨率暂无实测':
   st.measured?'可查看其他实测搭配，原单保持不变':
   reference?(missing?'— 表示该显卡未收录，点显卡可换型号':'HowManyFPS 预估 · '+gameInfo[g].preset):
   missing?'暂无对应条件的预估':mix?'HowManyFPS · 当前搭配预估':a===b?'同款芯片 · 未区分品牌散热及超频':fixed?(example?'示例对比 · ':'')+'固定 '+fixed:metric+' · 单件参考';
  const note=measured||st.measured||strict&&missing?detail:detail+(reference||mix||fixed?' · 非整机实测':' · 游戏库估算');
  const delta=mix?'':CpuReport.heroDelta(gpu?gpuLabels([a,b]):st.cpu,vs);
  const scale=mix?Math.max(...rows.map(i=>readings.get(i)?.avg||0)):0;
  const settings=rangeOnly?interval.settings:measured?[reading.settings,reading.generation&&reading.generation+'× 帧生成'].filter(Boolean).join(' · '):
   reference?'另有其他配置的整机实测':missing?'试试已有测试记录的配置':'此处为预估，另有整机实测';
  const switchPreset=inDelta()&&measured&&reviewed.samples(data.games[g],a,b,heights[st.res]).filter(r=>!r.review).length>1;
  const sampleTools=inDelta()?(measured||rangeOnly?'<div class="perfOptions sampleTools"><span>'+esc(settings)+'</span>'+
   (switchPreset?'<button type="button" data-act="talk:sampleList" aria-haspopup="listbox">切换画质'+arrow+'</button>':'')+'</div>':''):
   hasSamples?'<div class="perfOptions sampleTools"><span>'+esc(settings)+'</span><button type="button" data-act="talk:sampleList" aria-haspopup="listbox">选实测搭配'+arrow+'</button></div>':'';
  const metrics=tabs('metric',[['avg','平均帧'],['low','1% 低帧']],st.metric,'metricTabs');
  const pairing=mix?'':reference?'<span>固定 CPU · R9 9950X3D</span>':
   '<div class="cpuLink"><button type="button" data-act="talk:fixed" class="pairCap" aria-label="搭配'+cats[opp]+'预估" aria-pressed="'+!!fixed+'"><i>'+(fixed?I('ok',22):'')+'</i>搭配'+cats[opp]+'</button>'+field(2)+'</div>';
  const controls=mix?sampleTools:'<div class="perfOptions">'+pairing+metrics+'</div>';
  const hasVariants=missing&&mix&&a&&b&&reviewed.samples(data.games[g],a,b,heights[st.res]).some(r=>!r.review);
  const missingText=held?'暂无可用均帧 · 样本待核':rangeOnly?'实测区间　'+interval.range+' FPS':inDelta()&&a&&b?'—　暂无 '+res[st.res]+' 实测':!a||!b?'请选择'+(!a&&!b?' CPU 和显卡':!a?' CPU':'显卡'):hasVariants?'点「选实测搭配」选择场景或帧生成档位':
   st.measured||strict?'暂无这套配置的同条件实测':mix&&reviewed?.pendingReview?.(data.games[g],b,heights[st.res])?'该分辨率预估异常，待核实':'暂无这套配置的同条件预估';
  const mainGame='<button type="button" class="gamePick" data-act="talk:gameList" aria-haspopup="listbox" aria-expanded="false" aria-label="选择游戏，当前'+esc(data.games[g])+'">'+gameLabel(g)+arrow+'</button>';
  const resolution=reference?'<button class="backToStandard" data-act="talk:game:'+st.standardGame+'">返回多分辨率</button>':tabs('res',res.map((s,i)=>[i,s]),st.res,'resTabs');
  const first=reference&&mix?'<div class="fixedCPU"><b class="tIndex">CPU</b>R9 9950X3D · 固定</div>':field(0);
  const versus=mix?'<span>＋</span>':'<button type="button" class="cpuSwap" data-act="talk:'+k+'Swap" title="交换 A 和 B" aria-label="交换 A 和 B">VS</button>';
  const cpu=k==='cpu';
  const preset=pair?.measured?pair.settings.split(' / ').slice(0,2).join(' / '):!rangeOnly&&!measured&&!st.measured&&gameInfo[g].preset;
  const refCard=gpu&&[a,b].find(model=>boardRefs[model]);
  const gameControls=refCard?'<small>'+esc(refCard)+' 跑分参考 '+esc(boardRefs[refCard].variant)+' · 暂无帧率</small>':
   '<small>'+label+(preset?' · '+esc(preset.split(' (')[0]):'')+' · '+['1080p','1440p','2160p'][reference?0:st.res]+'</small>';
  const top='<header class="tHead'+(gpu?' gpuHead':'')+'"><img src="logo.svg" alt="DIYXX"><span>'+(cpu?'CPU 综合对比':mix?'游戏表现':title(k))+'</span>'+resolution+'</header>'+
   '<main class="tPerf '+(mix?'isMix':'')+'"><section class="vHero'+(mix?'':' duoHero')+'">'+art(g)+
    '<div class="gameHead">'+mainGame+gameControls+'</div>'+
    '<div class="vPair">'+first+versus+field(1)+'</div>'+
    (mix?'<div class="mixStats">'+(missing?'<span>'+missingText+'</span>':
      '<span>'+(reading.clip?'片段':measured?'实测':'预估')+'平均帧</span>'+num(reading.avg)+'<i></i><span>1% 低帧</span>'+(reading.low==null?'<span>未记录</span>':num(reading.low,'tMint')))+'</div>':
    '<div class="vScores">'+num(vs[0])+delta+num(vs[1],'tMint')+'</div>')+
   '</section>'+controls;
  if(cpu){
   const orderCpu=item('cpu');
   const orderPrice=orderCpu&&!orderCpu.unavailable&&!t.own?.includes('cpu')?
    {model:initial('cpu',orderCpu),price:typeof unit==='function'?unit('cpu'):orderCpu.p}:null;
   const report=CpuReport.overview(st.cpu,st.edition,vs,metric,orderPrice,!!pair?.measured);
   return top+(st.cpuHelp?CpuReport.help:report.table)+'</main>'+report.summary
  }
  if(gpu)return top+gpuReport([a,b],vs,rows,low);
  return top+'<div class="tGrid"><div class="tLine tLabels"><span>其他游戏</span><span>平均帧</span><span>1% 低帧</span></div>'+
    rows.map(i=>{
     const row=readings.get(i);
     const tag=!row?'':row.source==='measured'?'<small class="sampleBadge">'+(row.clip?'片段实测':row.limited?'同系列':row.settings.includes('靶场')?'靶场实测':'实测')+'</small>':'<small class="estimateBadge">'+(gameInfo[i].preset?.includes('光追')?'光追预估':'预估')+'</small>';
     return '<button type="button" class="tLine" data-act="talk:game:'+i+'"><span class="tName">'+gameLabel(i)+tag+'</span>'+
      valueCell(row?.avg,'tA',scale)+valueCell(row?.low,'tB',scale)+'</button>'
    }).join('')+'</div></main>'+foot(esc(interval&&measured?note+' · 另测 '+interval.settings+' '+interval.range+' FPS（iHAVECPU 区间）':note))
 }
 function series(c,id){return loaded.get(c+':'+id)?.points||records[c][id].points}
 function fetchStatus(c,id){
  const key=c+':'+id;
  return (pending.has(key)?'更新中':failed.has(key)?'已存报价':loaded.has(key)?'已更新':'报价快照')+' · '+series(c,id).at(-1)[0]
 }
 function requestMarket(force=false){
  if(st.overview)return Promise.all(markets.map(c=>requestSeries(c,'avg',force)));
  return requestSeries(st.category,marketID(),force)
 }
 async function requestSeries(c,id,force){
  const key=c+':'+id;
  if(pending.has(key)||(!force&&Date.now()-(loaded.get(key)?.ts||0)<300000))return;
  const visible=()=>isMarket()&&(st.overview?id==='avg':st.category===c&&marketID()===id);
  const status=()=>{if(visible()){
   if(st.overview){refreshBoard();return}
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
 function priceText(p){
  return '¥'+Number(p.toFixed(2)).toLocaleString('zh-CN',{maximumFractionDigits:2})
 }
 function moves(points){
  const list=[];
  for(let i=1;i<points.length;i++){
   const [date,v]=points[i],from=points[i-1][1],diff=+(v-from).toFixed(2);
   if(diff)list.push({i,date,from,v,diff})
  }
  return list
 }
 function changeText(d){
  return d?(d>0?'涨 ':'降 ')+priceText(Math.abs(d)):'持平'
 }
 function marketHead(){
  return '<header class="tHead mHead"><img src="logo.svg" alt="DIYXX"><span>硬件行情</span>'+
   tabs('cat',[['all','总览'],...markets.map(z=>[z,cats[z]])],st.overview?'all':st.category,'marketTabs')+'</header>'
 }
 function marketOverview(){
  ramPlot=null;
  const rows=markets.map(c=>{
   const points=daily(c,'avg'),n=points.length-1,a=points[0][1],b=points[n][1];
   const lo=Math.min(...points.map(r=>r[1])),hi=Math.max(...points.map(r=>r[1]));
   const path=points.map(([,v],i)=>(i?'L':'M')+(4+218*i/(n||1)).toFixed(1)+' '+(hi===lo?33:60-54*(v-lo)/(hi-lo)).toFixed(1)).join('');
   const status=pending.has(c+':avg')?'更新中':failed.has(c+':avg')?'已存报价':loaded.has(c+':avg')?'已更新':'快照';
   return `<button type="button" class="mkRow" data-act="talk:sector:${c}">
     <strong>${cats[c]}</strong><div><b>${priceText(b)}</b><small>${status} · ${mmdd(points[n][0])}</small></div>
     <svg aria-hidden="true" viewBox="0 0 226 66"><path d="${path}" stroke="currentColor" fill="none" stroke-width="4" stroke-linejoin="round"/></svg>
     <div class="${b>a?'mkUp':b<a?'mkDown':''}"><b>${!n?'样本不足':pct(a,b)||'持平'}</b><small>${n?'近 '+n+' 天 · '+changeText(+(b-a).toFixed(2)):'仅一个报价日'}</small></div><span>›</span></button>`
  });
  return marketHead()+`<main class="tMarket mkOverview">
  <div class="mkCaption"><b>四类硬件在售均价</b><span>点击分类看走势</span></div>
  ${tabs('days',days.map((d,i)=>[d,periods[i]]),st.days,'daysTabs')}
  <div class="mkRows">${rows.join('')}</div></main>
  <footer class="tFoot marketFoot"><button data-act="talk:reload">刷新行情</button><span>本站报价 · 新品上架和旧款下架会影响均价</span></footer>`
 }
 function mkLedger(list,avg){
  const last=Math.max(0,Math.ceil(list.length/5)-1),page=Math.min(last,Math.max(0,st.movePage||0));
  const rows=list.slice().reverse().slice(page*5,page*5+5).map(m=>
   `<button type="button" data-act="talk:locate:${m.i}"><span>${mmdd(m.date)}</span><span>${priceText(m.from)} → ${priceText(m.v)}</span><b class="${m.diff>0?'mkUp':'mkDown'}">${changeText(m.diff)}</b></button>`);
  return `<div class="mkLedger"><div><strong>${avg?'均价变动':'调价明细'} · ${list.length} 次（按日）</strong>
    ${page?`<button data-act="talk:ledger:${page-1}">上一页</button>`:''}
    <span>${page+1} / ${last+1}</span>${page<last?`<button data-act="talk:ledger:${page+1}">下一页</button>`:''}
    <button data-act="talk:chart">看曲线</button></div>${rows.join('')}</div>`
 }
 function mkChart(points,list){
  const vals=points.map(p=>p[1]),lo=Math.min(...vals),hi=Math.max(...vals),last=vals.length-1;
  const x=i=>Math.round(110+803*i/(last||1)),y=n=>lo===hi?158:Math.round(256-(n-lo)/(hi-lo)*188);
  const coords=points.map(([date,v],i)=>({x:x(i),y:y(v),date,v,i}));
  ramPlot=coords;
  let prev=null;
  for(const p of coords){
   if(p.i&&p.v!==coords[p.i-1].v)prev={from:coords[p.i-1].v,date:p.date,diff:+(p.v-coords[p.i-1].v).toFixed(2)};
   p.change=prev
  }
  let line='M110 '+coords[0].y;
  for(let i=1;i<=last;i++){
   const a=coords[i-1],b=coords[i],s=+((b.x-a.x)/3).toFixed(2);
   line+=a.y===b.y?'H'+b.x:`C${a.x+s} ${a.y} ${b.x-s} ${b.y} ${b.x} ${b.y}`
  }
  const grid=(lo===hi?[lo]:[lo,(lo+hi)/2,hi]).map(v=>`<path d="M110 ${y(v)}H913" stroke="#d9dcec" stroke-width="2" stroke-dasharray="7 7"/><text x="97" y="${y(v)+8}" text-anchor="end">${number(Math.round(v))}</text>`).join('');
  const dates=[...new Set([0,Math.round(last/3),Math.round(last*2/3),last])].map(i=>`<text x="${x(i)}" y="321" text-anchor="middle">${mmdd(points[i][0])}</text>`).join('');
  const keys=[0,...list.map(m=>m.i)];
  if(keys.at(-1)!==last&&last)keys.push(last);
  const boxes=[],labels=[];
  // Prioritize the endpoints and turning points, and stagger close labels.
  const turns=new Set(list.filter((m,i)=>m.diff*list[i+1]?.diff<0).map(m=>m.i));
  const priority=i=>i===last||i===0?0:turns.has(i)?1:2;
  for(const i of [...keys].sort((a,b)=>priority(a)-priority(b)||b-a)){
   const p=coords[i],t=priceText(p.v),w=t.length*14+14,cx=Math.max(112+w/2,Math.min(968-w/2,p.x));

   for(const dy of [-27,34,-60,67,-93,100,-126,133]){
    const cy=p.y+dy;
    if(cy<17||cy>278||boxes.some(q=>Math.abs(q.x-cx)<(q.w+w)/2+4&&Math.abs(q.y-cy)<32))continue;
    if(coords.some(q=>Math.abs(q.x-cx)<w/2+3&&Math.abs(q.y-cy)<21))continue;
    boxes.push({x:cx,y:cy,w});
    labels.push(`<g class="mkLabel" data-quote-index="${i}" style="--at:${(2.9*i/(last||1)).toFixed(3)}s"><path d="M${p.x} ${p.y}L${cx} ${cy}" stroke="#9b94d5" stroke-width="1.5"/><text x="${cx}" y="${cy+8}" text-anchor="middle">${t}</text></g>`);
    break
   }
  }
  const dots=keys.map(i=>`<circle cx="${x(i)}" cy="${coords[i].y}" r="${i===last?9:5}" fill="#5242dd" stroke="white" stroke-width="2"/>`).join('');
  // The cursor shows the last recorded quote until the next daily quote is reached.
  let runner='';
  if(last){
   const prices=[0,...list.map(m=>m.i)];
   runner=`<g class="mkRun"><g>${prices.map((i,k)=>{
    const p=coords[i],after=prices[k+1]??last+1;
    return `<g style="--at:${(2.9*i/last).toFixed(4)}s;--span:${(2.9*(after-i)/last).toFixed(4)}s"><rect x="-78" y="-55" width="156" height="42" rx="11" fill="#332294"/><text x="0" y="-26" fill="white" text-anchor="middle">${priceText(p.v)}</text></g>`
   }).join('')}</g><circle r="9" fill="#5844e9" stroke="white" stroke-width="3"/></g>`
  }
  let frames='';
  coords.forEach((p,i)=>{
   const q=coords[i+1];
   if(i&&q&&coords[i-1].y===p.y&&q.y===p.y)return;
   const count=q&&p.y!==q.y?Math.min(6,Math.ceil((q.x-p.x)/2)):1;
   for(let k=0;k<count;k++){
    const f=k/count,py=p.y+((q||p).y-p.y)*f*f*(3-2*f);
    frames+=(((i+f)*100/(last||1)).toFixed(5))+'%{transform:translate('+(p.x+((q||p).x-p.x)*f).toFixed(1)+'px,'+py.toFixed(1)+'px)}'
   }
  });
  return `<svg class="tPlot mkPlot${last?' mkPlay':''}" viewBox="0 0 972 340" aria-label="报价走势，从 ${priceText(vals[0])} 到 ${priceText(vals[last])}" role="img">
   <defs><linearGradient id="talkFill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#6752ff" stop-opacity=".21"/><stop offset="1" stop-color="#725fff" stop-opacity=".02"/></linearGradient><clipPath id="mkWindow"><rect class="mkReveal" x="0" y="0" width="970" height="300"/></clipPath></defs>
   <style>@keyframes mkTravel{${frames}}</style>${grid}${dates}
   <g clip-path="url(#mkWindow)"><path d="${line}V289H110Z" fill="url(#talkFill)"/><path d="${line}" fill="none" stroke="#5947eb" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>${dots}</g>
   ${labels.join('')}${runner}
   <g class="tCross" visibility="hidden"><path stroke="#3824cf" stroke-width="2" stroke-dasharray="5 5" d="M0 12 V290"/><circle r="10" fill="#5140e7" stroke="white" stroke-width="4"/><g><rect x="-199" y="0" width="398" height="80" rx="13" fill="#201855"/><text y="32" text-anchor="middle" fill="white"></text><text y="65" text-anchor="middle" fill="#e0dbff"></text></g></g></svg>`
 }
 function pointAt(e){
  const svg=e.target.closest('.tPlot');if(!svg){mark(-1);return}
  const label=e.target.closest('[data-quote-index]');
  if(label){mark(Number(label.dataset.quoteIndex));return}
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
   const plot=g.closest('svg');
   plot.classList.remove('mkPlay');
   plot.querySelector('.mkRun')?.remove();
   plot.querySelector('style')?.remove();
   g.querySelector('g').setAttribute('transform','translate('+Math.min(766-x,Math.max(205-x,0))+' '+(y>130?y-104:y+18)+')');
   const [top,bottom]=g.querySelectorAll('text'),m=ramPlot[i].change;
   top.textContent=mmdd(date)+'  '+priceText(v);
   bottom.textContent=m?(date===m.date?'当日':mmdd(m.date))+'  '+priceText(m.from)+' → '+priceText(v)+'  '+changeText(m.diff):i?'期初以来持平':'期初报价'
   bottom.style.fontSize=bottom.textContent.length>26?'19px':'24px'
  }
  if(!ramTimer)ramTimer=setTimeout(()=>{ramTimer=null;broadcastView()},55);
  if(i<0&&st.marketDirty&&!picker)refreshBoard()
 }
 function market(){
  st.marketDirty=false;
  if(st.overview)return marketOverview();
  const c=st.category,id=marketID(),avg=id==='avg',p=byID[id],points=daily(c,id),last=points.length-1,
    [start,a]=points[0],[end,b]=points[last],vals=points.map(r=>r[1]),delta=+(b-a).toFixed(2);
  const changes=moves(points),recent=changes.at(-1);
  const down=changes.filter(m=>m.diff<0).length,up=changes.length-down;
  const show=st.ledger&&changes.length;
  if(show)ramPlot=null;
  const unusual=points.some((v,i)=>i&&Math.abs(v[1]/points[i-1][1]-1)>.25);
  const status=!last?'仅一天':last<st.days?'近 '+last+' 天':({180:'近半年',365:'近一年'})[st.days]||'近 '+st.days+' 天';
  const big=delta===0?'持平':(delta>0?'涨 ':'降 ')+priceText(Math.abs(delta));
  const variation=delta===0?'':pct(a,b);
  const inquiry=!avg&&/询价|电询/.test(p.n);
  const note=inquiry?'询价 · 请确认报价':unusual?'波动超 25% · 请核价':!last?'仅一个报价日':!recent?'区间内报价未变':avg?'在售均价 · 随上下架变化':'按日统计 · 涨 '+up+' 次 · 降 '+down+' 次';
  const hoverNote=changes.slice(-6).reverse().map(m=>mmdd(m.date)+'  '+priceText(m.from)+' → '+priceText(m.v)+'  '+changeText(m.diff)).join('&#10;');
  const detail=recent?'<button class="mkMore" title="'+(show?'返回曲线':hoverNote)+'" type="button" data-act="talk:'+(show?'chart':'ledger:0')+'">'+(show?'返回曲线':(avg?'变动 ':'调价 ')+changes.length+' 次  ›')+'</button>':'';
  return marketHead()+
   '<main class="tMarket"><div class="marketTools">'+field(0)+
    '<button class="avgBtn" type="button" data-act="talk:avg" aria-pressed="'+avg+'">'+(avg?'查看单品':'在售均价')+'</button></div>'+
    '<section class="tProduct"><div class="tMarketNumbers">'+
    '<div><span>'+(avg?'在售均价':inquiry?'参考单价':'最新单价')+'</span><b>'+priceText(b)+'</b></div>'+
    '<div><span>'+status+' · '+(variation||'无涨跌')+'</span><b class="'+(delta>0?'up':delta<0?'down':'')+'">'+big+'</b></div>'+
    '<div><span>期初价格</span><b>'+priceText(a)+'</b></div></div></section>'+
    tabs('days',days.map((d,i)=>[d,periods[i]]),st.days,'daysTabs')+
    '<div class="tRange"><b>'+mmdd(start)+' — '+mmdd(end)+'</b><span>最低 <b>'+priceText(Math.min(...vals))+'</b></span><span>最高 <b>'+priceText(Math.max(...vals))+'</b></span></div>'+
     (show?mkLedger(changes,avg):mkChart(points,changes))+'</main><footer class="tFoot marketFoot"><button title="刷新报价" aria-label="刷新报价" data-act="talk:reload">'+I('time',24)+'<strong class="quoteStatus">'+fetchStatus(c,id)+'</strong></button><span>'+esc(note)+'</span>'+detail+'</footer>'
 }
 function screen(){return isMarket()?market():sampleLine()}
 return {init,choices,shortcuts,act,sidebar,screen,reset,key,fitModels,gameIcon,openGame,pickGame}
})();
