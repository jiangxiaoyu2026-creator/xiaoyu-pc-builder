'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s)), db=CATALOG, byID=Object.fromEntries(db.list.map(x=>[x.id,x])), cp=o=>JSON.parse(JSON.stringify(o));
const cats={cpu:'CPU',cooling:'散热',mainboard:'主板',ram:'内存',gpu:'显卡',disk:'硬盘',power:'电源',case:'机箱',fan:'风扇',accessory:'配件',monitor:'显示器'},keys=Object.keys(cats),core=keys.slice(0,8),res=['1K','2K','4K'],aliases={cpu:'处理器 cpu',gpu:'显卡 显示卡 gpu',disk:'硬盘 固态 ssd',mainboard:'主板 mb',cooling:'散热 水冷 风冷',ram:'内存 ddr',case:'机箱',power:'电源 psu',monitor:'显示器 屏幕',fan:'风扇',accessory:'配件'};
const paths={accessory:'M3 3h18v18H3z M7 12h10 M12 7v10',cpu:'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',cooling:'M3 3h18v18H3z M10 11C3 9 9 4 11 6c2 2 0 3 1 4m1 0c2-7 7-1 5 1-2 2-3 0-4 1m0 1c7 2 1 7-1 5-2-2 0-3-1-4m-1 0c-2 7-7 1-5-1 2-2 3 0 4-1',fan:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 10c-7-6 5-8 1 0m1 2c6-7 8 5 0 1m-2 1c7 6-5 8-1 0m-1-2c-6 7-8-5 0-1',mainboard:'M4 3h16v18H4z M7 6h7v7H7z M17 6v7M7 16h10m-10 2h6',ram:'M2 6h20v11H2z M6 9v4m4-4v4m4-4v4m4-4v4M5 17v2m4-2v2m6-2v2m4-2v2',gpu:'M2 6h19v11H3V4H1m5 13v2h10v-2M11.5 11.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0m7 0a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 1 1 5.4 0',disk:'M3 15l3-10h12l3 10v4H3zM3 14h18M7 16.5h.5m3 0h.5',power:'M13 2 4 14h7l-1 8 10-13h-8z',case:'M5 3h14v18H5z M8 7h8M8 10h8M12 16h.1',monitor:'M2 4h20v13H2z M12 17v3m-5 0h10',q:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',folder:'M3 7V5a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v2M3 7v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-1.6l2-9.4H7l-2 9',new:'M12 5v14M5 12h14',undo:'M9 4 3 10l6 6M3 10h11a6 6 0 1 1 0 12',split:'M3 4h18v16H3zM15 4v16',shield:'M12 2 3.5 5v6c0 5.2 4.4 9.3 8.5 11 4.1-1.7 8.5-5.8 8.5-11V5zM8 12l3 3 5-6',down:'M6 9l6 6 6-6',edit:'M14 5l4 4m-14 7L17 3a3 3 0 0 1 4 4L8 20l-5 1z',close:'M6 6l12 12m0-12L6 18',full:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5',pic:'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',pie:'M10 3a9 9 0 1 0 11 11H10zM14 2v8h8a9 9 0 0 0-8-8Z',switch:'M3 7h17m-4-4 4 4-4 4M21 17H4m4 4-4-4 4-4',score:'M4 19h16M6 15v-5m6 5V4m6 11V7',save:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',ok:'M5 12l4 4L19 6',time:'M3 11a9 9 0 1 1 3 8M3 5v6h6m3-4v6l3 2',warn:'M12 3 2 21h20zM12 9v4m0 4h.1',copy:'M8 8h13v13H8zM4 16H3V3h13v1',menu:'M4 6h16M4 12h16M4 18h16',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',mute:'M8 4h8M5 8h14m-12 0 1 13h8l1-13',tag:'M3 3h9l10 10-9 9L3 12zM7 7h.1'};
const I=(k,z=18)=>`<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]||paths.menu}"/></svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), N=x=>Number(x).toLocaleString('zh-CN',{maximumFractionDigits:2}), money=x=>'¥'+N(x),signed=x=>x===0?'同价':(x>0?'+':'−')+money(Math.abs(x)),fmt=s=>s.replace(/\s+/g,' ').trim(),compact=s=>s.toLowerCase().normalize('NFKC').replace(/[\s·.*+,:，\-\(\)\/_]+/g,''),catArr=()=>keys;
// Only the on-air bill uses whole yuan. Keep quote data and the detailed receipt in fen.
const billMoney=value=>money(Math.round(value))
const B=(act,label,icon='',cl='btn',tt='')=>`<button type="button" data-act="${esc(act)}" class="${cl}" ${tt?'title="'+esc(tt)+'" aria-label="'+esc(tt)+'"':''}>${icon?I(icon):''}${label}</button>`;
const field=(name,label,val='',type='text',extra='')=>`<label class="field"><span>${label}</span><input id="${name}" type="${type}" value="${esc(val)}" ${type==='number'?'min="0" step="any" max="9999999"':''} ${extra}></label>`;
const opt=(id,label,arr,v)=>`<label class="field"><span>${label}</span><select id="${id}">${arr.map(([k,n])=>`<option value="${k}" ${String(k)===String(v)?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
const railPriority=typeof liveGameOrder==='undefined'?db.games:liveGameOrder,defaultRailGames=railPriority.slice(0,6);
let state={}
const base=t=>({id:Math.random().toString(36).slice(2),items:{},own:[],extras:[],prices:{},qty:{},manual:{},game:3,activeGameName:t.game==null?(state.railGames?.[0]||defaultRailGames[0]):undefined,res:1,title:'新配单',nickname:'',uses:[],budget:0,cut:0,coupon:0,shipping:0,gift:'',noteText:'',notePrice:0,final:false,doneAt:'',pic:'case',...cp(t)});
const init=()=>({orders:db.presets.map(p=>base({...p,activeGameName:defaultRailGames.includes(db.games[p.game])?db.games[p.game]:defaultRailGames[0]})),idx:0}),storeKey='diyxx-live-26-v2',broadcast='diyxx-cast-v2',cast=new URLSearchParams(location.search).has('cast');
// Open a fresh viewer when the host bundle changes, even if the browser cached ?cast=1.
const viewerVersion=new URL(document.currentScript?.src||location.href).searchParams.get('v')||'cues'
state=init()
let composingQuery=false,historyStack=[],mode='',q='',cur='gpu',sel=0,scope='',lastEdit='',photo='',timer,dupKey='',cachedResults=[],modal='',margin=0,proposal=null,bc;
try{let saved=JSON.parse(localStorage.getItem(storeKey));if(saved?.orders?.[saved.idx])state=saved;bc=new BroadcastChannel(broadcast)}catch{}
// Preserve saved quotes as manual entries when a board leaves the catalog.
for(const order of state.orders){
 const old=Plaza6.archivedPart(order.items?.mainboard)
 if(!old)continue
 order.manual??={}
 order.manual.mainboard=old
 delete order.items.mainboard
}
let t=state.orders[state.idx];const qEl=$('#query'),board=$('#board');
const noteCost=(a=t)=>Number.isFinite(a.notePrice)&&a.notePrice>0?a.notePrice:0
let rows=()=>catArr(t),item=(k,a=t)=>byID[a.items[k]]||a.manual[k],qty=(k,a=t)=>a.qty[k]||1,unit=(k,a=t)=>a.prices[k]??item(k,a)?.p??0,cost=(k,a=t)=>a.own.includes(k)?0:unit(k,a)*qty(k,a),parts=(a=t)=>Object.fromEntries(keys.filter(k=>item(k,a)).map(k=>[k,{...item(k,a),qty:qty(k,a)}])),gross=(a=t)=>+keys.reduce((s,k)=>s+cost(k,a),noteCost(a)).toFixed(2),pay=(a=t)=>Desk.amount(a)??Math.max(0,+(Desk.standard(a)+a.shipping-a.cut-a.coupon).toFixed(2)),value=(id,limit=9999999)=>Math.min(limit,Math.max(0,Math.round((parseFloat($(id)?.value)||0)*100)/100)),checks=(a=t)=>checkBuild(parts(a));
// The six positions are a presentation preference. Numeric game IDs in old orders
// still refer to the original catalog, never to the current row positions.
function railTitle(name){
 return typeof name==='string' && (defaultRailGames.includes(name)||db.games.includes(name)||
   window.ReviewedFPS?.games?.some(g=>g.zh===name&&(!g.reference||g.measured)))
}
function savedRail(a){
 const list=a.railGames||state.railGames
 return Array.isArray(list)&&list.length===6&&new Set(list).size===6&&list.every(railTitle)?list:null
}
function preferredGames(a){
 const saved=savedRail(a),games=(saved||defaultRailGames).slice()
 // A saved plaza order may bring a title outside this host's usual six.
 const active=a.activeGameName??(!saved&&db.games[a.game])
 if(railTitle(active)&&!games.includes(active))games[5]=active
 return games
}
// Never write automatic substitutions into a saved order or the host's six favorites.
function railGames(a){
 const slots=preferredGames(a),lib=window.ReviewedFPS
 if(!lib||needParts(a))return slots
 const gaps=[]
 slots.forEach((name,i)=>{if(!fpsRow(a,name))gaps.push(i)})
 if(!gaps.length)return slots
 const used=new Set(slots)
 const ranked=[],measured=[],estimated=[]
 for(const name of new Set([...railPriority,...lib.games.filter(g=>!g.reference||g.measured).map(g=>g.zh)])){
   if(used.has(name)||name==='2077 · 光追超速')continue
   const row=fpsRow(a,name)
   if(!row||row.source==='reference')continue
   if(railPriority.includes(name))ranked.push(name)
   else if(row.source==='measured'&&!row.limited)measured.push(name)
   else if(estimated.length<gaps.length)estimated.push(name)
   if(ranked.length+measured.length===gaps.length)break
 }
 const fill=ranked.concat(measured,estimated).slice(0,gaps.length)
 if(!savedRail(a)){
   // Compact only the default list. Keep a requested title from outside the top six.
   const available=slots.filter((_,i)=>!gaps.includes(i))
   const pin=available.findIndex(name=>!defaultRailGames.includes(name))
   available.splice(pin<0?available.length:pin,0,...fill)
   return [...new Set([...available,...slots])].slice(0,6)
 }
 gaps.forEach((slot,i)=>{if(fill[i])slots[slot]=fill[i]})
 return slots
}
function activeGame(a,visible=railGames(a)){
 const wanted=railTitle(a.activeGameName)?a.activeGameName:db.games[a.game]||defaultRailGames[0]
 if(visible.includes(wanted)&&(needParts(a)||fpsRow(a,wanted)))return wanted
 const requested=typeof Plaza6==='undefined'?[]:Plaza6.gameMeta(a.title).requestedGames
 return requested.find(name=>visible.includes(name)&&fpsRow(a,name))||visible.find(name=>fpsRow(a,name))||wanted
}
function setRailGame(a,name){
 a.activeGameName=name
 const legacy=db.games.indexOf(name)
 if(legacy>=0)a.game=legacy
}
function pickRailGame(i){
 const order=t, visible=railGames(t), preferred=preferredGames(t)
 if(!visible[i])return
 // Map a compacted default list back to the visible positions without pinning substitutes.
 const hidden=preferred.filter(name=>!visible.includes(name))
 const slots=visible.map(name=>preferred.includes(name)?name:hidden.shift())
 Talk.pickGame(visible[i],name=>{
   if(order!==t||!railTitle(name))return
   if(!needParts(t)&&!fpsRow(t,name)){
     toast(name+' 暂无当前配置和分辨率的数据')
     return
   }
   const other=visible.indexOf(name)
   if(other>=0)slots[other]=slots[i]
   slots[i]=name
   change(()=>{
     t.railGames=slots
     state.railGames=slots.slice()
     setRailGame(t,name)
   },false)
   draw()
 })
}
function fpsGpu(p){
 return p?.n&&(window.ReviewedFPS?.gpuModelWithMemory?.(p.n,p.s)||p.n)
}
function fpsRow(a,name,estimatesOnly=false){
 const cpu=item('cpu',a)?.n,gpu=fpsGpu(item('gpu',a))
 if(!cpu||!gpu)return null
 const read=estimatesOnly?window.ReviewedFPS?.estimate:window.ReviewedFPS?.lookup
 const height=[1080,1440,2160][a.res],row=read?.(cpu,gpu,name,height)
 if(estimatesOnly||row?.source==='measured')return row||null
 const interval=window.ReviewedFPS?.reportedRange?.(cpu,gpu,name,height)
 return interval?{source:'range',range:interval.range,detail:[interval.settings,interval.sourceLabel,interval.notes].join(' · ')}:row||null
}
function fpsPair(a,b,name=activeGame(b)){
 const orders=[{...a,res:b.res},b],rows=orders.map(o=>fpsRow(o,name))
 const measured=!!window.ReviewedFPS?.comparable?.(...rows)
 if(window.ReviewedFPS?.games.find(g=>g.zh===name)?.measuredOnly){
   if(rows.some(r=>r?.source==='range'))return {label:'缺少同条件均帧',values:[undefined,undefined],different:true}
   const different=rows.every(Boolean)&&!measured
   return {label:different?'实测 · 条件不同':'实测',values:rows.map(r=>r?.avg),different}
 }
 // Compare like with like. Do not compare one measured recording against a model estimate.
 return {label:measured?'实测':estimateLabel(name),values:(measured?rows:orders.map(o=>fpsRow(o,name,true))).map(r=>r?.avg)}
}
function needParts(a){
 const missing=['cpu','gpu'].filter(k=>!item(k,a)?.n)
 return missing.length?'选择'+missing.map(k=>cats[k]).join('和')+'后查看帧率':''
}
function estimateLabel(name){
 const preset=window.ReviewedFPS?.games.find(g=>g.zh===name)?.preset||''
 return preset.includes('光追')?'光追预估':'预估'
}
function fpsLabel(row,name){
 if(row?.source==='range')return '区间'
 if(row?.clip)return '片段实测'
 if(row?.source==='measured'&&!row.limited){
   if(name==='魔兽世界'&&row.settings.includes('地心之战'))return '地心之战'
   if(name==='魔兽世界：无限')return row.settings.startsWith('测试服')?'测试服':'公测实测'
   if(row.settings.includes('靶场'))return '靶场实测'
   if(name==='赛博朋克 2077')return row.settings.includes('Ultra')?'超级实测':'实测'
   if(name==='三角洲行动'&&row.settings.startsWith('极致 /'))return '极致实测'
   if(name==='三角洲行动'&&row.settings.startsWith('高画质 / 20 分钟'))return '高档实测'
   if(name==='三角洲行动')return row.settings.includes('全面战场')?'战场实测':row.settings.includes('匹配整局')?'整局实测':'实测'
 }
 return !row?'暂无同条件数据':row.source==='measured'?(row.limited?'样本':'实测'):row.source==='reference'?'参考':estimateLabel(name)
}
function gameIcon(name){
 const i=db.games.indexOf(name)
 return typeof Talk!=='undefined'&&Talk.gameIcon?Talk.gameIcon(name):i>=0?`<img src="data:image/webp;base64,${db.icons[i]}" alt="">`:`<i class="tGameMark" aria-hidden="true">${esc(name.slice(0,2))}</i>`
}
function statuses(a=t){const r=checks(a),e=r.filter(x=>x.level==='error'),w=r.filter(x=>x.level==='warn'),miss=core.filter(k=>!item(k,a)),manual=keys.filter(k=>a.manual[k]),p=manual.filter(k=>!a.own.includes(k)&&!unit(k,a)),count=new Set([...p,...miss]).size;return {e,w,miss,p,count,r,status:e.length?'error':w.length||manual.length||miss.length?'warn':'ok',msg:e.length?e.length+' 项冲突 · '+e[0].name:manual.length?manual.length+' 件手填待核':w.length?w.length+' 项待核对':miss.length?'还差 '+miss.length+' 项主件':r.length+' 项兼容初筛通过'}}
function save(){
 const value=JSON.stringify(state)
 try{localStorage.setItem(storeKey,value);return true}
 catch(error){
   if(error.name==='QuotaExceededError'){
     // The catalog can be downloaded again. Keep the user's orders first.
     try{localStorage.removeItem(productsKey);localStorage.setItem(storeKey,value);return true}catch{}
   }
   toast('本机历史保存失败，请检查浏览器存储空间')
   return false
 }
}
function snapshot(){clearUndoNotice();historyStack.push(JSON.stringify(state));if(historyStack.length>45)historyStack.shift()}
function change(action,dirty=true){
 snapshot();action();t=state.orders[state.idx]
 if(dirty){
   // Old confirmed builds pinned inclusive catalog prices. Revisions use today's
   // base units. Do not overwrite the original quote or guess a custom unit.
   if(legacyTax(t)){
     for(const k of keys)if(t.items[k]&&!t.own.includes(k))delete t.prices[k]
     t.requote=true
   }
   t.final=false;t.doneAt=''
   delete t.lockedStandard;delete t.lockedRate;delete t.lockedTaxIncluded;delete t.lockedTaxRate
 }
 Desk.validateDeal(t);save()
}
function clearUndoNotice(){
 const el=$('#toast')
 if(el.dataset.canUndo){clearTimeout(timer);el.classList.remove('pop');el.textContent='';delete el.dataset.canUndo}
}
function toast(x,canUndo=false){
 const el=$('#toast')
 clearTimeout(timer)
 delete el.dataset.canUndo
 el.textContent=x
 if(canUndo){
   el.dataset.canUndo='true'
   el.innerHTML=esc(x)+B('undo','撤销','undo','undoAction')
 }
 el.classList.add('pop')
 timer=setTimeout(()=>{el.classList.remove('pop');el.textContent='';delete el.dataset.canUndo},canUndo?5000:2550)
}
const prettyName=x=>!x?'':fmt(x.n),full=x=>!x?'':(x.b&&!x.n.startsWith(x.b)?x.b+' ':'')+prettyName(x),label=x=>x?(x.b&&!x.n.startsWith(x.b)?`<span class="brand">${esc(x.b)}</span>`:'')+esc(prettyName(x)):'';
const markPrice=(k,a=t)=>a.own.includes(k)?'自带':a.manual[k]&&!unit(k,a)?'待核价':money(cost(k,a));
// Keep local WebPs fast. Match other photos by full product ID, never by model name.
const photoOrigin='https://diyxx.com'
const referenceSources=new Set(Object.values(window.livePhotoReferences||{}).flatMap(ref=>[ref.src,ref.alternate]).filter(Boolean))
function trustedPhoto(value){
 if(typeof value!=='string')return ''
 if(/^https:\/\/www\.jonsbo\.com\/Upfiles\/Prod_X\/\d+\.webp$/.test(value))return value
 if(value==='https://cn.deepcool.com/public/ProductFile/DEEPCOOL/Cases/CH270/Gallery/608X760/01.jpg')return value
 if(value==='https://imgheybox.max-c.com/web/bbs/2026/05/25/e97790f7783f741619371f44e2ad891c/thumb.png')return value
 if(referenceSources.has(value))return value
 if(value.startsWith(photoOrigin+'/uploads/'))value=value.slice(photoOrigin.length)
 if(/^\/uploads\/[\w-]+\.(?:avif|webp|png|gif|jpe?g)$/i.test(value))return photoOrigin+value
 if(/^https:\/\/(?:dlcdnwebimgs\.asus\.com(?:\.cn)?|storage-asset\.msi\.com)\/[\w./%()-]+$/i.test(value))return value
 return ''
}
// Both the catalog and a later batch lookup must reject known mismatched images.
function catalogPhoto(id,value){
 const src=trustedPhoto(value)
 if(src===window.liveSupersededPhotos?.[id])return ''
 if(id.startsWith('5cd03183-')&&/5167731a-f3ea-4238-9c7d-f950d0ef838c/i.test(src))return ''
 return src
}
function setCatalogPhoto(x,id,src){
 const ref=window.livePhotoReferences?.[id]
 photoRefs.delete(x)
 x.img=src
 if(src && ref && (src===ref.src||src===ref.alternate))photoRefs.set(x,ref)
 else if(src.startsWith(photoOrigin+'/uploads/ref-')){
   photoRefs.set(x,{label:'外观参考',note:'图片仅供外观参考，版本和数量以配单为准。'})
 }
}
const photoRefs=new WeakMap()
for(const x of db.list){
 const uuid=Plaza6.uuid(x.id),ref=window.livePhotoReferences?.[uuid]
 if(!x.img)x.img=trustedPhoto(window.liveProductPhotos?.[uuid])
 if(!x.img && ref && trustedPhoto(ref.src)){
   x.img=ref.src
   photoRefs.set(x,ref)
 }
}
function photoLabel(x){
 if(!x?.img)return '信息'
 return photoRefs.get(x)?.label || (x.id==='2843c4f8'?'实拍参考':'参考图')
}
function photoURL(x){
 if(!x?.img||x.manual)return ''
 return /^[a-f0-9]{8}$/.test(x.img)?'p/'+x.img+'.webp':trustedPhoto(x.img)
}
function photoMarker(x){
 return x?.id && byID[x.id]===x ? 'data-product-photo="'+x.id+'"':''
}
function productImage(x,kind='main'){
 const failure=failedSource.get(x)
 if(failure && Date.now()>=failure.retryAt){
   if(!x.img){
     // Start a new attempt at the primary image, even if the backup failed last.
     const ref=photoRefs.has(x) && window.livePhotoReferences?.[Plaza6.uuid(x.id)]
     if(ref)photoRefs.set(x,ref)
     x.img=ref?ref.src:failure.img
   }
   failedSource.delete(x)
 }
 const src=photoURL(x)
 if((!src || photoRefs.has(x)) && photoMarker(x))queuePhoto(x)
 // A candidate tile should identify this model, not a similar series or a generated mock-up.
 if(kind==='option' && photoRefs.has(x) && !['型号参考','实拍参考'].includes(photoLabel(x)))return ''
 if(!src){
   if(kind==='select')return `<span ${photoMarker(x)}>${I(x.c,40)}</span>`
   if(kind==='trial')return `<span class="noPreview" ${photoMarker(x)}>${I(x.c,24)}暂无图</span>`
   return ''
 }
 if(!cast && src.startsWith('https://dlcdnwebimgs.asus.com.cn/gain/'))watchVendorPhoto(x,src)
 if(kind==='option')return `<img ${photoMarker(x)} decoding="async" fetchpriority="low" referrerpolicy="no-referrer" src="${esc(src)}" alt="">`
 const cls=kind==='main'&&x.img!=='858c1131'?'onwhite':''
 return `<img ${photoMarker(x)} class="${cls}" referrerpolicy="no-referrer" src="${esc(src)}" alt="${esc(full(x))}">`
}
function optionThumb(x,failed=false){
 const image=failed?'':productImage(x,'option')
 if(!image)return `<span class="optionThumb missing" ${photoMarker(x)} aria-hidden="true">${I(x.c,25)}<small>暂无图</small></span>`
 const note=photoRefs.has(x)||x.id==='2843c4f8'?`<small>${esc(photoLabel(x))}</small>`:''
 return `<span class="optionThumb" aria-hidden="true">${image}${note}</span>`
}

// Resolve missing or broken photos only for displayed items. A delayed response
// must never replace another model, change the quote, or reset a search field.
const photoQueue=new Set(), nextLookup=new Map(), failedSource=new WeakMap()
let photoTimer
// Some regional CDN requests stall without firing an error. Race an identical
// asset only while the current product is still visible and waiting.
const watchedPhotos=new Set()
function watchVendorPhoto(x,src){
 if(watchedPhotos.has(x))return
 watchedPhotos.add(x)
 const waiting=()=>photoURL(x)===src && $$('img[data-product-photo="'+x.id+'"]').some(el=>
   el.getAttribute('src')===src && !el.naturalWidth && el.getClientRects().length && !el.closest('[data-quote-copy]'))
 setTimeout(()=>{
   watchedPhotos.delete(x)
   if(!waiting())return
   const backup=new Image()
   backup.referrerPolicy='no-referrer'
   backup.onload=()=>{
     if(!waiting())return
     x.img=backup.src
     repaintPhoto(x)
   }
   backup.src=src.replace('dlcdnwebimgs.asus.com.cn/','dlcdnwebimgs.asus.com/')
 },1200)
}
function queuePhoto(x){
 if(cast || x.unavailable || !Plaza6.uuid(x.id) || Date.now()<(nextLookup.get(x.id)||0))return
 photoQueue.add(x)
 clearTimeout(photoTimer)
 photoTimer=setTimeout(loadPhotos,180)
}
function repaintPhoto(x){
 const selector='[data-product-photo="'+x.id+'"]'
 // Photo responses must leave in-progress nickname, budget and price edits intact.
 const searching=mode==='search'
 const panel=$('#board .rail '+selector)?.closest(searching?'.optionThumb':'.rail')
 if(panel&&!cast&&!Desk.browsing()&&(searching||item(x.c)===x)){
   panel.outerHTML=searching?optionThumb(x):rail(t,x.c,mode)
   broadcastView()
 }
 if($('#focus '+selector)&&mode==='search')drawTools()
 if(modal==='切换展示图片' && $('#sheet '+selector))imageChoices()
}
function handlePhotoError(event){
 const el=event.target, x=byID[el?.dataset?.productPhoto]
 if(el?.dataset?.previewOnly!==undefined){
   el.outerHTML='<span>图片暂不可用</span>'
   return
 }
 if(!x || el.tagName!=='IMG' || !el.isConnected || el.closest?.('[data-quote-copy]'))return
 const src=el.getAttribute('src')
 const ref=window.livePhotoReferences?.[Plaza6.uuid(x.id)]
 if(ref?.alternate && src===ref.src){
   if(!cast && src===photoURL(x)){
     x.img=ref.alternate
     photoRefs.set(x,{...ref,note:ref.alternateNote})
     repaintPhoto(x)
   }else el.src=ref.alternate
   return
 }
 // The vendor specification page uses a smaller WebP of this exact variant.
 if(/^https:\/\/dlcdnwebimgs\.asus\.com(?:\.cn)?\/gain\/[a-f0-9-]+\/w800$/i.test(src)){
   const small=src.replace('dlcdnwebimgs.asus.com.cn/','dlcdnwebimgs.asus.com/').replace(/w800$/,'w250/fwebp')
   if(!cast && src===photoURL(x))x.img=small
   el.src=small
   return
 }
 if(cast){
   const thumb=el.closest?.('.optionThumb')
   if(thumb){thumb.outerHTML=optionThumb(x,true);return}
   el.outerHTML=`<div class="fallback">${I(x.c,54)}<span>图片暂不可用</span></div>`
   return
 }
 if(src!==photoURL(x))return
 failedSource.set(x,{src,img:x.img,retryAt:Date.now()+60000})
 x.img=''
 repaintPhoto(x)
 queuePhoto(x)
}
async function loadPhotos(){
 const pending=[...photoQueue].filter(x=>(!x.img || photoRefs.has(x)) && $('[data-product-photo="'+x.id+'"]'))
 photoQueue.clear()
 if(!pending.length)return
 const ids=pending.map(x=>Plaza6.uuid(x.id))
 for(const x of pending)nextLookup.set(x.id,Date.now()+60000)
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000)
 try{
   const response=await fetch(photoOrigin+'/api/products/batch?ids='+ids.join(','),{
     signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'
   })
   if(!response.ok)return
   const rows=await response.json()
   if(!Array.isArray(rows))return
   const products=new Map(rows.map(p=>[p.id,p]))
   for(const x of pending){
     const record=products.get(Plaza6.uuid(x.id))
     if(byID[x.id]!==x || record?.category!==x.c || (x.img && !photoRefs.has(x)))continue
     const src=catalogPhoto(record.id,record.image)
     if(!src || src===photoURL(x) || src===failedSource.get(x)?.src)continue
     failedSource.delete(x)
     setCatalogPhoto(x,record.id,src)
     repaintPhoto(x)
   }
 }catch{ /* Offline: retain model, specs and local previews. */ }
 finally{clearTimeout(timeout)}
}

function specs(x,k){
let s=x.s||{}, f=(a,u='')=>s[a]?String(s[a])+u:'', values=({cpu:[f('socket'),f('cores',' 核'),f('threads',' 线程')],mainboard:[f('socket'),f('formFactor'),f('memoryType')],ram:[f('memoryType'),f('capacity',' GB'),f('speed')],gpu:[f('vramCapacity'),f('length',' mm'),f('powerConnector')],power:[f('wattageRated',' W')||f('wattage',' W'),f('formFactor'),f('length',' mm')],case:[f('formFactor'),s.maxGpuLength?'显卡限长 '+f('maxGpuLength',' mm'):''],cooling:[f('type'),f('radiatorSizeMm',' mm')||f('height',' mm')],monitor:[f('screenSize',' 英寸'),f('resolution'),f('refreshRate',' Hz')],fan:[f('type')]})[k]||[];
return values.filter(v=>v&&v.length<18).map(esc)}
function picHTML(x,k){return productImage(x) || photoFallback(x,k)}
function photoFallback(x,k){return `<div class="fallback" ${photoMarker(x)}>${I(k,54)}<span>${x?'暂无图 · '+(specs(x,k).join(' · ')||cats[k]):'未选'+cats[k]}</span></div>`}
function scaled(){
 const w=Math.min(innerWidth,document.documentElement.clientWidth||innerWidth),h=innerHeight,small=innerWidth<=980
 const usable=w-$('#desk').offsetWidth-(innerWidth<=1150?41:62)
 const maxH=Math.max(585,h-(h<=850?86:111))
 const scale=cast?Math.min(w/1040,h/896)*(1-margin/100):small?Math.min(1,(w-(innerWidth<=680?18:28))/1040):Math.min(1.09,usable/1040,maxH/896)
 document.body.classList.toggle?.('tight',scale*896<792)
 document.body.classList.toggle?.('short',scale*896<665)
 const frame=$('#frame')
 frame.style.width=scale*1040+'px'
 frame.style.height=scale*896+'px'
 frame.scrollTop=0
 frame.scrollLeft=0
 board.style.transform='scale('+scale+')'
 document.documentElement.style.setProperty('--height',Math.max(585,Math.round(scale*896))+'px')
 document.documentElement.style.setProperty('--bw',scale*1040+'px')
}
function fitText(root=board){for(let el of root.querySelectorAll('.fit')){let cap=+el.dataset.size||23,lim=+el.dataset.low||15;el.style.fontSize=cap+'px';const tx=el.firstElementChild;if(tx&&tx.scrollHeight>cap*1.6){let start=cap;while(cap>start-2&&tx.scrollHeight>cap*1.6){cap-=.5;el.style.fontSize=cap+'px'}if(tx.scrollHeight>cap*1.6){cap=start;el.style.fontSize=cap+'px'}}while(cap>lim&&Math.max(el.firstElementChild?.scrollHeight||0,el.scrollHeight)>el.clientHeight+1){cap-=.5;el.style.fontSize=cap+'px'}}}
function header(a){return Quote.header(a)}
function listHTML(a,active,st){let all=catArr(a);return `<section class="parts"><div class="th"><span>配件</span><span>品牌与型号</span><span>小计 / 元</span></div><div class="lines">${all.map(k=>{const x=item(k,a),err=st.e.some(r=>r.cats.includes(k)),warn=st.w.filter(r=>r.cats.includes(k)),oz=a.own.includes(k);return `<div class="part ${active===k?'selected':''} ${!x&&!core.includes(k)?'optional':''} ${err?'conflict':warn.length?'verifyPart':''}" data-cat="${k}">${active===k?'<i class="rowPointer" aria-hidden="true"></i>':''}<button class="cat" title="查看${cats[k]}图片${warn.length?' · '+esc(warn.map(r=>r.name+' '+r.detail).join(' · ')):''}" data-act="see:${k}">${I(k,24)}${k==='accessory'&&x?.c==='fan'?'风扇②':cats[k]}</button><button class="partname fit" data-size="23" data-low="13" data-act="row:${k}" title="${esc(full(x)||'添加'+cats[k])}"><span class="txt">${x?label(x)+(qty(k,a)>1?' × '+qty(k,a):''):`<span class="emptyRow">${core.includes(k)?'选择'+cats[k]:k==='accessory'?'第二组风扇 / 键盘 / 副屏':'选填'}</span>`}</span></button><button data-act="item:${k}" title="价格、数量与自带设置" class="amt ${oz?'own':x?.manual&&!unit(k,a)?'pend':''}">${oz?'自带 · ¥0':x?.manual&&!unit(k,a)?'待核价':x?'<span class="currency">¥</span>'+N(cost(k,a)):'—'}</button>${x&&!cast?B('remove:'+k,'','close','quickRemove','移除'+cats[k]):''}</div>`}).join('')}${Quote.noteRow(a)}</div><div class="partrowEnd"><button class="stat ${st.status}" data-act="check">${I(st.status==='ok'?'shield':'warn',20)}${mode==='search'?'原单 · ':''}${st.msg}</button>${a.gift?B('shipping','赠 · '+esc(a.gift),'','smallnote'):a.own.length?B('review','自带'+a.own.map(k=>cats[k]).join('、')+'不计价','','smallnote'):a.final?'<span class="smallnote">已确认 · '+esc(a.doneAt)+'</span>':''}</div></section>`}
function gameRows(a){
 const games=railGames(a),needed=needParts(a),current=activeGame(a,games)
 const request=Plaza6.gameMeta(a.title)
 const hint=needed||(request.requestedResolution&&request.requestedResolution!==res[a.res]?
   '标题写了 '+request.requestedResolution+'，当前显示 '+res[a.res]:
   request.gameName&&!fpsRow(a,request.gameName)?request.gameName+' · '+res[a.res]+' 暂无同配置数据':'')
 const rows=games.map((name,i)=>{
   const row=fpsRow(a,name),val=row?.avg??row?.range
   const held=!needed&&!row&&window.ReviewedFPS?.pendingReview?.(name,fpsGpu(item('gpu',a)),[1080,1440,2160][a.res])
   const info=[name,res[a.res],needed||(held?'该分辨率预估异常，待核实':fpsLabel(row,name)),val?val+' FPS':'',row?.detail].filter(Boolean).join(' · ')
   return `<div class="railGame ${name===current?'on':''}">
    <button type="button" class="game" data-act="railPick:${i}" title="更换游戏 · ${esc(name)}" aria-label="更换游戏，当前${esc(name)}" aria-haspopup="listbox">
     ${gameIcon(name)}<span class="railTitle"><span class="railName"><span class="gname">${esc(name)}</span>${I('down',15)}</span>
      <span class="track"><i style="width:${row?.avg?Math.min(100,row.avg/6.5):0}%"></i></span></span>
    </button>
    <button type="button" data-act="railOpen:${i}" title="${esc(info)}" aria-label="查看${esc(info)}" class="railValue${row?.source==='measured'?' recorded':row?.range?' recorded interval':''}">
     ${row?`<small>${fpsLabel(row,name)}</small>`:held?'<small>待核</small>':''}<b>${val??'—'}</b>
    </button>
   </div>`
 }).join('')
 return `<div class="fps"><div class="fpsTop">${B('performance','参考帧率','','label')}<div class="gameRes">${res.map((r,i)=>B('res:'+i,r,'',i===a.res?'on':'')).join('')}</div></div>${hint?`<div class="railHint">${esc(hint)}</div>`:''}${rows}</div>`
}
// Request only a committed build. Changes to the search preview or quantities
// must not trigger a separate calculation or replace the active build's score.
const scoreParts=['cpu','gpu','ram','disk']
let lastScore
function scoreDisplay(a,ids){
 const missing=scoreParts.filter(k=>!item(k,a))
 if(missing.length)return '<i title="还需选择'+missing.map(k=>cats[k]).join('、')+'">待选齐</i>'
 if(!ids.every(Boolean))return '<i>暂无数据</i>'
 const key=ids.join(',')
 if(lastScore?.key!==key||lastScore.retryAt<Date.now()){
   clearTimeout(lastScore?.timer)
   const entry=lastScore={key,html:'<i>计算中</i>'}
   entry.timer=setTimeout(async()=>{
     const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),7000)
     try{
       const response=await fetch('/api/simulator/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({item_ids:ids}),signal:controller.signal})
       if(!response.ok)throw Error()
       const data=await response.json(),total=data.total_lu_score
       const values=ids.map((id,i)=>data.items.find(x=>x.id===id&&x.category===scoreParts[i])?.lu_score)
       if(values.every(n=>Number.isSafeInteger(n)&&n>0)&&values.reduce((a,b)=>a+b,0)===total){
         const detail=values.map((n,i)=>cats[scoreParts[i]]+' '+N(n)).join(' · ')
         entry.html='<span title="'+detail+'">'+(total/10000).toFixed(1)+'<i> 万</i></span>'
       }else entry.html='<i>暂无数据</i>'
     }catch{
       entry.html='<i>暂不可用</i>'
       entry.retryAt=Date.now()+10000
     }finally{clearTimeout(timeout)}
     const el=board.querySelector('[data-lu]')
     if(entry===lastScore&&el?.dataset.lu===key){el.innerHTML=entry.html;broadcastView()}
   },180)
 }
 return lastScore.html
}
function stats(a){
 const p=parts(a),w=Object.values(p).reduce((n,x)=>n+(Number(x.watts)||0)*x.qty,0)
 const ids=scoreParts.map(k=>Plaza6.uuid(a.items[k]))
 return [scoreDisplay(a,ids),w&&p.cpu&&p.gpu?w:'—',ids.join(',')]
}
function rail(a,pic,what){let k=pic||a.pic||'case',x=item(k,a);if(!x&&!pic){k=keys.find(k=>item(k,a)?.img)||'case';x=item(k,a)}
let [pts,w,scoreKey]=stats(a);return `<section class="rail"><div class="outer"><div class="beauty"><svg class="orb" viewBox="0 0 300 260" fill="none" aria-hidden="true"><g stroke="#cfd2f4" opacity=".45"><circle cx="150" cy="139" r="111"/><circle cx="150" cy="139" r="130"/><circle cx="150" cy="139" r="150"/></g></svg><div class="deck"></div><button class="photoArea" data-act="see:${k}">${picHTML(x,k)}<span class="desc" style="font-size:${full(x).length>28?14:17}px">${esc(full(x))}</span></button>${B('pics',cats[k]+photoLabel(x)+' '+I('down',15),'','imgTag')+B('see:'+k,'','full','enlarge','放大商品图')+B('picshift:-1','','prev','picStep prev','上一张')+B('picshift:1','','next','picStep next','下一张')}</div>
<button class="totals" data-act="performance"><span><small>鲁大师整机预估</small><strong data-lu="${scoreKey}">${pts}</strong></span><span><small>已知功耗合计</small><strong>${w}<i> W</i></strong></span></button>${what==='performance'?'':gameRows(a)}${pane(a,k,what)}</div></section>`}
function pane(a,k,what){let title='',s='',x=item(k,a);if(what==='image'){title=cats[k]+photoLabel(x);s=`<div class="paneContent">${picHTML(x,k)}<div class="focusName">${esc(full(x))}</div><div class="statText">${!x?.img?'此型号暂无商品图，可切换其他配件。':photoRefs.has(x)?esc(photoRefs.get(x).note):x.id==='2843c4f8'?'装机实拍仅供参考，内部配件需另购。图片来源为电玩帮。':k==='case'?'机箱商品图，图中内部配件仅供外观参考。':'商品图片仅供参考，以具体型号为准。'}</div>${B('pics','切换配件图片','pic','btn')}</div>`}
if(what==='budget'){
 title='钱花在哪'
 const total=gross(a)
 const entries=keys.filter(k=>cost(k,a)>0).map(k=>[cats[k],cost(k,a)])
 if(noteCost(a))entries.push(['备注',noteCost(a)])
 entries.sort((a,b)=>b[1]-a[1])
 s=`<div class="paneContent spending">${entries.map(([name,price])=>{
   const v=total?Math.round(100*price/total):0,amount=money(price)
   return `<div class="slice"><div><b>${name}</b><span class="num share">${v||'&lt;1'}%</span><span class="num amount${amount.length>10?' long':''}">${amount}</span></div><span class="portion"><i style="width:${Math.max(v,1)}%"></i></span></div>`
 }).join('')||'<div class="note">选配后显示金额占比</div>'}</div>`
}
if(what==='performance'){
 title='游戏表现'
 const name=activeGame(a),row=fpsRow(a,name),legacy=db.games.indexOf(name)
 const art=legacy>=0?`<img src="game${legacy}.webp" alt="">`:`<div class="railSpotIcon">${gameIcon(name)}</div>`
 s=`<button class="spot railSpot" data-act="railDetail" title="查看游戏详情">${art}
  <span>${esc(name)} · ${res[a.res]}</span>
  <strong>${row?.avg??row?.range??'—'} <small>FPS</small></strong>
  <small>${esc(needParts(a)||fpsLabel(row,name))} · 详情 ›</small></button>
  ${gameRows(a)}${row?.detail?`<div class="tiny spotText">${esc(row.detail)}</div>`:''}`
}
if(what==='check'){title='兼容性初筛';s=`<div class="paneContent" style="justify-content:flex-start;padding-top:0">${checks(a).map(checkRow).join('')||'选配后显示结果'}<div class="tiny" style="margin-top:9px">仅核对已知规格，装机前需复核 BIOS、接线与实际安装空间。</div></div>`}
return title?`<div class="pane"><div class="paneTitle${what==='budget'?' spendTitle':''}">${title}${B('back','','close','','返回参考帧率')}</div>${s}</div>`:''}
function checkRow(r){return `<div class="checkLi ${r.level}">${I(r.level==='ok'?'ok':'warn',17)}<span>${esc(r.name)}<small>${esc(r.detail)}</small></span></div>`}
function bottom(a,st,pv,previous){let v=pay(a),budget=LiveCues.budget(a.budget,v,st.count),msg='已选 '+Object.keys(parts(a)).length+' 件',small=a.own.length?'已扣除自带配件':('共 '+Object.keys(parts(a)).length+' 项配件'),hasPrice=a.coupon||a.cut||a.shipping;
if(hasPrice)small=`${a.shipping?'　运费 +'+billMoney(a.shipping):''}${a.cut?'　优惠 −'+billMoney(a.cut):''}${a.coupon?'　用券 −'+billMoney(a.coupon):''}`;
if(st.count)small='还有 '+st.count+' 项待选或待核价';if(st.e.length)small='存在兼容冲突 · 请复核';

if(pv&&previous!=null){
let {label:source,values:[was,now],different}=fpsPair(t,a),key=cachedResults[sel]?.c;
let trialDiff=signed(Math.round(v)-Math.round(previous))
const why=st.e.length?'冲突 · '+st.e[0].name:''
const status=budget?LiveCues.mark(budget,true):'<b class="'+(why?'over':'')+'">'+esc(why||msg)+'</b>'
return `<footer class="bill draftBill">
  <div class="oldQuote"><span>当前${statuses(t).count?'小计':'合计'}</span><b>${billMoney(previous)}</b></div>
  <div class="tryQuote"><span>试换后${Desk.amount(t)?'预估':'合计'} <em>${trialDiff}</em></span><b>${billMoney(v)}</b></div>
  <div class="trialNote">${status}
  <span>${budget&&why?esc(why):['cpu','gpu'].includes(key)&&was&&now&&!different?`${res[a.res]} ${source}　${was} → ${now} FPS`:'试选中 · 原单未变'}</span></div>
  </footer>`
}
return `<footer class="bill"><svg viewBox="0 0 1040 125" preserveAspectRatio="none" fill="none" aria-hidden="true"><defs><linearGradient id="shine" x2=".9" y2=".6"><stop stop-color="#cfddff" stop-opacity=".51"/><stop offset="1" stop-color="#beb2ff" stop-opacity=".01"/></linearGradient><pattern id="grid" width="7" height="6" patternTransform="rotate(42)" patternUnits="userSpaceOnUse"><path d="M0 0V6" stroke="white" opacity=".21" stroke-width="1.6"/></pattern></defs><path fill="url(#grid)" d="m285 125 122-125h55L340 125Z"/><path fill="url(#shine)" d="M390 -18h71l51 67 66-74h71L495 143h-72l57-63Z"/><path fill="url(#shine)" d="m554 66 75 86h-65l-76-83 148-142h63Z"/><path stroke="#ebeaff" opacity=".3" d="M360 125 483 -6m135 139-65-74 72-72m-101 145 75-78"/></svg>
${Desk.footer(a,st,v,msg,small,budget,hasPrice)}</footer>`}

const brands={酷冷至尊:'coolermaster 酷冷 klzz',微星:'msi wx',华硕:'asus hs',技嘉:'gigabyte jj',七彩虹:'colorful qch',影驰:'galaxy yc',金百达:'kingbank jbd',乔思伯:'jonsbo qsb',联力:'lianli ll',利民:'thermalright lm',长城:'greatwall',英特尔:'intel',AMD:'锐龙 ryzen',Intel:'英特尔 酷睿',金士顿:'kingston jsd',三星:'samsung'};
function searchEntry(x){
 window.LivePinyin?.add(x)
 return {x,long:compact([cats[x.c],x.b,x.n,x.c==='disk'?compact(x.n).replace(/(\d)([tg])b/g,'$1$2')+' '+(x.s.capacity||''):'',x.s.liveKind||'',x.s.gpuChip||'',x.s.memoryType||'',x.s.socket||'',x.s.chipset||'',brands[x.b]||'',aliases[x.c]].join(' ')),short:compact(x.b+x.n)}
}
let index=db.list.map(searchEntry)
function norm(s){return compact(s).replace(/(\d)([tg])b\b/g,'$1$2').replace(/9800?3?x?3d|98x3d|98033d/g,'9800x3d').replace(/七彩虹科技/,'七彩虹').replace(/gamingpluswifi/g,'gamingpluswifi')}
// One vote per real order and category. Undo and corrections automatically update the counts.
function recentUsage(){
 const parts=new Map(),builds=new Map()
 for(const order of state.orders.slice(-50)){
   if(order.plazaSerial)builds.set(order.plazaSerial,(builds.get(order.plazaSerial)||0)+1)
   const sample=db.presets.find(p=>p.title===order.title)
   for(const [k,id] of Object.entries(order.items)){
     if(sample?.items[k]===id||order.own.includes(k)||byID[id]?.c!==k)continue
     parts.set(id,(parts.get(id)||0)+1)
   }
 }
 return {parts,builds}
}
function find(s,k,usage=recentUsage().parts){
 const ts=s.trim().split(/\s+/g).map(norm).filter(Boolean),together=norm(s)
 if(!together&&!k)return []
 const result=[],phonetic=window.LivePinyin?.prepare(s)
 for(const {x,long,short} of index){
   const secondFan=k==='accessory'&&x.c==='fan'
   if(k&&x.c!==k&&!secondFan)continue
   const literal=ts.every(word=>long.includes(word))||long.includes(together)
   const sound=phonetic?.(x,long)||0
   if(!literal&&!sound)continue
   let rank=!together&&item(x.c)?.id===x.id?100:Math.max(literal?15:0,sound)
   if(together){
     const model=compact(x.n)
     if(short===together||model===together)rank+=100
     if(short.includes(together))rank+=30
     if(model.startsWith(together))rank+=10
     if(ts.every(word=>short.includes(word)))rank+=20
     if(x.c===cur)rank+=4
     if(x.c==='gpu'&&!/ti/.test(together)&&/\dti/i.test(model))rank-=10
   }
   result.push({x:secondFan?{...x,c:k}:x,rank,count:usage.get(x.id)||0})
 }
 return result.sort((a,b)=>b.rank-a.rank||b.count-a.count||a.x.p-b.x.p).map(row=>row.x)
}
function put(a,x){let k=x.c;a.lastPhoto=k;delete a.manual[k];delete a.prices[k];a.items[k]=x.id;if(x.manual){delete a.items[k];a.manual[k]=x}if(!core.includes(k)&&!a.extras.includes(k))a.extras.push(k)}
function remainsOwn(x){return t.own.includes(x.c)&&item(x.c)?.id===x.id}
function trial(x){let a=cp(t);if(!remainsOwn(x))a.own=a.own.filter(k=>k!==x.c);put(a,x);a.final=false;Desk.preview(t,a);return a}
// Preview non-quotable parts only when there are no selectable results.
// Fetch the public category once, keeping the caller's search terms local.
let accessories, accessoryRequest, accessoryTimer
function previewMatches(value){
 const fold=s=>compact(s).replace(/星曜/g,'星耀').replace(/rtx(?=5080)/g,'')
 const terms=value.split(/\s+/).map(fold).filter(Boolean)
 if(!terms.length||terms.join('').length<2)return []
 return [...(lastProducts?[]:[window.livePhotoOnly]),...(accessories||[])].filter(x=>{
   if(!x||!catalogPhoto(x.id,x.image))return false
   const target=fold(x.brand+x.model)
   return terms.every(s=>target.includes(s))
 }).slice(0,3)
}
async function loadAccessories(){
 if(accessories||accessoryRequest||cast||mode!=='search'||cachedResults.length)return
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000)
 accessoryRequest=true
 try{
   const res=await fetch(photoOrigin+'/api/products?category=accessory&page_size=100',{
     signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'
   })
   if(!res.ok)return
   const data=await res.json()
   if(lastProducts||!Array.isArray(data.items))return
   accessories=data.items.filter(x=>x?.category==='accessory'&&x.status==='active'&&typeof x.model==='string'&&trustedPhoto(x.image))
   if(mode==='search'&&!cachedResults.length&&!Desk.browsing()&&previewMatches(q).length){
     refreshBoard()
     drawTools()
   }
 }catch{ /* Leave manual entry available offline. */ }
 finally{clearTimeout(timeout);accessoryRequest=false}
}
function previewPanel(matches){
 const tiles=matches.map(x=>{
   const name=esc(x.brand+' '+x.model)
   return `<figure><img data-preview-only referrerpolicy="no-referrer" src="${esc(trustedPhoto(x.image))}" alt="${name}"><figcaption>${name}</figcaption></figure>`
 }).join('')
 return `<section class="rail pickRail" aria-label="配件预览"><div class="pickHead"><div><b>配件预览</b><span>未计入总价</span></div></div><div class="previewTiles">${tiles}</div></section>`
}
const pageSize=5
function candidateHint(x){
   const old=item(x.c),same=old?.id===x.id
   const after=pay(trial(x)),delta=Math.round(after)-Math.round(pay(t)),own=remainsOwn(x)
   const hint=!own&&LiveCues.budget(t.budget,after)
   const diff=own?'自带 · 不计价':same&&delta===0?'原单型号':old?'整单 '+signed(delta):qty(x.c)>1?'× '+qty(x.c):''
   return '<small class="'+(hint?'priceHint '+hint.kind:delta<0&&!own?'save':'')+'">'+(hint?hint.short:diff)+'</small>'
}
function candidates(rr,chosen,usage){
 clearTimeout(accessoryTimer)
 if(!rr.length&&compact(q).length>=2){
   const previews=previewMatches(q)
   if(previews.length)return previewPanel(previews)
   if(!accessories&&!accessoryRequest&&!cast)accessoryTimer=setTimeout(loadAccessories,200)
 }
 const at=rr[chosen],k=at?.c||scope||cur,first=Math.floor(chosen/pageSize)*pageSize, count=Math.ceil(rr.length/pageSize)
 const mixed=rr.some(x=>x.c!==k)
 const title=rr.length?(mixed?'配件':cats[k])+'候选':'搜索配件'
 const cards=rr.slice(first,first+pageSize).map((x,i)=>{
   const ix=first+i
   const name=(mixed?cats[x.c]+' · ':'')+full(x)
   const frequent=usage.get(x.id)>=2
   return `<button class="optionCard ${ix===chosen?'picked':''}" data-act="choose:${ix}" data-opt="${ix}" aria-pressed="${ix===chosen}" title="${esc(name)}">
     <span class="optionTitle fit" data-size="21" data-low="12"><span>${frequent?'<em class="often">常用</em>':''}${esc(name)}</span></span>
     <span class="optionPrice"><b>${money(x.p)}</b>${candidateHint(x)}</span>
     ${optionThumb(x)}
   </button>`
 }).join('')
 return `<section class="rail pickRail" aria-label="候选商品">
  <div class="pickHead"><div><b>${title}</b><span>${rr.length?chosen+1+' / '+rr.length:''}</span></div>${q?'<small>'+esc(q.slice(0,36))+'</small>':''}</div>
  ${rr.length?`<div class="optionList">${cards}</div>${count>1?`<div class="optionPager">${B('prevPage','上一页','','pg')}<span>第 ${1+first/pageSize} / ${count} 页</span>${B('nextPage','下一页','','pg')}</div>`:''}`:`<div class="zeroOption">${I('q',34)}<b>${q?'没找到同款':'输入品牌或型号'}</b><span>${q?'原单保持不变':'可跨类别搜索'}</span></div>`}
 </section>`
}

// Keyboard focus advances independently of the last confirmed component.
function displayedPhoto(){
 return [photo,t.lastPhoto,t.pic].find(k=>k&&item(k))||keys.find(k=>item(k)?.img)||keys.find(k=>item(k))||'case'
}
function stage(){
let searching=mode==='search',usage=searching?recentUsage().parts:null,rr=searching?find(q,scope,usage):[],a=t,selected=null;
if(searching&&scope&&!rr.length&&norm(q).length>=3){
 const alt=find(q,'',usage)
 if(alt.length&&alt.every(x=>x.c===alt[0].c)){rr=alt;cur=scope=alt[0].c}
}
cachedResults=rr;sel=Math.min(sel,Math.max(0,rr.length-1));if(searching&&rr[sel]){selected=rr[sel];a=trial(selected)}const curPic=displayedPhoto();
const marked=searching?selected?.c||scope:mode==='item'?cur:'';
const original=statuses(t)
return header(t)+`<div class="stage">${listHTML(t,marked,original)}${searching?candidates(rr,sel,usage):rail(t,curPic,mode)}</div>`+bottom(a,selected?statuses(a):original,!!selected,pay(t))
}
function publicBoard(){
 if(Desk.browsing())return Desk.audience()
 let markup=board.innerHTML.replace(/<figure class="photoZoom">[\s\S]*?<\/figure>/g,'')
 if($('#board .useEditor'))markup=markup.replace(/<header class="sHead callHead">[\s\S]*?<\/header>/,()=>header(t))
 return markup.replace(/<input\b[^>]*class="liveMetaInput"[^>]*>/g,'').replace(/<input\b[^>]*id="liveDeal"[^>]*>/g,"").replace(/<button\b[^>]*class="quickRemove"[^>]*>[\s\S]*?<\/button>/g,'')}
function broadcastView(){
 if(cast)return
 const cues=LiveCues.snapshot(t)
 LiveCues.paint(cues)
 const msg={s:publicBoard(),cues}
 try{bc?.postMessage(msg)}catch{}
 try{localStorage.setItem(broadcast,JSON.stringify(msg))}catch{}
}
// A temporary enlargement never enters the quote or the saved broadcast snapshot.
function showZoom(id,source){
 board.querySelector('.photoZoom')?.remove()
 const x=byID[id],stage=board.querySelector('.stage'),src=trustedPhoto(source)||photoURL(x)
 if(!x||!stage||!src)return
 const box=document.createElement('figure')
 box.className='photoZoom'
 box.innerHTML=`<img referrerpolicy="no-referrer" src="${esc(src)}" alt=""><figcaption><small>${cats[x.c]} · ${esc(photoLabel(x))}</small>${esc(full(x))}</figcaption>`
 box.querySelector('img').onerror=()=>box.remove()
 stage.append(box)
}
function initZoom(){
 let target,delay,active=''
 function display(id){
   active=id
   const src=trustedPhoto(byID[id]?.img)
   showZoom(id,src)
   try{bc?.postMessage({zoom:id,src})}catch{}
 }
 function clear(){
   clearTimeout(delay)
   target=null
   if(active)display('')
 }
 document.addEventListener('pointerover',e=>{
   if(e.pointerType!=='mouse'||modal||Desk.active())return
   const img=e.target.closest('.optionThumb img,.photoArea img,.tryPart img,.paneContent img[data-product-photo]')
   if(!img?.dataset.productPhoto)return
   clear()
   target=img
   delay=setTimeout(()=>{
     const ready=()=>{
       if(img===target&&img.isConnected&&img.matches(':hover')&&img.naturalWidth)display(img.dataset.productPhoto)
     }
     if(img.complete)ready()
     else img.addEventListener('load',ready,{once:true})
   },180)
 })
 document.addEventListener('pointerout',e=>{if(e.target===target)clear()})
 document.addEventListener('pointerdown',clear,true)
 document.addEventListener('keydown',e=>{
   if(active&&e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault()}
   clear()
 },true)
 window.addEventListener('blur',clear)
 window.addEventListener('pagehide',clear)
}
// A single keystroke can redraw the cast twice (channel and storage).
// Resume from the painted position if a second redraw arrives mid-move.
function pointerPosition(){
 const pointer=board.querySelector('.part.selected .rowPointer')
 if(!pointer)return
 const transform=getComputedStyle(pointer).transform
 return pointer.parentElement.offsetTop+(transform&&transform!=='none'?new DOMMatrix(transform).m42:0)
}
function movePointer(from){
 const target=board.querySelector('.part.selected')
 if(!target||from==null||target.offsetTop===from||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
 target.querySelector('.rowPointer')?.animate?.([{transform:'translateY('+(from-target.offsetTop)+'px)'},{transform:'translateY(0)'}],{duration:230,easing:'ease-out'})
}
function received(v){
 if(typeof v?.zoom==='string'){showZoom(v.zoom,v.src);return}
 // A pre-upgrade desk can still push its old markup on a catalog refresh.
 if(!v?.s||!v.cues)return
 margin=v.margin||0
 const from=pointerPosition()
 board.innerHTML=v.s
 LiveCues.paint(v.cues)
 movePointer(from)
 board.querySelectorAll('.liveInvite,.th .loadHere').forEach(el=>el.remove())
 scaled();fitText();Talk.fitModels()
}
function refreshBoard(){if(Desk.browsing()||Desk.comparing())return;const from=pointerPosition();board.innerHTML=mode==='talk'?Talk.screen():stage();movePointer(from);fitText();if(mode==='talk')Talk.fitModels();broadcastView()}
// Search and quotes share the same active inventory. Retain old IDs for saved builds.
// Older cache rows contain rounded, tax-inclusive units and cannot be reused here.
const productsKey='diyxx-live-products-v3'
let catalogTaxRate=0
const quoteTaxIncluded=a=>a.final?a.lockedTaxIncluded===true:catalogTaxRate>0
const legacyTax=a=>a.final&&a.lockedTaxIncluded&&a.lockedTaxRate==null
function liveUnitPrice(x){
 // Never derive a base price from a catalog price rounded to the nearest ¥5.
 const price=x.priceExTax??(x.taxIncluded===false?x.price:null)
 if(!Number.isFinite(price)||price<=0)throw Error('缺少未税单价')
 return price
}
const taxLabel=a=>quoteTaxIncluded(a)?'含税':'未税'
let loadingProducts=false,lastProducts=0,retryProducts
function scheduleProducts(delay){
 clearTimeout(retryProducts)
 retryProducts=setTimeout(syncProducts,delay)
}
function deferProducts(){
 if(!Desk.active()&&!modal&&!$('#board input:focus, #board textarea:focus')&&!composingQuery)return false
 $('#syncProducts').textContent='待同步'
 scheduleProducts(2000)
 return true
}
function pinUnits(order){
 for(const k of keys)if(item(k,order))order.prices[k]??=unit(k,order)
}
function applyProducts(rows,taxRate=0){
 if(!Number.isFinite(taxRate)||taxRate<0)throw Error('税率异常')
 const next=[],seen=new Set()
 for(const [full,c,b,n,p,img,s] of rows){
   const id=full.slice(0,8),previous=byID[id]
   if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(full)||seen.has(id)||
      (Plaza6.uuid(id)&&Plaza6.uuid(id)!==full)||!keys.includes(c)||!Number.isFinite(p)||p<=0||
      typeof b!=='string'||typeof n!=='string'||!n||previous&&previous.c!==c)throw Error('商品数据异常')
   seen.add(id)
   // A successful catalog read replaces fields, including intentionally cleared ones.
   const x={score:0,fps:null,...previous,id,c,b,n,p,unavailable:false,s:s||{},img:catalogPhoto(full,img),
     watts:Number(s?.power_draw??previous?.watts)||0}
   next.push(x)
 }
 if(!next.length)throw Error('商品目录为空')
 const entries=next.map(searchEntry)
 next.forEach((x,i)=>{
   const old=byID[x.id]
   if(old)photoRefs.delete(old)
   setCatalogPhoto(x,rows[i][0],x.img)
   byID[x.id]=x
   Plaza6.registerProduct(rows[i][0],x)
 })
 for(const old of db.list)if(!seen.has(old.id)){
   old.unavailable=true
   photoRefs.delete(old)
   old.img=''
 }
 catalogTaxRate=taxRate
 db.list=next
 index=entries
}
async function syncProducts(manual=false){
 if(cast)return
 clearTimeout(retryProducts)
 if(loadingProducts){scheduleProducts(1000);return}
 if(deferProducts())return
 loadingProducts=true
 const button=$('#syncProducts'),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000)
 button.textContent='同步中…'
 try{
   const rows=[]
   let total,taxRate
   for(let page=1;total===undefined||rows.length<total;page++){
     const res=await fetch(photoOrigin+'/api/products?page='+page+'&page_size=2000',{
       cache:'no-store',credentials:'omit',signal:controller.signal
     })
     if(!res.ok)throw Error('商品读取失败')
     const data=await res.json()
     if(!Number.isSafeInteger(data.total)||!data.items?.length||total!==undefined&&data.total!==total)throw Error('目录变动')
     const {enabled,rate}=data.catalogTax||{}
     const pageRate=enabled?rate:0
     if(typeof enabled!=='boolean'||!Number.isFinite(pageRate)||pageRate<0||
        (taxRate!==undefined&&pageRate!==taxRate)||data.items.some(x=>x.taxIncluded!==enabled))throw Error('报价模式变动')
     taxRate=pageRate
     total=data.total
     rows.push(...data.items)
   }
   if(rows.length!==total||new Set(rows.map(x=>x.id)).size!==total)throw Error('目录不完整')
   const peripherals={keyboard:'键盘',mouse:'鼠标'}
   const active=rows.filter(x=>(keys.includes(x.category)||Object.hasOwn(peripherals,x.category))&&x.status==='active'&&x.price>0)
     .map(x=>{
       const liveKind=peripherals[x.category]
       return [x.id,liveKind?'accessory':x.category,(x.brand||'').trim(),x.model.trim(),liveUnitPrice(x),trustedPhoto(x.image),liveKind?{...x.specs,liveKind}:x.specs||{}]
     })
   if(deferProducts())return
   // An automatic update must not change a quote while it is being presented.
   // New orders, a page refresh or an explicit sync can take the new pricing mode.
   if(lastProducts && manual!==true && taxRate!==catalogTaxRate && !t.final &&
      gross(t)>0){
     button.textContent=(taxRate?'含税':'未税')+' · 新单生效'
     return
   }
   const picked=cachedResults[sel]?.id
   applyProducts(active,taxRate)
   accessories=rows.filter(x=>x.category==='accessory'&&x.status==='active'&&x.price>0)
   if(lastScore)lastScore.retryAt=0
   lastProducts=Date.now()
   try{localStorage.setItem(productsKey,JSON.stringify({rows:active,taxRate}))}catch{}
   button.textContent='已同步 '+new Date().toTimeString().slice(0,5)
   for(const order of state.orders)if(!order.final)Desk.validateDeal(order)
   if(mode==='search'&&picked)sel=Math.max(0,find(q,scope).findIndex(x=>x.id===picked))
   draw()
 }catch{
   button.textContent='商品未同步 · 重试'
 }finally{clearTimeout(timer);loadingProducts=false}
}
function startProducts(){
 for(const order of state.orders)if(order.final)pinUnits(order)
 try{
   const cached=JSON.parse(localStorage.getItem(productsKey))
   if(Number.isFinite(cached?.taxRate))applyProducts(cached.rows,cached.taxRate)
   else{
     // Changing a quantity on the old desk also pinned the catalog price.
     // Release only matching inclusive prices on drafts, never confirmed orders.
     const old=JSON.parse(localStorage.getItem('diyxx-live-products-v2'))
     if(old?.taxIncluded){
       const prices=new Map(old.rows.map(row=>[row[0].slice(0,8),row[4]]))
       for(const order of state.orders)if(!order.final){
         for(const [k,price] of Object.entries(order.prices)){
           if(prices.get(order.items[k])===price)delete order.prices[k]
         }
       }
       save()
     }
   }
 }catch{}
 $('#syncProducts').addEventListener('click',()=>syncProducts(true))
 const refresh=()=>{if(!document.hidden&&!loadingProducts&&Date.now()-lastProducts>120000)syncProducts()}
 window.addEventListener('storage',e=>{if(e.key==='diyxx-products-changed')scheduleProducts(300)})
 window.addEventListener('online',syncProducts)
 document.addEventListener('visibilitychange',refresh)
 window.addEventListener('focus',refresh)
 window.setInterval?.(refresh,180000)
 syncProducts()
}

function headUI(){
 $('#top').innerHTML=`<div class="wordmark" title="商品与报价来自本站在售目录"><img class="logo" src="logo.svg" alt="DIYXX"><i></i><span class="name">直播配单台</span><button id="syncProducts" type="button" class="sub" title="点击同步商品图片、规格和价格">同步中…</button></div><div class="cluster">${B('callStats','连麦统计','','btn')+B('cast','直播窗口','split','btn ink')}</div>`
}
function planUI(){
 const i=state.lastIdx!==state.idx&&state.orders[state.lastIdx]?state.lastIdx:state.orders.findLastIndex((a,n)=>n!==state.idx)
 const prev=state.orders[i]
 const last=prev?B('plan:'+i,'上一单','','sub prevOrder','切回上一单 · '+(prev.title||prev.nickname)+' · '+money(pay(prev))):''
 $('#orders').innerHTML='<div class="title" role="group" aria-label="连麦配单"><div class="abLinks">'+B('desk:load','载入配置','folder','sub plazaLink')+B('desk:ab','对比','','sub abEntry','配置单对比')+'</div><div class="cluster">'+last+B('history','历史','','sub')+B('new','新建','new','sub newOrder')+'</div></div>'
}
const viewNames={item:'正在配单',search:'候选商品',image:'展示图片',performance:'游戏帧率',budget:'预算分布',check:'兼容初筛'}
function quickItem(a,name,desc,icon){
  return `<button class="quickItem" data-act="${a}"><i>${I(icon,20)}</i><span><strong>${name}</strong><small>${desc}</small></span></button>`
}
function selectActions(){
 return '<div class="quickGroup"><div class="title"><strong>主播讲解</strong></div><div class="openTools">'+
 quickItem('budget','钱花在哪','按金额看配件占比','pie')+Talk.choices()+'</div></div>'
}
function explainView(){
 const titles={
  performance:['客户关心的游戏','点游戏名更换游戏，点帧数查看配置与测试条件。实测与预估分别标注。'],
  budget:['预算分布','按配件和计价备注的合计金额计算占比。自带件、运费和优惠不计入。'],
  check:['兼容初筛',statuses().e.length?'先处理标红的配件，点左侧型号即可换件。':'左侧列出可核对的规格。标注待核的项目，需要再确认实物参数。']
 }
 const [title,desc]=titles[mode]
 return `<div class="explainView"><strong>${title}</strong><p>${desc}</p></div>`
}
function drawTools(){
 Talk.sidebar(mode==='talk');if(mode==='talk')return
 const search=mode==='search',edit=mode==='item',x=cachedResults[sel],k=search?(x?.c||scope||cur):cur,
 a=search&&x?trial(x):t,st=statuses(a),flag=st.e[0]||st.w.find(v=>v.cats.includes(k)),part=search?x:item(k,a)
 const nav=$('#deskNav'),qh=$('#qHint')
 nav.innerHTML=`<strong>${mode?viewNames[mode]+((search&&(x||scope))||edit?' · '+cats[k]:''):'快速选配'}</strong>${mode?B('back','返回配单 <kbd>Esc</kbd>','','returnBtn'):''}`
 qEl.placeholder=scope?'搜'+cats[scope]+' · 拼音或型号':'品牌、拼音或型号 · wx B850'
 if(!composingQuery&&qEl.value!==q)qEl.value=q
 $('#slash').hidden=search||!!q
 qh.innerHTML=search||edit?
    `${scope?B('global','搜全库','','chip'):''}<span>${edit?'空格看候选，回车跳过':!x?'未选用任何商品':'悬停看图　↑↓ 选款　↵ 确认'}</span>`:
    !mode?`<span>试选</span>${['9800X3D','微星 B850','5070 Ti'].map(s=>B('try:'+s,s,'','chip')).join('')}`:''
 const compactTools=search||edit
 $('#toolRack').hidden=!compactTools
 $('#toolRack').innerHTML=compactTools?Talk.shortcuts():''
 let info=''
 if(search||edit){
   info=`<div class="product"><div class="title"><strong>${search?'试选详情':'编辑'+cats[k]}</strong>${B('manual','手填型号','edit','sub')}</div>`
   if(search&&x){
      const diff=signed(+(pay(a)-pay(t)).toFixed(2))
      info+=`<div class="tryPart">${productImage(x,"trial")}<div><h3>${esc(full(x))}</h3><small>${photoRefs.has(x)&&x.img?photoLabel(x)+' · ':''}${money(x.p)}${qty(k)>1?' × '+qty(k):''}　${remainsOwn(x)?'自带':diff}</small></div></div>
      <div class="fitLine ${flag?flag.level:st.status}">${I(flag?'warn':'shield',18)}${flag?esc(flag.detail):st.msg}</div>
      <div class="keyrow">${B('goOwn',remainsOwn(x)?'改为购买':'选为自带','','btn')+B('go',remainsOwn(x)?'确认自带':t.own.includes(k)?'确认购买':'确认选用','ok','btn primary')}</div>`
   }else if(search&&previewMatches(q).length){
      info+='<p class="note">仅展示图片，当前配单和总价保持不变。</p>'
   }else if(search){
      info+=`<p class="note">${q?'没找到同款。可先记下客户说的型号，稍后核价。':'输入型号或品牌，左侧会保留完整配单。'}</p>${q?B('manual','记录待核型号','','btn fill'):''}`
   }else{
      info+=`<h3>${part?esc(full(part)):'尚未选择'+cats[k]}</h3>
      <div class="keyrow">${B('row:'+k,part?'换型号':'选型号','q','btn primary')+B('next',k==='monitor'?'完成配单':'跳过这一项','','btn')}</div>
      ${part?`<div class="keyrow">${B('own:'+k,t.own.includes(k)?'恢复计价':'改为自带','','sbtn')+B('item:'+k,'编辑价格','','sbtn')+B('remove:'+k,'移除','','sbtn')}</div>`:''}`
   }
   info+='</div>'
 }else if(mode==='image'){
   info=`<div class="explainView"><strong>${cats[photo]} · ${esc(full(item(photo)))}</strong><p>选择另一件配件，或将当前图片设为默认展示。</p><div class="keyrow">${B('pics','切换图片','','btn')+B('pin','固定为首图','','btn primary')}</div></div>`
 }
 else if(mode)info=selectActions()+explainView()
 else info=selectActions()
 $('#focus').innerHTML=info
 $('#focus').scrollTop=0
}
function payUI(){Desk.checkout()}
function draw(){if(cast)return;planUI();refreshBoard();drawTools();payUI();scaled();if($('#focus'))$('#focus').scrollTop=0}
function dismiss(keepPhoto=''){Desk.reset();Talk.reset();returnPages=[];mode='';q='';sel=0;photo=keepPhoto;qEl.value='';scope='';qEl.blur();$('#curtain').hidden=true;modal='';draw()}
// Strong identifiers can change a scoped search even when another category
// also contains the same substring. Short prefixes and brand names stay put.
function searchTarget(k,value){
 if(!k)return ''
 const v=norm(value)
 if(/键盘|鼠标|副屏|支架/.test(v))return 'accessory'
 if(/风扇/.test(v))return k==='accessory'?k:'fan'
 if(/电源/.test(v))return 'power'
 if(/主板|(?:^|[^0-9])(?:b(?:450|550|650|850|660|760|860)|x[568]70|z[5678]90|h610|a620)(?![0-9])/.test(v))return 'mainboard'
 if(/显卡|(?:rtx|gtx|rx)\d{4}|(?:^|[^0-9])(?:40|50)[56789]0(?:ti|super)?(?![0-9])/.test(v))return 'gpu'
 if(/处理器|(?:^|[^0-9])(?:[579]\d00x(?:3d)?|1[234]\d00k?f?)(?![0-9])/.test(v))return 'cpu'
 if(/内存/.test(v))return 'ram'
 if(/固态|硬盘|ssd/.test(v))return 'disk'
 return k
}
function openSearch(k='',v='',focus=true){k=searchTarget(k,v);if(innerWidth<=680&&window.scrollY>0&&window.scrollY<430)window.scrollTo(0,0);mode='search';q=v;scope=k;if(k)cur=k;sel=0;photo='';refreshBoard();drawTools();if(focus){qEl.focus({preventScroll:true});qEl.setSelectionRange(q.length,q.length)}}
function seeNext(k){const a=rows();let n=a.indexOf(k);if(n===a.length-1||n<0){dismiss();return}cur=a[n+1];mode='item';scope=cur;q='';photo='';sel=0;draw();qEl.focus({preventScroll:true})}
function choose(i,own=false){let x=cachedResults[i];if(!x)return;let k=x.c,include=own?!remainsOwn(x):remainsOwn(x);change(()=>{put(t,x);if(t.own.includes(k)!==include)toggleOwn(k)});lastEdit=k;seeNext(k)}
function toggleOwn(k){t.own=t.own.includes(k)?t.own.filter(v=>v!==k):[...t.own,k]}
function switchTo(idx){clearUndoNotice();if(idx!==state.idx)state.lastIdx=state.idx;state.idx=idx;t=state.orders[idx];save();cur='cpu';dismiss()}
function add(a){
 delete a.published
 if(!a.railGames&&state.railGames)a.railGames=preferredGames(a)
 change(()=>{state.lastIdx=state.idx;state.orders.push(a);state.idx=state.orders.length-1});switchTo(state.idx)}
let returnPages=[]
// Anchor each dialog to the live picture, ignoring the surrounding desk and blank page space.
function placeDialog(){
 if(!modal||cast)return
 const sheet=$('#sheet'),frame=$('#frame'),view=window.visualViewport
 const bounds=frame.getBoundingClientRect?.()
 if(!bounds||!bounds.width||!bounds.height)return
 const x=view?.offsetLeft||0,y=view?.offsetTop||0
 const w=Math.min(view?.width||innerWidth,document.documentElement.clientWidth||innerWidth),h=view?.height||innerHeight
 const left=Math.max(x,bounds.left), right=Math.min(x+w,bounds.right)
 const top=Math.max(y,bounds.top), bottom=Math.min(y+h,bounds.bottom)
 const room=right-left>Math.min(490,w-40)&&bottom-top>=Math.min(460,h-40)
 const mobile=innerWidth<=680
 const useBoard=room&&!mobile
 const cx=useBoard?(left+right)/2:x+w/2
 const cy=useBoard?(top+bottom)/2:y+h/2
 const pad=w<550?10:12
 sheet.style.setProperty('--dialog-x',cx+'px')
 sheet.style.setProperty('--dialog-y',cy+'px')
 sheet.style.setProperty('--dialog-w',Math.max(0,(useBoard?right-left:w)-2*pad)+'px')
 sheet.style.setProperty('--dialog-h',Math.max(0,(useBoard?bottom-top:h)-2*pad)+'px')
}
function dialog(title,body='',foot='',cl=''){
  if(modal&&modal!==title)returnPages.push({title:modal,html:$('#sheet').innerHTML,cl:$('#sheet').className,top:$('#sheet').scrollTop})
  const backLabel=modal||mode?'返回上一步':'返回配单'
  $('#sheet').className=cl;$('#sheet').innerHTML=`<div class="between topRow"><h2 id="dialogTitle">${title}</h2>${B('close',backLabel+' <kbd>Esc</kbd>','','returnBtn')}</div>${body}${foot?'<div class="footerBtns">'+foot+'</div>':''}`;$('#curtain').hidden=false;$('#sheet').scrollTop=0;modal=title;clearUndoNotice();placeDialog();
}
const yes=(act,label='保存')=>B('close','取消')+B(act,label,'','btn primary'),toText=id=>fmt($('#'+id).value).slice(0,64),endDialog=()=>{$('#curtain').hidden=true;modal='';returnPages=[];};
function backDialog(){
 const prev=returnPages.pop()
 if(prev){const box=$('#sheet');modal=prev.title;box.innerHTML=prev.html;box.className=prev.cl;box.scrollTop=prev.top;placeDialog();return}
 endDialog()
 if(Desk.browsing())Desk.focusSquare()
 else if(mode==='search'||mode==='item')qEl.focus({preventScroll:true})
}

function priceUI(){Desk.edit()}
function shippingUI(){
 const locked=Desk.amount(t)
 dialog('运费与赠品', field('ship','运费（元）',t.shipping,'number',locked?'disabled':'min="0"')+field('gift','赠品备注',t.gift,'text','maxlength="22"')+(locked?'<p class="note">手填报价已包含所有费用。如需单独计算运费，先清空手填价。</p>':'')+((t.cut||t.coupon)?'<p class="note">此单保留了旧版的优惠。手填最终总价后，将以手填金额为准。</p>':''),yes('shippingGo','保存并核对'))
}
function itemUI(k,hand=false){cur=k;let p=item(k);if(!p&&!hand){openSearch(k);return}
let isMan=hand||p?.manual;dialog(isMan?'手填客户型号':'编辑'+cats[k],(isMan?opt('manCat','配件类别',Object.entries(cats),k)+field('manName','客户提供的型号',hand?q:full(p),'text','maxlength="54" placeholder="按客户原话记录"'):`<h3>${esc(full(p))}</h3>`)+`<div class="twoCol">${field('ip','未税单价（元）',hand?'':unit(k),'number','placeholder="留空待核价"')+field('iq','数量',hand?1:qty(k),'number',!['ram','fan','accessory'].includes(k)?'disabled':'')}</div>${opt('io','计价方式',[['buy','本单购买'],['own','客户自带 · 不计价']],t.own.includes(k)?'own':'buy')}<p class="note">${isMan?'手填配件标为待核对，保留客户原话。':'仅修改当前配单，不更改商品库。站内单价 '+money(p.p)}</p>`,(p&&!hand?B('remove:'+k,'移除','mute','sbtn error'):'')+yes(isMan?'manualGo':'itemGo','确定'));if(isMan){$('#manName').focus({preventScroll:true});$('#manName').select()}}
function review(){let s=statuses(),bad=s.e.length||s.count||pay()<=0;dialog('本单报价明细',`${mode==='search'?'<p class="note">按当前配单核价，未确认的候选不计入。</p>':''}<b>${esc(t.title)} · ${res[t.res]} ${esc(activeGame(t))}</b><div class="tally">${Desk.summary().map(([k,v])=>`<div class="between"><span>${k}</span><b>${v}</b></div>`).join('')}<div class="between estimated"><span>${Desk.amount(t)?'手填最终总价':t.coupon?'预计到手':'确认报价'}</span><b>${money(pay())}</b></div></div>
${t.own.length?'<p class="note">自带不计价 · '+t.own.map(k=>esc(full(item(k)))).join('、')+'</p>':''}${t.gift?'<p class="note">赠品 · '+esc(t.gift)+'</p>':''}
<div class="fitLine ${s.status}">${I(s.status==='ok'?'shield':'warn')}${s.msg}</div>${s.e.concat(s.w).map(checkRow).join('')}${s.count?'<div class="note">需补齐型号或单价 · '+[...s.miss,...s.p].map(k=>cats[k]).join('、')+'</div>':''}${pay()<=0?'<p class="error">请核对单价和优惠，实付须大于 0。</p>':''}<div class="note">${t.coupon?'平台券以结算时可用金额为准。':''}确认后会保留本版，再修改可从历史找回。</div>`,B('shipping','运费与赠品','','sub')+B('price','修改报价')+(bad?B('back','回去调整','','btn primary'):B('ready','确认这份报价','ok','btn primary')))}
function imageChoices(){dialog('切换展示图片',`<p class="note">选择要放大的配件。点“固定为首图”后，结束讲解会恢复这张图。</p><div class="photoSelect">${keys.filter(k=>item(k)).map(k=>B('see:'+k,productImage(item(k),"select")+cats[k]+(photoRefs.has(item(k))&&item(k).img?' · '+photoLabel(item(k)):''),'',k===t.pic?'on':'')).join('')||'配单后可选图'}</div>`,B('close','完成'))}
function archive(){
 const quoteAction=t.final?B('export','保存本单报价图','save','sub'):B('review','本单报价明细','','sub')
 dialog('配单历史',`<div class="between"><span class="note">本机历史 · 广场配单可按单号查找</span>${quoteAction}</div>${state.orders.map((a,i)=>`<button class="lineItem" data-act="plan:${i}"><span><b>${i===state.idx?'当前 · ':''}${esc((a.nickname?a.nickname+' · ':'')+a.title)}</b><small>${a.final?'已确认 '+esc(a.doneAt):'草稿'} · ${esc(activeGame(a))}${a.published?' · 上次发布 '+esc(a.published.serial):a.plazaSerial?' · 载入 '+esc(a.plazaSerial.slice(-8)):''}</small></span>${money(pay(a))}${I('next',16)}</button>`).reverse().join('')}`,B('seed','载入示例','','btn')+B('reuse','沿用当前配件','','btn')+B('new','新建配单','new','btn primary'))
}
function bulk(){dialog('按客户的顺序写单',`<label class="field"><span>每行一件，空格分开品牌和型号</span><textarea id="bulk" rows="6" placeholder="CPU 9800X3D 盒&#10;微星 B850 GAMING PLUS WIFI6E&#10;自带 显卡 5060"></textarea></label><p class="note">可以跳着写。加“自带”不计价，有多款匹配时由你选择。分类明确、未找到同款的可保留原话。</p><div id="matches"></div>`,B('fillExample','填入示例')+B('match','核对候选','q','btn primary'),'wide');$('#bulk').focus({preventScroll:true})}
function match(){let ls=$('#bulk').value.split(/\n|；|;/).map(x=>x.trim()).filter(Boolean);if(ls.length<1||ls.length>10)return toast('请填入 1 到 10 行型号');proposal=ls.map(l=>{let own=l.includes('自带'),key=l.replace(/客户自带|自带/g,'').trim(),k=keys.find(k=>key.toLowerCase().startsWith(cats[k].toLowerCase()));if(k)key=key.slice(cats[k].length).replace(/^[\s:：]+/,'');let rr=find(key,k);return {own,k:k||rr[0]?.c,raw:key,l,rr:rr.slice(0,60)}});$('#matches').innerHTML=proposal.map((p,i)=>`<div class="twoCol">${opt('mv'+i,esc(p.l),[...p.rr.map(x=>[x.id,full(x)+' '+money(x.p)]),['raw','保留原话 · 待核对'],['skip','跳过']],p.rr.length===1?p.rr[0].id:p.rr.length?'wait':'raw').replace('<select ', '<select ').replace(/(<select[^>]*>)/,p.rr.length>1?'$1<option selected value="wait">请选择 · '+p.rr.length+' 款候选</option>':'$1')}${opt('mc'+i,'手填所属分类',[['','请选择'],...Object.entries(cats)],p.k||'')}</div>`).join('');$('#sheet .footerBtns').innerHTML=B('match','重新匹配')+B('applyList','写入配单','ok','btn primary');$('#bulk').oninput=()=>{proposal=null;$('#matches').innerHTML='';$('#sheet .footerBtns').innerHTML=B('match','重新匹配')}}
function applyList(){let batch=[],catsUsed=new Set();for(let [i,o] of proposal.entries()){let id=$('#mv'+i).value,k=$('#mc'+i).value;if(id==='skip')continue;if(id==='wait')return toast('请确认每一行的具体款式');let p=byID[id]||temp(k,o.raw);if(!p.c||!p.n)return toast('手填项需选择分类、填写型号');if(catsUsed.has(p.c))return toast(cats[p.c]+'重复，请选其中一项');catsUsed.add(p.c);batch.push([p,o.own])}if(!batch.length)return toast('请选择要写入的商品');change(()=>batch.forEach(([p,own])=>{put(t,p);if(t.own.includes(p.c)!==own)toggleOwn(p.c)}));dismiss();toast('已写入 '+batch.length+' 项')}
function temp(c,n){return {c,n:n.slice(0,54),p:0,manual:true,b:'',img:'',s:{}}}
// Freeze a copy for export. An external image may display normally but refuse
// cross-origin reads. In that case keep the model and specs on the quote.
async function embedProduct(img,signal){
 const response=await fetch(img.src,{signal,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!response.ok)throw Error('photo')
 const blob=await response.blob()
 if(!/^image\/(png|webp|avif|jpeg)$/i.test(blob.type))throw Error('format')
 img.src=await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result)
   reader.onerror=reject
   reader.readAsDataURL(blob)
 })
 await img.decode()
}
async function savePic(){
 dismiss(displayedPhoto())
 const file='小鱼装机-'+t.title+'-'+pay()+'.png', copy=document.createElement('div')
 copy.className='board'
 copy.style.cssText='position:fixed;left:-12000px;top:0;pointer-events:none'
 copy.setAttribute('aria-hidden','true')
 copy.setAttribute('data-quote-copy','')
 copy.innerHTML=publicBoard()

 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000)
 let missed=false
 try{
   document.body.append(copy)
   const img=copy.querySelector('img[data-product-photo]')
   if(img){
     try{await embedProduct(img,controller.signal)}
     catch{
       const x=byID[img.dataset.productPhoto]
       img.outerHTML=photoFallback(x,x.c)
       copy.querySelector('.imgTag').textContent=cats[x.c]+'信息'
       missed=true
     }
   }
   const url=await htmlToImage.toPng(copy,{pixelRatio:2,style:{position:'relative',left:'0',borderRadius:'0',width:'1040px',height:'896px'},skipFonts:true,fetchRequestInit:{signal:controller.signal}})
   const a=document.createElement('a')
   a.href=url;a.download=file;a.click()
   toast(missed?'报价图已生成，商品图无法嵌入，已保留型号和规格':'报价图已生成')
 }catch{toast('无法直接保存，画面已保留，可用系统截图')}
 finally{clearTimeout(timeout);copy.remove()}
}


function act(a){
 if(a.startsWith('desk:'))return Desk.act(a.slice(5))
 if(Desk.busy())return toast('请稍候，正在连接配置广场')
 if(Desk.active()&&!((Desk.browsing()||Desk.comparing())&&/^(cast|close)$/.test(a)))Desk.reset()
 if(a==='talk:reload')syncProducts()
 if(a.startsWith('talk:'))return Talk.act(a.slice(5))
 let [doit,k]=a.split(':');switch(doit){
case 'back':dismiss();break;
case 'close':backDialog();break;
case 'history':archive();break;
case 'callStats':LiveCues.stats();break;
case 'nextSession':LiveCues.newSession();break;
case 'plan':switchTo(+k);break;
case 'new':Quote.create();scheduleProducts(0);break;
case 'meta':Quote.action(k,a.split(':')[2]);break;
case 'seed':dialog('载入一份新示例',db.presets.map((p,i)=>B('load:'+i,'<span>'+esc(p.title)+'</span>'+money(pay(base(p))),'','lineItem')).join(''),B('close','取消'));break;
case 'load':add(base(db.presets[+k]));break;
case 'copy':add({...cp(t),id:Math.random().toString(36).slice(2),title:(t.title.slice(0,13)+' 副本')});toast('已复制，可以在副本上修改');break;
case 'reuse':add(base({items:t.items,manual:t.manual,qty:t.qty,extras:t.extras,prices:t.prices}));Quote.action('title');break;
case 'row':endDialog();if(t.final)unlockReady();openSearch(k);break;
case 'try':endDialog();openSearch('',k);break;
case 'choose':choose(+k);break;case 'go':choose(sel);break;
case 'goOwn':choose(sel,true);break;
case 'nextPage':case 'prevPage':{let n=Math.ceil(cachedResults.length/pageSize);if(n<=1)break;let page=Math.floor(sel/pageSize);sel=((page+(doit==='prevPage'?-1:1)+n)%n)*pageSize;refreshBoard();drawTools();qEl.focus({preventScroll:true});break}
case 'own':if(item(k)){change(()=>toggleOwn(k));dismiss()}break;
case 'scope':case 'global':openSearch('',q);break;
case 'next':seeNext(cur);break;
case 'item':itemUI(k);break;
case 'manual':itemUI(cachedResults[sel]?.c||scope||cur,true);break;
case 'itemGo':case 'manualGo':{const m=doit==='manualGo',k=m?$('#manCat').value:cur,pr=value('#ip'),num=['ram','fan','accessory'].includes(k)?Math.max(1,Math.round(value('#iq',99))):(k===cur?qty(k):1),own=$('#io').value==='own';
if(!m&&!pr&&!own)return toast('请填写有效单价');if(m&&!toText('manName'))return toast('请填写型号');change(()=>{if(m)put(t,temp(k,toText('manName')));t.qty[k]=num;t.prices[k]=pr||(!m?item(k).p:0);if(t.own.includes(k)!==own)toggleOwn(k)});endDialog();if(m)seeNext(k);else dismiss();break}
case 'remove':{
 const note=k==='note'
 if(note?!t.noteText&&!noteCost(t):!keys.includes(k)||!item(k))break
 const revised=t.final
 change(()=>{
   // Keep a confirmed quote intact. A single undo also discards the temporary revision.
   if(revised){
     t={...cp(t),id:Math.random().toString(36).slice(2),title:t.title.slice(0,13)+' 改单'}
     state.lastIdx=state.idx;state.idx=state.orders.push(t)-1
   }
   if(note){t.noteText='';t.notePrice=0;return}
   delete t.items[k];delete t.prices[k];delete t.manual[k];delete t.qty[k]
   t.extras=t.extras.filter(z=>z!==k);t.own=t.own.filter(z=>z!==k)
   if(t.lastPhoto===k)delete t.lastPhoto
   if(t.pic===k)t.pic='case'
 })
 if(!note)cur=k
 dismiss();toast((revised?'已保留原报价，改单中':'')+(note?'已清空备注及金额':'已移除'+cats[k]),true);break
}
case 'pics':imageChoices();break;
case 'picshift':{let p=keys.filter(c=>item(c)?.img);if(!p.length)return toast('当前没有可用配图');let i=p.indexOf(displayedPhoto());photo=p[(i+Number(k)+p.length)%p.length];if(mode==='search'||mode==='item'){mode='';scope='';q=''}refreshBoard();drawTools();break}
case 'see':endDialog();if(!item(k)){openSearch(k);break}q='';scope='';cur=k;mode='image';photo=k;draw();break;
case 'pin':change(()=>{t.pic=photo||t.pic;delete t.lastPhoto},false);dismiss();toast('已固定首图 · '+cats[t.pic]);break;
case 'res':change(()=>{t.res=+k},false);draw();break;
case 'game':if(db.games[+k])change(()=>setRailGame(t,db.games[+k]),false);draw();break;
case 'railPick':pickRailGame(+k);break;
case 'railOpen':{
 const name=railGames(t)[+k]
 if(!name)break
 // Opening a temporary game must not evict a favorite on the next refresh.
 if(!preferredGames(t).includes(name)){Talk.openGame(name,t.res);break}
 if(name!==activeGame(t))change(()=>setRailGame(t,name),false)
 if(mode==='performance')draw()
 else Talk.openGame(name,t.res)
 break
}
case 'railDetail':Talk.openGame(activeGame(t),t.res);break;
case 'check':case 'performance':case 'budget':q='';scope='';mode=mode===doit?'':doit;draw();break;
case 'price':priceUI();break;
case 'shipping':shippingUI();break;
case 'shippingGo':{const shipping=Desk.amount(t)?t.shipping:value('#ship'),gift=toText('gift');change(()=>Object.assign(t,{shipping,gift}));endDialog();review();break}
case 'review':review();break;
case 'ready':change(()=>{pinUnits(t);delete t.requote;Desk.lock(t);t.final=true;t.doneAt=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})},false);dismiss();toast('已确认报价，可在「历史」中保存报价图');break;
case 'revise':add({...cp(t),id:Math.random().toString(36).slice(2),title:t.title.slice(0,13)+' 改单'});toast('已保留原报价，现在编辑新版本');break;
case 'export':savePic();break;
case 'undo':if(!historyStack.length)return toast('当前还没有修改');state=JSON.parse(historyStack.pop());t=state.orders[state.idx];save();dismiss();toast('已撤销上一步');break;
case 'cast':{broadcastView();let url=new URL(location.href);url.searchParams.set('cast','1');url.searchParams.set('view',viewerVersion);let w=window.open(url.href,'diyxx_livestream_26','popup=true,width=1040,height=896,resizable=yes');if(!w){dialog('独立直播窗口',`<p class="note">请允许此站点弹出窗口，或在同一浏览器打开下方链接并采集其网页内容。</p><a target="_blank" href="${esc(url.href)}">打开观众画面</a>`)}else toast('在直播伴侣中选择「小鱼装机 · 观众画面」');break}
case 'paste':bulk();break;case 'fillExample':$('#bulk').value='CPU 9800X3D 盒\n微星 B850 GAMING PLUS WIFI6E\n自带 显卡 5060';match();break;
case 'match':match();break;case 'applyList':applyList();break;
}}

function unlockReady(){if(!t.final)return;add({...cp(t),id:Math.random().toString(36).slice(2),title:t.title.slice(0,13)+' 改单'});toast('已保留旧版，并另建改单')}
document.addEventListener('error', handlePhotoError, true)
if(cast){
document.body.classList.add('cast');document.title='小鱼装机 · 观众画面';board.inert=true
let initial
try{initial=JSON.parse(localStorage.getItem(broadcast))}catch{}
received(initial?.s&&initial.cues?initial:{s:stage(),cues:LiveCues.snapshot(t)})
if(bc){bc.onmessage=e=>received(e.data);bc.postMessage('hello')}window.addEventListener('storage',e=>{if(e.key===broadcast&&e.newValue)received(JSON.parse(e.newValue))})
}else{
if(bc)bc.onmessage=e=>{if(e.data==='hello')broadcastView()};
Talk.init();Desk.init();Quote.init();initZoom();
headUI()
window.LiveSound?.init()
LiveCues.initChatReminder()
startProducts()
$('#iconQ').innerHTML=I('q');draw();
document.addEventListener('click',e=>{if(e.target.id==='curtain')return backDialog();let b=e.target.closest('[data-act]');if(!b||b.disabled)return;let a=b.dataset.act;lastEdit='';if(t.final&&/^(row:|item:|price$|shipping$|paste$|try:|manual|goOwn|choose:|go$|own:)/.test(a)){let key=a.split(':')[1];unlockReady();if(a.startsWith('row:'))return openSearch(key)}act(a)});
document.addEventListener('change',e=>{if(e.target.id==='manCat')$('#iq').disabled=!['ram','fan','accessory'].includes(e.target.value)});
qEl.addEventListener('focus',()=>{if(t.final){unlockReady();qEl.focus({preventScroll:true})}});
function readQuery(){
 if(!qEl.value&&!scope){mode='';q='';sel=0;photo='';refreshBoard();drawTools();return}
 openSearch(scope,qEl.value,false)
}
qEl.addEventListener('input',e=>{if(!e.isComposing)readQuery()});
qEl.addEventListener('compositionstart',()=>{composingQuery=true});
qEl.addEventListener('compositionend',()=>{composingQuery=false;readQuery()});
qEl.addEventListener('paste',e=>{let s=e.clipboardData.getData('text');if(s.trim().includes('\n')){e.preventDefault();bulk();$('#bulk').value=s;match()}});
document.addEventListener('keydown',e=>{if(e.isComposing||e.keyCode===229)return;let key=e.key,lower=key.toLowerCase(),el=e.target;
if(modal){if(key==='Escape'){e.preventDefault();backDialog()}else if(key==='Enter'&&!el.matches('textarea,select,button')&&$('#sheet .footerBtns .primary')){e.preventDefault();$('#sheet .footerBtns .primary').click()}return}
if(el.matches('.liveMetaInput'))return
if(el.closest('.useEditor')&&key==='Escape'){e.preventDefault();Quote.collapse(true);return}
if(el.matches('.quickRemove,#toolRack button,#orders button,#top button')&&(key==='Enter'||key===' '))return
if(Desk.key(e)||Talk.key(e))return
if(el.closest('.callHead,.noteRow')&&el.tagName==='BUTTON'&&(key==='Enter'||key===' '))return
if(el.matches('input,textarea,select')&&el!==qEl){if(key==='Enter'||key==='Escape')el.blur();return}
if((e.metaKey||e.ctrlKey)&&lower==='z'&&(!q||el!==qEl)){e.preventDefault();act('undo');return}
if(e.metaKey||e.ctrlKey||e.altKey)return;
if(key==='Escape'){e.preventDefault();dismiss();return}
if(key==='/'&&(!q||el!==qEl)){e.preventDefault();unlockReady();openSearch('','');return}
if(key===' '&&mode==='item'&&el===qEl&&!qEl.value){e.preventDefault();openSearch(cur);return}
let rowMode=mode==='item'||mode==='search';if(key==='ArrowDown'||key==='ArrowUp'){e.preventDefault();let d=key==='ArrowDown'?1:-1;if(mode==='search'&&cachedResults.length){sel=(sel+d+cachedResults.length)%cachedResults.length;refreshBoard();drawTools();return}let r=rows();cur=rowMode?r[(r.indexOf(cur)+d+r.length)%r.length]:r[0];scope=cur;q='';mode='item';if(item(cur))photo=cur;draw();qEl.focus({preventScroll:true});return}
if(key==='Enter'&&(el===qEl||rowMode)){e.preventDefault();if(mode==='search'&&cachedResults.length)choose(sel,e.shiftKey);else if(q)itemUI(scope||cur,true);else if(mode==='item')seeNext(cur);else openSearch(cur);return}
if(el!==qEl&&(key.length===1&&/[a-zA-Z0-9\u4e00-\u9fa5]/.test(key))){e.preventDefault();unlockReady();openSearch(mode==='item'?cur:'',key)}
});
}
window.addEventListener('resize',()=>{scaled();placeDialog()})
if(!cast){
 window.addEventListener('scroll',placeDialog,{passive:true})
 window.visualViewport?.addEventListener('resize',placeDialog)
 window.visualViewport?.addEventListener('scroll',placeDialog)
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(placeDialog).observe($('#frame'))
}
