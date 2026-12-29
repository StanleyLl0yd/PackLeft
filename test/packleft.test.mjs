import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { transform, replacements, iconReplacements, layoutReplacements, refreshReplacements, zipStore, resolveTimestampMs } from '../scripts/build.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const header = '// PackLeft — remaining packages widget for Scriptable (AGPL-3.0-only)\n'

const refText = fs.readFileSync(path.join(root, 'reference/MTS3.js'), 'utf8')
const scriptText = fs.readFileSync(path.join(root, 'PackLeft.js'), 'utf8')

function loadParserAndScanner({ protocol = 'https:', hostname = 'lk.mts.ru', body = null } = {}) {
  const start = scriptText.indexOf('function parse(raw)')
  const end = scriptText.indexOf('const fm=FileManager.local()')
  assert.ok(start !== -1 && end > start, 'parse and scan found in PackLeft.js')
  const context = vm.createContext({ location: { protocol, hostname }, document: { body } })
  vm.runInContext(scriptText.slice(start, end), context)
  return { parse: context.parse, scan: context.scan }
}

class El {
  constructor(tagName, { text = '', attrs = {}, visible = true, children = [] } = {}) {
    this.tagName = tagName
    this.attrs = attrs
    this.ownText = text
    this.visible = visible
    this.childNodes = []
    this.children = []
    this.parentElement = null
    this.shadowRoot = null
    this.contentDocument = null
    for (const child of children) this.append(child)
    if (text) this.childNodes.push({ nodeType: 3, nodeValue: text })
  }
  append(child) {
    child.parentElement = this
    this.children.push(child)
    this.childNodes.push(child)
  }
  get textContent() {
    return this.ownText + this.children.map(c => c.textContent).join(' ')
  }
  get innerText() {
    return this.textContent
  }
  getClientRects() {
    return this.visible ? [{}] : []
  }
  getAttribute(k) {
    return Object.hasOwn(this.attrs, k) ? String(this.attrs[k]) : null
  }
  matches(sel) {
    if (sel === '*') return true
    return sel.split(',').some(part => {
      part = part.trim()
      if (part === '[aria-label]') return Object.hasOwn(this.attrs, 'aria-label')
      return this.tagName.toLowerCase() === part.toLowerCase()
    })
  }
  descendants(out = []) {
    for (const c of this.children) {
      out.push(c)
      c.descendants(out)
    }
    return out
  }
  querySelectorAll(sel) {
    return this.descendants().filter(el => el.matches(sel))
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null
  }
}

function card(text, smsText = '20 SMS', icon = null) {
  const cardEl = new El('DIV', { text })
  const smsEl = new El('SPAN', { text: smsText })
  cardEl.append(smsEl)
  if (icon) cardEl.append(icon)
  const body = new El('BODY', { text: '+7 999 123-45-67 Остатки пакетов', children: [cardEl] })
  return body
}

function readZipEntries(buf) {
  let eocd = -1
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  assert.notEqual(eocd, -1, 'EOCD found')
  const count = buf.readUInt16LE(eocd + 10)
  let pos = buf.readUInt32LE(eocd + 16)
  const entries = []
  for (let i = 0; i < count; i++) {
    assert.equal(buf.readUInt32LE(pos), 0x02014b50)
    const method = buf.readUInt16LE(pos + 10)
    const compressedSize = buf.readUInt32LE(pos + 20)
    const nameLen = buf.readUInt16LE(pos + 28)
    const extraLen = buf.readUInt16LE(pos + 30)
    const commentLen = buf.readUInt16LE(pos + 32)
    const localOffset = buf.readUInt32LE(pos + 42)
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8')
    assert.equal(buf.readUInt32LE(localOffset), 0x04034b50)
    const dosTime = buf.readUInt16LE(pos + 12)
    const dosDate = buf.readUInt16LE(pos + 14)
    const lNameLen = buf.readUInt16LE(localOffset + 26)
    const lExtraLen = buf.readUInt16LE(localOffset + 28)
    const localExtra = buf.subarray(localOffset + 30 + lNameLen, localOffset + 30 + lNameLen + lExtraLen)
    const dataStart = localOffset + 30 + lNameLen + lExtraLen
    assert.equal(method, 0, 'stored entry')
    assert.equal(buf.readUInt16LE(localOffset + 10), dosTime)
    assert.equal(buf.readUInt16LE(localOffset + 12), dosDate)
    entries.push({ name, data: buf.subarray(dataStart, dataStart + compressedSize), dosTime, dosDate, localExtra })
    pos += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

test('PackLeft.js differs from reference/MTS3.js only by allowed replacements', () => {
  const refSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'reference/MTS3.js'))).digest('hex')
  assert.equal(refSha, 'ef2ae6f801c7268b3ab8b6aef6b72f0e413fcb9ea23898399c266207f2c6d9b2')

  assert.equal(scriptText.startsWith(header), true)
  assert.equal(scriptText.slice(0, scriptText.indexOf('\n') + 1), header)
  assert.equal(scriptText, transform(refText))

  assert.ok(refreshReplacements.length > 0, 'refreshReplacements is non-empty')
  const allReplacements = [...replacements, ...iconReplacements, ...layoutReplacements, ...refreshReplacements]
  for (const entry of allReplacements) {
    assert.ok(Array.isArray(entry) && entry.length === 2, 'entry is a [from, to] pair')
    assert.equal(typeof entry[0], 'string')
    assert.ok(entry[0].length > 0, 'from is non-empty')
    assert.equal(typeof entry[1], 'string')
    assert.ok(entry[1].length > 0, 'to is non-empty')
  }
  const allFrom = allReplacements.map(([from]) => from)
  assert.equal(new Set(allFrom).size, allFrom.length, 'all from strings are unique across arrays')

  let out = refText
  for (const group of [replacements, iconReplacements, layoutReplacements, refreshReplacements]) {
    for (const [from, to] of group) {
      assert.equal(out.split(from).length, 2, `from occurs exactly once at application time: ${from.slice(0, 40)}`)
      out = out.replace(from, to)
    }
  }
  assert.equal(header + out, scriptText)

  assert.match(scriptText, /fm\.fileExists\(path\)/)
  assert.ok(scriptText.includes("'packleft-packages-v1.json'"))
  assert.ok(!scriptText.includes('mts-packages-v1.json'))
  assert.ok(scriptText.includes("console.log('PackLeft • '+t)"))
  assert.ok(scriptText.includes("'PackLeft'"))
})

