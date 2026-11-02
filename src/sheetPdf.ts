import { pageInches, pagePixels, type CanvasShape, type PageSize } from './designStore'

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('image'))
    image.src = src
  })
}

export async function paintShapes(shapes: CanvasShape[], paper: string, page: PageSize) {
  const logical = pagePixels(page)
  const long = Math.max(logical.w, logical.h)
  const scale = Math.min(2, 1600 / long)
  const width = Math.max(1, Math.round(logical.w * scale))
  const height = Math.max(1, Math.round(logical.h * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, width, height)
  const sx = width / logical.w
  const sy = height / logical.h
  for (const shape of shapes) {
    const x = shape.x * sx
    const y = shape.y * sy
    const w = shape.w * sx
    const h = shape.h * sy
    if (shape.kind === 'image') {
      ctx.save()
      if (shape.clip === 'circle') {
        ctx.beginPath()
        ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2)
        ctx.clip()
      }
      if (shape.src) {
        const image = await loadImage(shape.src)
        ctx.drawImage(image, x, y, w, h)
      } else {
        ctx.fillStyle = shape.fill || '#e7dcc8'
        ctx.fillRect(x, y, w, h)
        ctx.fillStyle = '#5e564e'
        ctx.font = `${Math.max(14, Math.round(22 * sy))}px Georgia, serif`
        ctx.textAlign = 'center'
        ctx.fillText(shape.text || 'Photo', x + w / 2, y + h / 2)
        ctx.textAlign = 'left'
      }
      ctx.restore()
      continue
    }
    ctx.fillStyle = shape.fill
    if (shape.kind === 'ellipse') {
      ctx.beginPath()
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (shape.kind === 'arrow') {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + w * 0.86, y)
      ctx.lineTo(x + w, y + h / 2)
      ctx.lineTo(x + w * 0.86, y + h)
      ctx.lineTo(x, y + h)
      ctx.closePath()
      ctx.fill()
    } else if (shape.kind === 'rect') {
      ctx.fillRect(x, y, w, h)
    } else {
      const fontSize = Math.max(10, Math.round((shape.size || 22) * sy))
      ctx.font = `${shape.bold ? 700 : 500} ${fontSize}px ${shape.font || 'Georgia'}, serif`
      ctx.textAlign = shape.align === 'center' ? 'center' : 'left'
      const textX = shape.align === 'center' ? x + w / 2 : x
      ctx.fillText(shape.text, textX, y + fontSize)
      ctx.textAlign = 'left'
    }
  }
  return canvas
}

function saveBlob(bytes: BlobPart, type: string, filename: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([bytes], { type }))
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export function downloadPng(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/png')
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
}

function concat(parts: Uint8Array[]) {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function ascii(value: string) {
  return new TextEncoder().encode(value)
}

export function downloadPdf(canvas: HTMLCanvasElement, page: PageSize, filename: string) {
  const inches = pageInches(page)
  const pageW = Math.max(36, inches.w * 72)
  const pageH = Math.max(36, inches.h * 72)
  const jpeg = canvas.toDataURL('image/jpeg', 0.92)
  const raw = atob(jpeg.slice(jpeg.indexOf(',') + 1))
  const image = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) image[index] = raw.charCodeAt(index)
  const content = ascii(`q\n${pageW.toFixed(2)} 0 0 ${pageH.toFixed(2)} 0 0 cm\n/Im Do\nQ\n`)
  const objects = [
    ascii('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n'),
    ascii('2 0 obj << /Type /Pages /Count 1 /Kids [3 0 R] >> endobj\n'),
    ascii(`3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Contents 4 0 R /Resources << /XObject << /Im 5 0 R >> >> >> endobj\n`),
    concat([ascii(`4 0 obj << /Length ${content.length} >> stream\n`), content, ascii('endstream endobj\n')]),
    concat([
      ascii(`5 0 obj << /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >> stream\n`),
      image,
      ascii('\nendstream endobj\n'),
    ]),
  ]
  const chunks: Uint8Array[] = [ascii('%PDF-1.3\n')]
  const offsets = [0]
  for (const object of objects) {
    offsets.push(chunks.reduce((sum, part) => sum + part.length, 0))
    chunks.push(object)
  }
  const xrefAt = chunks.reduce((sum, part) => sum + part.length, 0)
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets.slice(1)) xref += `${String(offset).padStart(10, '0')} 00000 n \n`
  xref += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`
  chunks.push(ascii(xref))
  saveBlob(concat(chunks), 'application/pdf', filename)
}
