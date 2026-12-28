import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { transform, replacements, iconReplacements, zipStore, resolveTimestampMs } from '../scripts/build.mjs'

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
  const refLines = refText.split('\n')
  const outLines = scriptText.split('\n')
  assert.equal(outLines[0] + '\n', header)
  const bodyLines = outLines.slice(1)
  assert.equal(bodyLines.length, refLines.length)

  const changed = []
  for (let i = 0; i < refLines.length; i++) {
    if (refLines[i] !== bodyLines[i]) changed.push(i)
  }
  const allReplacements = [...replacements, ...iconReplacements]
  const expectedChanged = allReplacements.map(([from]) => refLines.findIndex(l => l.includes(from))).sort((a, b) => a - b)
  assert.deepEqual(changed, expectedChanged)
  assert.equal(new Set(changed).size, allReplacements.length)

  let expected = refText
  for (const [from, to] of allReplacements) expected = expected.replace(from, to)
  assert.equal(bodyLines.join('\n'), expected)

  assert.match(scriptText, /fm\.fileExists\(path\)/)
  assert.ok(scriptText.includes("'packleft-packages-v1.json'"))
  assert.ok(!scriptText.includes('mts-packages-v1.json'))
  assert.ok(scriptText.includes("console.log('PackLeft • '+t)"))
  assert.ok(scriptText.includes("label(top,'PackLeft',17,red,true)"))
})

test('PackLeft.js body is syntactically valid as an async Scriptable script body', () => {
  assert.doesNotThrow(() => new vm.Script('(async()=>{' + scriptText + '\n})'))
})

test('build is reproducible, syncs root script and zip contains only PackLeft.js and LICENSE', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts/build.mjs')])
  const zip1 = fs.readFileSync(path.join(root, 'dist/PackLeft.zip'))
  const sums1 = fs.readFileSync(path.join(root, 'dist/SHA256SUMS'), 'utf8')
  execFileSync(process.execPath, [path.join(root, 'scripts/build.mjs')])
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