test('PackLeft.js body is syntactically valid as an async Scriptable script body', () => {
  assert.doesNotThrow(() => new vm.Script('(async()=>{' + scriptText + '\n})'))
})

test('build is reproducible, syncs root script and zip contains only PackLeft.js and LICENSE', () => {
  const env = { ...process.env, SOURCE_DATE_EPOCH: String(Math.floor(Date.now() / 1000)) }
  execFileSync(process.execPath, [path.join(root, 'scripts/build.mjs')], { env })
  const zip1 = fs.readFileSync(path.join(root, 'dist/PackLeft.zip'))
  const sums1 = fs.readFileSync(path.join(root, 'dist/SHA256SUMS'), 'utf8')
  execFileSync(process.execPath, [path.join(root, 'scripts/build.mjs')], { env })
  const zip2 = fs.readFileSync(path.join(root, 'dist/PackLeft.zip'))
  const sums2 = fs.readFileSync(path.join(root, 'dist/SHA256SUMS'), 'utf8')

  assert.ok(zip1.equals(zip2))
  assert.equal(sums1, sums2)
  assert.ok(fs.readFileSync(path.join(root, 'PackLeft.js'), 'utf8') === transform(refText))

  const entries = readZipEntries(zip2)
  assert.deepEqual(entries.map(e => e.name), ['PackLeft.js', 'LICENSE'])
  assert.ok(entries[0].data.equals(fs.readFileSync(path.join(root, 'PackLeft.js'))))
  assert.ok(entries[1].data.equals(fs.readFileSync(path.join(root, 'LICENSE'))))

  const sha = buf => crypto.createHash('sha256').update(buf).digest('hex')
  assert.equal(sums1, `${sha(entries[0].data)}  PackLeft.js\n${sha(zip2)}  PackLeft.zip\n`)
})

test('zip entries carry a current timestamp (DOS date + UT extra field), never 1980-01-01', () => {
  const nowMs = resolveTimestampMs()
  const pinned = zipStore([{ name: 'a.txt', data: Buffer.from('hi') }], Date.UTC(2026, 11, 28, 12, 34, 56))
  for (const e of readZipEntries(pinned)) {
    const year = (e.dosDate >> 9) + 1980
    const month = (e.dosDate >> 5) & 0xf
    const day = e.dosDate & 0x1f
    assert.equal(year, 2026)
    assert.equal(month, 12)
    assert.equal(day, 28)
    assert.ok(e.dosTime > 0)
    assert.equal(e.localExtra.readUInt16LE(0), 0x5455)
    const utSec = e.localExtra.readUInt32LE(5)
    assert.equal(new Date(utSec * 1000).toISOString().slice(0, 10), '2026-12-28')
  }

  execFileSync(process.execPath, [path.join(root, 'scripts/build.mjs')])
  const zip = fs.readFileSync(path.join(root, 'dist/PackLeft.zip'))
  for (const e of readZipEntries(zip)) {
    assert.ok((e.dosDate >> 9) + 1980 >= 2026, 'zip entry year is current, not 1980')
    const utSec = e.localExtra.readUInt32LE(5)
    assert.ok(Math.abs(utSec * 1000 - nowMs) < 60_000, 'UT mtime is close to build time')
  }
})

