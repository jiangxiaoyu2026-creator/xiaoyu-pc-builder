'use strict'
// Local readings for product names. Build these once per catalog, never on each keystroke.
window.LivePinyin=(()=>{
 const syllables=new Map()
 for(const pair of `
ai爱 an暗 ao奥 bai佰白百 ban板版 bao包宝暴豹 bei北背 bi壁比 bian变边 biao标 bing冰 bo伯博玻
bu不部 cai彩 can参璨 cang仓 cao槽 ce侧 cha插 chang长 chao超 chen晨辰 cheng乘城橙 chi持赤驰齿
chu出初处触 chuan船 chuang创 chui吹锤 chun春纯 cun吋存寸 da大达 dai代带 dan单弹氮 dao刀盗 deng灯 di底
dian典电 diao雕 ding定顶 dong动洞 du度 dun盾顿 e额 er二尔 fan凡反梵繁 fang房方 fei飞 fen粉
feng封峰锋风 fu副扶斧服浮 gai盖 gang刚 ge哥格鸽 gong工 gu固孤骨 gua挂 guan管 guang光 gui鬼 guo国
hai海 han含寒 hang航 hao豪 he何河盒 hei黑 hong宏红虹 hou厚 hu弧胡 hua化华花 huan幻换焕缓 huang皇黄
hui灰 hun魂 huo或火 ji几基戟技机积级际集 jia价伽嘉家甲镓 jian剑舰 jiang匠降 jie界 jin劲金 jing境景晶竞精经镜静 jiu久九 ju巨
juan卷 jue爵 jun均浚 ka卡 kai铠 kao考 ke克可客氪科颗 kong孔空 ku库酷 kuan宽款 kuang框 kun坤
lai来 lan兰岚蓝 lao老 lei雷 leng冷棱 li例利力理璃立里 lian联连链 liang量 lie列猎 lin鳞 ling凌灵领 liu六流琉
long龙 lu路 lv绿铝 ma马 mai脉 mang芒 mao猫 mei妹 meng梦 mi迷 mian面 miao淼
min民 ming名铭 mo摩模莫魔 mu幕木 nai耐 nei内 neng能 ni你尼 niu牛 pai牌 pan盘 pao炮
pei配 pian片 pin频 ping屏平 pu普浦 qi七器奇旗碁 qian千 qiao乔 qie切 qin琴 qing青 qu曲趣
quan全 que雀 re热 ren刃 rui睿锐 sai赛 san三散 se瑟色 sen森 sha沙鲨 shan扇 shang商
she设 shen神 sheng升圣生盛 shi世仕士师式石示视 shou兽手 shu属数 shuang双霜 shui水 shuo朔硕 si四思斯 song送 su素
suo所锁 ta塔 tai太态泰钛 tan坦钽 tang糖 tao套桃 te特 teng腾 ti体提 tian天田 tiao条 tie铁
ting霆 tong统通铜 tou头透 tu兔 wa瓦 wai外 wan玩 wang王网 wei为伟威微未维 wen问 wu乌五务悟无武舞 xi禧系西
xia侠 xian先显线限 xiang像响想箱 xiao宵小效 xie械 xin信新芯 xing形性星行 xuan旋玄瑄选 xue雪 xun询 ya亚雅 yan颜
yang阳 yao摇耀药 ye叶夜野 yi一以倚意翼艺驿 yin银隐音 ying影映硬英鹰 yong勇用 you优右悠有 yu域宇屿遇 yuan元原圆源 yue月 yun韵
zai仔 zao造 zhan展战 zhe者 zheng正 zhi之值制志挚支智直知置至致芝 zhong中重 zhou州 zhu主朱柱 zhuan转 zhuang装 zhui追
zhun准 zi姿 zu族组 zuan钻 zun尊 zuo左座
`.trim().split(/\s+/)){
   const sound=pair.match(/^[a-z]+/)[0]
   for(const ch of pair.slice(sound.length))syllables.set(ch,sound)
 }
 const read=(s,initials=false)=>Array.from(s,ch=>{
   const py=syllables.get(ch)
   return py?(initials?py[0]:py):ch
 }).join('')
 // Only compare phonetic fields loosely. Product codes such as Z790 and S70 stay literal.
 const fold=s=>s.replace(/([zcs])h/g,'$1').replace(/([aei])ng(?=$|[^aeiou])/g,'$1n')
 const extra={
   '华硕':'huaso huasho',
   '酷冷至尊':'kl cooler', '骨伽':'guga cougar', '劲芯':'jingxin',
   '驿晨宇（玄武）':'驿晨宇 玄武', '宏碁':'hongji acer', '雅浚':'yaxun',
   '芝奇':'gskill', '西数':'xibushuju wd', '蓝宝石':'sapphire'
 }
 const names=new Map()
 function brandKeys(brand,aliases){
   if(names.has(brand))return names.get(brand)
   const words=[brand,...aliases.split(' '),...(extra[brand]||'').split(' ')].filter(Boolean)
   const keys=new Map()
   const add=(word,rank)=>{if(word.length>=2)keys.set(word,Math.max(keys.get(word)||0,rank))}
   for(const word of words){
     const key=compact(word)
     add(key,44)
     if(/[\u4e00-\u9fff]/.test(key)){
       const py=read(key)
       add(py,40);add(read(key,true),36);add(fold(py),32)
     }
   }
   const result=[...keys].sort((a,b)=>b[0].length-a[0].length)
   names.set(brand,result)
   return result
 }
 const entries=new WeakMap()
 function add(x){
   const words=[x.b,cats[x.c],...aliases[x.c].split(' '),...(x.n.match(/[\u4e00-\u9fff]+/g)||[])]
     .filter(w=>/[\u4e00-\u9fff]/.test(w))
   const sounds=words.map(w=>read(w)).join(' ')
   const data={keys:brandKeys(x.b,brands[x.b]||''),sounds,loose:fold(sounds),initials:words.map(w=>read(w,true)).filter(w=>w.length>=3)}
   entries.set(x,data)
 }
 function prepare(text){
   const clean=text.toLowerCase().normalize('NFKC').replace(/[’'ü]/g,ch=>ch==='ü'?'v':'')
   const terms=clean.trim().split(/\s+/).map(norm).filter(Boolean)
   const whole=terms.join('')
   if(whole.length<2||!/[a-z\u4e00-\u9fff]/.test(whole))return ()=>0
   const make=s=>({word:s,py:fold(read(s))})
   const all=terms.map(make),joined=make(whole),byBrand=new Map()
   // Map normalized syllables back to the original boundary, even in "cangcheng650".
   const prefixes=new Map()
   for(let n=1;n<=Math.min(whole.length,20);n++){
     if(/\d/.test(whole[n-1]))break
     prefixes.set(fold(read(whole.slice(0,n))),n)
   }
   function matchTerm(data,raw,{word,py}){
     if(raw.includes(word))return true
     if(word.length<2)return false
     return data.sounds.includes(word)||data.initials.includes(word)||
       (py.length>=3&&data.loose.includes(py))
   }
   return (x,raw)=>{
     const data=entries.get(x)
     if(!data)return 0
     if(!byBrand.has(x.b)){
       let rule=null
       for(const [key,rank] of data.keys){
         const direct=whole.startsWith(key)
         // Consume only the brand prefix, leaving model digits and series letters unchanged.
         const first=direct?key.length:key.length>=3?prefixes.get(key):0
         if(!first)continue
         let skip=first
         const rest=terms.map(t=>{const v=t.slice(skip);skip=Math.max(0,skip-t.length);return v}).filter(Boolean).map(make)
         rule={rank:(direct?rank:30)+(rest.length?0:48),rest}
         break
       }
       byBrand.set(x.b,rule)
     }
     const rule=byBrand.get(x.b)
     if(rule&&rule.rest.every(part=>matchTerm(data,raw,part)))return rule.rank
     if(data.sounds.includes(joined.word))return 12
     if(data.initials.includes(joined.word))return 9
     if(joined.py.length>=3&&data.loose.includes(joined.py))return 7
     return all.every(part=>matchTerm(data,raw,part))?5:0
   }
 }
 return {add,prepare}
})()
