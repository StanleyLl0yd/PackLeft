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

export function transform(reference) {
  let out = reference
  for (const [from, to] of replacements) {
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

function zipStore(entries) {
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
    local.writeUInt16LE(0, 10)
    local.writeUInt16LE(0x21, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt16LE(0, 28)
    locals.push(local, nameBuf, data)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(0, 10)
    central.writeUInt16LE(0, 12)
    central.writeUInt16LE(0x21, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(offset, 42)
    centrals.push(Buffer.concat([central, nameBuf]))
    offset += local.length + nameBuf.length + data.length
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

export function build() {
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
  ])
  fs.writeFileSync(path.join(dist, 'PackLeft.zip'), zip)

  const hash = buf => crypto.createHash('sha256').update(buf).digest('hex')
  const sums = `${hash(script)}  PackLeft.js\n${hash(zip)}  PackLeft.zip\n`
  fs.writeFileSync(path.join(dist, 'SHA256SUMS'), sums)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build()
}