test('parse: MTS3 proven formats and edge cases', () => {
  const { parse } = loadParserAndScanner()

  const shot = parse('Остатки пакетов\nИнтернет безлимит\n2 839 мин\n996 SMS')
  assert.equal(shot.net, '∞')
  assert.equal(shot.min, '2 839')
  assert.equal(shot.sms, '996')

  assert.equal(parse('Интернет 25,4 ГБ 100 мин 20 SMS').net, '25,4 ГБ')
  assert.equal(parse('Интернет 25.4 gb 100 минут 20 смс').net, '25,4 GB')
  assert.equal(parse('Трафик 1,5 ТБ 10 минуты 5 Сообщений').net, '1,5 ТБ')
  assert.equal(parse('∞ Интернет 100 мин 20 SMS').net, '∞')
  assert.equal(parse('Интернет 100 мин 20 SMS').net, '—')

  assert.equal(parse('2\u200b0\u00ad0\ufeff мин 10 sms Интернет 1 ГБ').min, '200')
  assert.equal(parse('10 мин 20 мин 5 SMS'), null)
  assert.equal(parse('10 мин 5 SMS 6 SMS'), null)
  assert.equal(parse('Интернет 25 ГБ безлимит 10 мин 5 SMS'), null)
  assert.equal(parse('10 ГБ 20 ГБ 10 мин 5 SMS'), null)

  assert.equal(parse('Остаток на 5 дней Интернет 10 ГБ 10 мин 5 SMS на 5 дней').days, 'на 5 дней')
  assert.equal(parse('Остаток на 5 дней Интернет 10 ГБ 10 мин 5 SMS на 5 дня').days, '')
  assert.equal(parse('Остаток на 5 дней Интернет 10 ГБ 10 мин 5 SMS на 7 дней').days, '')
  assert.equal(parse('Интернет 10 ГБ на 5 дней 10 мин 5 SMS').days, '')
  assert.equal(parse('случайный текст без остатков'), null)
  assert.equal(parse(''), null)
})

test('scan: rejects non-HTTPS and non-MTS origins', () => {
  for (const opts of [
    { protocol: 'http:', hostname: 'lk.mts.ru', body: card('Интернет 10 ГБ 100 мин', '20 SMS') },
    { protocol: 'https:', hostname: 'example.com', body: card('Интернет 10 ГБ 100 мин', '20 SMS') },
    { protocol: 'https:', hostname: 'mts.ru.evil.com', body: card('Интернет 10 ГБ 100 мин', '20 SMS') }
  ]) {
    const { scan, parse } = loadParserAndScanner(opts)
    const r = scan(parse)
    assert.equal(r.data, undefined)
    assert.equal(r.msg, 'Открыта страница вне МТС')
  }
})

test('scan: reads card on lk.mts.ru and never leaks phone numbers in msg', () => {
  const body = card('Интернет 12,5 ГБ 2 839 мин', '996 SMS')
  const { scan, parse } = loadParserAndScanner({ body })
  const r = scan(parse)
  assert.ok(r.data)
  assert.equal(r.data.net, '12,5 ГБ')
  assert.equal(r.data.min, '2 839')
  assert.equal(r.data.sms, '996')
  assert.ok(r.msg.startsWith('lk.mts.ru • '))
  assert.ok(!r.msg.includes('999') && !r.msg.includes('123'))
})

test('scan: recognizes MTS lk.mts.ru mat-icon unlimited icon without aria-label', () => {
  // Exact structure captured by PackLeftDiag on the owner's iPhone on lk.mts.ru.
  const svg = new El('svg', {
    attrs: { width: '100%', height: '100%', fill: 'none', xmlns: 'http://www.w3.org/2000/svg' }
  })
  svg.tagName = 'svg'
  const icon = new El('MAT-ICON', {
    attrs: {
      role: 'img',
      svgicon: 'unlimited',
      class: 'mat-icon notranslate widget-mobile-counter__unlimited-icon mat-icon-no-color ng-star-inserted',
      'aria-hidden': 'true',
      'data-mat-icon-type': 'svg',
      'data-mat-icon-name': 'unlimited'
    },
    children: [svg]
  })
  const nameEl = new El('DIV', { text: 'Интернет', attrs: { class: 'widget-mobile-counter__description' } })
  icon.append(nameEl)
  const body = card('На 27 дней 2 839 мин', '996 SMS', icon)

  const { scan, parse } = loadParserAndScanner({ body })
  const r = scan(parse)
  assert.ok(r.data, `expected data, got ${JSON.stringify(r)}`)
  assert.equal(r.data.net, '∞')
  assert.equal(r.data.min, '2 839')
  assert.equal(r.data.sms, '996')
  assert.ok(!r.msg.includes('M13.2'))

  // Negative control: a non-unlimited mat-icon next to numeric GB must not mark data as ∞.
  const otherIcon = new El('MAT-ICON', {
    attrs: { role: 'img', svgicon: 'info', 'data-mat-icon-name': 'info', class: 'mat-icon' }
  })
  const numericBody = card('Интернет 12,5 ГБ 2 839 мин', '996 SMS', otherIcon)
  assert.equal(loadParserAndScanner({ body: numericBody }).scan(parse).data.net, '12,5 ГБ')
})

