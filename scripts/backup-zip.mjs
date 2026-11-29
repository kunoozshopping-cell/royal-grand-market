/** Minimal zip writer (store + deflate) without extra dependencies. */
import { createWriteStream, readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { deflateRawSync } from 'node:zlib'

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1
  }
  return ~c >>> 0
}

function u16(n) {
  const b = Buffer.alloc(2)
  b.writeUInt16LE(n, 0)
  return b
}

function u32(n) {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(n >>> 0, 0)
  return b
}

export function archiver(root, files, outFile) {
  return new Promise((resolve, reject) => {
    const out = createWriteStream(outFile)
    out.on('error', reject)
    out.on('finish', resolve)

    const central = []
    let offset = 0

    for (const abs of files) {
      const name = relative(root, abs).split(/[/\\]/).join('/')
      const data = readFileSync(abs)
      const compressed = deflateRawSync(data)
      const useStore = compressed.length >= data.length
      const payload = useStore ? data : compressed
      const method = useStore ? 0 : 8
      const crc = crc32(data)
      const nameBuf = Buffer.from(name, 'utf8')

      const local = Buffer.concat([
        u32(0x04034b50),
        u16(20),
        u16(0),
        u16(method),
        u16(0),
        u16(0),
        u32(crc),
        u32(payload.length),
        u32(data.length),
        u16(nameBuf.length),
        u16(0),
        nameBuf,
        payload,
      ])
      out.write(local)

      const cen = Buffer.concat([
        u32(0x02014b50),
        u16(20),
        u16(20),
        u16(0),
        u16(method),
        u16(0),
        u16(0),
        u32(crc),
        u32(payload.length),
        u32(data.length),
        u16(nameBuf.length),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(0),
        u32(offset),
        nameBuf,
      ])
      central.push(cen)
      offset += local.length
    }

    const centralBuf = Buffer.concat(central)
    out.write(centralBuf)
    out.write(
      Buffer.concat([
        u32(0x06054b50),
        u16(0),
        u16(0),
        u16(files.length),
        u16(files.length),
        u32(centralBuf.length),
        u32(offset),
        u16(0),
      ]),
    )
    out.end()
  })
}
