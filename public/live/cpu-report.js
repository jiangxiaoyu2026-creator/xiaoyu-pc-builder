'use strict';
// CPU comparison is read-only. Only load prices and scores when the host opens it.
var CpuReport=(()=>{
// DIYXX 2026-12-22 offline snapshot. Display, leaderboard name, cores, threads,
// base GHz, max GHz, price, package, then [single, multi] for R23 and 2024.
const chips=[
 ["R5 9600X","AMD Ryzen 5 9600X",6,12,3.9,5.4,1010,"散片",[[2119,16284],[130,913]]],
 ["R7 9700X","AMD Ryzen 7 9700X",8,16,3.8,5.5,1330,"散片",[[2160,19539],[133,1115]]],
 ["R7 7800X3D","AMD Ryzen 7 7800X3D",8,16,4.2,5,1630,"散片",[[1817,17762],[108,1093]]],
 ["R7 9800X3D","AMD Ryzen 7 9800X3D",8,16,4.7,5.2,2390,"散片",[[2072,23349],[132,1321]]],
 ["R9 9950X","AMD Ryzen 9 9950X",16,32,4.3,5.7,2700,"散片",[[2243,42074],[137,2287]]],
 ["i5-14600KF","Intel Core i5 14600KF",14,20,3.5,5.3,1160,"散片",[[2072,23983],[124,1388]]],
 ["i5-14600K","Intel Core i5 14600K",14,20,3.5,5.3,null,"",[[2072,23983],[122,1373]]],
 ["R5 5600","AMD Ryzen 5 5600",6,12,3.5,4.4,550,"散片",[[1487,11040],[85,642]]],
 ["R5 5600X","AMD Ryzen 5 5600X",6,12,3.7,4.6,650,"散片",[[1551,11464],[96,668]]],
 ["R7 5700X","AMD Ryzen 7 5700X",8,16,3.4,4.6,699,"散片",[[1501,14028],[92,852]]],
 ["i3-12100F","Intel Core i3 12100F",4,8,3.3,4.3,480,"散片",[[1636,8443],[null,null]]],
 ["i5-12400F","Intel Core i5 12400F",6,12,2.5,4.4,620,"散片",[[1647,12344],[102,null]]],
 ["i5-12400","Intel Core i5 12400",6,12,2.5,4.4,820,"散片",[[1647,12344],[102,701]]],
 ["i5-12600KF","Intel Core i5 12600KF",10,16,3.7,4.9,780,"散片",[[1908,17648],[105,909]]],
 ["i7-12700KF","Intel Core i7 12700KF",12,20,3.6,5,1280,"散片",[[1944,22801],[114,1175]]],
 ["i3-13100F","Intel Core i3 13100F",4,8,3.4,4.5,515,"散片",[[1726,8814],[103,null]]],
 ["R9 9950X3D","AMD Ryzen 9 9950X3D",16,32,4.3,5.7,3950,"散片",[[2240,42369],[138,2457]]],
 ["i5-14400F","Intel Core i5 14400F",10,16,2.5,4.7,720,"散片",[[1791,16124],[null,null]]],
 ["i7-14700KF","Intel Core i7 14700KF",20,28,3.4,null,1860,"散片",[[2174,34805],[131,2021]]],
 ["Ultra 9 285K","Intel Core Ultra 9 285K",24,24,3.7,5.7,3100,"散片",[[2318,41583],[142,2357]]],
 ["Ultra 7 265K","Intel Core Ultra 7 265K",20,20,3.9,5.5,1660,"盒装",[[2303,36296],[137,2025]]],
 ["Ultra 5 245KF","Intel Core Ultra 5 245KF",14,14,4.2,5.2,985,"",[[2131,25194],[null,null]]],
 ["R5 3400G","AMD Ryzen 5 3400G",4,8,3.7,null,380,"",[[1060,4776],[null,null]]],
 ["i3-13100","Intel Core i3 13100",4,8,3.4,4.5,650,"",[[1715,8566],[103,null]]],
 ["i5-13600KF","Intel Core i5 13600KF",14,20,3.5,5.1,1030,"",[[2002,23847],[116,1282]]],
 ["R5 8500G","AMD Ryzen 5 8500G",6,12,3.5,null,null,"",[[1794,11521],[108,686]]],
 ["Ultra 7 265F","Intel Core Ultra 7 265F",20,20,2.4,null,null,"",[[2153,28930],[130,1503]]],
 ["i7-14700F","Intel Core i7 14700F",20,28,2.1,null,null,"",[[2097,32790],[null,null]]],
 ["Ultra 7 265","Intel Core Ultra 7 265",20,20,2.4,null,null,"",[[2155,28699],[131,1519]]],
 ["R7 7700","AMD Ryzen 7 7700",8,16,3.8,null,null,"",[[1969,19910],[107,1051]]],
 ["R7 5700","AMD Ryzen 7 5700",8,16,3.7,null,null,"",[[null,null],[null,764]]],
 ["Ultra 5 225F","Intel Core Ultra 5 225F",10,10,3.3,null,null,"",[[2070,16114],[119,931]]],
 ["R7 7700X","AMD Ryzen 7 7700X",8,16,4.5,null,null,"",[[1989,20001],[117,1078]]],
 ["R9 9900X","AMD Ryzen 9 9900X",12,24,4.4,null,null,"",[[2232,32626],[134,1764]]],
 ["i9-14900KF","Intel Core i9 14900KF",24,32,3.2,null,null,"",[[2358,38497],[139,2177]]],
 ["R5 5500","AMD Ryzen 5 5500",6,12,3.6,null,null,"",[[1364,10550],[null,null]]],
 ["Ultra 7 265KF","Intel Core Ultra 7 265KF",20,20,3.9,null,null,"",[[2308,37273],[null,null]]],
 ["R7 9850X3D","AMD Ryzen 7 9850X3D",8,16,4.7,null,null,"",[[2222,23192],[144,1398]]],
 ["i7-13700K","Intel Core i7 13700K",16,24,3.4,null,null,"",[[2116,30770],[127,1605]]],
 ["i7-13700F","Intel Core i7 13700F",16,24,2.1,null,null,"",[[2026,25403],[118,1398]]],
 ["i7-11700F","Intel Core i7 11700F",8,16,2.5,null,null,"",[[1531,11029],[null,807]]],
 ["i7-13700KF","Intel Core i7 13700KF",16,24,3.4,null,null,"",[[2116,30770],[126,1602]]],
 ["i5-13400F","Intel Core i5 13400F",10,16,2.5,null,null,"",[[1796,14311],[101,859]]],
 ["R5 7600X","AMD Ryzen 5 7600X",6,12,4.7,null,null,"",[[1951,15204],[115,903]]],
 ["i7-12700K","Intel Core i7 12700K",12,20,3.6,null,null,"",[[1944,22801],[114,1172]]],
 ["i9-14900F","Intel Core i9 14900F",24,32,2,null,null,"",[[2238,35220],[null,null]]],
 ["R5 7600","AMD Ryzen 5 7600",6,12,3.8,null,null,"",[[1851,14389],[95,840]]],
 ["R9 7900X","AMD Ryzen 9 7900X",12,24,4.7,null,null,"",[[2033,29242],[119,1643]]],
 ["R7 5800X","AMD Ryzen 7 5800X",8,16,3.8,null,null,"",[[1596,15228],[98,874]]],
 ["i9-14900K","Intel Core i9 14900K",24,32,3.2,null,null,"",[[2358,38497],[136,2130]]],
 ["i9-12900KF","Intel Core i9 12900KF",16,24,3.2,null,null,"",[[2028,27422],[124,1564]]],
 ["i9-11900KF","Intel Core i9 11900KF",8,16,3.5,null,null,"",[[1653,14197],[null,null]]],
 ["i5-11400F","Intel Core i5 11400F",6,12,2.6,null,null,"",[[1333,10168],[null,null]]],
 ["Ultra 5 245K","Intel Core Ultra 5 245K",14,14,4.2,null,null,"",[[2118,25099],[136,1526]]],
 ["i9-13900K","Intel Core i9 13900K",24,32,3,null,null,"",[[2261,37263],[130,2139]]],
 ["i7-12700F","Intel Core i7 12700F",12,20,2.1,null,null,"",[[1885,19795],[107,1004]]],
 ["i7-11700KF","Intel Core i7 11700KF",8,16,3.6,null,null,"",[[1595,15011],[91,806]]],
 ["i7-14700K","Intel Core i7 14700K",20,28,3.4,null,null,"",[[2174,34805],[129,1987]]],
 ["R9 5900X","AMD Ryzen 9 5900X",12,24,3.7,null,null,"",[[1670,22046],[94,1189]]],
 ["i9-13900KF","Intel Core i9 13900KF",24,32,3,null,null,"",[[2261,37263],[132,2144]]],
 ["R9 5900","AMD Ryzen 9 5900",12,24,3,null,null,"",[[1584,20887],[null,null]]],
 ["Ultra 7 270K Plus","Intel Core Ultra 7 270K Plus",24,24,3.7,null,null,"",[[2450,43070],[145,2480]]],
 ["i7-12700","Intel Core i7 12700",12,20,2.1,null,null,"",[[1868,20599],[107,1004]]],
 ["R7 8700G","AMD Ryzen 7 8700G",8,16,4.3,null,null,"",[[1778,17858],[103,990]]],
 ["i9-13900F","Intel Core i9 13900F",24,32,2,null,null,"",[[2190,35774],[121,1622]]],
 ["i5-13400","Intel Core i5 13400",10,16,2.5,null,null,"",[[1796,14311],[106,821]]],
 ["R7 5800X3D","AMD Ryzen 7 5800X3D",8,16,3.4,null,null,"",[[1476,14514],[95,835]]],
 ["i5-14400","Intel Core i5 14400",10,16,2.5,null,null,"",[[1790,16900],[null,null]]],
 ["i9-12900K","Intel Core i9 12900K",16,24,3.2,null,null,"",[[2028,27422],[125,1574]]],
 ["i5-13600K","Intel Core i5 13600K",14,20,3.5,null,null,"",[[2002,23847],[115,1276]]],
 ["i9-11900K","Intel Core i9 11900K",8,16,3.5,null,null,"",[[1653,16211],[102,868]]],
 ["i5-11400","Intel Core i5 11400",6,12,2.6,null,null,"",[[1332,9558],[null,null]]],
 ["R5 7500X3D","AMD Ryzen 5 7500X3D",null,null,null,null,null,"",[[null,null],[null,null]]],
 ["R9 7900","AMD Ryzen 9 7900",12,24,3.7,null,null,"",[[2034,29358],[111,1525]]],
 ["i5-11600K","Intel Core i5 11600K",6,12,3.9,null,null,"",[[1564,11277],[null,null]]],
 ["i5-11500","Intel Core i5 11500",6,12,2.7,null,null,"",[[1480,9787],[null,null]]],
 ["i3-12100","Intel Core i3 12100",4,8,3.3,null,null,"",[[1662,7985],[null,null]]],
 ["i9-12900","Intel Core i9 12900",16,24,2.4,null,null,"",[[1988,26454],[null,null]]],
 ["i9-14900","Intel Core i9 14900",24,32,2,null,null,"",[[2236,34901],[null,null]]],
 ["i5-12600","Intel Core i5 12600",6,12,3.3,null,null,"",[[1853,13367],[null,null]]],
 ["Ultra 5 235","Intel Core Ultra 5 235",14,14,3.4,null,null,"",[[2107,22685],[127,1227]]],
 ["i7-14700","Intel Core i7 14700",20,28,2.1,null,null,"",[[2106,32602],[null,null]]],
 ["i5-14500","Intel Core i5 14500",14,20,2.6,null,null,"",[[1934,21949],[null,null]]],
 ["i5-13500","Intel Core i5 13500",14,20,2.5,null,null,"",[[1877,21093],[112,1187]]],
 ["i7-13700","Intel Core i7 13700",16,24,2.1,null,null,"",[[2051,24993],[118,1398]]],
 ["i9-12900KS","Intel Core i9 12900KS",16,24,3.4,null,null,"",[[2082,27796],[null,null]]],
 ["Ultra 5 225","Intel Core Ultra 5 225",10,10,3.3,null,null,"",[[2079,17059],[125,940]]],
 ["i9-14900KS","Intel Core i9 14900KS",24,32,3.2,null,null,"",[[2398,40976],[144,2443]]],
 ["i9-13900","Intel Core i9 13900",24,32,2,null,null,"",[[2190,35774],[121,1622]]],
 ["i9-13900KS","Intel Core i9 13900KS",24,32,3.2,null,null,"",[[2317,40837],[136,2157]]],
 ["R5 8600G","AMD Ryzen 5 8600G",6,12,4.3,null,null,"",[[1738,13359],[101,767]]],
 ["Ultra 5 250K Plus","Intel Core Ultra 5 250K Plus",18,18,4.2,null,null,"",[[2319,28965],[141,1680]]],
 ["R5 9500F","AMD Ryzen 5 9500F",6,12,3.8,null,null,"",[[1690,12810],[115,860]]],
 ["R5 5500X3D","AMD Ryzen 5 5500X3D",6,12,3,null,null,"",[[1379,9804],[80,684]]],
 ["R5 7400F","AMD Ryzen 5 7400F",6,12,3.7,null,null,"",[[1646,13500],[113,829]]],
 ["R5 5600XT","AMD Ryzen 5 5600XT",null,null,null,null,null,"",[[null,null],[null,null]]],
 ["R5 7600X3D","AMD Ryzen 5 7600X3D",6,12,4.1,null,null,"",[[1701,13469],[102,820]]],
 ["i5-14600","Intel Core i5 14600",14,20,2.7,null,null,"",[[1953,23945],[null,null]]],
 ["i3-14100F","Intel Core i3 14100F",4,8,3.5,null,null,"",[[1740,8756],[null,null]]],
 ["R7 5700X3D","AMD Ryzen 7 5700X3D",8,16,3,null,null,"",[[1356,13524],[84,806]]],
 ["i3-14100","Intel Core i3 14100",4,8,3.5,null,null,"",[[1762,9077],[null,null]]],
 ["R5 5600GT","AMD Ryzen 5 5600GT",null,null,null,null,null,"",[[null,null],[null,null]]],
 ["R5 7500F","AMD Ryzen 5 7500F",6,12,3.7,null,null,"",[[1818,13809],[114,847]]],
 ["R5 5600X3D","AMD Ryzen 5 5600X3D",6,12,3.3,null,null,"",[[1402,10227],[80,698]]],
 ["R9 7900X3D","AMD Ryzen 9 7900X3D",12,24,4.4,null,null,"",[[2039,27084],[122,1596]]],
 ["R9 7950X3D","AMD Ryzen 9 7950X3D",16,32,4.2,null,null,"",[[2043,38581],[117,2003]]],
 ["i5-13600","Intel Core i5 13600",14,20,2.7,null,null,"",[[1939,22103],[null,null]]],
 ["R9 7950X","AMD Ryzen 9 7950X",16,32,4.5,null,null,"",[[2059,38165],[120,2097]]],
 ["i3-12300","Intel Core i3 12300",4,8,3.5,null,null,"",[[1656,8249],[null,null]]],
 ["i5-12600T","Intel Core i5 12600T",null,null,null,null,null,"",[[null,null],[null,null]]],
 ["i9-12900F","Intel Core i9 12900F",16,24,2.4,null,null,"",[[1988,26455],[null,null]]],
 ["i5-12500","Intel Core i5 12500",6,12,3,null,null,"",[[1805,12471],[96,null]]],
 ["i5-12600K","Intel Core i5 12600K",10,16,3.7,null,null,"",[[1908,17648],[107,865]]],
 ["R7 5700G","AMD Ryzen 7 5700G",8,16,3.8,null,null,"",[[1480,13945],[85,764]]],
 ["R5 5600G","AMD Ryzen 5 5600G",6,12,3.9,null,null,"",[[1455,10850],[84,578]]],
 ["R3 5300G","AMD Ryzen 3 5300G",4,8,4,null,null,"",[[1323,7399],[null,null]]],
 ["i9-11900F","Intel Core i9 11900F",8,16,2.5,null,null,"",[[1393,13150],[null,null]]],
 ["i5-11600","Intel Core i5 11600",6,12,2.8,null,null,"",[[1603,11158],[null,null]]],
 ["i7-11700T","Intel Core i7 11700T",null,null,null,null,null,"",[[null,null],[null,null]]],
 ["i7-11700","Intel Core i7 11700",8,16,2.5,null,null,"",[[1438,11018],[null,742]]],
 ["i5-11600KF","Intel Core i5 11600KF",6,12,3.9,null,null,"",[[1564,11277],[null,null]]],
 ["i7-11700K","Intel Core i7 11700K",8,16,3.6,null,null,"",[[1595,15011],[91,806]]],
 ["R7 5800","AMD Ryzen 7 5800",8,16,3.4,null,null,"",[[1568,14000],[null,null]]],
 ["R9 5950X","AMD Ryzen 9 5950X",16,32,3.4,null,null,"",[[1684,28782],[93,1494]]],
 ["i5-12490F","Intel Core i5 12490F",6,12,3,null,null,"",[[1729,11488],[null,null]]]
].map(([model,fullName,cores,threads,base,boost,price,sku,results])=>({model,fullName,cores,threads,base,boost,price,sku,results}))
const byName=new Map(chips.map(c=>[c.model,c]))
// A sale item may have a valid price even when it has no Cinebench entry.
let priceItems=[]
function getChip(name){
 const chip=byName.get(name)||{model:name,results:[[null,null],[null,null]]}
 return priceItems.length?{...chip,...readOffer(chip,priceItems)}:chip
}
const num=n=>n==null?'—':N(n)
const pairKey=pair=>pair.slice().sort().join('/')
let priceTime=0,pricePending=false
const ttl=300000
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')
const boards=['cpu-r23','cpu-cinebench2024']
const scores=new Map(), pending=new Set()
const endpoint=typeof document!=='undefined'&&document.currentScript?.hasAttribute('data-builder')?'/api/':'https://diyxx.com/api/'
async function getSite(path,body){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000)
 try{
  const args={credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal}
  if(body)Object.assign(args,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const r=await fetch(endpoint+path,args)
  if(!r.ok)throw Error('站内数据未返回')
  return await r.json()
 }finally{clearTimeout(timer)}
}
function parseResults(data,models){
 if(data?.category!=='cpu'||!Array.isArray(data.metrics))return null
 const entries=new Map()
 for(const [i,k] of ['first','second'].entries()){
  const name=models[i]
  if(norm(data[k+'Resolved']?.name)!==norm(name))return null
  const result=boards.map(id=>['single','multi'].map(tag=>{
   const metric=data.metrics.find(row=>row.board?.id===id+'-'+tag)
   const v=metric?.[k]
   if(v==null)return null
   if(norm(v.name)!==norm(name)||!(v.score>0)||!Number.isFinite(v.score))throw Error('型号或分数不符')
   return v.score
  }))
  entries.set(name,result)
 }
 return entries
}

async function syncResults(pair,changed){
 const key=pairKey(pair), names=pair.map(name=>getChip(name).fullName)
 if(!names.every(Boolean)||pending.has(key)||scores.has(key))return
 pending.add(key)
 try{
  const payload=await getSite('leaderboards/compare-category',{category:'cpu',firstName:names[0],secondName:names[1]})
  const results=parseResults(payload,names)
  if(results){scores.set(key,results);changed(key)}
 }catch{/* Keep both columns on the same local leaderboard snapshot. */}
 finally{pending.delete(key)}
}
const offerKey=model=>norm(String(model||'').trim().replace(/(散片?|盒包?|盒装)$/,''))
function readOffer(chip,items){
 const key=offerKey(chip.model)
 const variants=[]
 for(const p of items){
  if(p.category!=='cpu'||!Number.isFinite(p.price)||p.price<=0)continue
  const sku=String(p.model||'').trim()
  const name=offerKey(sku)
  if(!name||!(name===key||(/^r[3579]/.test(key)&&name===key.slice(2)&&p.brand==='AMD')))continue
  const detail=p.specs?.cpu
  if(detail){
   const spec=norm(String(detail).replace(/\s+Tray$/i,''))
   if(chip.fullName?spec!==norm(chip.fullName):spec.replace(/^intelcore/,'').replace(/^amdryzen/,'r')!==key)continue
  }
  if(p.specs?.cores&&chip.cores&&+p.specs.cores!==chip.cores)continue
  if(p.specs?.threads&&chip.threads&&+p.specs.threads!==chip.threads)continue
  variants.push({price:p.price,sku:sku.includes('盒')?'盒装':sku.includes('散')?'散片':''})
 }
 return variants.sort((a,b)=>Number(b.sku==='散片')-Number(a.sku==='散片')||a.price-b.price)[0]||{price:null,sku:''}
}

async function syncOffers(changed){
 if(pricePending||Date.now()-priceTime<ttl)return
 pricePending=true
 try{
  const p=await getSite('products?category=cpu&page=1&page_size=200')
  if(!p?.items?.length||p.total!==p.items.length)return
  const rows=p.items.filter(p=>p.category==='cpu'&&p.model&&Number.isFinite(p.price)&&p.price>0)
  if(!rows.length)return
  priceItems=rows
  priceTime=Date.now()
  changed()
 }catch{/* Leave the date or time of the previous successful load visible. */}
 finally{pricePending=false}
}
function sync(pair,changed){
 syncOffers(changed)
 syncResults(pair,changed)
}
function status(pair){
 const time=priceTime?new Date(priceTime).toTimeString().slice(0,5)+' 参考价':'12/22 报价快照'
 return (scores.has(pairKey(pair))?'站内榜已同步':'站内榜快照')+' · '+time
}
// In the two-color view each claim has a subject. The side is a visual cue only.
function match(x,y){
 if(!(Number.isFinite(x)&&Number.isFinite(y)&&x>0&&y>0))return {side:-2}
 if(x===y)return {side:-1}
 const d=Math.abs(x-y),percent=100*d/Math.min(x,y)
 return {side:x>y?0:1,d,p:percent<.05?'不足 0.1%':percent.toFixed(1)+'%'}
}
function sideClass(side){return side===0?'leftCpu':side===1?'rightCpu':'neutralCpu'}
function shortPair(pair){return pair.map(n=>esc(n.replace(/^R[3579] /,'').replace(/^i[3579]-/,'').replace(/^Ultra [3579] /,'')))}
function heroDelta(pair,vs){
 const {side,d,p}=match(...vs)
 const title=side<0?(side===-1?'帧率持平':'暂无数据'):shortPair(pair)[side]+' 领先'
 const desc=side<0?(side===-1?'差距 0%':''):'多 '+num(d)+' 帧 · '+p
 return '<div class="vDelta resultHero '+sideClass(side)+'"><b>'+title+'</b><span>'+desc+'</span></div>'
}
// CPU and GPU comparisons use one baseline and the same colour for each side.
function comparison(pair){
 const names=shortPair(pair)
 const neutral=text=>'<span class="neutralCpu">'+text+'</span>'
 const tag=(side,text)=>'<span class="namedResult '+sideClass(side)+'"><b>'+names[side]+'</b><span>'+text+'</span></span>'
 function compared(result,format,tie='持平'){
  return result.side<0?neutral(result.side===-1?tie:'暂无数据'):tag(result.side,format(result))
 }
 const lead=r=>compared(r,v=>'领先 '+v.p)
 const summaryItem=(r,label)=>'<div>'+label+(r.side<0?neutral(r.side===-1?'持平':'暂无数据'):'<strong class="'+sideClass(r.side)+'">'+names[r.side]+' <em>高 '+r.p+'</em></strong>')+'</div>'
 return {names,neutral,tag,compared,lead,summaryItem}
}
function overview(pair,edition,vs,metric,orderCpu,measured=false){
 const [a,b]=pair.map(name=>{
  const chip=getChip(name)
  return orderCpu&&orderCpu.model===name&&Number.isFinite(orderCpu.price)&&orderCpu.price>0
   ?{...chip,price:orderCpu.price,sku:'本单'}:chip
 })
 const live=scores.get(pairKey(pair))
 const [ar,br]=[a,b].map(ch=>(live?.get(ch.fullName)||ch.results)[edition])
 const single=match(ar[0],br[0]),multi=match(ar[1],br[1])
 const {names,neutral,tag,compared,lead,summaryItem}=comparison(pair)
 const cost=match(a.price,b.price),game=match(...vs)
 const price=x=>x.price?'<small>'+esc(x.sku)+'</small><strong>¥'+num(x.price)+'</strong>':'—'
 const priceGap=compared(cost,v=>'贵 '+num(v.d)+' 元<small class="pricePct">'+v.p+'</small>','同价')
 const speed=k=>compared(match(a[k],b[k]),r=>'高 '+r.d.toFixed(1)+' GHz','相同')
 const c=match(a.cores,b.cores),t=match(a.threads,b.threads)
 function threads(){
  if(c.side===-2||t.side===-2)return neutral('暂无数据')
  if(c.side===-1&&t.side===-1)return neutral('相同')
  if(c.side>=0&&t.side>=0&&c.side!==t.side)
   return '<span class="splitResult">'+tag(c.side,'多 '+c.d+' 核')+tag(t.side,'多 '+t.d+' 线程')+'</span>'
  const details=[c.side>=0?c.d+' 核':'',t.side>=0?t.d+' 线程':''].filter(Boolean)
  return tag(Math.max(c.side,t.side),'多 '+details.join(' / '))
 }
 const row=(name,left,right,gap)=>`<tr><th scope="row"><span class="tName">${name}</span></th>
  <td><span class="tVal tA">${left}</span></td><td><span class="tVal tB">${right}</span></td>
  <td class="tGap">${gap}</td></tr>`
 const score=(name,k)=>{
  const v=ar[k],w=br[k]
  const bar=x=>v&&w?`<i style="--w:${Math.round(x*100/Math.max(v,w))}%"></i><b>${num(x)}</b>`:num(x)
  return row(name,bar(v),bar(w),lead(k===0?single:multi))
 }
 const threadCount=x=>x.cores&&x.threads?`<span>${x.cores} <small>核</small> ${x.threads} <small>线程</small></span>`:'—'
 const freq=(label,k)=>{
  const value=x=>x[k]?`<span>${x[k].toFixed(1)} <small>GHz</small></span>`:'—'
  return row(label,value(a),value(b),speed(k))
 }
 const header='<tr class="tLabels"><th>对比项目</th><th class="tA">'+names[0]+'</th><th class="tB">'+names[1]+'</th><th>差距对比</th></tr>'
 const table='<table class="cpuReport duoReport"><colgroup><col><col><col><col></colgroup><thead>'+header+'</thead><tbody>'+
  row('CPU 单价',price(a),price(b),priceGap)+
  freq('基础频率','base')+freq('加速频率','boost')+
  row('核心线程',threadCount(a),threadCount(b),threads())+
  score('单核跑分',0)+score('多核跑分',1)+'</tbody></table>'
 const savings=cost.side<0?neutral(cost.side===-1?'两款同价':'暂无报价'):'<strong class="'+sideClass(1-cost.side)+'">'+names[1-cost.side]+' <em>省 '+num(cost.d)+' 元</em></strong>'
 const summary='<footer class="viewerSummary duoSummary" aria-live="polite"><div>'+savings+'</div>'+summaryItem(game,(measured?'实测':'预估')+(metric==='平均帧'?'平均帧':'低帧'))+summaryItem(multi,'多核')+'</footer>'
 return {table,summary}
}
const help=`<section class="cpuHelp">
 <p><b>价格</b>本单型号按配单单价，其他型号按在售价，优先散片，同类取最低价。未计整单优惠。缺价或型号冲突时显示“—”。</p>
 <p><b>跑分</b>来自小鱼装机同版本 Cinebench 榜。领先幅度和溢价以较低值为基准，点 VS 交换左右。混合架构按性能核基础频率展示。加速频率指最高加速频率。</p>
 <p><b>游戏</b>蓝紫代表左侧，绿色代表右侧，灰色表示持平或缺数据。固定显卡后，优先显示同来源、同设置实测。其他游戏标明预估，未记录的低帧留空。</p>
</section>`
// Read the same matched pair and score edition from the responsive builder.
function details(pair,edition){
 const live=scores.get(pairKey(pair))
 return pair.map(name=>{
  const ch=getChip(name)
  const [single,multi]=(live?.get(ch.fullName)||ch.results)[edition]
  return {...ch,single,multi}
 })
}
return {sync,status,overview,heroDelta,help,pairKey,details,comparison,match}
})()
