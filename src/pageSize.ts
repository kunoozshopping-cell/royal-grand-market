export type PageSize = {
  preset: 'a4' | 'letter' | 'custom'
  unit: 'px' | 'in'
  width: number
  height: number
}

const a4 = { width: 794, height: 1123 }
const letter = { width: 816, height: 1056 }

export function suggestedPage(title: string): PageSize {
  const name = title.toLowerCase()
  if (name.includes('business card')) return { preset: 'custom', unit: 'in', width: 3.5, height: 2 }
  if (name.includes('certificate')) return { preset: 'custom', unit: 'in', width: 11, height: 8.5 }
  if (name.includes('letterhead') || name.includes('us letter')) return { preset: 'letter', unit: 'px', width: letter.width, height: letter.height }
  return { preset: 'a4', unit: 'px', width: a4.width, height: a4.height }
}

export function pagePixels(page: PageSize) {
  if (page.preset === 'a4') return a4
  if (page.preset === 'letter') return letter
  const width = page.unit === 'in' ? page.width * 96 : page.width
  const height = page.unit === 'in' ? page.height * 96 : page.height
  return {
    width: Math.max(48, Math.min(2400, Math.round(width) || a4.width)),
    height: Math.max(48, Math.min(2400, Math.round(height) || a4.height)),
  }
}

export function pagePoints(page: PageSize) {
  const pixels = pagePixels(page)
  return { width: (pixels.width * 72) / 96, height: (pixels.height * 72) / 96 }
}

export function viewBox(page: PageSize) {
  const pixels = pagePixels(page)
  const ratio = pixels.width / pixels.height
  const width = Math.min(360, Math.max(120, ratio * 520))
  return { width: Math.round(width), height: Math.round(width / ratio) }
}

function jpegBytes(canvas: HTMLCanvasElement) {
  return new Promise<Uint8Array>((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('pdf'))
        return
      }
      resolve(new Uint8Array(await blob.arrayBuffer()))
    }, 'image/jpeg', 0.92)
  })
}

export async function downloadPagePdf(canvas: HTMLCanvasElement, page: PageSize, filename: string) {
  const jpeg = await jpegBytes(canvas)
  const points = pagePoints(page)
  const content = `q ${points.width.toFixed(2)} 0 0 ${points.height.toFixed(2)} 0 0 cm /Im1 Do Q`
  const encoder = new TextEncoder()
  const parts: Uint8Array[] = []
  const push = (text: string) => parts.push(encoder.encode(text))
  const length = () => parts.reduce((sum, part) => sum + part.length, 0)
  push('%PDF-1.3\n')
  const offsets: number[] = []
  const mark = () => offsets.push(length())
  mark()
  push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n')
  mark()
  push('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n')
  mark()
  push(`3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${points.width.toFixed(2)} ${points.height.toFixed(2)}] /Contents 4 0 R /Resources << /XObject << /Im1 5 0 R >> >> >> endobj\n`)
  mark()
  push(`4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj\n`)
  mark()
  push(`5 0 obj << /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >> stream\n`)
  parts.push(jpeg)
  push('\nendstream endobj\n')
  const xref = length()
  push(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`)
  for (const offset of offsets) push(`${String(offset).padStart(10, '0')} 00000 n \n`)
  push(`trailer << /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`)
  const body = new Uint8Array(length())
  let cursor = 0
  for (const part of parts) {
    body.set(part, cursor)
    cursor += part.length
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([body], { type: 'application/pdf' }))
  link.download = filename
  link.click()
}

export function fileSlug(title: string, ext: string) {
  return `${title.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'rgm-design'}.${ext}`
}
