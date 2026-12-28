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

export function transform(reference) {
  let out = reference
  for (const [from, to] of [...replacements, ...iconReplacements]) {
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
  const year = Math.max(1980, Math.min(2107, d.getFullYear()))
  const dosTime = ((d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2)) >>> 0
  const dosDate = (((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) >>> 0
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