test('scan: recognizes SVG/use/aria-label infinity icons and shadow DOM', () => {
  const useEl = new El('use', { attrs: { href: '#icon-infinity' } })
  useEl.tagName = 'use'
  const svg = new El('svg', { children: [useEl] })
  svg.tagName = 'svg'
  const host = new El('DIV')
  const shadowCard = card('Интернет 100 мин', '20 SMS', svg)
  const shadowRoot = new El('#shadow-root')
  for (const c of [...shadowCard.children]) shadowRoot.append(c)
  host.shadowRoot = shadowRoot
  const body = new El('BODY', { text: 'Остатки', children: [host] })

  const { scan, parse } = loadParserAndScanner({ body })
  const r = scan(parse)
  assert.ok(r.data, `expected data, got ${JSON.stringify(r)}`)
  assert.equal(r.data.net, '∞')
  assert.equal(r.data.min, '100')
  assert.equal(r.data.sms, '20')
})

test('scan: reports conservative login flag on MTS origins only and keeps non-MTS return exact', () => {
  {
    const { scan, parse } = loadParserAndScanner({ body: card('Интернет 12,5 ГБ 2 839 мин', '996 SMS') })
    const r = scan(parse)
    assert.ok(r.data)
    assert.equal(r.login, false)
  }
  for (const attrs of [{ type: 'password' }, { type: 'PASSWORD' }, { type: 'TEL' }, { type: 'tel' }, { autocomplete: 'one-time-code' }]) {
    const body = new El('BODY', { text: 'Вход в МТС', children: [new El('INPUT', { attrs })] })
    const { scan, parse } = loadParserAndScanner({ body })
    const r = scan(parse)
    assert.equal(r.data, null)
    assert.equal(r.login, true, `expected login=true for ${JSON.stringify(attrs)}`)
  }
  {
    const body = new El('BODY', {
      text: 'Остатки',
      children: [
        new El('INPUT', { attrs: { type: 'password' }, visible: false }),
        new El('INPUT', { attrs: { type: 'text' } })
      ]
    })
    const { scan, parse } = loadParserAndScanner({ body })
    assert.equal(scan(parse).login, false)
  }
  {
    const { scan, parse } = loadParserAndScanner({
      hostname: 'login.mts.ru',
      body: card('Интернет 12,5 ГБ 100 мин', '20 SMS')
    })
    const r = scan(parse)
    assert.equal(r.login, true)
    assert.ok(r.msg.startsWith('другой домен МТС • '))
  }
  {
    const { scan, parse } = loadParserAndScanner({ body: null })
    assert.equal(scan(parse).login, false)

    const body = new El('BODY', { text: 'пусто' })
    body.querySelectorAll = sel => (sel === 'input' ? [] : El.prototype.querySelectorAll.call(body, sel))
    assert.equal(loadParserAndScanner({ body }).scan(parse).login, false)

    body.querySelectorAll = sel => (sel === 'input' ? [{ type: 'password', getClientRects: () => [{}] }] : [])
    assert.equal(loadParserAndScanner({ body }).scan(parse).login, true)
  }
  for (const opts of [
    { protocol: 'http:', hostname: 'lk.mts.ru', body: card('Интернет 10 ГБ 100 мин', '20 SMS') },
    { protocol: 'https:', hostname: 'example.com', body: card('Интернет 10 ГБ 100 мин', '20 SMS') },
    { protocol: 'https:', hostname: 'mts.ru.evil.com', body: card('Интернет 10 ГБ 100 мин', '20 SMS') }
  ]) {
    const { scan, parse } = loadParserAndScanner(opts)
    const r = scan(parse)
    assert.equal(r.data, undefined)
    assert.equal(r.login, undefined)
    assert.equal(r.msg, 'Открыта страница вне МТС')
    assert.deepEqual(Object.keys(r), ['msg'])
  }
})

test('parse: extracts balance, tariff, fee and chargeDate from screenshot layout', () => {
  const { parse } = loadParserAndScanner()
  const raw = 'УМНЫЙ БИЗНЕС М 200,50 ₽ Пополнить ∞ Интернет 2 839 мин. На 27 дней 996 SMS На 27 дней 150 ₽/мес 600 ₽ спишется 24 января'
  const r = parse(raw)
  assert.ok(r)
  assert.equal(r.net, '∞')
  assert.equal(r.min, '2 839')
  assert.equal(r.sms, '996')
  assert.equal(r.days.toLowerCase(), 'на 27 дней')
  assert.equal(r.balance, '200,50 ₽')
  assert.equal(r.tariff, 'УМНЫЙ БИЗНЕС М')
  assert.equal(r.fee, '150 ₽/мес')
  assert.equal(r.chargeDate, 'спишется 24 января')
})

