import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const header = '// PackLeft — remaining packages widget for Scriptable (AGPL-3.0-only)\n'

export const replacements = [
  ["'mts-packages-v1.json'", "'packleft-packages-v1.json'"],
  ["'МТС 3 • '", "'PackLeft • '"],
  ["label(top,'МТС',17,red,true)", "label(top,'PackLeft',17,red,true)"]
]

export const iconReplacements = [
  [
    "node.querySelectorAll('svg,img,[aria-label],use')",
    "node.querySelectorAll('svg,img,[aria-label],use,mat-icon')"
  ],
  [
    "['alt','aria-label','title','href','xlink:href','class','data-icon']",
    "['alt','aria-label','title','href','xlink:href','class','data-icon','data-mat-icon-name','svgicon']"
  ]
]

export const layoutReplacements = [
  [
    `  return {net:unlimited?'∞':net.length?net[0][1].replace('.',',')+' '+net[0][2].toUpperCase():'—',
    min:min[0][1],sms:sms[0][1],days:days.length>=2&&days.every(x=>x===days[0])?days[0]:'',time:Date.now()}`,


    `  const bm=s.match(/\\d[\\d \\u00a0]*[,.]\\d{2}\\s*(?:₽|руб\\.?)(?![а-яё])/i)
  let balance='',balIndex=-1
  if(bm){balance=bm[0].replace(/[\\s\\u00a0]+/g,' ').replace(/\\s*(?:₽|руб\\.?)$/i,' ₽').trim();balIndex=bm.index}
  else{
    const bf=s.match(/баланс\\s*[:№]?\\s*(\\d[\\d \\u00a0]*(?:[,.]\\d{1,2})?)\\s*(?:₽|руб\\.?)/i)
    if(bf){balance=bf[1].replace(/[\\s\\u00a0]+/g,' ').trim()+' ₽';balIndex=bf.index}
  }
  const fmatch=s.match(/(\\d[\\d ]*)\\s*(?:₽|руб\\.?)\\s*\\/\\s*мес/i)
  const fee=fmatch?fmatch[1].replace(/\\s+/g,' ').trim()+' ₽/мес':''
  const cmatch=s.match(/(?:спишется|следующее списание|дата списания)\\s*[:—-]?\\s*(\\d{1,2}\\s+[а-яё]+(?:\\s+\\d{4})?)/i)
  let chargeDate=''
  if(cmatch){const p=cmatch[1].replace(/\\s+/g,' ').trim().split(' ');chargeDate='спишется '+p[0]+' '+(p[1]||'').toLowerCase()+(p[2]?' '+p[2]:'')}
  let tariff=''
  const tm=s.match(/тариф(?![а-яё])\\s*[:\\-]?\\s*[«"]?([А-Яа-яЁёA-Za-z0-9 №\\-]{2,36})[»"]?/i)
  if(tm){
    let t=tm[1].split(/пополнить|баланс|интернет|трафик|спиш|мин(?:ут[аы]?)?(?![а-яё])|sms|смс|∞/i)[0]
    t=t.trim().replace(/^[\\s|–—\\-:«"]+|[\\s|–—\\-:»"]+$/g,'').replace(/\\s+\\d{2,}$/,'').trim()
    if(t.length>=2&&t.length<=36&&!/пополнить|баланс|интернет|спиш|мин|sms|смс|₽|руб/i.test(t))tariff=t
  }
  if(!tariff&&balance&&balIndex>=0){
    let t=s.slice(0,balIndex).replace(/^[\\s|–—\\-:]+|[\\s|–—\\-:]+$/g,'')
    let prev=''
    while(prev!==t){
      prev=t
      t=t.replace(/^(?:остатки\\s+пакетов|мой\\s+мтс|мой\\s+тариф|личный\\s+кабинет|тариф)(?![а-яё])\\s*[:–—\\-|·]?\\s*/i,'').trim()
    }
    if(/^мтс$/i.test(t))t=''
    t=t.replace(/^[\\s|–—\\-:]+|[\\s|–—\\-:]+$/g,'').trim()
    if(t.length>=2&&t.length<=36&&/[а-яёa-z]/i.test(t)&&!/пополнить|баланс|остатк|интернет|трафик|мин|sms|смс|₽|руб|спиш|пакет|трафика/i.test(t))tariff=t
  }
  return {net:unlimited?'∞':net.length?net[0][1].replace('.',',')+' '+net[0][2].toUpperCase():'—',
    min:min[0][1],sms:sms[0][1],days:days.length>=2&&days.every(x=>x===days[0])?days[0]:'',time:Date.now(),
    balance:balance,tariff:tariff,fee:fee,chargeDate:chargeDate}`
  ],
  [
    `      const d=parse(t+(inf?' ∞':''))
      if(!d)continue
      const key=[d.min,d.sms,d.net].join('|')
      if(!found.has(key)||d.days)found.set(key,d)`,
    `      const d=parse(t+(inf?' ∞':''))
      if(!d)continue
      for(let scope=node,up=0;scope&&up<6;up++,scope=scope.parentElement){
        const st=(scope.innerText||scope.textContent||'').replace(/\\s+/g,' ').trim()
        if(!st||st.length>1200)break
        if(!/интернет|трафик/i.test(st))continue
        const extra=parse(st)
        if(extra){
          for(const k of ['tariff','balance','fee','chargeDate','days'])if(!d[k]&&extra[k])d[k]=extra[k]
        }else{
          if(!d.balance){const bm=st.match(/\\d[\\d \\u00a0]*[,.]\\d{2}\\s*(?:₽|руб\\.?)(?![а-яё])/i)||st.match(/баланс\\s*[:№]?\\s*\\d[\\d \\u00a0]*(?:[,.]\\d{1,2})?\\s*(?:₽|руб\\.?)/i);if(bm)d.balance=bm[0].replace(/баланс\\s*[:№]?\\s*/i,'').replace(/[\\s\\u00a0]+/g,' ').replace(/\\s*(?:₽|руб\\.?)$/i,' ₽').trim()}
          if(!d.tariff&&d.balance){const bi=st.indexOf(d.balance);if(bi>0){let t=st.slice(0,bi).replace(/^[\\s|–—\\-:]+|[\\s|–—\\-:]+$/g,''),prev='';while(prev!==t){prev=t;t=t.replace(/^(?:остатки\\s+пакетов|мой\\s+мтс|мой\\s+тариф|личный\\s+кабинет|тариф)(?![а-яё])\\s*[:–—\\-|·]?\\s*/i,'').trim()}if(/^мтс$/i.test(t))t='';t=t.replace(/^[\\s|–—\\-:]+|[\\s|–—\\-:]+$/g,'').trim();if(t.length>=2&&t.length<=36&&/[а-яёa-z]/i.test(t)&&!/пополнить|баланс|остатк|интернет|трафик|мин|sms|смс|₽|руб|спиш|пакет|трафика/i.test(t))d.tariff=t}}
          if(!d.fee){const fm=st.match(/(\\d[\\d ]*)\\s*(?:₽|руб\\.?)\\s*\\/\\s*мес/i);if(fm)d.fee=fm[1].trim()+' ₽/мес'}
          if(!d.chargeDate){const cm=st.match(/(?:спишется|следующее списание|дата списания)\\s*[:—-]?\\s*(\\d{1,2}\\s+[а-яё]+(?:\\s+\\d{4})?)/i);if(cm){const p=cm[1].replace(/\\s+/g,' ').trim().split(' ');d.chargeDate='спишется '+p[0]+' '+(p[1]||'').toLowerCase()+(p[2]?' '+p[2]:'')}}
        }
      }
      const key=[d.min,d.sms,d.net].join('|')
      if(!found.has(key))found.set(key,d)
      else{
        const prev=found.get(key),keep=d.days&&!prev.days?d:prev,other=keep===d?prev:d
        for(const k of ['tariff','balance','fee','chargeDate','days'])keep[k]=keep[k]||other[k]||''
        found.set(key,keep)
      }`
  ],
  [
    'w.setPadding(14,16,13,16)',
    "const small=config.widgetFamily?config.widgetFamily==='small':true"
  ],
  [
    `const top=w.addStack()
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
}`,
    `const bal=data&&data.balance?data.balance:'—'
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
  label(w,fresh?'Обновлено '+df.string(new Date(data.time||Date.now())):'Кэш '+df.string(new Date(data.time||Date.now()))+' · нажмите',fresh?9:8.5,fresh?gray:red).minimumScaleFactor=0.6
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
  label(bot,(fresh?'Обновлено ':'Кэш ')+df.string(new Date(data.time||Date.now()))+(fresh?'':' · Нажмите для входа'),11,fresh?gray:red)
}`
  ],
  [
    'if(config.runsInApp)await w.presentMedium()',
    'if(config.runsInApp){if(small)await w.presentSmall();else await w.presentMedium()}'
  ]
]

