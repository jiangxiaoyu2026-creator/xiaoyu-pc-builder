'use strict';
// The header is mirrored. Prices used for margin calculations live only in #checkout.
const Quote=(()=>{
 const scenarios=['游戏','直播','生产力','实用','颜值','海景房']
 const fields={title:'配单标题',nickname:'连麦昵称',budget:'预算',basis:'整单实际成本',noteText:'备注内容',notePrice:'备注金额'}
 const picked=a=>scenarios.filter(s=>a.uses?.includes(s))
 const chips=a=>scenarios.map((s,i)=>{
   const selected=a.uses?.includes(s)||false
   return '<button type="button" data-act="meta:tag:'+i+'" class="useChip" aria-pressed="'+selected+'"><i>'+I('ok',15)+'</i>'+s+'</button>'
 }).join('')
 function cell(k,a){
   const val=a[k], nick=k==='nickname', title=k==='title', budget=k==='budget'
   const empty=title?(!val||val==='新配单'):!val
   const name=title?(empty?'填写配单标题':val):nick?val||'选填':val?money(val):'待定'
   const length=Array.from(String(name)).reduce((n,c)=>n+(/[^\x00-\xff]/.test(c)?1:.58),0)
   const px=nick?17:budget?Math.min(34,Math.floor(204/length)):Math.max(19,Math.min(29,Math.floor(370/length)))
   return '<div class="metaWrap wrap-'+k+'"><button type="button" class="metaCell mc-'+k+(empty?' isEmpty':'')+'" data-act="meta:'+k+'" aria-label="'+fields[k]+' · '+esc(name)+'" title="'+esc(fields[k]+' · '+name)+'">'+
    (budget?'<small>预算</small>':nick?'<small>连麦昵称</small>':'')+
    '<b style="font-size:'+px+'px">'+esc(name)+'</b></button></div>'
 }
 function needs(a){
   const list=picked(a), label=list.slice(0,2).join(' · ')+(list.length>2?' +'+(list.length-2):'')
   return '<button type="button" class="useSummary'+(list.length?'':' isEmpty')+'" data-act="meta:needs" aria-expanded="false" title="'+(list.join(' · ')||'选择装机需求')+'"><span>'+(label||'选需求')+'</span>'+I('down',19)+'</button>'
 }
 function header(a){
   return '<header class="sHead callHead"><img class="liveMark" src="logo.svg" alt="小鱼装机 DIYXX">'+
    '<div class="callIdentity"><div class="callLine">'+cell('title',a)+needs(a)+'</div></div>'+
    cell('budget',a)+'</header>'
 }
 function noteRow(a){
   const price=noteCost(a), text=a.noteText||(price?'定制加项':'')
   const content=text?esc(text):'<span class="emptyRow">选填</span>'
   const amount=price?'<span class="currency">¥</span>'+N(price):'—'
   return '<div class="part noteRow'+(price?'':' optional')+'">'+
     B('meta:noteText','备注','edit','cat','填写备注')+
     '<div class="wrap-noteText">'+B('meta:noteText','<span class="txt">'+content+'</span>','','partname fit',text||'填写备注，如灯板、定制')+'</div>'+
     '<div class="wrap-notePrice">'+B('meta:notePrice',amount,'','amt'+(N(price).length>7?' long':''),'手填备注金额')+'</div>'+
     (text&&!cast?B('remove:note','','close','quickRemove','清空备注及金额'):'')+'</div>'
 }
 function expand(){
   const box=$('#board .callIdentity')
   if(!box||box.querySelector('.useEditor'))return
   box.querySelector('.useSummary').setAttribute('aria-expanded','true')
   box.insertAdjacentHTML('beforeend','<div class="useEditor"><div class="useSet" role="group" aria-label="装机需求">'+chips(t)+'</div>'+cell('nickname',t)+B('meta:done','完成','','useDone')+'</div>')
   box.querySelector('.useChip').focus({preventScroll:true})
 }
 function collapse(focus=false){
   const box=$('#board .useEditor')
   if(!box)return
   box.querySelector('input')?.blur()
   box.remove()
   const b=$('#board .useSummary')
   b?.setAttribute('aria-expanded','false')
   if(focus)b?.focus({preventScroll:true})
 }
 function init(){
   const outside=e=>{
     if(!e.target.closest('.useEditor'))collapse()
   }
   document.addEventListener('pointerdown',outside,true)
   document.addEventListener('focusin',outside)
 }
 function parseMoney(raw,short=false){
   const s=raw.normalize('NFKC').trim().replace(/^[¥￥]\s*/,'').replace(/\s*元$/,'')
   if(!s)return 0
   const m=s.match(/^(\d{1,7}|\d{1,3}(?:,\d{3}){1,2})(\.\d{1,2})?\s*([kK千wW万]?)$/)
   if(!m||(!short&&m[3]))return null
   const unit=m[3]?(/[kK千]/.test(m[3])?1000:10000):1
   const num=Math.round(Number(m[1].replace(/,/g,'')+(m[2]||''))*unit*100)/100
   return num>=0&&num<10000000?num:null
 }
 function rows(a){
   const u=core.filter(k=>!item(k,a))
   const unresolved=keys.filter(k=>!a.own.includes(k)&&item(k,a)&&!unit(k,a))
   return [u.map(k=>cats[k]).join('、')+(u.length?'未计':''),unresolved.map(k=>cats[k]).join('、')+(unresolved.length?'待核价':'')].filter(Boolean).join(' · ')
 }
 function estimate(a,v){
   if(!v||v<=0)return null
   const manual=a.basis>0&&a.basisKey===Desk.signature(a)
   const base=manual?a.basis:+(gross(a)+Desk.breakdown(a).tax).toFixed(2)
   if(!base)return null
   const delta=(Math.round(v*100)-Math.round(base*100))/100
   return {manual,base,delta,ratio:(delta*100/v).toFixed(2)+'%',missing:rows(a)}
 }
 // Never mirror the host's disclosure preference or costs to a saved quote.
 let revealedFor=null
 function margin(a,draft){
   const v=draft===undefined?(Desk.amount(a)??((a.final||a.coupon||a.cut||a.shipping)?pay(a):null)):draft
   const cal=estimate(a,v)
   if(!cal)return ''
   if(revealedFor!==a.id)return '<button type="button" data-act="meta:reveal" class="profitReveal" aria-expanded="false">查看成本与利润</button>'
   const {manual,base,delta,ratio,missing}=cal, draftMode=draft!==undefined
   const moneyText=(delta<0?'−':'')+money(Math.abs(delta))
   const cls=delta<0?' negative':delta===0?' flat':''
   let title=manual?'预估毛利':'预估利润'
   if(draftMode)title='试算利润'
   const explanation=manual?'手填总成本':quoteTaxIncluded(a)?'按含税配件金额':'按配件金额'
   const note=manual?missing.replace('未计','未选'):missing
   return '<div class="profitCard'+cls+'"><div class="profitLine" title="报价减去'+explanation.replace('按','')+'，百分比按报价计算">'+
      '<span>'+title+'</span><button type="button" data-act="meta:conceal" class="profitHide" aria-expanded="true" aria-label="隐藏成本与利润">隐藏</button><strong class="'+(moneyText.length>9?'longPrice':'')+'">'+moneyText+'</strong><em>'+ratio+'</em></div>'+
      '<div class="basisLine"><span>'+explanation+' '+money(base)+'</span>'+
      (note?'<small title="'+esc(note)+'">'+esc(note)+'</small>':'')+
      '<button type="button" data-act="meta:basis" title="填入整单实际成本，清空恢复按配件金额估算">'+(manual?'改成本':'填成本')+'</button></div></div>'
 }
 function display(draft){
   const target=$('#profit')
   if(!target||target.querySelector('input'))return
   target.innerHTML=margin(t,draft)
 }
 function fresh(k,a){
   if(k==='noteText'||k==='notePrice'){
     // A blur can be followed by a click on the adjacent price or discount.
     // Keep those buttons mounted while refreshing the amounts.
     const row=$('#board .noteRow')
     if(row){
       const updated=document.createElement('div')
       updated.innerHTML=noteRow(a)+bottom(a,statuses(a),false)
       row.classList.toggle('optional',!noteCost(a))
       for(const sel of ['.noteRow .partname','.noteRow .amt','.bill .dealButton']){
         const button=$('#board '+sel), next=updated.querySelector(sel)
         if(!button||!next)continue
         button.innerHTML=next.innerHTML
         button.className=next.className
         if(next.title){button.title=next.title;button.setAttribute('aria-label',next.title)}
       }
       if(!row.querySelector('.quickRemove')&&updated.querySelector('.quickRemove'))row.append(updated.querySelector('.quickRemove'))
       if(!a.noteText&&!noteCost(a))row.querySelector('.quickRemove')?.remove()
       for(const sel of ['.feeLines','.totalButton','.balance'])$('#board .bill '+sel)?.replaceWith(updated.querySelector(sel))
       fitText(row)
     }
     Desk.checkout()
     broadcastView()
     return
   }
   const el=$('#board .mc-'+k)
   if(el)el.parentElement.outerHTML=cell(k,a)
   if(k==='budget'){
     const bill=$('#board footer.bill')
     if(bill){
       const temp=document.createElement('div')
       const choice=mode==='search'&&cachedResults[sel]
       const after=choice?trial(choice):a
       temp.innerHTML=bottom(after,statuses(after),!!choice,pay(a))
       const summary=bill.querySelector('.balance,.trialNote')
       const updated=temp.querySelector('.balance,.trialNote')
       if(summary&&updated)summary.replaceWith(updated)
       // Preserve the button being clicked when the budget input loses focus.
       if(choice)for(const card of board.querySelectorAll('.optionCard[data-opt]')){
         const x=cachedResults[+card.dataset.opt]
         if(x)card.querySelector('.optionPrice small').outerHTML=candidateHint(x)
       }
     }
   }
   if(k==='title'||k==='nickname')setTimeout(()=>{if(t===a&&!Desk.active())planUI()},160)
   broadcastView()
 }
 function edit(k){
   const costEdit=k==='basis'
   if(!fields[k])return
   if((k==='noteText'||k==='notePrice')&&mode)dismiss()
   if(!costEdit&&t.final){
     unlockReady()
     if(k==='nickname')expand()
   }
   const parent=costEdit?$('#profit .profitCard'):$('#board .wrap-'+k)
   if(!parent)return
   if(parent.querySelector('input')){parent.querySelector('input').focus();return}
   const a=t, isText=k==='title'||k==='nickname'||k==='noteText'
   if(costEdit){
     const tag=parent.querySelector('.profitLine span')
     if(tag)tag.textContent=a.basis?'预估毛利':'预估利润'
   }
   const el=document.createElement('input')
   el.className='liveMetaInput'
   el.setAttribute('aria-label',fields[k])
   el.setAttribute('placeholder',k==='noteText'?'如灯板、定制':k==='notePrice'?'金额':isText?fields[k]:costEdit?'实际总成本 · 清空恢复估算':'如 8000 或 1万')
   el.type='text';el.autocomplete='off';el.spellcheck=false
   el.maxLength=k==='noteText'?48:isText?(k==='title'?48:12):16
   if(!isText)el.inputMode='decimal'
   el.value=a[k]||''
   if(k==='title'&&a.title==='新配单')el.value=''
   let ended=false
   function finish(cancel=false){
     if(ended)return
     ended=true
     const raw=el.value
     el.remove()
     if(a!==t||cancel)return
     const val=isText?(fmt(raw).slice(0,el.maxLength)||(k==='title'?'新配单':'')):parseMoney(raw,true)
     if(val==null){
       toast('金额格式不正确，已保留原值')
       return false
     }
     if((k==='title'||k==='noteText')&&Plaza6.sensitiveNote(val)){
       toast('标题和备注会上屏，请勿填写联系方式')
       return false
     }
     if(k==='nickname'&&/(^|\D)1[3-9]\d{9}(?!\d)/.test(val)){
       toast('昵称会显示在直播画面，请勿填写手机号')
       return false
     }
     if(val!==(a[k]||(isText?'':0))){
       change(()=>{
         a[k]=val
         if(costEdit){
           if(val)a.basisKey=Desk.signature(a)
           else {delete a.basis;delete a.basisKey}
         }
         if(k==='title')delete a.autoTitle
       },!costEdit)
       if(costEdit)display()
       else fresh(k,a)
     }
     return true
   }
   el.addEventListener('keydown',e=>{
     if(e.isComposing||e.keyCode===229)return
     if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(true);return}
     if(e.key!=='Enter'&&e.key!=='Tab')return
     e.preventDefault();e.stopPropagation()
     if(finish()===false)return edit(k)
     if(costEdit)return
     if(k==='noteText'){
       if(e.key==='Tab'&&e.shiftKey)$('#board [data-act="item:monitor"]')?.focus({preventScroll:true})
       else edit('notePrice')
       return
     }
     if(k==='notePrice'){
       if(e.key==='Tab'&&e.shiftKey)edit('noteText')
       else if(e.key==='Tab')$('#board .dealButton')?.focus({preventScroll:true})
       return
     }
     if(k==='nickname'){
       if(e.key==='Enter')collapse(true)
       else $(e.shiftKey?'#board .useChip:last-child':'#board .useDone')?.focus({preventScroll:true})
       return
     }
     if(e.shiftKey&&e.key==='Tab'){
       if(k==='budget')edit('title')
       else $('#board .mc-title')?.focus({preventScroll:true})
     }else if(k==='title')edit('budget')
     else if(k==='budget'){
       if(mode==='item'||mode==='search')qEl.focus({preventScroll:true})
       else if(!item('cpu')){cur='cpu';scope=cur;mode='item';q='';draw();qEl.focus({preventScroll:true})}
       else qEl.focus({preventScroll:true})
     }
   })
   el.addEventListener('click',e=>e.stopPropagation())
   el.addEventListener('blur',()=>finish())
   parent.append(el);el.focus({preventScroll:true});el.select()
 }
 function action(k,i){
   if(k==='reveal'||k==='conceal'){
     revealedFor=k==='reveal'?t.id:null
     display()
     return
   }
   if(k==='needs')return expand()
   if(k==='done')return collapse(true)
   if(k!=='tag')return edit(k)
   const s=scenarios[+i];if(!s)return
   if(t.final){unlockReady();expand()}
   change(()=>{const tags=new Set(t.uses||[]);if(tags.has(s))tags.delete(s);else tags.add(s);t.uses=scenarios.filter(x=>tags.has(x))})
   const b=$('#board .useSet [data-act="meta:tag:'+i+'"]')
   if(b)b.setAttribute('aria-pressed',String(t.uses.includes(s)))
   const summary=$('#board .useSummary')
   if(summary){
     summary.outerHTML=needs(t)
     $('#board .useSummary').setAttribute('aria-expanded','true')
   }
   broadcastView()
 }
 function create(){
   add(base({}))
   edit('title')
   if(innerWidth<=980)$('#frame').scrollIntoView({block:'start'})
 }
 return {header,noteRow,action,create,estimate,display,margin,parseMoney,init,collapse}
})()