test('parse: does not treat monthly fee or struck price without decimals as balance', () => {
  const { parse } = loadParserAndScanner()
  const r = parse('УМНЫЙ БИЗНЕС М ∞ Интернет 2 839 мин 996 SMS 150 ₽/мес 600 ₽ спишется 24 января')
  assert.ok(r)
  assert.equal(r.balance, '')
  assert.equal(r.fee, '150 ₽/мес')
  assert.equal(r.chargeDate, 'спишется 24 января')
})

test('parse: numeric GB with balance, tariff, fee and chargeDate', () => {
  const { parse } = loadParserAndScanner()
  const r = parse('МТС Бизнес 1 250,75 ₽ Интернет 12,5 ГБ 100 мин 20 SMS 350 ₽/мес спишется 3 февраля')
  assert.ok(r)
  assert.equal(r.net, '12,5 ГБ')
  assert.equal(r.balance, '1 250,75 ₽')
  assert.equal(r.fee, '350 ₽/мес')
  assert.equal(r.chargeDate, 'спишется 3 февраля')
  assert.ok(r.tariff.includes('Бизнес'))
  assert.equal(r.tariff, 'МТС Бизнес')
})

test('parse: legacy card has empty new fields by default and never throws on empty input', () => {
  const { parse } = loadParserAndScanner()
  const r = parse('Интернет 10 ГБ 100 мин 20 SMS')
  assert.ok(r)
  assert.equal(r.balance, '')
  assert.equal(r.tariff, '')
  assert.equal(r.fee, '')
  assert.equal(r.chargeDate, '')
  assert.equal(parse(''), null)
})

test('scan: merges sibling header and fee strip around packages on lk.mts.ru without leaking PII in msg', () => {
  const unlimitedIcon = new El('MAT-ICON', {
    attrs: { role: 'img', 'data-mat-icon-name': 'unlimited', svgicon: 'unlimited', class: 'mat-icon' }
  })
  const internetCol = new El('DIV', { children: [unlimitedIcon, new El('DIV', { text: 'Интернет' })] })
  const minCol = new El('DIV', { text: '2 839 мин. На 27 дней' })
  const smsCol = new El('DIV', { children: [new El('SPAN', { text: '996 SMS' })] })
  const header = new El('DIV', { text: 'УМНЫЙ БИЗНЕС М 200,50 ₽ Пополнить' })
  const packages = new El('DIV', { children: [internetCol, minCol, smsCol] })
  const footer = new El('DIV', { text: '150 ₽/мес 600 ₽ спишется 24 января' })
  const wrapper = new El('DIV', { children: [header, packages, footer] })
  const body = new El('BODY', { text: '+7 999 123-45-67', children: [wrapper] })

  const { scan, parse } = loadParserAndScanner({ body })
  const r = scan(parse)
  assert.ok(r.data, `expected data, got ${JSON.stringify(r)}`)
  assert.equal(r.data.net, '∞')
  assert.equal(r.data.min, '2 839')
  assert.equal(r.data.sms, '996')
  assert.equal(r.data.balance, '200,50 ₽')
  assert.equal(r.data.tariff, 'УМНЫЙ БИЗНЕС М')
  assert.equal(r.data.fee, '150 ₽/мес')
  assert.equal(r.data.chargeDate, 'спишется 24 января')
  assert.ok(!r.msg.includes('УМНЫЙ') && !r.msg.includes('200,50'))
  assert.ok(!r.msg.includes('999') && !r.msg.includes('123-45'))
})

const sampleWidgetData = {
  net: '∞',
  min: '2 839',
  sms: '996',
  days: 'на 27 дней',
  balance: '200,50 ₽',
  tariff: 'УМНЫЙ БИЗНЕС М',
  fee: '150 ₽/мес',
  chargeDate: 'спишется 24 января',
  time: Date.now()
}