export const refreshReplacements = [
  [
    `  return {data:list.length===1?list[0]:null,msg:(location.hostname==='lk.mts.ru'?'lk.mts.ru':'другой домен МТС')+' • признаки: '+([...flags].join(', ')||'нет')+' • рамок '+frames+' • вариантов '+list.length}`,
    `  const inputs=(document.body&&document.body.querySelectorAll)?Array.from(document.body.querySelectorAll('input')):[]
  const hasLoginInput=inputs.some(el=>{const t=String((el.getAttribute&&el.getAttribute('type'))||el.type||'').toLowerCase(),ac=String((el.getAttribute&&el.getAttribute('autocomplete'))||el.autocomplete||'').toLowerCase();return !!(el.getClientRects&&el.getClientRects().length>0)&&(t==='password'||t==='tel'||ac==='one-time-code')})
  const loginHost=location.hostname!=='lk.mts.ru'
  const isLogin=loginHost||hasLoginInput
  return {data:list.length===1?list[0]:null,login:isLogin,msg:(location.hostname==='lk.mts.ru'?'lk.mts.ru':'другой домен МТС')+' • признаки: '+([...flags].join(', ')||'нет')+' • рамок '+frames+' • вариантов '+list.length}`
  ],
  [
    "let stage='Запуск'",
    "let stage='Запуск', failReason=''"
  ],
  [
    "timer=Timer.schedule(ms,false,()=>{step('Время ожидания истекло');resolve(null)})",
    "timer=Timer.schedule(ms,false,()=>{failReason='время вышло';step('Время ожидания истекло');resolve(null)})"
  ],
  [
    `  }finally{if(timer)timer.invalidate()}
}
async function readPage(view) {`,
    `  }finally{if(timer)timer.invalidate()}
}
async function pause(view,ms){
  try{await view.evaluateJavaScript('setTimeout(()=>completion(true),'+ms+')',true)}catch(e){}
}
async function readPage(view) {`
  ],
  [
    `  if(r.data)r.data.time=Date.now()
  return r.data`,
    `  if(r.data)r.data.time=Date.now()
  failReason=r.data?'':(r.login?'нужен вход':'нет карточки')
  return r.data`
  ],
  [
    `  if(config.runsInApp){
    step('Открываю стартовый экран')
    await v.loadHTML(\`<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:18px -apple-system;padding:36px 16px;color:#192034;background:#f6f7fb}a{display:block;color:white;text-align:center;padding:17px;background:#d60035;border-radius:16px;text-decoration:none}</style><h2>Остатки пакетов</h2><p>Откройте lk.mts.ru, войдите и дождитесь появления минут и SMS. Затем закройте окно.</p><a href="https://lk.mts.ru/">Открыть МТС</a>\`)
    step('Ожидаю закрытия окна МТС')
    await v.present(false)
    step('Читаю карточку')
    return await limited(readPage(v),4000)
  }`,
    `  if(config.runsInApp){
    step('Открываю lk.mts.ru')
    await v.loadURL(url)
    step('Войдите при необходимости и закройте окно МТС')
    await v.present(false)
    step('Читаю карточку')
    return await limited((async()=>{let last=null;for(let i=0;i<14;i++){const d=await readPage(v);if(d){last=d;if(d.net!=='—')return d}if(i<13)await pause(v,800)}return last})(),17000)
  }`
  ],
  [
    `  for(let i=0;i<6;i++){
    const result=await readPage(v)
    if(result&&result.net!=='—')return result
    if(result&&i===5)return result
    await v.evaluateJavaScript('setTimeout(()=>completion(true),500)',true)
  }
  return null`,
    `  let last=null
  for(let i=0;i<18;i++){
    const result=await readPage(v)
    if(result&&result.net!=='—')return result
    if(result)last=result
    if(i<17)await pause(v,900)
  }
  return last`
  ],
  [
    'next=config.runsInApp?await update():await limited(update(),8000)',
    'next=config.runsInApp?await update():await limited(update(),23000)'
  ],
  [
    "}catch(e){step('Ошибка на этапе «'+stage+'»')}",
    "}catch(e){if(!failReason)failReason='сбой чтения';step('Ошибка на этапе «'+stage+'»')}"
  ],
  [
    "label(w,fresh?'Обновлено '+df.string(new Date(data.time||Date.now())):'Кэш '+df.string(new Date(data.time||Date.now()))+' · нажмите',fresh?9:8.5,fresh?gray:red).minimumScaleFactor=0.6",
    "label(w,fresh?'Обновлено '+df.string(new Date(data.time||Date.now())):'Кэш '+df.string(new Date(data.time||Date.now()))+(failReason?' · '+failReason:' · нажмите'),fresh?9:8.5,fresh?gray:red).minimumScaleFactor=fresh?0.6:0.55"
  ],
  [
    "label(bot,(fresh?'Обновлено ':'Кэш ')+df.string(new Date(data.time||Date.now()))+(fresh?'':' · Нажмите для входа'),11,fresh?gray:red)",
    "label(bot,(fresh?'Обновлено ':'Кэш ')+df.string(new Date(data.time||Date.now()))+(fresh?'':' · '+(failReason||'Нажмите для входа')),11,fresh?gray:red)"
  ]
]

