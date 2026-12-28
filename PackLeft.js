// PackLeft — remaining packages widget for Scriptable (AGPL-3.0-only)
function parse(raw) {
  const s=raw.replace(/[\u200b\u00ad\ufeff]/g,'').replace(/\s+/g,' ').trim()
  const min=[...s.matchAll(/(\d{1,3}(?: \d{3})+|\d+|∞)\s*мин(?:ут[аы]?)?(?![а-я])/gi)]
  const sms=[...s.matchAll(/(\d{1,3}(?: \d{3})+|\d+|∞)\s*(?:sms|смс|сообщени(?:й|я|е))/gi)]
  if(min.length!==1||sms.length!==1)return null
  const net=[...s.matchAll(/(\d+(?:[.,]\d+)?)\s*(гб|gb|мб|mb|тб|tb)(?![а-яa-z])/gi)]
  const unlimited=/безлимит(?!н\S*\s+(?:звон|мин|смс))|∞/i.test(s.replace(min[0][0],'').replace(sms[0][0],'')) && /интернет|трафик/i.test(s)
  if(net.length>1 || (net.length&&unlimited))return null
  const days=s.match(/на \d+ (?:дней|дня|день)/ig)||[]
  const bm=s.match(/\d[\d \u00a0]*[,.]\d{2}\s*(?:₽|руб\.?)(?![а-яё])/i)
  let balance='',balIndex=-1
  if(bm){balance=bm[0].replace(/[\s\u00a0]+/g,' ').replace(/\s*(?:₽|руб\.?)$/i,' ₽').trim();balIndex=bm.index}
  else{
    const bf=s.match(/баланс\s*[:№]?\s*(\d[\d \u00a0]*(?:[,.]\d{1,2})?)\s*(?:₽|руб\.?)/i)
    if(bf){balance=bf[1].replace(/[\s\u00a0]+/g,' ').trim()+' ₽';balIndex=bf.index}
  }
  const fmatch=s.match(/(\d[\d ]*)\s*(?:₽|руб\.?)\s*\/\s*мес/i)
  const fee=fmatch?fmatch[1].replace(/\s+/g,' ').trim()+' ₽/мес':''
  const cmatch=s.match(/(?:спишется|следующее списание|дата списания)\s*[:—-]?\s*(\d{1,2}\s+[а-яё]+(?:\s+\d{4})?)/i)
  let chargeDate=''
  if(cmatch){const p=cmatch[1].replace(/\s+/g,' ').trim().split(' ');chargeDate='спишется '+p[0]+' '+(p[1]||'').toLowerCase()+(p[2]?' '+p[2]:'')}
  let tariff=''
  const tm=s.match(/тариф(?![а-яё])\s*[:\-]?\s*[«"]?([А-Яа-яЁёA-Za-z0-9 №\-]{2,36})[»"]?/i)
  if(tm){
    let t=tm[1].split(/пополнить|баланс|интернет|трафик|спиш|мин(?:ут[аы]?)?(?![а-яё])|sms|смс|∞/i)[0]
    t=t.trim().replace(/^[\s|–—\-:«"]+|[\s|–—\-:»"]+$/g,'').replace(/\s+\d{2,}$/,'').trim()
    if(t.length>=2&&t.length<=36&&!/пополнить|баланс|интернет|спиш|мин|sms|смс|₽|руб/i.test(t))tariff=t
  }
  if(!tariff&&balance&&balIndex>=0){
    let t=s.slice(0,balIndex).replace(/^[\s|–—\-:]+|[\s|–—\-:]+$/g,'')
    let prev=''
    while(prev!==t){
      prev=t
      t=t.replace(/^(?:остатки\s+пакетов|мой\s+мтс|мой\s+тариф|личный\s+кабинет|тариф)(?![а-яё])\s*[:–—\-|·]?\s*/i,'').trim()
    }
    if(/^мтс$/i.test(t))t=''
    t=t.replace(/^[\s|–—\-:]+|[\s|–—\-:]+$/g,'').trim()
    if(t.length>=2&&t.length<=36&&/[а-яёa-z]/i.test(t)&&!/пополнить|баланс|остатк|интернет|трафик|мин|sms|смс|₽|руб|спиш|пакет|трафика/i.test(t))tariff=t
  }
  return {net:unlimited?'∞':net.length?net[0][1].replace('.',',')+' '+net[0][2].toUpperCase():'—',
    min:min[0][1],sms:sms[0][1],days:days.length>=2&&days.every(x=>x===days[0])?days[0]:'',time:Date.now(),
    balance:balance,tariff:tariff,fee:fee,chargeDate:chargeDate}
}
function scan(parse){
  if(location.protocol!=='https:'||!/(^|\.)mts\.ru$/i.test(location.hostname))
    return {msg:'Открыта страница вне МТС'}
  const found=new Map(), seen=new Set(), flags=new Set()
  let frames=0
  function visit(root){
    if(!root||seen.has(root))return
    seen.add(root)
    const page=root.innerText||root.textContent||''
    for(const [key,re] of [['остатки',/остатк/i],['мин',/\d\s*мин/i],['SMS',/\d\s*(sms|смс|сообщени)/i],['интернет',/интернет|трафик/i],['объём',/∞|безлимит|\d\s*[гмтgmt][бb]/i]])
      if(re.test(page))flags.add(key)
    const nodes=new Set()
    for(const el of root.querySelectorAll('*')){
      if(el.shadowRoot)visit(el.shadowRoot)
      if(el.tagName==='IFRAME'){frames++;try{visit(el.contentDocument?.body)}catch(e){}}
      if(!el.getClientRects().length||!Array.from(el.childNodes).some(n=>n.nodeType===3&&/sms|смс|сообщени/i.test(n.nodeValue)))continue
      for(let p=el;p;p=p.parentElement)nodes.add(p)
    }
    nodes.add(root)
    for(const node of nodes){
      const t=(node.innerText||node.textContent||'').replace(/\s+/g,' ').trim()
      if(!t||t.length>520||!/интернет|трафик|остатки|пакет|[гмтgmt][бb]/i.test(t))continue
      const icons=Array.from(node.querySelectorAll('svg,img,[aria-label],use,mat-icon')).filter(x=>x.getClientRects().length||x.tagName==='use')
      const inf=icons.some(x=>['alt','aria-label','title','href','xlink:href','class','data-icon','data-mat-icon-name','svgicon'].some(k=>/infinity|unlimited|безлимит|∞/i.test(x.getAttribute(k)||''))||/∞|безлимит/i.test(x.querySelector('title')?.textContent||''))
      const d=parse(t+(inf?' ∞':''))
      if(!d)continue
      for(let scope=node,up=0;scope&&up<6;up++,scope=scope.parentElement){
        const st=(scope.innerText||scope.textContent||'').replace(/\s+/g,' ').trim()
        if(!st||st.length>1200)break
        if(!/интернет|трафик/i.test(st))continue
        const extra=parse(st)
        if(extra){
          for(const k of ['tariff','balance','fee','chargeDate','days'])if(!d[k]&&extra[k])d[k]=extra[k]
        }else{
          if(!d.balance){const bm=st.match(/\d[\d \u00a0]*[,.]\d{2}\s*(?:₽|руб\.?)(?![а-яё])/i)||st.match(/баланс\s*[:№]?\s*\d[\d \u00a0]*(?:[,.]\d{1,2})?\s*(?:₽|руб\.?)/i);if(bm)d.balance=bm[0].replace(/баланс\s*[:№]?\s*/i,'').replace(/[\s\u00a0]+/g,' ').replace(/\s*(?:₽|руб\.?)$/i,' ₽').trim()}
          if(!d.tariff&&d.balance){const bi=st.indexOf(d.balance);if(bi>0){let t=st.slice(0,bi).replace(/^[\s|–—\-:]+|[\s|–—\-:]+$/g,''),prev='';while(prev!==t){prev=t;t=t.replace(/^(?:остатки\s+пакетов|мой\s+мтс|мой\s+тариф|личный\s+кабинет|тариф)(?![а-яё])\s*[:–—\-|·]?\s*/i,'').trim()}if(/^мтс$/i.test(t))t='';t=t.replace(/^[\s|–—\-:]+|[\s|–—\-:]+$/g,'').trim();if(t.length>=2&&t.length<=36&&/[а-яёa-z]/i.test(t)&&!/пополнить|баланс|остатк|интернет|трафик|мин|sms|смс|₽|руб|спиш|пакет|трафика/i.test(t))d.tariff=t}}
          if(!d.fee){const fm=st.match(/(\d[\d ]*)\s*(?:₽|руб\.?)\s*\/\s*мес/i);if(fm)d.fee=fm[1].trim()+' ₽/мес'}
          if(!d.chargeDate){const cm=st.match(/(?:спишется|следующее списание|дата списания)\s*[:—-]?\s*(\d{1,2}\s+[а-яё]+(?:\s+\d{4})?)/i);if(cm){const p=cm[1].replace(/\s+/g,' ').trim().split(' ');d.chargeDate='спишется '+p[0]+' '+(p[1]||'').toLowerCase()+(p[2]?' '+p[2]:'')}}
        }
      }
      const key=[d.min,d.sms,d.net].join('|')
      if(!found.has(key))found.set(key,d)
      else{
        const prev=found.get(key),keep=d.days&&!prev.days?d:prev,other=keep===d?prev:d
        for(const k of ['tariff','balance','fee','chargeDate','days'])keep[k]=keep[k]||other[k]||''
        found.set(key,keep)
      }
    }
  }
  visit(document.body)
  const list=[...found.values()].filter(d=>d.net!=='—'||![...found.values()].some(e=>e.min===d.min&&e.sms===d.sms&&e.net!=='—'))
  const inputs=(document.body&&document.body.querySelectorAll)?Array.from(document.body.querySelectorAll('input')):[]
  const hasLoginInput=inputs.some(el=>{const t=String((el.getAttribute&&el.getAttribute('type'))||el.type||'').toLowerCase(),ac=String((el.getAttribute&&el.getAttribute('autocomplete'))||el.autocomplete||'').toLowerCase();return !!(el.getClientRects&&el.getClientRects().length>0)&&(t==='password'||t==='tel'||ac==='one-time-code')})
  const loginHost=location.hostname!=='lk.mts.ru'
  const isLogin=loginHost||hasLoginInput
  return {data:list.length===1?list[0]:null,login:isLogin,msg:(location.hostname==='lk.mts.ru'?'lk.mts.ru':'другой домен МТС')+' • признаки: '+([...flags].join(', ')||'нет')+' • рамок '+frames+' • вариантов '+list.length}
}
const fm=FileManager.local(), path=fm.joinPath(fm.documentsDirectory(),'packleft-packages-v1.json')
let data=null, fresh=false
try {if(fm.fileExists(path)) data=JSON.parse(fm.readString(path))} catch(e){}
const bg=config.runsInWidget
const url='https://lk.mts.ru/'
let stage='Запуск', failReason=''
function step(t){stage=t;console.log('PackLeft • '+t)}
async function limited(task,ms){
  let timer
  try{
    const stop=new Promise(resolve=>{
      timer=Timer.schedule(ms,false,()=>{failReason='время вышло';step('Время ожидания истекло');resolve(null)})
    })
    return await Promise.race([task,stop])
  }finally{if(timer)timer.invalidate()}
}
async function pause(view,ms){
  try{await view.evaluateJavaScript('new Promise(r=>setTimeout(()=>r(true),'+ms+'))',true)}catch(e){}
}
async function readPage(view) {
  const js='JSON.stringify(('+scan.toString()+')('+parse.toString()+'))'
  const r=JSON.parse(await view.evaluateJavaScript(js,false))
  if(config.runsInApp)step(r.msg)
  if(r.data)r.data.time=Date.now()
  failReason=r.data?'':(r.login?'нужен вход':'нет карточки')
  return r.data
}
async function update(){
  if(typeof args.shortcutParameter==='string' && args.shortcutParameter.trim())
    return parse(args.shortcutParameter)
  const v=new WebView()
  if(config.runsInApp){
    step('Открываю lk.mts.ru')
    await v.loadURL(url)
    step('Войдите при необходимости и закройте окно МТС')
    await v.present(false)
    step('Читаю карточку')
    return await limited((async()=>{let last=null;for(let i=0;i<14;i++){const d=await readPage(v);if(d){last=d;if(d.net!=='—')return d}if(i<13)await pause(v,800)}return last})(),17000)
  }
  step('Фоновая загрузка')
  await v.loadURL(url)
  let last=null
  for(let i=0;i<18;i++){
    const result=await readPage(v)
    if(result&&result.net!=='—')return result
    if(result)last=result
    if(i<17)await pause(v,900)
  }
  return last
}
if(!bg || !data || Date.now()-data.time>15*60000){
  let next=null
  try{
    next=config.runsInApp?await update():await limited(update(),23000)
    if(next)step(next.net==='—'?'Минуты и SMS прочитаны, интернет не определён':'Остатки распознаны')

  }catch(e){if(!failReason)failReason='сбой чтения';step('Ошибка на этапе «'+stage+'»')}
  if(!next && config.runsInApp){
    const a=new Alert()
    a.title='Карточка не распознана'
    a.message=stage+'. Можно вставить только остатки, например ∞ Интернет 100 мин 20 SMS, или нажать «Отмена».'
    a.addTextField('Текст карточки')
    a.addAction('Прочитать')
    a.addCancelAction('Отмена')
    if(await a.presentAlert()===0) next=parse(a.textFieldValue(0))
  }
  if(next){
    data=next
    fresh=true
    fm.writeString(path,JSON.stringify(data))
  }
}else fresh=true
const w=new ListWidget()
const small=config.widgetFamily?config.widgetFamily==='small':true
w.url='scriptable:///run?scriptName='+encodeURIComponent(Script.name())
w.refreshAfterDate=new Date(Date.now()+30*60000)
const color=(a,b)=>Color.dynamic(new Color(a),new Color(b))
w.backgroundColor=color('#f7f8fc','#151820')
const ink=color('#12192a','#ffffff'), gray=color('#525e75','#bec8dc')
const red=color('#cf0034','#ff637c')
function label(p,t,n,c,b=false){
  const x=p.addText(t)
  x.font=b?Font.boldSystemFont(n):Font.systemFont(n)
  x.textColor=c
  x.lineLimit=1
  x.minimumScaleFactor=0.62
  return x
}
const bal=data&&data.balance?data.balance:'—'
const tariff=data&&data.tariff?data.tariff:''
const fee=data&&data.fee?data.fee:''
const charge=data&&data.chargeDate?data.chargeDate:''
const daysTxt=data&&data.days?data.days.charAt(0).toUpperCase()+data.days.slice(1):''
if(!data){
  w.setPadding(small?11:12,small?13:16,small?10:11,small?13:16)
  const top=w.addStack()
  label(top,'PackLeft',small?13:15,red,true)
  w.addSpacer(small?4:6)
  label(w,'Нажмите для входа в МТС',small?14:17,ink,true)
  w.addSpacer(small?3:4)
  label(w,'Дождитесь остатков и закройте окно',small?10:12,gray).minimumScaleFactor=0.55
}else if(small){
  w.setPadding(11,13,10,13)
  const topRow=w.addStack()
  label(topRow,tariff||'МТС · PackLeft',10.5,red,true).minimumScaleFactor=0.6
  w.addSpacer(2)
  label(w,bal,22,ink,true)
  w.addSpacer(4)
  const row=w.addStack()
  for(const [name,val] of [['Интернет',data.net],['Минуты',data.min],['SMS',data.sms]]){
    if(name!=='Интернет')row.addSpacer()
    const col=row.addStack()
    col.layoutVertically()
    label(col,val,15,ink,true)
    col.addSpacer(1)
    label(col,name,8.5,gray).minimumScaleFactor=0.55
  }
  if(fee){
    w.addSpacer(4)
    label(w,fee,10.5,ink,true)
  }
  if(charge){
    w.addSpacer(fee?1:4)
    label(w,charge,9.5,gray)
  }
  w.addSpacer(3)
  const df=new DateFormatter()
  df.dateFormat='HH:mm'
  label(w,fresh?'Обновлено '+df.string(new Date(data.time||Date.now())):'Кэш '+df.string(new Date(data.time||Date.now()))+(failReason?' · '+failReason:' · нажмите'),fresh?9:8.5,fresh?gray:red).minimumScaleFactor=fresh?0.6:0.55
}else{
  w.setPadding(12,16,11,16)
  const top=w.addStack()
  label(top,'PackLeft',15,red,true)
  top.addSpacer()
  label(top,tariff||daysTxt||'Остатки пакетов',11.5,gray,true).minimumScaleFactor=0.6
  w.addSpacer(6)
  const mid=w.addStack()
  const leftCol=mid.addStack()
  leftCol.layoutVertically()
  label(leftCol,bal,24,ink,true)
  if(fee){
    leftCol.addSpacer(2)
    label(leftCol,fee,11.5,ink,true)
  }
  if(charge){
    leftCol.addSpacer(2)
    label(leftCol,charge,10.5,gray)
  }
  if(!fee&&!charge&&daysTxt){
    leftCol.addSpacer(2)
    label(leftCol,daysTxt,11,gray)
  }
  mid.addSpacer()
  const row=mid.addStack()
  for(const [name,val] of [['Интернет',data.net],['Минуты',data.min],['SMS',data.sms]]){
    if(name!=='Интернет')row.addSpacer()
    const col=row.addStack()
    col.layoutVertically()
    label(col,val,20,ink,true)
    col.addSpacer(2)
    label(col,name,11,gray)
  }
  w.addSpacer(6)
  const bot=w.addStack()
  if(daysTxt){
    label(bot,daysTxt,10.5,gray)
    bot.addSpacer()
  }
  const df=new DateFormatter()
  df.dateFormat='dd.MM HH:mm'
  label(bot,(fresh?'Обновлено ':'Кэш ')+df.string(new Date(data.time||Date.now()))+(fresh?'':' · '+(failReason||'Нажмите для входа')),11,fresh?gray:red)
}
Script.setWidget(w)
if(config.runsInApp){if(small)await w.presentSmall();else await w.presentMedium()}
Script.complete()