async function runWidgetScript({
  config: cfg,
  fileExists = true,
  cacheData = sampleWidgetData,
  webViewData = sampleWidgetData,
  scanResponses,
  timerMode,
  realTimers = false,
  fileWrite,
  alertResult = -1,
  alertText = '',
  throwOnScan = false
} = {}) {
  const state = {
    widgets: [],
    allTextObjs: [],
    setWidgetCalls: 0,
    widgetSet: null,
    completed: false,
    pauses: 0,
    scanCalls: 0,
    loadURLCalls: 0,
    loadURLs: [],
    loadHTMLCalls: 0,
    presentCalls: 0,
    alertCalls: 0,
    alertMessages: [],
    writes: []
  }
  let scanIdx = 0

  class MockStack {
    constructor() {
      this.texts = []
      this.stacks = []
      this.spacers = []
      this.vertical = false
      this.paddings = null
    }
    layoutVertically() { this.vertical = true }
    addSpacer(n) { this.spacers.push(n === undefined ? null : n) }
    addStack() {
      const s = new MockStack()
      this.stacks.push(s)
      return s
    }
    addText(t) {
      const item = { t, font: null, textColor: null, lineLimit: null, minimumScaleFactor: null }
      this.texts.push(item)
      state.allTextObjs.push(item)
      return item
    }
    setPadding(top, left, bottom, right) {
      this.paddings = [top, left, bottom, right]
    }
    async presentSmall() { this.presentedSmall = true; state.presentSmallCount = (state.presentSmallCount || 0) + 1 }
    async presentMedium() { this.presentedMedium = true; state.presentMediumCount = (state.presentMediumCount || 0) + 1 }
  }

  class MockListWidget extends MockStack {
    constructor() {
      super()
      state.widgets.push(this)
    }
  }

  class MockColor {
    constructor(hex) { this.hex = hex }
    static dynamic(a, b) { return { light: a, dark: b } }
  }

  class MockDateFormatter {
    constructor() { this.dateFormat = '' }
    string(d) {
      const dt = d instanceof Date ? d : new Date(d)
      const pad = n => String(n).padStart(2, '0')
      const hm = `${pad(dt.getHours())}:${pad(dt.getMinutes())}`
      if (this.dateFormat === 'HH:mm') return hm
      return `${pad(dt.getDate())}.${pad(dt.getMonth() + 1)} ${hm}`
    }
  }

  const fm = {
    documentsDirectory: () => '/mock/docs',
    joinPath: (a, b) => `${a}/${b}`,
    fileExists: () => fileExists,
    readString: () => JSON.stringify(cacheData),
    writeString: (p, content) => {
      state.writes.push(JSON.parse(content))
      if (fileWrite) fileWrite(p, content)
    }
  }

  const useRealTimers = realTimers || timerMode === 'real-fast'

  class MockWebView {
    async loadHTML() { state.loadHTMLCalls++ }
    async loadURL(u) {
      state.loadURLCalls++
      state.loadURLs.push(u)
    }
    async present() { state.presentCalls++ }
    async evaluateJavaScript(js, useCallback) {
      if (typeof js === 'string' && (js.startsWith('new Promise(') || js.startsWith('setTimeout('))) {
        state.pauses++
        if (useCallback && js.includes('new Promise(')) {
          // Старый код без completion() в WebView с useCallback=true зависает / не вызывает completion
          throw new Error('Scriptable evaluation timeout: completion() was never called')
        }
        if (timerMode === 'real-fast') await new Promise(r => setTimeout(r, 25))
        return true
      }
      state.scanCalls++
      if (throwOnScan) throw new Error('token=secret123 phone=+7 999 123-45-67')
      if (Array.isArray(scanResponses) && scanResponses.length > 0) {
        const entry = scanResponses[Math.min(scanIdx, scanResponses.length - 1)]
        scanIdx++
        return JSON.stringify({
          data: entry.data ?? null,
          login: !!entry.login,
          msg: entry.msg || 'lk.mts.ru • признаки: мин • рамок 0 • вариантов ' + (entry.data ? 1 : 0)
        })
      }
      return JSON.stringify({ data: webViewData, login: false })
    }
  }

  const context = vm.createContext({
    config: cfg,
    args: {},
    location: { protocol: 'https:', hostname: 'lk.mts.ru' },
    document: { body: null },
    FileManager: { local: () => fm },
    ListWidget: MockListWidget,
    Color: MockColor,
    Font: { boldSystemFont: n => ({ bold: true, size: n }), systemFont: n => ({ bold: false, size: n }) },
    DateFormatter: MockDateFormatter,
    Script: {
      name: () => 'PackLeft',
      setWidget: w => { state.setWidgetCalls++; state.widgetSet = w },
      complete: () => { state.completed = true }
    },
    Timer: {
      schedule: useRealTimers
        ? (ms, repeats, cb) => {
            const h = setTimeout(cb, Math.min(ms, 10))
            return { invalidate() { clearTimeout(h) } }
          }
        : () => ({ invalidate() {} })
    },
    setTimeout,
    clearTimeout,
    WebView: MockWebView,
    Alert: class {
      constructor() { this.title = ''; this.message = '' }
      addTextField() {}
      addAction() {}
      addCancelAction() {}
      textFieldValue() { return alertText }
      async presentAlert() {
        state.alertCalls++
        state.alertMessages.push(String(this.message || ''))
        return alertResult
      }
    },
    console: { log() {}, error() {} }
  })

  await vm.runInContext('(async()=>{\n' + scriptText + '\n})()', context)
  state.texts = state.allTextObjs.map(x => x.t)
  return state
}

test('widget: renders small 2x2 and medium 4x2 layouts with all fields and no undefined text', async () => {
  for (const family of ['small', 'medium']) {
    const st = await runWidgetScript({
      config: { runsInWidget: true, runsInApp: false, widgetFamily: family },
      fileExists: true
    })
    assert.equal(st.setWidgetCalls, 1)
    assert.equal(st.completed, true)
    assert.ok(st.texts.length > 0)
    for (const t of st.texts) {
      assert.equal(typeof t, 'string')
      assert.ok(!t.includes('undefined'), `unexpected undefined in text: ${t}`)
    }
    for (const expected of [
      sampleWidgetData.tariff,
      sampleWidgetData.balance,
      sampleWidgetData.fee,
      sampleWidgetData.chargeDate,
      sampleWidgetData.net,
      sampleWidgetData.min,
      sampleWidgetData.sms
    ]) {
      assert.ok(st.texts.includes(expected), `${family} layout missing text ${expected}; got ${JSON.stringify(st.texts)}`)
    }
    assert.ok(!st.presentSmallCount && !st.presentMediumCount, `${family} widget mode should not present modal preview`)
  }
})