export function transform(reference) {
  let out = reference
  for (const [from, to] of [...replacements, ...iconReplacements, ...layoutReplacements, ...refreshReplacements]) {
    if (out.split(from).length !== 2) throw new Error(`Expected exactly one occurrence of ${from}`)
    out = out.replace(from, to)
  }
  return header + out
}

const crcTable = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  crcTable[i] = c >>> 0
}
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function dosDateTime(ms) {
  const d = new Date(ms)
  const year = Math.max(1980, Math.min(2107, d.getUTCFullYear()))
  const dosTime = ((d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | Math.floor(d.getUTCSeconds() / 2)) >>> 0
  const dosDate = (((year - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate()) >>> 0
  return { dosTime, dosDate }
}

function utExtraField(ms) {
  // Info-ZIP Extended Timestamp (0x5455): mtime flag + 32-bit unix mtime (UTC)
  const extra = Buffer.alloc(9)
  extra.writeUInt16LE(0x5455, 0)
  extra.writeUInt16LE(5, 2)
  extra.writeUInt8(0x01, 4)
  extra.writeUInt32LE(Math.floor(ms / 1000) >>> 0, 5)
  return extra
}

export function resolveTimestampMs() {
  if (process.env.SOURCE_DATE_EPOCH !== undefined && process.env.SOURCE_DATE_EPOCH !== '') {
    const sec = Number(process.env.SOURCE_DATE_EPOCH)
    if (Number.isFinite(sec) && sec > 0) return Math.floor(sec) * 1000
  }
  // Round down to 2s (DOS time resolution) so immediate rebuilds are byte-identical
  return Math.floor(Date.now() / 2000) * 2000
}

export function zipStore(entries, mtimeMs) {
  const { dosTime, dosDate } = dosDateTime(mtimeMs)
  const extra = utExtraField(mtimeMs)
  const locals = []
  const centrals = []
  let offset = 0
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8')
    const crc = crc32(data)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(0, 8)
    local.writeUInt16LE(dosTime, 10)
    local.writeUInt16LE(dosDate, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(extra.length, 28)
    locals.push(local, nameBuf, extra, data)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE((3 << 8) | 20, 4) // Unix, v2.0
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(0, 10)
    central.writeUInt16LE(dosTime, 12)
    central.writeUInt16LE(dosDate, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt16LE(extra.length, 30)
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38)
    central.writeUInt32LE(offset, 42)
    centrals.push(Buffer.concat([central, nameBuf, extra]))
    offset += local.length + nameBuf.length + extra.length + data.length
  }
  const centralBuf = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, centralBuf, eocd])
}

export function build({ mtimeMs = resolveTimestampMs() } = {}) {
  const reference = fs.readFileSync(path.join(root, 'reference/MTS3.js'), 'utf8')
  const license = fs.readFileSync(path.join(root, 'LICENSE'))
  const script = Buffer.from(transform(reference), 'utf8')
  fs.writeFileSync(path.join(root, 'PackLeft.js'), script)

  const dist = path.join(root, 'dist')
  fs.mkdirSync(dist, { recursive: true })
  fs.writeFileSync(path.join(dist, 'PackLeft.js'), script)
  const zip = zipStore([
    { name: 'PackLeft.js', data: script },
    { name: 'LICENSE', data: license }
  ], mtimeMs)
  fs.writeFileSync(path.join(dist, 'PackLeft.zip'), zip)

  const hash = buf => crypto.createHash('sha256').update(buf).digest('hex')
  const sums = `${hash(script)}  PackLeft.js\n${hash(zip)}  PackLeft.zip\n`
  fs.writeFileSync(path.join(dist, 'SHA256SUMS'), sums)

  const atimeSec = mtimeMs / 1000
  for (const p of [path.join(root, 'PackLeft.js'), path.join(dist, 'PackLeft.js'), path.join(dist, 'PackLeft.zip')]) {
    fs.utimesSync(p, atimeSec, atimeSec)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build()
}
