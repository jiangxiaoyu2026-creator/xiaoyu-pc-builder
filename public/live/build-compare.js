'use strict';
// The picker lives entirely on the host desk. Only render a complete pair to #board.
const BuildCompare=(()=>{
 const letters=['A','B'],sources=['本机已存','配置广场','配单历史']
 const scenes=['主玩 3A','主玩电竞','整机对比']
 const games=[
   ['黑神话：悟空','赛博朋克 2077','荒野大镖客：救赎 2','怪物猎人：荒野','战神','艾尔登法环','博德之门 3','霍格沃茨之遗','战神：诸神黄昏','最后生还者 第一部','最后生还者 第二部','杀手 3','巫师 3：狂猎','无主之地 4','使命召唤：黑色行动 6','战地风云 6','侠盗猎车手 5'],
   ['三角洲行动','无畏契约','反恐精英 2','绝地求生','英雄联盟','Apex 英雄','守望先锋 2','永劫无间','刀塔 2','彩虹六号：围攻','堡垒之夜','火箭联盟']
 ]
 const detailKeys=['mainboard','ram','disk','cooling','power','case','fan','accessory','monitor','keyboard','mouse','note']
 const extraLabels={keyboard:'键盘',mouse:'鼠标',note:'加项'}
 const root=()=>$('#shelfDesk')
 const button=(cmd,text,cl='sub',icon='')=>B('desk:ab'+cmd,text,icon,cl)
 const tabs=(items,cmd,active)=>'<div class="abTabs">'+items.map((s,i)=>button(cmd+':'+i,s,i===active?'on':'')).join('')+'</div>'
 let pair,slot,source,rows,saved,status,options,index,scene,resolution,reveal,page,pages,local
 const price=x=>x.price?money(x.price):'待核价'
 const partKey=p=>p.note?'note':p.c
 const safeName=p=>p&&!Plaza6.sensitiveNote(full(p))?full(p):''
 function model(p){
   if(!p)return '未选'
   if(p.missing||!safeName(p))return '待核对'
   const lib=window.ReviewedFPS
   if(p.c==='cpu')return (lib?.findCpuModel(p.n,lib.cpuList)||p.n).replace(/^(?:Intel |AMD )?(?:Ryzen [3579] |Core i[3579]-)/i,'')
   const gpu=fpsGpu(p.id&&byID[p.id]||p)
   // The FPS index can omit VRAM for single-capacity cards. Keep the retail spec on air.
   const name=(lib?.findGpuModel(gpu,lib.gpuList)||gpu).replace(/^(?:NVIDIA |AMD )?(?:GeForce |Radeon )?/i,'').replace(/ (\d+)\s*GB\b/i,' $1G')
   const capacity=/(?:^|[^0-9])0?([1-9]\d?)\s*G(?:B|D|\b|[^A-Z])/i
   const size=gpu.match(capacity)?.[1]
   return size&&!capacity.test(name)?name+' '+size+'G':name
 }
 const part=(x,k)=>x.parts.find(p=>partKey(p)===k)
 const summaries=new WeakMap()
 function summary(x){
   if(!summaries.has(x))summaries.set(x,['cpu','gpu'].map(k=>part(x,k)).filter(Boolean).map(model).join(' + ')||x.title)
   return summaries.get(x)
 }
 // Local history is optional. Do not copy the customer's identity, budget or notes to the cast.
 function history(){
   return state.orders.map((a,i)=>{
     const parts=keys.filter(k=>item(k,a)).map(k=>{
       const p=item(k,a)
       return {c:k,b:p.b,n:p.n,id:a.items[k],qty:qty(k,a),own:a.own.includes(k),quotedPrice:unit(k,a)}
     })
     if(noteCost(a))parts.push({c:'accessory',note:true,n:'定制加项',p:noteCost(a),qty:1})
     return {id:'local-'+i,title:a.title,parts,price:a.requote?0:pay(a),taxIncluded:quoteTaxIncluded(a),
       current:i===state.idx,local:true,tags:[],res:a.res,partial:statuses(a).count>0}
   }).filter(x=>x.parts.length).reverse().sort((a,b)=>Number(b.current)-Number(a.current))
 }
 function reset(){pair=rows=options=saved=local=null}
 function start(first){
   pair=[first||null,null];slot=first?1:0;source=null;local=null
   scene=0;resolution=t.res;page=0;reveal=false
   rows=[];saved=new Set();status=''
 }
 function update(list,ids,loading,offline,stale){
   rows=list;saved=ids
   status=loading?'同步中…':offline?Plaza6.asOf+' 旧快照':stale?'同步不全':'广场最新'
   if(source==null){source=ids.size?0:1;picker()}
   else if(slot>=0)results(true)
 }
 function panel(){
   root().scrollTop=0
   return '<div class="title"><strong>配置单对比</strong>'+B('desk:back','返回配单 <kbd>Esc</kbd>','','returnBtn')+'</div>'+
    '<div class="abPicks">'+pair.map((x,i)=>button('Pick:'+i,'<b>'+letters[i]+'</b><span><strong>'+
      (x?esc(summary(x)):'选择方案 '+letters[i])+'</strong><small>'+(x?esc(x.title)+' · '+price(x):i===slot?'从下方选择':'待选择')+
      '</small></span>'+I(x?'edit':'new',17),'abPick ab'+i+(slot===i?' choosing':''))).join('')+'</div>'
 }
 function picker(){
   index=0;options=[]
   if(source===2&&!local)local=history()
   root().innerHTML=panel()+tabs(sources,'Source',source)+
     '<div class="finderBox">'+I('q')+'<input id="abQuery" aria-label="搜索对比配置单" placeholder="搜标题、型号、金额或单号" maxlength="64" autocomplete="off"></div>'+
     '<div class="between abCount"></div><div class="abList"></div>'+
     '<div class="abHint">'+(pair.every(Boolean)?button('Cancel','取消换单'):'↑ ↓ 选择，回车确认')+'<span>选齐两单后上屏</span></div>'
   const input=$('#abQuery')
   input.addEventListener('input',e=>{if(!e.isComposing)results()})
   input.addEventListener('compositionend',()=>results())
   results();input.focus({preventScroll:true})
 }
 function results(keep=false){
   const previous=keep&&options[index],container=$('.abList')
   const lost=keep&&index===-1
   const data=source===2?local:source===0?rows.filter(x=>saved.has(x.id)):rows
   const available=Plaza6.search(data,$('#abQuery').value.replace(/^#/,'')).slice()
   if(source!==2)available.sort((a,b)=>Number(b.id===state.latestPublishedId)-Number(a.id===state.latestPublishedId)||(b.date+b.time).localeCompare(a.date+a.time))
   options=available.filter(x=>x.id!==pair[1-slot]?.id)
   index=previous?options.findIndex(x=>x.id===previous.id):lost?-1:0
   $('.abCount').innerHTML='<span>'+(source===2?'本机记录':status)+' · '+options.length+' 套</span>'+(source===2?'':B('desk:refresh','刷新','','sub'))
   container.innerHTML=options.map((x,i)=>{
     const info=[x.current?'正在写':x.local?'本机':x.serial?.slice(-8),x.date?.slice(5),x.time,x.title].filter(Boolean).join(' · ')
     return button('Select:'+i,'<span><strong>'+esc(summary(x))+'</strong><small>'+esc(info)+'</small></span><b>'+price(x)+'</b>','abOption')
   }).join('')||'<p class="note">'+(source===2?'没有匹配的本机配单':status==='同步中…'?'正在同步配单…':source===0?'没有其他已存单，试试配置广场或配单历史':'没有匹配的配单，试试其他型号或配单历史')+'</p>'
   if(!previous)container.scrollTop=0
   highlight()
 }
 function highlight(){
   const list=$('.abList'),el=list.children[index]
   list.querySelector('.picked')?.classList.remove('picked')
   if(!options.length||index<0)return
   el.classList.add('picked')
   if(el.offsetTop<list.scrollTop)list.scrollTop=el.offsetTop
   else if(el.offsetTop+el.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=el.offsetTop+el.offsetHeight-list.clientHeight
 }
 function select(i){
   if(slot<0||!options[i]||options[i].id===pair[1-slot]?.id)return
   pair[slot]=options[i]
   slot=pair.indexOf(null)
   if(slot!==-1)return picker()
   if(pair.some(x=>!part(x,'cpu')||!part(x,'gpu')))scene=2
   reveal=false;page=0
   show()
 }
 function key(e){
   if(e.target.id!=='abQuery')return true
   if(e.key==='Enter'){e.preventDefault();if(!e.repeat)select(index)}
   if(options.length&&['ArrowUp','ArrowDown'].includes(e.key)){
     e.preventDefault()
     index=index<0?0:(index+(e.key==='ArrowUp'?-1:1)+options.length)%options.length
     highlight()
   }
   return true
 }
 // A missing snapshot price must never be filled from today's catalog.
 function subtotal(p){
   if(!p)return ''
   if(p.own)return '自带'
   const n=p.note?p.p:p.quotedPrice
   return n>0?money(+(n*p.qty).toFixed(2)):''
 }
 function description(p){
   if(!p)return '—'
   const name=p.note?'定制加项':safeName(p)||'待核对'
   return name+(p.qty>1?' ×'+p.qty:'')+(p.archived?'（已下架）':'')
 }
 function hero(k){
   const cells=pair.map((x,i)=>{
     const p=part(x,k),title=model(p),sub=description(p)
     return '<div class="abCore ab'+i+'"><b class="fit" data-size="42" data-low="23"><span>'+esc(title)+'</span></b>'+
       '<div><span>'+esc(sub)+'</span><strong>'+subtotal(p)+'</strong></div></div>'
   })
   return '<div class="abRow">'+cells[0]+'<div class="abLabel">'+I(k,27)+cats[k]+'</div>'+cells[1]+'</div>'
 }
 function detail(k){
   const ps=pair.map(x=>part(x,k))
   const same=ps.every(p=>p&&!p.missing)&&description(ps[0])===description(ps[1])&&subtotal(ps[0])===subtotal(ps[1])
   const names=ps.map(description)
   const short=names.map(n=>k==='cooling'?n.replace(/\s+\d+(?:\.\d+)?\s*CM\s*(?:\d+色)?彩光风扇(?=\s|（|$)/i,'').replace(/(双塔)双扇(?=[四六八]热管)/,'$1'):n)
   // Keep both full names if the shortened form would hide the only difference.
   const display=short[0]===short[1]?names:short
   const cells=ps.map((p,i)=>'<div class="abPart ab'+i+'"><span class="fit" title="'+esc(names[i])+'" data-size="22" data-low="16"><span>'+esc(display[i])+'</span></span><b>'+subtotal(p)+'</b></div>')
   return '<div class="abRow abDetail'+(same?' same':'')+'">'+cells[0]+'<div class="abLabel">'+(cats[k]||extraLabels[k])+'</div>'+cells[1]+'</div>'
 }
 function performance(){
   const orders=pair.map(x=>({...base(Plaza6.toOrder(x)),res:resolution}))
   if(orders.some(o=>needParts(o)))return []
   const names=games[scene]||window.ReviewedFPS?.games.filter(g=>!g.reference).map(g=>g.zh)||[]
   const rows=[]
   for(const name of names){
     const r=fpsPair(orders[0],orders[1],name)
     if(!r.different&&r.values.every(n=>Number.isFinite(n)&&n>0))rows.push({...r,name})
   }
   return rows.sort((a,b)=>Number(b.label==='实测')-Number(a.label==='实测'))
 }
 function game({name,label,values}){
   const high=Math.max(...values)
   const diff=Math.abs(values[0]-values[1])
   const cells=values.map((v,i)=>{
     const lead=diff&&v===high?'<em class="abLead">+'+N(diff)+' 帧</em>':''
     return '<div class="abMeter ab'+i+'"><span><b>'+N(v)+' <small>FPS</small></b>'+lead+
       '</span><div><i style="width:'+(100*v/high).toFixed(1)+'%"></i></div></div>'
   })
   return '<div class="abGame">'+cells[0]+'<div class="abGameName"><b>'+esc(name)+'</b><small>'+res[resolution]+' · '+label+(diff?'':' · 同帧')+'</small></div>'+cells[1]+'</div>'
 }
 function total(x,i){
   const tax=x.taxIncluded==null?'':x.taxIncluded?'含税':'未税'
   const kind=x.local?x.partial?'配件小计':'本机报价':'保存报价'
   return '<div class="abBill ab'+i+'"><span>'+letters[i]+' · '+tax+kind+'</span><b class="abTotal" style="font-size:'+(N(x.price).length>9?39:53)+'px">'+price(x)+'</b></div>'
 }
 function gap(){
   const [a,b]=pair
   if(!a.price||!b.price)return '待核价'
   const diff=Math.abs(Math.round(a.price*100)-Math.round(b.price*100))/100
   const tax=a.taxIncluded!=null&&b.taxIncluded!=null&&a.taxIncluded!==b.taxIncluded
   const scope=[...core,'monitor'].some(k=>!!part(a,k)!==!!part(b,k)||!!part(a,k)?.own!==!!part(b,k)?.own)
   const note=tax&&scope?'税价和配件范围不同':tax?'含税口径不同':scope?'计价配件不同':''
   return (diff?'相差 <b>'+money(diff)+'</b>':'<b>同价</b>')+(note?'<small>'+note+'</small>':'')
 }
 function show(){
   const data=reveal?performance():detailKeys.filter(k=>pair.some(x=>part(x,k)))
   const size=reveal?4:8
   pages=Math.ceil(data.length/size)
   const group=data.slice(page*size,(page+1)*size)
   const rows=group.map(reveal?game:detail).join('')
   const missing=pair.some(x=>!part(x,'cpu')||!part(x,'gpu'))
   const hint=missing?'缺少 CPU 或显卡，暂时无法对比游戏帧率。':reveal?'只对比相同分辨率和设置的平均帧率，逐项标注实测或预估。':'先让观众选 A 或 B，再点揭晓帧率。分项价格取自原单。'
   const title=scene===2?'两套配置，你选哪套？':scenes[scene]+'，你选哪套？'
   board.innerHTML='<section class="abScene" aria-label="A B 配置单对比">'+
     '<header class="abHead"><img src="logo.svg" alt="DIYXX"><h2>'+title+'</h2><span>弹幕打 <b class="ab0">A</b> 或 <b class="ab1">B</b></span></header>'+
     '<div class="abHero"><div class="abRow abSides"><strong class="ab0">方案 A</strong><i>VS</i><strong class="ab1">方案 B</strong></div>'+hero('cpu')+hero('gpu')+'</div>'+
     '<div class="abDetails'+(reveal?' abGames':'')+'">'+(rows||'<p>'+(reveal?'暂无同条件帧率数据':'两单均未列出其他配件')+'</p>')+'</div>'+
     '<footer>'+total(pair[0],0)+'<div class="abGap">'+gap()+'</div>'+total(pair[1],1)+'</footer></section>'
   fitText();broadcastView()
   root().innerHTML=panel()+'<div class="abActions">'+button('Swap','交换 A / B','sub','switch')+
     button('Again','重新选单')+'</div>'+tabs(scenes,'Scene',scene)+
     (reveal?tabs(res,'Res',resolution):'')+
     (pages>1?'<div class="abActions">'+button('Page:-1','上一页')+'<span>'+(page+1)+' / '+pages+'</span>'+button('Page:1','下一页')+'</div>':'')+
     (missing?'':reveal?button('Parts','返回配置明细','btn fill'):button('FPS','揭晓帧率','btn primary fill','score'))+
     '<p class="abNote">'+hint+'</p>'
   if(innerWidth<=980)$('#frame').scrollIntoView({block:'nearest'})
 }
 function act(cmd,arg){
   switch(cmd){
     case 'abSelect':select(+arg);return
     case 'abPick':slot=+arg;picker();return
     case 'abSource':source=+arg;picker();return
     case 'abAgain':pair=[null,null];slot=0;picker();return
     case 'abCancel':slot=-1;break
     case 'abSwap':pair.reverse();break
     case 'abScene':scene=+arg;page=0;break
     case 'abRes':resolution=+arg;page=0;break
     case 'abFPS':case 'abParts':reveal=cmd==='abFPS';page=0;break
     case 'abPage':page=(page+Number(arg)+pages)%pages;break
     default:return
   }
   show()
 }
 return {start,update,act,key,reset}
})()