test('widget: old cache without new fields renders safe defaults without undefined', async () => {
  const fmData = { net: '10 ГБ', min: '100', sms: '20', days: '', time: Date.now() }
  const st = await runWidgetScript({
    config: { runsInWidget: true, runsInApp: false, widgetFamily: 'small' },
    fileExists: true,
    cacheData: fmData
  })
  assert.equal(st.setWidgetCalls, 1)
  assert.ok(st.texts.includes('—'))
  assert.ok(st.texts.includes('МТС · PackLeft'))
  for (const t of st.texts) assert.ok(!String(t).includes('undefined'))
})

test('widget: app-mode small run presents small widget via presentSmall', async () => {
  const st = await runWidgetScript({
    config: { runsInApp: true, runsInWidget: false, widgetFamily: null },
    fileExists: false,
    webViewData: sampleWidgetData
  })
  assert.equal(st.setWidgetCalls, 1)
  assert.equal(st.presentSmallCount, 1)
  assert.ok(!st.presentMediumCount)
  assert.equal(st.completed, true)
  for (const t of st.texts) {
    assert.equal(typeof t, 'string')
    assert.ok(!t.includes('undefined'))
  }
})

test('widget: background refresh recovers from delayed card render and writes fresh cache without failReason', async () => {
  const oldCache = { ...sampleWidgetData, time: Date.now() - 60 * 60 * 1000 }
  for (const widgetFamily of ['small', 'medium']) {
    const before = Date.now()
    const st = await runWidgetScript({
      config: { runsInWidget: true, runsInApp: false, widgetFamily },
      fileExists: true,
      cacheData: oldCache,
      scanResponses: [{ data: null }, { data: null }, { data: sampleWidgetData }]
    })
    assert.ok(st.texts.some(t => t.includes('Обновлено')), `${widgetFamily} should show Обновлено: ${JSON.stringify(st.texts)}`)
    assert.ok(!st.texts.some(t => t.includes('Кэш')), `${widgetFamily} should not show Кэш: ${JSON.stringify(st.texts)}`)
    assert.ok(st.scanCalls >= 3)
    assert.ok(st.pauses >= 2)
    assert.equal(st.loadURLCalls, 1)
    assert.deepEqual(st.loadURLs, ['https://lk.mts.ru/'])
    assert.equal(st.writes.length, 1)
    const written = st.writes[0]
    assert.ok(written.time >= before && written.time <= Date.now(), 'written cache has fresh timestamp')
    assert.equal(written.net, sampleWidgetData.net)
    assert.equal(written.min, sampleWidgetData.min)
    assert.equal(written.sms, sampleWidgetData.sms)
    assert.equal(written.balance, sampleWidgetData.balance)
    assert.ok(!Object.hasOwn(written, 'failReason'), 'failReason is never persisted to cache JSON')
    assert.equal(st.completed, true)
  }
})

test('widget: background refresh with expired session shows non-PII reason and keeps old cache', async () => {
  const oldCache = { ...sampleWidgetData, time: Date.now() - 60 * 60 * 1000 }
  for (const widgetFamily of ['small', 'medium']) {
    const st = await runWidgetScript({
      config: { runsInWidget: true, runsInApp: false, widgetFamily },
      fileExists: true,
      cacheData: oldCache,
      scanResponses: [{ data: null, login: true }]
    })
    assert.ok(
      st.texts.some(t => t.includes('Кэш') && t.includes('нужен вход')),
      `${widgetFamily} expected Кэш + нужен вход: ${JSON.stringify(st.texts)}`
    )
    assert.equal(st.writes.length, 0, 'old cache is not overwritten on failure')
    assert.equal(st.scanCalls, 18)
    assert.equal(st.pauses, 17)
    for (const t of st.texts) assert.ok(!t.includes('undefined'))
  }
})

test('widget: background refresh without card shows нет карточки and does not overwrite cache', async () => {
  const oldCache = { ...sampleWidgetData, time: Date.now() - 60 * 60 * 1000 }
  const st = await runWidgetScript({
    config: { runsInWidget: true, runsInApp: false, widgetFamily: 'medium' },
    fileExists: true,
    cacheData: oldCache,
    scanResponses: [{ data: null, login: false }]
  })
  assert.ok(
    st.texts.some(t => t.includes('Кэш') && t.includes('нет карточки')),
    `expected Кэш + нет карточки: ${JSON.stringify(st.texts)}`
  )
  assert.equal(st.writes.length, 0)
  for (const t of st.texts) assert.ok(!t.includes('undefined'))
})

