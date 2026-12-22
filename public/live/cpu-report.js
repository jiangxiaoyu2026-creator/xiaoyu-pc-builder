'use strict';
// CPU comparison is read-only. Only load prices and scores when the host opens it.
const CpuReport=(()=>{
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
const getChip=name=>byName.get(name)||{model:'未收录',results:[[null,null],[null,null]]}
const sign=n=>n>0?'+':n<0?'−':''
const pct=(a,b)=>a>0&&b>0?(a===b?'持平':sign(b-a)+(Math.abs(b-a)*100/a).toFixed(1)+'%'):'—'
const num=n=>n==null?'—':N(n)
const color=(a,b)=>!a||!b||a===b?'':a<b?'win':'loss'
const pairKey=pair=>pair.slice().sort().join('/')
let priceTime=0,pricePending=false
const ttl=300000
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')
const titles=['R23','2024'], boards=['cpu-r23','cpu-cinebench2024']
const scores=new Map(), pending=new Set()
const endpoint='https://diyxx.com/api/'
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
function readOffer(chip,items){
 const key=norm(chip.model)
 const variants=[]
 for(const p of items){
  if(p.category!=='cpu'||!Number.isFinite(p.price)||p.price<=0)continue
  const sku=String(p.model||'').trim()
  const name=norm(sku.replace(/(散片?|盒包?|盒装)$/,''))
  if(!name||!(name===key||(/^r[3579]/.test(key)&&name===key.slice(2)&&p.brand==='AMD')))continue
  const detail=p.specs?.cpu
  if(detail&&norm(detail.replace(/\s+Tray$/i,''))!==norm(chip.fullName))continue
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
  const offers=chips.map(chip=>readOffer(chip,p.items))
  if(!offers.some(x=>x.price>0))return
  chips.forEach((chip,i)=>Object.assign(chip,offers[i]))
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
function overview(pair,edition,view,vs,metric){
 const live=scores.get(pairKey(pair))
 const resultFor=x=>(live?.get(x.fullName)||x.results)[edition]
 const [a,b]=pair.map(getChip),price=a.price&&b.price?b.price-a.price:null
 const row=(name,left,right,gap,c='',style='')=>`<tr class="${style}"><th scope="row">${name}</th><td>${left}</td><td>${right}</td><td class="${c}">${gap}</td></tr>`
 const score=(name,k)=>{
  const [v,w]=[a,b].map(c=>resultFor(c)[k])
  const cell=x=>!x?'—':`<span class="bar"><i style="--w:${v&&w?x*100/Math.max(v,w):0}%"></i><b>${num(x)}</b></span>`
  return row(name,cell(v),cell(w),pct(v,w),color(v,w),'benchRow')
 }
 const cpuPrice=x=>x.price?`<b>¥${num(x.price)}</b> <small>${x.sku}</small>`:'—'
 const threads=x=>x.cores&&x.threads?`${x.cores} <small>核</small> ${x.threads} <small>线程</small>`:'—'
 const freq=(label,k)=>{
  const value=x=>x[k]?`<b>${x[k].toFixed(1)}</b> <small>GHz</small>`:'—'
  const gap=Math.round((b[k]-a[k])*10)/10
  return row(label,value(a),value(b),!a[k]||!b[k]?'—':gap===0?'相同':sign(gap)+Math.abs(gap).toFixed(1)+' GHz')
 }
 const cd=b.cores-a.cores,td=b.threads-a.threads
 const diff=!a.cores||!b.cores||!a.threads||!b.threads?'—':cd===0&&td===0?'相同':[cd?sign(cd)+Math.abs(cd)+' 核':'',td?sign(td)+Math.abs(td)+' 线程':''].filter(Boolean).join(' / ')
 const short=x=>x.model.replace(/^R\d /,'').replace(/^Ultra \d /,'')

 const priceRow=row('CPU 单价',cpuPrice(a),cpuPrice(b),price===null?'—':price?`<b>${sign(price)}¥${num(Math.abs(price))}</b>　${pct(a.price,b.price)}`:'同价',price===null?'':price>0?'cost':'win','costRow')
 const head=`<table class="cpuReport"><colgroup><col><col><col><col></colgroup><thead><tr><th>${view==='value'?'每 100 元':'对比项目'}</th><th>A　${esc(short(a))}</th><th>B　${esc(short(b))}</th><th>B 相比 A</th></tr></thead><tbody>`
 if(view==='value'){
  // Compare unrounded results. Break-even B price = A price × B performance / A performance.
  const efficiency=(name,x,y)=>{
   const v=x&&a.price?100*x/a.price:null,w=y&&b.price?100*y/b.price:null
   return row(name,num(v),num(w),pct(v,w),color(v,w),'benchRow')
  }
  const parity=(name,x,y)=>{
   const ref=a.price&&x&&y?Math.round(a.price*y/x):null
   const d=ref&&b.price?b.price-ref:null
   return row(name,a.price?money(a.price):'—',ref?money(ref):'—',d===null?'—':d?(d>0?'高 ':'低 ')+money(Math.abs(d)):'持平',d>0?'cost':d<0?'win':'')
  }
  const [sa,ma]=resultFor(a),[sb,mb]=resultFor(b)
  return head+priceRow+efficiency(metric,vs[0],vs[1])+efficiency(titles[edition]+' 单核',sa,sb)+efficiency(titles[edition]+' 多核',ma,mb)+
   '<tr class="parity"><th>持平参考价</th><td>A 现价</td><td>B 持平价</td><td>B 现价比持平价</td></tr>'+
   parity('当前游戏',vs[0],vs[1])+parity('多核跑分',ma,mb)+'</tbody></table>'
 }
 return head+priceRow+score(titles[edition]+' 单核',0)+score(titles[edition]+' 多核',1)+row('核心 / 线程',threads(a),threads(b),diff)+
  freq('基础频率','base')+freq('最高加速频率','boost')+'</tbody></table>'
}
const help=`<section class="cpuHelp">
 <p><b>价格</b>按在售单价比较，优先散片，同类取最低价。未计整单优惠。缺价或型号冲突时显示“—”。</p>
 <p><b>跑分</b>来自小鱼装机同版本 Cinebench 榜。差异以 A 为基准，点 VS 交换。混合架构按性能核基础频率展示。</p>
 <p><b>性价比</b>每 100 元 CPU 价格能换到的帧数或跑分，越高越好。B 持平价为 A 单价 × B 性能 ÷ A 性能。</p>
 <p><b>游戏</b>上方是当前游戏的预估帧率。勾选显卡看搭配预估，取消勾选看 CPU 单件参考。</p>
</section>`
return {sync,status,overview,help,pairKey}
})()
