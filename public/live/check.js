// 仅核对已选商品的规格。没有规格的手填项需人工核对，自带件按相同规则检查。
window.checkBuild = function checkBuild(parts = {}) {
  const checks = [];
  const clean = x => String(x || '').toUpperCase().replace(/\s+/g, '');
  const number = x => parseFloat(x) > 0 ? parseFloat(x) : 0;
  const socket = x => clean(x.socket || x.socket_type);
  const memory = x => clean(x.memoryType || x.ram_type || x.memorySupport).match(/DDR[345]/g) || [];
  const boardSizes = ['ITX', 'MATX', 'ATX', 'EATX'];
  const sizes = x => clean(x.formFactor || x.form_factor).replace(/-/g,'').replace(/MINIITX/g,'ITX').replace(/MICROATX/g,'MATX').split('/').filter(f=>boardSizes.includes(f));
  const add = (name, cats, level, detail) => checks.push({level, name, detail, cats});
  const pair = (name, a,b, check) => {
    if(!parts[a] || !parts[b]) return;
    let [level,detail] = check(parts[a].s || {},parts[b].s || {}) || [];
    add(name,[a,b],level || 'warn',detail || '规格不全，请核对实物或商品详情');
  };
  pair('主板接口','cpu','mainboard',(c,m)=>{
    const a=socket(c),b=socket(m);
    if(a && b) return a===b ? ['ok',a+' 接口一致，另核 BIOS 版本'] : ['error','CPU 为 '+a+'，主板为 '+b+'，接口不同'];
  });
  pair('内存代际','mainboard','ram',(m,r)=>{
    const a=memory(m),b=memory(r);
    if(a.length && b.length) return a.some(x=>b.includes(x)) ? ['ok','主板支持 '+b.join('/')] : ['error','主板为 '+a.join('/')+'，内存为 '+b.join('/')];
  });
  if(!parts.mainboard || !memory(parts.mainboard.s || {}).length) pair('内存平台','cpu','ram',(c,r)=>{
    const a=memory(c),b=memory(r);
    if(a.length && b.length) return a.some(x=>b.includes(x)) ? ['ok','CPU 支持 '+b.join('/')+'，还需匹配主板'] : ['error','CPU 支持 '+a.join('/')+'，内存为 '+b.join('/')];
  });
  const slots=number(parts.mainboard?.s?.memorySlots), sticks=number(parts.ram?.s?.moduleCount)*Math.max(1,number(parts.ram?.qty));
  if(slots && sticks>slots) add('内存插槽',['mainboard','ram'],'error',sticks+' 根内存超过主板的 '+slots+' 个插槽');
  pair('主板板型','mainboard','case',(m,k)=>{
    const b=sizes(m)[0], a=sizes(k);
    if(!b || !a.length) return;
    const lim=a.reduce((x,y)=>boardSizes.indexOf(x)>boardSizes.indexOf(y)?x:y);
    if((b==='EATX' && lim===b) || (b==='MATX' && /特定.*ATX/i.test(k.radiatorSupport || '')))return ['warn',b+' 板型还需核对机箱支持的具体尺寸'];
    return boardSizes.indexOf(b)>boardSizes.indexOf(lim) ? ['error',b+' 主板大于机箱标注的 '+lim+' 上限'] : ['ok',b+' 主板，机箱标注最大 '+lim];
  });
  const space = (n,max,unitLabel,conditional=false) =>{
    if(!n || !max) return;
    const gap = +(max-n).toFixed(1);
    const value=unitLabel+n+' mm，机箱上限 '+max+' mm';
    if(gap<0) return ['error',value+'，超出 '+(-gap)+' mm'];
    if(gap<5 || conditional) return ['warn',value+'，需复核安装空间'];
    return ['ok',value];
  };
  pair('显卡限长','gpu','case',(v,k)=>{
    const len=number(v.length), min=number(v.lengthWithoutBracket),max=number(k.maxGpuLength);
    if(min && min<=max && len>max) return ['warn','请确认是否按含挡板长度计算，机箱限长 '+max+' mm'];
    return space(len || min,max,'卡长 ',/显卡.+(取决|随|影响|关联|变)|显卡.?(?:≤|限长为)/.test(k.radiatorSupport||''));
  });
  pair('电源功率','gpu','power',(v,s)=>{
    const w=number(s.wattageRated || s.wattage), rec=number(v.recommendedPowerSupply);
    if(w && rec) return [w<rec ? 'warn':'ok','显卡建议 '+rec+' W，已选 '+w+' W'+(w<rec?'，建议上调':'')];
  });
  pair('散热扣具','cpu','cooling',(c,h)=>{
    const a=socket(c), supported=clean(h.socketSupport).split(/[,，、/]/);
    if(a && supported.includes(a)) return ['ok','散热器支持 '+a+' 扣具'];
    if(a) return ['warn','需确认随附 '+a+' 扣具'];
  });
  if(parts.cooling?.s?.type==='风冷') {
    pair('风冷限高','cooling','case',(h,k)=>space(number(h.height),number(k.maxCoolerHeight || k.maxCpuHeight),'塔高 '));
  } else if(parts.cooling?.s?.radiatorSizeMm || /水冷/.test(parts.cooling?.s?.type)) {
    pair('水冷安装','cooling','case',(h,k)=>{
      const size=number(h.radiatorSizeMm || h.type), spec=k.radiatorSupport || '';
      if(/不支持水冷/.test(spec))return ['error','机箱标注不支持水冷'];
      if(!size)return;
      const exact=spec.split(/[；，]/).filter(s=>!/(显卡|电源|拆硬盘|ATX宽)/i.test(s)).some(x=>x.match(/\d+/g)?.includes(String(size)));
      if(exact) return /需扩展仓|互斥|仅限/.test(spec) ? ['warn',size+' 冷排需核对安装条件'] : ['ok','机箱列有 '+size+' 冷排位，请按安装位核厚度'];
      return ['warn','尚未确认机箱支持 '+size+' 冷排'];
    });
  } else pair('散热空间','cooling','case',()=>['warn','需核对散热器类型与安装空间']);
  pair('电源限长','power','case',(s,k)=>space(number(s.length),number(k.maxPsuLength),'电源长 '));
  return checks.sort((a,b)=>['error','warn','ok'].indexOf(a.level)-['error','warn','ok'].indexOf(b.level));
};
