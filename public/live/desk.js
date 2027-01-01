'use strict';
const Desk=(()=>{
 let area='', session=null, pending=false, lastReceipt=null, publicTitle='', activeOrder='', titleDraft=null;
 let list=[], query='', filter='', cursor=0, matches=[], detailPage=0, chosen=null, fresh=false, loading=false, stale=false;
 let sync,serialLookup
 const shelf=()=>$('#shelfDesk');
 const browsing=()=>area==='load'||area==='view'
 const comparing=()=>area==='ab'
 function updateCompare(){
   if(comparing())BuildCompare.update(list,savedIds(),loading,list===Plaza6.snapshot,stale)
 }
 function compareBuilds(first){
   if(area)reset()
   qEl.blur()
   area='ab'
   shelf().hidden=false
   $('#desk').classList.add('shelving')
   board.inert=true
   BuildCompare.start(first)
   updateCompare()
   refresh()
   if(innerWidth<=980)shelf().scrollIntoView({block:'nearest'})
 }
 const pageRows=6, detailRows=10
 let backdropMarkup='', detailCount=0
 const panel=()=>board.querySelector('.plazaBox')
 // The only mirrored markup comes from the public list/preview, never the save form.
 function audience(){
   const layer=board.querySelector('.plazaLayer')?.cloneNode(true)
   if(!layer)return backdropMarkup
   const input=layer.querySelector('input')
   if(input){
     const span=document.createElement('span')
     span.className='plazaEcho'
     span.textContent=query||input.placeholder
     input.replaceWith(span)
   }
   return backdropMarkup+layer.outerHTML
 }
 function focusSquare(){
   if(browsing())panel()?.querySelector(area==='load'?'#squareQuery':'.sqConfirm')?.focus({preventScroll:true})
 }
 function mount(kind,html){
   if(!browsing()){
     if(area||modal||mode)dismiss()
     qEl.blur()
     backdropMarkup=publicBoard()
     for(const child of board.children)child.inert=true
     qEl.disabled=true
     board.insertAdjacentHTML('beforeend','<div class="plazaLayer"><section class="plazaBox" role="dialog" aria-label="载入广场配置"></section></div>')
     const layer=board.lastElementChild
     layer.addEventListener('click',e=>{if(e.target===layer)close()})
     if(innerWidth<=980)$('#frame').scrollIntoView({block:'nearest'})
   }
   area=kind
   panel().innerHTML=html
 }

 const D=(a,name,cl='sub',icon='')=>B('desk:'+a,name,icon,cl);
 const round=v=>Math.round(v*100)/100;
 // Keep historical totals and their original tax basis when the catalog changes.
 function standard(a=t){return breakdown(a).standard}
 function breakdown(a=t){
   if(!a.final)return Offer6.quote(gross(a),catalogTaxRate)
   const q=Offer6.quote(gross(a),a.lockedTaxRate??0,a.lockedRate??0)
   q.standard=a.lockedStandard??q.subtotal
   if(a.lockedTaxRate==null)q.fee=+(q.standard-q.subtotal).toFixed(2)
   return q
 }
 function feeRate(a=t){return a.final?(a.lockedRate??0):Offer6.quote(0).rate}
 function lock(a){
   a.lockedStandard=standard(a)
   a.lockedRate=feeRate(a)
   a.lockedTaxIncluded=quoteTaxIncluded(a)
   a.lockedTaxRate=catalogTaxRate
 }
 // Bind a spoken price to the specific build, independently of the display settings.
 function signature(a){
   // Keep saved discount signatures stable on orders without the optional row.
   const values=keys.filter(k=>k!=='accessory'||item(k,a)).map(k=>item(k,a)?[a.items[k]||full(item(k,a)),qty(k,a),unit(k,a),a.own.includes(k)]:null)
   // Keep existing quotes valid when only the wording changes.
   const extra=noteCost(a)
   if(extra)values.push(extra)
   return JSON.stringify(values.concat(a.shipping,a.cut,a.coupon))
 }
 function amount(a){return a.estimatedZero?0:a.deal>0&&a.dealKey===signature(a)?a.deal:null}
 function validateDeal(a){
   if(a.autoTitle&&a.autoTitle===a.title)a.title=a.autoTitle=(shortBuild(a)||'广场配单').slice(0,17)
   if(a.basis&&a.basisKey!==signature(a)){delete a.basis;delete a.basisKey}
   if(a.deal&&!amount(a)){delete a.deal;delete a.dealKey;a.requote=true}
 }
 function preview(old,next){
   if(!amount(old))return
   next.deal=Math.max(0,round(old.deal+standard(next)-standard(old)))
   if(!next.deal)next.estimatedZero=true
   next.dealKey=signature(next)
 }
 function summary(){
   const {subtotal,taxRate,tax,rate,fee}=breakdown()
   const manual=amount(t), diff=manual===null?0:round(manual-standard())
   const extra=noteCost(t)
   return [[legacyTax(t)?'配件金额（已含税）':'配件金额（未税）',money(round(subtotal-extra))],extra&&['备注金额',money(extra)],
     taxRate&&['税费 '+N(taxRate*100)+'%',money(tax)],rate&&['装机服务费 '+N(rate*100)+'%',money(fee)],
     (manual||t.shipping||t.cut||t.coupon)&&['标准售价',money(standard())],
     diff&&[diff<0?'手填优惠':'手填调价',signed(diff)],
     t.shipping&&['运费',money(t.shipping)],t.cut&&['店铺优惠','− '+money(t.cut)],t.coupon&&['平台券','− '+money(t.coupon)]].filter(Boolean)
 }
 function size(v){
   const text=N(v),digits=text.replace(/[.,]/g,'').length
   return Math.min(54,Math.floor(325/(digits+(text.length-digits)/2)))
 }
 function footer(a,st,v,msg,small,budget,hasPrice){
   const {subtotal,taxRate,tax,rate,fee,standard:val}=breakdown(a), m=amount(a)??(hasPrice?v:null)
   const label=hasPrice?'当前报价':m&&v>val?'直播报价':'优惠价'
   const baseName=taxLabel(a)+(st.count?'小计':'总价')
   const line=(text,n,extra=false)=>'<div><span>'+text+'</span><strong class="'+(N(n).length>8?'long':'')+'">'+(extra?'+':'')+money(n)+'</strong></div>'
   const fees='<div class="feeLines">'+line(legacyTax(a)?'配件已含税':'配件小计',subtotal)+
     (taxRate?line('税费 '+N(taxRate*100)+'%',tax,true):'')+
     (rate?line('装机服务费 '+N(rate*100)+'%',fee,true):'')+'</div>'
   const left='<div class="totalButton"><span>'+baseName+'</span><b style="font-size:'+size(val)+'px"><i>¥</i>'+N(val)+'</b></div>'
   const middle=a.final&&!m?'<div class="billSeal">'+I('ok',24)+' 报价已确认</div>':
     '<div class="dealBox"><button data-act="price" class="dealButton '+(m?'quoted':'')+'" aria-label="手填优惠价"><span>'+label+(a.final?'':I('edit',17))+'</span><b style="font-size:'+size(m||0)+'px"><i>¥</i>'+(m?N(m):'<em></em>')+'</b></button></div>'
   if(!hasPrice&&!a.budget&&!st.count&&!st.e.length)small=a.own.length?'自带配件不计价':a.final?'报价已确认':'按当前清单计价'
   if(!hasPrice&&m&&v<val&&!st.count&&!st.e.length)small='已省 '+money(round(val-v))
   if(a.requote&&!st.count&&!st.e.length)small='配件已更新 · 待报价'
   const balance=budget?LiveCues.mark(budget):'<strong>'+esc(msg)+'</strong>'
   return fees+left+middle+'<div class="balance">'+balance+'<small>'+esc(small)+'</small></div>'
 }
 function edit(){
   if(modal||mode==='search'||mode==='talk')dismiss()
   if(!gross())return toast('先选配件，再填写优惠价')
   const box=$('#board .dealBox')
   if(!box||$('#liveDeal'))return
   let el=document.createElement('input'), order=t, canceled=false, done=false
   el.id='liveDeal';el.type='text';el.setAttribute('aria-label','优惠后总价');el.inputMode='decimal'
   el.maxLength=14;el.autocomplete='off';el.value=amount(t)||''
   box.append(el)
   function finish(){
     if(done||canceled||order!==t)return
     done=true
     const s=el.value.normalize('NFKC').trim().replace(/^[¥￥]\s*/,'')
     const v=+s.replace(/,/g,'')
     el.remove()
     if(s&&(!/^(?:\d{1,7}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,2})?$/.test(s)||v<=0||v>=10000000)){Quote.display();return toast('请输入有效总价，最多两位小数。已保留原报价')}
     if(v===(amount(t)||0)&&!t.requote)return Quote.display()
     change(()=>{
       if(v){t.cut=0;t.coupon=0;t.shipping=0;t.deal=v;t.dealKey=signature(t)}
       else {delete t.deal;delete t.dealKey}
       delete t.requote
     })
     // Leave other click targets in place until their click has dispatched.
     const bill=$('#board footer.bill')
     if(bill)bill.outerHTML=bottom(t,statuses(),false)
     broadcastView()
     const label=$('#checkout .title strong')
     if(label)label.textContent='推荐报价'
     setTimeout(()=>{if(!cast&&!area&&order===t&&!$('#liveDeal')){planUI();checkout()}},120)
   }
   el.addEventListener('keydown',e=>{
     if(e.isComposing)return
     if(e.key==='Escape'||e.key==='Enter'){
        e.preventDefault();e.stopPropagation()
        if(e.key==='Escape'){canceled=true;el.remove();Quote.display()}else finish()
     }
   })
   const fitInput=()=>{el.style.fontSize=Math.min(47,Math.floor(338/Math.max(1,el.value.length)))+'px'}
   fitInput()
   el.addEventListener('input',()=>{fitInput();const n=Quote.parseMoney(el.value);Quote.display(n>0?n:null)})
   el.addEventListener('blur',finish)
   el.focus({preventScroll:true});el.select()
 }
 function checkout(){
   const text=$('#quoteDetails')
   if($('#checkout .liveMetaInput')||$('#liveDeal'))return
   const profit='<div id="profit" aria-live="polite">'+Quote.margin(t)+'</div>'
   if(t.final){
     text.innerHTML='<div class="title"><strong>已确认 '+money(pay())+'</strong>'+B('revise','修改报价','','sub')+'</div>'+profit
     return
   }
   const r=breakdown(),v=r.subtotal
   const data=[{name:taxLabel(t)+'标准价',price:r.standard},...r.tiers.filter(row=>row.multiplier!==1)]
   const hint=r.source==='live'?'后台方案':r.source==='cached'?'上次同步':'12/14 快照'
   const bill='<div class="tiers">'+data.map(row=>'<div title="'+esc(row.name)+'"><span>'+esc(row.name)+'</span><b>'+(v?money(row.price):'—')+'</b></div>').join('')+'</div>'
   text.innerHTML='<div class="title"><strong>'+(t.requote?'请重新报价':'推荐报价')+'</strong>'+D('syncOffer',hint+' · 含 '+N(r.rate*100)+'% 服务费','sub offerNote')+'</div>'+bill+profit
 }
 function reset(){
   const wasOpen=browsing(),wasComparing=comparing()
   if(wasComparing){
     BuildCompare.reset()
     board.inert=false
   }
   if(wasOpen){
     serialLookup?.abort()
     board.querySelector('.plazaLayer')?.remove()
     for(const child of board.children)child.inert=false
     qEl.disabled=false;backdropMarkup=''
   }
   area='';shelf().hidden=true;shelf().replaceChildren();$('#desk').classList.remove('shelving')
   if(wasOpen||wasComparing)refreshBoard()
 }
 function head(title,back='back',name='返回配单'){
   return '<div class="title"><strong>'+title+'</strong>'+D(back,name+' <kbd>Esc</kbd>','returnBtn')+'</div>'
 }
 function open(kind){
   if(browsing())reset()
   if(mode||modal)dismiss()
   area=kind;shelf().hidden=false;$('#desk').classList.add('shelving')
   shelf().scrollTop=0
   if(innerWidth<=980)requestAnimationFrame(()=>shelf().scrollIntoView({block:'nearest'}))
 }
 function close(){
   const restore=browsing(),fromCompare=comparing();reset()
   if(fromCompare){
     const dest=mode==='search'||mode==='item'?qEl:$('#orders .abEntry')
     dest?.focus({preventScroll:true})
   }
   if(restore)$('#orders .plazaLink')?.focus({preventScroll:true})
   if(innerWidth<=980)$('#frame').scrollIntoView({block:'start'})
 }
 function source(){
   const label=loading?'同步中':list===Plaza6.snapshot?'12/14 旧快照':stale?'同步不全':fresh?'广场最新':'待同步'
   return '<span>'+label+' · '+matches.length+' 套</span>'+D('refresh','刷新','sub')
 }
 function load(start=true){
   if(start){query='';filter='';cursor=0;chosen=null}
   mount('load','<div class="title"><strong>配置广场</strong>'+D('ab','配置单对比','sbtn abPlaza','switch')+D('back','返回配单 <kbd>Esc</kbd>','returnBtn')+'</div>'+
    '<div class="plazaSearch">'+I('q',26)+'<input id="squareQuery" placeholder="搜标题、型号、金额或单号后 8 位" aria-label="搜索广场配置" maxlength="64" autocomplete="off" spellcheck="false">'+D('clearQuery','清空','sub clearSquare')+'</div>'+
    '<div class="plazaFilter"><div class="sqTabs">'+[['','最新'],['today','今天'],['saved','本机已存'],['recommended','推荐'],['streamer','官方及主播'],['showcase','晒单']].map(([key,s])=>D('f:'+key,s,'sqTab '+(key===filter?'selected':''))).join('')+'</div>'+
    '<div class="between sqMinor" id="sqCount"></div></div><div id="sqList"></div><div class="plazaBar"><span>↑ ↓ 选择　回车看明细</span><div class="sqPager"></div></div>')
   const inp=$('#squareQuery');inp.value=query
   function find(){
     // Do not mirror phone numbers or contact information typed by mistake.
     const v=inp.value
     if(/1[3-9][0-9]{9}|@|微信|电话|联系方式|收件地址|https?:/i.test(v.normalize('NFKC').replace(/[ -]/g,''))){
       inp.value=query;toast('搜索会上屏，请只输入配置单号、标题或型号');return
     }
     query=v;cursor=0;chosen=null;renderList();findSerial()
   }
   inp.addEventListener('input',e=>{if(!e.isComposing)find()})
   inp.addEventListener('compositionend',find)
   renderList(!start);focusSquare()
   if(start)refresh()
 }
 // An older identical build may be folded out of the public list.
 // Request only complete serials, never free text typed on stream.
 async function findSerial(){
   serialLookup?.abort()
   const serial=query.trim().replace(/^#/,'').toUpperCase()
   if(!/^(?:CFG-\d{8}-)?[0-9A-F]{8}$/.test(serial)||list.some(x=>x.serial===serial||x.serial.endsWith('-'+serial)))return
   const controller=serialLookup=new AbortController()
   try{
     const rows=await Plaza6.refresh({serial,signal:controller.signal})
     if(!controller.signal.aborted&&area==='load'){
       const found=rows.filter(x=>x.serial===serial||x.serial.endsWith('-'+serial))
       const extra=found.filter(x=>!list.some(item=>item.id===x.id))
       if(extra.length)showRows([...list,...extra],false)
     }
   }catch{if(!controller.signal.aborted&&area==='load')toast('单号查询未完成，请刷新重试')}
 }
 function savedIds(){
   return new Set([lastReceipt?.id,state.latestPublishedId,...(state.publishedIds||[]),...state.orders.map(a=>a.published?.id)].filter(Boolean))
 }
 // Public results are grouped by identical builds. Resolve omitted receipt IDs
 // against the public detail endpoint; never substitute local, editable orders.
 async function recoverSaved(rows,signal){
   const missing=savedIds()
   for(const row of rows)missing.delete(row.id)
   const ids=[...missing]
   let failed=false
   for(let i=0;i<ids.length;i+=3){
     if(signal.aborted)return
     const batch=await Promise.allSettled(ids.slice(i,i+3).map(id=>readPublic(id,signal)))
     for(const result of batch){
       if(result.status==='rejected'){failed=true;continue}
       const row=Plaza6.saved(result.value)
       if(row)rows.push(row)
     }
   }
   return failed
 }
 function showRows(rows,partial){
   const seen=new Set(rows.map(x=>x.id))
   list=partial?[...rows,...list.filter(x=>!seen.has(x.id))]:rows
   updateCompare()
   if(area!=='load')return
   const prev=matches[cursor]
   if(prev&&(cursor||chosen))chosen=prev
   renderList(!!chosen)
 }
 async function refresh(){
   if(loading)return
   const controller=sync=new AbortController()
   loading=true
   if(!fresh&&list===Plaza6.snapshot)list=[]
   if(area==='load')renderList()
   updateCompare()
   try{
     const rows=await Plaza6.refresh({signal:controller.signal,onProgress:items=>{
       if(controller.signal.aborted)return
       fresh=true;showRows(items,true)
     }})
     if(controller.signal.aborted)return
     fresh=true
     if(rows.length<=100)showRows(rows,true)
     const failed=await recoverSaved(rows,controller.signal)
     if(controller.signal.aborted)return
     stale=failed
     showRows(rows,false)
     if(failed&&area==='load')toast('部分已存配单暂时无法核对，请刷新重试')
     if(area==='load')findSerial()
   }catch{
     if(controller.signal.aborted)return
     stale=true
     const latest=lastReceipt?.id||state.latestPublishedId
     if(latest&&!list.some(x=>x.id===latest)){
       const row=Plaza6.saved(await readPublic(latest,controller.signal).catch(()=>null))
       if(controller.signal.aborted)return
       if(row)showRows([row],true)
     }
     if(!fresh&&!list.length)list=Plaza6.snapshot
     if(area==='load')toast(list===Plaza6.snapshot?'未连上广场，旧快照不含近期配单':'同步不完整，已保留读到的配单，请刷新重试')
   }finally{
     if(sync===controller){
       loading=false
       if(area==='load')renderList(!!chosen)
       updateCompare()
     }
   }
 }
 function renderList(restore=false){
   const latest=lastReceipt?.id||state.latestPublishedId
   const saved=savedIds()
   const today=Plaza6.localStamp(new Date().toISOString()).date
   matches=Plaza6.search(list,query).filter(x=>{
     if(filter==='saved')return saved.has(x.id)
     if(filter==='today')return x.date===today
     return !filter||x[filter]
   })
   matches.sort((a,b)=>Number(b.id===latest)-Number(a.id===latest)||(b.date+b.time).localeCompare(a.date+a.time))
   if(restore&&chosen)cursor=Math.max(0,matches.findIndex(x=>x.id===chosen.id))
   cursor=Math.min(cursor,Math.max(0,matches.length-1))
   $('#sqCount').innerHTML=source()
   panel().querySelector('.clearSquare').hidden=!query
   renderRows()
 }
 function pager(page,count){
   const btn=(v,label,off)=>'<button type="button" data-act="desk:page:'+v+'" '+(off?'disabled':'')+'>'+label+'</button>'
   return count<=1?'':btn(-1,'上一页',!page)+'<b>'+(page+1)+' / '+count+'</b>'+btn(1,'下一页',page===count-1)
 }
 function renderRows(){
   const page=Math.floor(cursor/pageRows),start=page*pageRows
   $('#sqList').innerHTML=matches.slice(start,start+pageRows).map((x,n)=>{
     const i=start+n, type=x.showcase?'晒单':x.recommended?'推荐':x.streamer?'官方 / 主播':''
     const title=x.title||'装机配置'
     const desc=[x.cpu,x.gpu].filter(Boolean).join(' + ')
     const latest=x.id===(lastReceipt?.id||state.latestPublishedId)
     const sub=[latest?'最近保存':'',x.date+(x.time?' '+x.time:''),x.serial&&'#'+x.serial.split('-').pop(),type,desc&&compact(title)!==compact(desc)?desc:''].filter(Boolean).join(' · ')
     return '<button type="button" class="sqRow '+(cursor===i?'picked':'')+'" data-act="desk:view:'+i+'" aria-pressed="'+(cursor===i)+'">'+
       '<div><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></div>'+
       (x.issues.length?'<em>需核对</em>':'<em></em>')+'<strong>'+(x.price?money(x.price):'待核价')+'</strong></button>'
   }).join('')||'<div class="sqEmpty">'+(loading?'正在同步最新配单…':stale?'同步未完成，请刷新后再查':filter==='saved'?'本机暂无匹配的公开单，换设备请在「最新」里搜标题或单号':'没有匹配的配单，请检查筛选条件或单号')+'</div>'
   panel().querySelector('.sqPager').innerHTML=pager(page,Math.ceil(matches.length/pageRows))
   broadcastView()
 }
 function pageBy(step){
   if(area==='load'){
      cursor=Math.max(0,Math.min(Math.max(0,matches.length-1),(Math.floor(cursor/pageRows)+step)*pageRows))
      renderRows();focusSquare()
   }else if(area==='view'){
     detailPage=Math.max(0,Math.min(detailCount-1,detailPage+step))
     details(chosen,true)
   }
 }
 function publicRows(a){
   const rows=keys.filter(k=>item(k,a)).map(k=>'<div class="sqPart"><span>'+cats[k]+'</span><b>'+esc(full(item(k,a)))+(qty(k,a)>1?' ×'+qty(k,a):'')+'</b><em>'+markPrice(k,a)+'</em></div>')
   if(a.noteText||noteCost(a))rows.push('<div class="sqPart"><span>备注</span><b>'+esc(a.noteText||'定制加项')+'</b><em>'+money(noteCost(a))+'</em></div>')
   return rows
 }
 function details(x,keep=false){
   if(!x)return
   chosen=x
   if(!keep)detailPage=0
   const a=base(Plaza6.toOrder(x)), count=Object.keys(parts(a)).length
   const omitted=x.parts.filter(p=>p.unsupported)
   const msg=[...new Set(x.issues)]
   const rows=publicRows(a).concat(
     omitted.map(p=>'<div class="sqPart"><span>附加</span><b>'+esc((p.b||'')+' '+(p.n||p.c))+'</b><em>不带入</em></div>'))
   detailCount=Math.max(1,Math.ceil(rows.length/detailRows))
   const group=rows.slice(detailPage*detailRows,(detailPage+1)*detailRows)
   mount('view',head('配置明细','list','返回列表')+
    '<div class="plazaLead"><div><strong>'+esc(x.title)+'</strong><small>'+esc(x.serial||x.date)+'</small></div>'+
    '<div class="sqPrices"><span>广场原价'+(x.taxIncluded==null?'':x.taxIncluded?'（含税）':'（未税）')+'<b>'+(x.price?money(x.price):'—')+'</b></span><span>当前'+taxLabel(a)+'标准价<b>'+money(standard(a))+'</b></span></div></div>'+
    (msg.length?'<p class="sqWarn">'+esc(msg.join(' · '))+'</p>':'')+
    '<div class="plazaParts">'+group.join('')+'</div>'+
    '<div class="plazaBar">'+(detailCount>1?'<div class="sqPager">'+pager(detailPage,detailCount)+'</div>':'<span>保留原单，优惠价需重新填写</span>')+
    (count?D('import','载入为新单','btn primary sqConfirm'):D('list','返回配置列表','btn sqConfirm'))+'</div>')
   panel().querySelector('.sqConfirm').focus({preventScroll:true})
   broadcastView()
 }
 function importOrder(){
   const a=base(Plaza6.toOrder(chosen))
   if(!Object.keys(parts(a)).length)return
   if(!chosen.title)a.title=a.autoTitle=(shortBuild(a)||'广场配单').slice(0,48)
   a.budget=0
   a.plazaSerial=chosen.serial||chosen.id;a.omitted=chosen.parts.filter(p=>p.unsupported).length
   const warning=chosen.issues.length
   add(a)
   toast(warning?'已载入新单，请核对明细':'已载入新单，原单已保留',true)
   if(innerWidth<=980)$('#frame').scrollIntoView({block:'start'})
 }
 function shortBuild(a){
   const u=item('cpu',a),g=item('gpu',a)
   const cpu=u?.n?.match(/\d{3,5}(?:X3D|KF|KS|[FKXG])?/i)?.[0]
   const gpu=g?.s?.gpuChip||g?.n?.match(/(?:RTX|RX|GTX)?\s*\d{4}\s*(?:Ti|XT|Super)?/i)?.[0]?.trim()
   return [cpu,gpu].filter(Boolean).join(' + ').toUpperCase()
 }


 // Only the reviewed public title goes to the square. Never submit the local nickname.
 function payload(a,title){
   const meta={v:1,game:a.game,res:a.res,own:[],unitPrices:{},ownIds:{},priceIds:{},quotedPrices:{},quotedTotal:pay(a),taxIncluded:quoteTaxIncluded(a)}
   if(!legacyTax(a)){
     const {subtotal,taxRate,tax,rate,fee}=breakdown(a)
     Object.assign(meta,{unitTaxIncluded:false,subtotal,taxRate,tax,serviceFeeRate:rate,serviceFee:fee})
   }
   if(a.activeGameName && window.ReviewedFPS?.games.some(g=>g.zh===a.activeGameName))meta.gameName=a.activeGameName
   const out={title,totalPrice:pay(a),description:'',items:{},status:'published',tags:[],isRecommended:false,buildMeta:{liveDesk:meta}}
   const ids={cpu:'cpuId',gpu:'gpuId',mainboard:'mbId',ram:'ramId',disk:'diskId',power:'psuId',case:'caseId',cooling:'coolId',monitor:'monId'}
   for(const k of keys){
      const p=item(k,a)
      if(!p)continue
      const n=qty(k,a),own=a.own.includes(k),id=Plaza6.uuid(a.items[k])
      const price=unit(k,a)
      meta.quotedPrices[k]=own?0:price
      if(id&&ids[k])out[ids[k]]=id
      if(own||!id||price!==p.p||(!a.final&&a.prices[k]!=null)){
        out.items[k]={isCustom:true,name:full(p)+(own?'（自带）':''),price:own?0:price,quantity:n}
        if(own){meta.own.push(k);if(id)meta.ownIds[k]=id}
        else if(id){meta.unitPrices[k]=price;meta.priceIds[k]=id}
      }else out.items[k]=n>1?{id,quantity:n}:id
   }
   // Older clients have one accessory slot. Keep both lines separately for
   // the live desk and give those clients a single correctly priced line.
   if(out.items.accessory)meta.extraItem=out.items.accessory
   if(a.noteText||noteCost(a)){
     const note={isCustom:true,name:a.noteText||'定制加项',price:noteCost(a),quantity:1}
     if(meta.extraItem){
       meta.note=note
       const count=qty('accessory',a)
       const name=full(item('accessory',a))+(count>1?' ×'+count:'')+(a.own.includes('accessory')?'（自带）':'')
       out.items.accessory={isCustom:true,name:name+' + '+note.name,price:+(cost('accessory',a)+note.price).toFixed(2),quantity:1}
     }else{
       out.items.accessory=note
       meta.quotedPrices.accessory=note.price
     }
     if(!a.noteText)meta.notePriceOnly=true
   }
   return out
 }
 const reprice='配件或价格已变动。请确认当前合计，或重新填优惠价。'
 function blockReason(){
   const st=statuses(t)
   if(!Object.keys(parts(t)).length)return '请先选择要保存的配件'
   const unavailable=keys.filter(k=>t.items[k]&&!t.own.includes(k)&&(!item(k)||item(k).unavailable))
   if(unavailable.length)return unavailable.map(k=>cats[k]).join('、')+'未在当前商品库中，请同步或重新选配'
   if(Plaza6.sensitiveNote(t.noteText)||Plaza6.sensitiveNote(t.manual.accessory?.n))return '备注中可能有客户信息，请删除后再发布。'
   if(keys.some(k=>t.manual[k]&&/型号缺失 · 待核价/.test(t.manual[k].n)))return '请先补齐缺失的配件型号'
   if(st.p.length)return '请先核对'+st.p.map(k=>cats[k]).join('、')+'的价格'
   if(st.e.length)return '请先解决兼容冲突 · '+st.e[0].name
   if(pay()<=0)return '请先核对总价'
   if(t.requote)return reprice
   return ''
 }
 function savePanel(start=false){
   if(start){
     const typed=t.title?.trim()
     publicTitle=titleDraft?.id===t.id&&titleDraft.source===t.title?titleDraft.value:
       typed&&typed!=='新配单'&&!Plaza6.sensitiveNote(typed)?typed.slice(0,48):(shortBuild(t)||'小鱼装机')+' 装机单'
     activeOrder=JSON.stringify([t,pay(t)])
   }
   open('save')
   const reason=blockReason(), st=statuses(t)
   const review=publicRows(t)
   shelf().innerHTML=head('保存到配置广场')+'<div class="sqScroll sqSave">'+
     '<div class="sqLead"><small>'+(amount(t)?'公开总价 · 已手填':'公开总价 · 当前合计')+'</small><b>'+money(pay())+'</b></div>'+
     (reason?'<p class="sqWarn">'+esc(reason)+'</p>':'')+
     (t.omitted?'<p class="sqWarn">原单有 '+t.omitted+' 项附件未带入，发布时仅含下列配件。</p>':'')+
     (st.miss.length?'<p class="sqWarn">未选'+st.miss.map(k=>cats[k]).join('、')+'。仅发布现有配件。</p>':'')+
     field('sqTitle','公开标题',publicTitle,'text','maxlength="48" autocomplete="off"')+
     '<details class="sqReview"><summary>核对公开明细 · '+review.length+' 项</summary>'+review.join('')+'</details>'+
     '<p class="sqCopy">发布后所有人可见。请核对标题、手填型号和备注，避免写入客户信息。昵称、预算、毛利、手填总成本和优惠方案不会公开。</p>'+
     (reason?'':session?'<div class="between sqAccount"><span>发布账号　<b>'+esc(session.name)+'</b></span>'+D('logout','退出')+'</div>':
     '<div class="sqLogin"><strong>登录 DIYXX</strong><p class="sqCopy">账号密码直接发送至 diyxx.com，本页仅在当前会话内保持登录。</p>'+
     field('sqUser','用户名','','text','autocomplete="off" maxlength="120" spellcheck="false"')+
     field('sqPassword','密码','','password','autocomplete="off" maxlength="256"')+'</div>')+
     '</div><div id="sqError" role="status"></div>'+
     (reason===reprice?D('deal','重新填优惠价','btn fill')+D('acceptTotal','按当前合计 '+money(pay())+' 继续','btn primary fill'):
      reason?D('back','返回配单调整','btn primary fill'):session?
      D('publish','确认保存并公开','btn primary fill'):D('login','登录后核对 · 尚未保存','btn primary fill'))
   $('#sqTitle').addEventListener('input',e=>{
     publicTitle=e.target.value
     titleDraft={id:t.id,source:t.title,value:publicTitle}
   })
 }
 function success(receipt){
   open('receipt')
   shelf().innerHTML=head('配置广场')+'<div class="sqDone">'+I('ok',42)+
     '<strong>'+(!receipt.verified?'已收到保存回执':receipt.dupe?'广场已有这张配单':'已保存到配置广场')+'</strong><span>'+esc(receipt.title)+
     '</span><b>'+money(receipt.price)+'</b><small>'+esc(receipt.serial)+'</small>'+
     (receipt.verified?D('savedDetail','查看刚保存的配单','btn fill')+D('abSaved','用这单做 A 对比','btn fill','switch'):
       '<p class="sqWarn">'+(receipt.mismatch?'广场明细与提交内容不一致，请核对单号，勿重复发布。':'已收到单号，暂未核实广场记录。')+'</p>'+D('verify','按单号重新核对','btn fill'))+'</div>'+
     '<div class="between">'+D('logout','退出 DIYXX')+D('back','继续写单','btn primary')+'</div>'
 }
 async function readPublic(id,signal){
   const controller=new AbortController(),cancel=()=>controller.abort(),timer=setTimeout(cancel,6000)
   signal?.addEventListener('abort',cancel,{once:true})
   try{
     const r=await fetch('https://diyxx.com/api/configs/'+encodeURIComponent(id),{
       credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal
     })
     if(r.status===404)return null
     if(!r.ok)throw Error('暂时无法核对单号')
     const data=await r.json()
     return data?.id===id&&data.status==='published'?data:null
   }finally{
     clearTimeout(timer)
     signal?.removeEventListener('abort',cancel)
   }
 }
 // Compare the stored content, independent of JSON key order and server-added fields.
 function sameBuild(data,draft){
   const equal=(a,b)=>a===b||!!(a&&b&&typeof a==='object'&&typeof b==='object'&&
     Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&
     Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k])))
   const sent=cp(draft)
   return equal(data.items,sent.items)&&equal(data.buildMeta?.liveDesk,sent.buildMeta.liveDesk)
 }
 async function verifyReceipt(receipt){
   try{
     const data=await readPublic(receipt.id)
     if(!data||data.title!==receipt.title||data.totalPrice!==receipt.price||data.userId!==session?.id)return
     receipt.mismatch=!sameBuild(data,receipt.draft)
     if(receipt.mismatch)return
     const row=Plaza6.saved(data)
     if(!row)return
     if(list===Plaza6.snapshot)list=[]
     list=[row,...list.filter(x=>x.id!==row.id)]
     receipt.verified=true
   }catch{ /* Keep the successful POST receipt. Retry only the read. */ }
 }
 async function post(path,data,auth){
   const headers={'Content-Type':'application/json'}
   if(auth)headers.Authorization='Bearer '+auth
   const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),16000)
   try{
     const r=await fetch('https://diyxx.com/api/'+path,{method:'POST',body:JSON.stringify(data),headers,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:controller.signal})
     if(!r.ok)throw {code:r.status}
     return await r.json()
   }finally{clearTimeout(timeout)}
 }
 function notice(text){
   if($('#sqError'))$('#sqError').textContent=text
 }
 async function submit(login){
   if(area!=='save'||pending)return
   if(blockReason()){savePanel();return}
   publicTitle=$('#sqTitle').value.trim()
   if(JSON.stringify([t,pay(t)])!==activeOrder){
     savePanel(true)
     return notice('报价已有变化，请重新核对总价')
   }
   if(!publicTitle.trim())return notice('请填写公开标题')
   const contact=/(?:^|\D)1[3-9]\d{9}(?!\d)|微信[号：:]|手机号|联系方式|\S+@\S+\.\S+/i
   if(Plaza6.sensitiveNote(publicTitle)||contact.test(publicTitle)||keys.some(k=>t.manual[k]&&contact.test(full(t.manual[k]))))return notice('标题或手填配件中可能有联系方式，请删除后再发布。')
   if(login){
     if(session||!$('#sqUser')?.value.trim()||!$('#sqPassword')?.value)return notice('请填写 DIYXX 用户名和密码')
   }else if(!session)return
   pending=true;notice(login?'正在登录…':'正在保存，请稍候…')
   shelf().querySelectorAll('button,input').forEach(x=>x.disabled=true)
   try{
     if(login){
       const info={username:$('#sqUser').value.trim(),password:$('#sqPassword').value}
       $('#sqPassword').value=''
       const result=await post('auth/login',info)
       if(!result?.access_token||!result.user?.id)throw {code:401}
       session={token:result.access_token,id:result.user.id,name:result.user.username||'DIYXX 用户'}
       savePanel();notice('登录成功，尚未保存。请核对后点「确认保存并公开」。')
     }else{
       const draft=payload(t,publicTitle.trim())
       const data=await post('configs',draft,session.token)
       if(!data?.id||data.status!=='published'||data.userId!==session.id){
         session=null;savePanel();return notice('未确认以当前账号发布，请在广场核对后重新登录。')
       }
       if(data.title!==draft.title||data.totalPrice!==draft.totalPrice){
         return notice('回执与提交内容不一致，请核对广场单号 '+(data.serialNumber||data.id))
       }
       const receipt={id:data.id,serial:data.serialNumber||data.id,title:data.title,price:data.totalPrice}
       t.title=receipt.title
       delete t.autoTitle
       t.published=receipt
       // A read started before this save must not overwrite the receipt.
       sync?.abort();sync=null;loading=false
       state.publishedIds=[...new Set([receipt.id,state.latestPublishedId,...(state.publishedIds||[])].filter(Boolean))]
       state.latestPublishedId=receipt.id
       titleDraft=null
       save()
       try{localStorage.setItem('diyxx-configs-changed',String(Date.now()))}catch{}
       lastReceipt={...receipt,draft,dupe:!!data.deduplicated,verified:false}
       notice('已收到单号，正在核对广场记录…')
       await verifyReceipt(lastReceipt)
       success(lastReceipt)
       draw()
     }
   }catch(error){
     if([401,403].includes(error?.code)){
       session=null;savePanel();notice(login?'登录失败，请核对账号和密码或账号状态。':'登录已失效，请重新登录。')
     }else if(error?.code===429)notice('操作过于频繁，请稍后重试。')
     else if([400,422].includes(error?.code))notice(login?'登录信息有误，请核对后重试。':'未保存。请核对标题、配件和总价后重试。')
     else notice(login?'暂时无法连接 DIYXX，请稍后再试。':'暂未确认保存结果，请先去配置广场核对，避免重复发布。')
   }finally{
     pending=false;shelf().querySelectorAll('button,input').forEach(x=>x.disabled=false)
   }
 }
 function act(action){
   if(pending)return
   const [cmd,arg]=action.split(':')
   if(comparing()&&cmd.startsWith('ab'))return BuildCompare.act(cmd,arg)
   switch(cmd){
     case 'ab':compareBuilds();break
     case 'abSaved':if(lastReceipt?.verified)compareBuilds(list.find(x=>x.id===lastReceipt.id));break
     case 'syncOffer': syncOffer(true);break
     case 'load': load();break
     case 'refresh': refresh();break
     case 'clearQuery': serialLookup?.abort();query='';cursor=0;chosen=null;load(false);break
     case 'page': pageBy(+arg);break
     case 'f': filter=arg;cursor=0;chosen=null;load(false);break
     case 'view': cursor=+arg;details(matches[cursor]);break
     case 'list': load(false);break
     case 'import': if(area==='view')importOrder();break
     case 'back': close();break
     case 'deal': close();edit();break
     case 'acceptTotal':
       if(area!=='save'||blockReason()!==reprice)break
       if(activeOrder!==JSON.stringify([t,pay(t)])){savePanel(true);notice('合计有变动，请重新核对');break}
       change(()=>{delete t.requote},false)
       draw();savePanel(true)
       break
     case 'savedDetail':{
       const row=list.find(x=>x.id===lastReceipt?.id)
       if(row){query='';filter='';cursor=0;details(row)}
       else load()
       break
     }
     case 'verify':
       if(!lastReceipt||area!=='receipt')break
       pending=true
       verifyReceipt(lastReceipt).finally(()=>{pending=false;success(lastReceipt)})
       break
     case 'save': savePanel(true);break
     case 'login': submit(true);break
     case 'publish': submit(false);break
     case 'logout': session=null;lastReceipt=null;if(area==='receipt')close();else savePanel();break
   }
 }
 function key(e){
   const k=e.key
   if(e.target.id==='liveDeal')return true
   if(!area)return false
   if(pending)return true
   if(k==='Escape'){e.preventDefault();if(area==='view')load(false);else close();return true}
   if(comparing())return BuildCompare.key(e)
   if(browsing()&&(k==='PageUp'||k==='PageDown')){e.preventDefault();pageBy(k==='PageUp'?-1:1);return true}
   if(browsing()&&k==='Enter'&&e.repeat){e.preventDefault();return true}
   if(e.target.matches('button,a,summary'))return true
   if(area==='load'&&['ArrowDown','ArrowUp','Enter'].includes(k)){
      e.preventDefault()
      if(k==='Enter'){if(!e.repeat)details(matches[cursor])}
      else if(matches.length){cursor=(cursor+(k==='ArrowDown'?1:-1)+matches.length)%matches.length;renderRows()}
   }else if(area==='view'&&k==='Enter'&&!e.repeat){e.preventDefault();importOrder()}
   else if(area==='save'&&k==='Enter'&&!e.repeat){
     e.preventDefault()
     if(e.target.id==='sqTitle')shelf().querySelector(session?'[data-act="desk:publish"]':'#sqUser')?.focus()
     else if(e.target.id==='sqUser')$('#sqPassword').focus()
     else if(e.target.id==='sqPassword')submit(true)
   }
   return true
 }
 async function syncOffer(notify=false){
   const before=feeRate()
   const ok=await Offer6.refresh()
   if(!t.final&&feeRate()!==before){
     if(area==='view')details(chosen,true)
     if(area==='save'&&!pending){
       activeOrder=JSON.stringify([t,pay(t)])
       const price=shelf().querySelector('.sqLead b')
       if(price)price.textContent=money(pay(t))
       notice('服务费率已更新，请核对总价')
     }
     if(!browsing()&&!$('#board input')&&mode!=='talk'){
       refreshBoard()
       if(mode==='search')drawTools()
     }
     planUI()
   }
   if(!t.final)checkout()
   if(notify)toast(ok?'后台报价已更新':'无法更新，继续使用已有方案')
 }
 function init(){
   // Keep the same button and focus when editing an order or refreshing prices.
   const actions=$('#quoteActions')
   actions.innerHTML=D('save','保存到广场','btn primary','save')
   actions.append(LiveCues.createTimer())
   syncOffer()
   window.addEventListener('storage',e=>{
     if(e.key==='diyxx-configs-changed'&&(area==='load'||comparing())&&!loading)refresh()
   })
   document.addEventListener('click',e=>{
     if(pending&&!e.target.closest('#shelfDesk,.callTimer')){e.preventDefault();e.stopImmediatePropagation()}
   },true)
   window.addEventListener('pagehide',()=>{session=null;if(area==='save'||area==='receipt')reset()})
 }
 return {act,key,init,standard,breakdown,feeRate,lock,browsing,comparing,audience,focusSquare,signature,amount,validateDeal,preview,summary,footer,edit,checkout,reset,active:()=>!!area,busy:()=>pending}
})();
