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
  return {net:unlimited?'∞':net.length?net[0][1].replace('.',',')+' '+net[0][2].toUpperCase():'—',
    min:min[0][1],sms:sms[0][1],days:days.length>=2&&days.every(x=>x===days[0])?days[0]:'',time:Date.now()}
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
      const key=[d.min,d.sms,d.net].join('|')
      if(!found.has(key)||d.days)found.set(key,d)
    }
  }
  visit(document.body)
  const list=[...found.values()].filter(d=>d.net!=='—'||![...found.values()].some(e=>e.min===d.min&&e.sms===d.sms&&e.net!=='—'))
  return {data:list.length===1?list[0]:null,msg:(location.hostname==='lk.mts.ru'?'lk.mts.ru':'другой домен МТС')+' • признаки: '+([...flags].join(', ')||'нет')+' • рамок '+frames+' • вариантов '+list.length}
}
const fm=FileManager.local(), path=fm.joinPath(fm.documentsDirectory(),'packleft-packages-v1.json')
let data=null, fresh=false
try {if(fm.fileExists(path)) data=JSON.parse(fm.readString(path))} catch(e){}
const bg=config.runsInWidget
const url='https://lk.mts.ru/'
let stage='Запуск'
function step(t){stage=t;console.log('PackLeft • '+t)}
async function limited(task,ms){
  let timer
  try{
    const stop=new Promise(resolve=>{
      timer=Timer.schedule(ms,false,()=>{step('Время ожидания истекло');resolve(null)})
    })
    return await Promise.race([task,stop])
  }finally{if(timer)timer.invalidate()}
}
async function readPage(view) {
  const js='JSON.stringify(('+scan.toString()+')('+parse.toString()+'))'
  const r=JSON.parse(await view.evaluateJavaScript(js,false))
  if(config.runsInApp)step(r.msg)
  if(r.data)r.data.time=Date.now()
  return r.data
}
async function update(){
  if(typeof args.shortcutParameter==='string' && args.shortcutParameter.trim())
    return parse(args.shortcutParameter)
  const v=new WebView()
  if(config.runsInApp){
    step('Открываю стартовый экран')
    await v.loadHTML(`<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:18px -apple-system;padding:36px 16px;color:#192034;background:#f6f7fb}a{display:block;color:white;text-align:center;padding:17px;background:#d60035;border-radius:16px;text-decoration:none}</style><h2>Остатки пакетов</h2><p>Откройте lk.mts.ru, войдите и дождитесь появления минут и SMS. Затем закройте окно.</p><a href="https://lk.mts.ru/">Открыть МТС</a>`)
    step('Ожидаю закрытия окна МТС')
    await v.present(false)
    step('Читаю карточку')
    return await limited(readPage(v),4000)
  }
  step('Фоновая загрузка')
  await v.loadURL(url)
  for(let i=0;i<6;i++){
    const result=await readPage(v)
    if(result&&result.net!=='—')return result
    if(result&&i===5)return result
    await v.evaluateJavaScript('setTimeout(()=>completion(true),500)',true)
  }
  return null
}
if(!bg || !data || Date.now()-data.time>15*60000){
  let next=null
  try{
    next=config.runsInApp?await update():await limited(update(),8000)
    if(next)step(next.net==='—'?'Минуты и SMS прочитаны, интернет не определён':'Остатки распознаны')

  }catch(e){step('Ошибка на этапе «'+stage+'»')}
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
w.setPadding(14,16,13,16)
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
const top=w.addStack()
label(top,'PackLeft',17,red,true)
top.addSpacer()
label(top,data?.days || 'Остатки пакетов',13,gray)
w.addSpacer()
if(data){
  const row=w.addStack()
  for(const [name,val] of [['Интернет',data.net],['Минуты',data.min],['SMS',data.sms]]){
    if(name!=='Интернет')row.addSpacer()
    const col=row.addStack()
    col.layoutVertically()
    label(col,val,25,ink,true)
    col.addSpacer(2)
    label(col,name,13,gray)
  }
  w.addSpacer()
  const df=new DateFormatter()
  df.dateFormat='dd.MM HH:mm'
  label(w,(fresh?'Обновлено  ':'Кэш  ')+df.string(new Date(data.time))+(fresh?'':'   ·   Нажмите для входа'),12,fresh?gray:red)
}else{
  label(w,'Нажмите для входа в МТС',17,ink,true)
  w.addSpacer()
  label(w,'Дождитесь остатков и закройте окно',12,gray)
}
Script.setWidget(w)
if(config.runsInApp)await w.presentMedium()
Script.complete()