test('widget: timeout and read exception show only closed-set reasons and never leak details', async () => {
  const oldCache = { ...sampleWidgetData, time: Date.now() - 60 * 60 * 1000 }
  const timedOut = await runWidgetScript({
    config: { runsInWidget: true, runsInApp: false, widgetFamily: 'small' },
    fileExists: true,
    cacheData: oldCache,
    timerMode: 'real-fast',
    scanResponses: [{ data: null, login: false }]
  })
  assert.ok(
    timedOut.texts.some(t => t.includes('Кэш') && t.includes('время вышло')),
    `expected Кэш + время вышло: ${JSON.stringify(timedOut.texts)}`
  )
  assert.equal(timedOut.writes.length, 0)

  for (const family of ['small', 'medium']) {
    const failed = await runWidgetScript({
      config: { runsInWidget: true, runsInApp: false, widgetFamily: family },
      fileExists: true,
      cacheData: oldCache,
      throwOnScan: true
    })
    assert.ok(
      failed.texts.some(t => t.includes('Кэш') && t.includes('сбой чтения')),
      `expected Кэш + сбой чтения: ${JSON.stringify(failed.texts)}`
    )
    assert.equal(failed.writes.length, 0)
    for (const t of failed.texts) {
      assert.ok(!t.includes('undefined'))
      assert.ok(!/token|secret|999|123-45|Error/.test(t), `leaked error detail: ${t}`)
    }
  }
})

test('widget: app mode loads lk.mts.ru directly, skips start HTML, and polls after closing window', async () => {
  const st = await runWidgetScript({
    config: { runsInApp: true, runsInWidget: false, widgetFamily: 'small' },
    fileExists: false,
    scanResponses: [{ data: null, login: false }, { data: null, login: false }, { data: sampleWidgetData }]
  })
  assert.equal(st.loadHTMLCalls, 0)
  assert.ok(st.loadURLCalls >= 1)
  assert.deepEqual(st.loadURLs, ['https://lk.mts.ru/'])
  assert.equal(st.presentCalls, 1)
  assert.equal(st.alertCalls, 0)
  assert.equal(st.writes.length, 1)
  assert.ok(!Object.hasOwn(st.writes[0], 'failReason'))
  assert.equal(st.presentSmallCount, 1)
  assert.equal(st.completed, true)
  assert.ok(st.texts.some(t => t.includes('Обновлено')))
  assert.ok(!st.texts.some(t => t.includes('Кэш')))
  assert.ok(st.scanCalls >= 3 && st.pauses >= 2)
})

test('widget: app mode failure after retries uses safe Alert fallback without leaking errors or PII', async () => {
  const cancelled = await runWidgetScript({
    config: { runsInApp: true, runsInWidget: false, widgetFamily: 'small' },
    fileExists: false,
    scanResponses: [{ data: null, login: true }]
  })
  assert.equal(cancelled.scanCalls, 14)
  assert.equal(cancelled.pauses, 13)
  assert.equal(cancelled.alertCalls, 1)
  assert.equal(cancelled.writes.length, 0)
  assert.equal(cancelled.setWidgetCalls, 1)
  assert.equal(cancelled.presentSmallCount, 1)
  assert.equal(cancelled.completed, true)
  assert.ok(cancelled.texts.includes('Нажмите для входа в МТС'))
  for (const t of [...cancelled.texts, ...cancelled.alertMessages]) {
    assert.equal(typeof t, 'string')
    assert.ok(!t.includes('undefined'))
    assert.ok(!/token|secret|999|123-45/.test(t))
  }

  const thrown = await runWidgetScript({
    config: { runsInApp: true, runsInWidget: false, widgetFamily: 'medium' },
    fileExists: false,
    throwOnScan: true
  })
  assert.equal(thrown.alertCalls, 1)
  assert.equal(thrown.writes.length, 0)
  assert.equal(thrown.completed, true)
  for (const t of [...thrown.texts, ...thrown.alertMessages]) {
    assert.ok(!t.includes('undefined'))
    assert.ok(!/token|secret|999|123-45|Error/.test(t), `leaked exception/PII text: ${t}`)
  }

  const manual = await runWidgetScript({
    config: { runsInApp: true, runsInWidget: false, widgetFamily: 'small' },
    fileExists: false,
    scanResponses: [{ data: null, login: false }],
    alertResult: 0,
    alertText: 'Интернет 10 ГБ 100 мин 20 SMS'
  })
  assert.equal(manual.alertCalls, 1)
  assert.equal(manual.writes.length, 1)
  assert.equal(manual.writes[0].net, '10 ГБ')
  assert.equal(manual.writes[0].min, '100')
  assert.equal(manual.writes[0].sms, '20')
  assert.ok(!Object.hasOwn(manual.writes[0], 'failReason'))
  assert.ok(manual.texts.some(t => t.includes('Обновлено')))
})
