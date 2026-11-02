import { useEffect, useRef, useState } from 'react'
import { libraryPiece } from '../../libraryCatalog'
import { pagePixels, pagePresets, readDesign, saveDesign, shrinkImage, starterLayout, type CanvasShape, type PageSize } from '../../designStore'
import { downloadPdf, downloadPng, paintShapes } from '../../sheetPdf'
import { Icon } from '../ui'

type Kind = CanvasShape['kind']

const swatches = ['#1a140f', '#7a3048', '#2f5d50', '#c4a574', '#f4efe8', '#2457d6']

const fonts = [
  { label: 'Serif', value: 'Georgia' },
  { label: 'Sans', value: 'Arial' },
  { label: 'Script', value: '"Segoe Script", "Brush Script MT", cursive' },
  { label: 'Mono', value: 'Courier New' },
]

const wine = '#7a3048'
const pine = '#2f5d50'
const gold = '#c4a574'
const inkDark = '#1a140f'

type DrawPart = {
  kind: CanvasShape['kind']
  x: number
  y: number
  w: number
  h: number
  fill: string
  text?: string
}

const drawings: { name: string; parts: DrawPart[] }[] = [
  {
    name: 'Flower',
    parts: [
      { kind: 'ellipse', x: 38, y: 2, w: 24, h: 24, fill: wine },
      { kind: 'ellipse', x: 14, y: 20, w: 24, h: 24, fill: wine },
      { kind: 'ellipse', x: 62, y: 20, w: 24, h: 24, fill: wine },
      { kind: 'ellipse', x: 22, y: 40, w: 24, h: 24, fill: '#a33b45' },
      { kind: 'ellipse', x: 54, y: 40, w: 24, h: 24, fill: '#a33b45' },
      { kind: 'ellipse', x: 40, y: 26, w: 20, h: 20, fill: gold },
      { kind: 'rect', x: 47, y: 60, w: 6, h: 34, fill: pine },
      { kind: 'ellipse', x: 54, y: 72, w: 24, h: 14, fill: pine },
    ],
  },
  {
    name: 'Leaf',
    parts: [
      { kind: 'ellipse', x: 28, y: 18, w: 52, h: 30, fill: pine },
      { kind: 'rect', x: 18, y: 46, w: 30, h: 6, fill: pine },
    ],
  },
  {
    name: 'Dog',
    parts: [
      { kind: 'ellipse', x: 16, y: 36, w: 50, h: 30, fill: wine },
      { kind: 'ellipse', x: 52, y: 20, w: 30, h: 28, fill: wine },
      { kind: 'ellipse', x: 68, y: 8, w: 16, h: 20, fill: '#a33b45' },
      { kind: 'ellipse', x: 74, y: 32, w: 20, h: 14, fill: gold },
      { kind: 'ellipse', x: 62, y: 28, w: 6, h: 6, fill: inkDark },
      { kind: 'ellipse', x: 2, y: 28, w: 22, h: 12, fill: wine },
      { kind: 'rect', x: 26, y: 62, w: 8, h: 24, fill: wine },
      { kind: 'rect', x: 46, y: 62, w: 8, h: 24, fill: wine },
    ],
  },
  {
    name: 'Bird',
    parts: [
      { kind: 'ellipse', x: 20, y: 40, w: 50, h: 28, fill: pine },
      { kind: 'ellipse', x: 34, y: 18, w: 32, h: 22, fill: '#1f4a3e' },
      { kind: 'ellipse', x: 60, y: 26, w: 24, h: 22, fill: pine },
      { kind: 'arrow', x: 80, y: 32, w: 18, h: 10, fill: gold },
      { kind: 'ellipse', x: 4, y: 44, w: 22, h: 14, fill: pine },
      { kind: 'ellipse', x: 68, y: 32, w: 5, h: 5, fill: inkDark },
    ],
  },
  {
    name: 'Star',
    parts: [{ kind: 'text', x: 8, y: 8, w: 84, h: 84, fill: gold, text: '★' }],
  },
  {
    name: 'Heart',
    parts: [{ kind: 'text', x: 8, y: 4, w: 84, h: 84, fill: wine, text: '♥' }],
  },
  {
    name: 'Frame',
    parts: [
      { kind: 'rect', x: 4, y: 4, w: 92, h: 6, fill: wine },
      { kind: 'rect', x: 4, y: 90, w: 92, h: 6, fill: wine },
      { kind: 'rect', x: 4, y: 4, w: 6, h: 92, fill: wine },
      { kind: 'rect', x: 90, y: 4, w: 6, h: 92, fill: wine },
    ],
  },
]

function fileName(title: string, ext: string) {
  return `${title.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'rgm-design'}.${ext}`
}

export function CanvasEditor({ category, onBack }: { category: string; onBack: () => void }) {
  const saved = readDesign(category)
  const template = category.startsWith('copy:') ? category.split(':').slice(2).join(':') : saved?.template || category
  const piece = libraryPiece(template)
  const title = saved?.name || piece?.name || 'Free canvas'
  const group = piece?.group || saved?.group || ''
  const stringArt = template.startsWith('string-art-') || template.endsWith('-string-art') || saved?.mode === 'string'
  if (stringArt) {
    const kind = template.startsWith('string-art-') ? template.slice('string-art-'.length) : 'custom'
    return <StringArt title={title} group={group} slug={category} kind={kind} onBack={onBack} />
  }
  return <FreeCanvas slug={category} title={title} group={group} template={template} onBack={onBack} />
}

function FreeCanvas({ slug, title, group, template, onBack }: { slug: string; title: string; group: string; template: string; onBack: () => void }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const past = useRef<CanvasShape[][]>([])
  const textSnap = useRef(false)
  const drag = useRef<{ id: string; mode: 'move' | 'resize'; dx: number; dy: number } | null>(null)
  const start = starterLayout(title.replace(/ copy$/, '') || title)
  const saved = readDesign(slug)
  const opened = saved?.mode === 'canvas' && saved.shapes.length > 0
  const [paper, setPaper] = useState(opened ? saved.paper : start.paper)
  const [page, setPage] = useState<PageSize>(opened && saved.page ? saved.page : opened ? { preset: 'custom', width: 360, height: 480, unit: 'px' } : start.page)
  const [ink, setInk] = useState('#1a140f')
  const [shapes, setShapes] = useState<CanvasShape[]>(opened ? saved.shapes : start.shapes)
  const [selected, setSelected] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [canUndo, setCanUndo] = useState(false)
  const [fit, setFit] = useState(1)
  const [note, setNote] = useState(opened ? 'Opened your saved design.' : 'Starter layout. Save keeps it on this device.')
  const active = shapes.find((shape) => shape.id === selected) ?? null
  const pixels = pagePixels(page)

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const measure = () => {
      const width = frame.clientWidth
      if (width < 40) return
      const next = pagePixels(page)
      const scale = Math.min((width - 4) / next.w, 640 / next.h)
      setFit(scale > 0 ? scale : 1)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(frame)
    return () => observer.disconnect()
  }, [page])

  function remember(current = shapes) {
    past.current = [...past.current, current.map((shape) => ({ ...shape }))].slice(-40)
    setCanUndo(true)
  }

  function undo() {
    textSnap.current = false
    const previous = past.current.pop()
    setCanUndo(past.current.length > 0)
    if (previous) setShapes(previous)
  }

  function store(nextPaper = paper, nextShapes = shapes, nextPage = page) {
    saveDesign({ slug, name: title, group, mode: 'canvas', paper: nextPaper, shapes: nextShapes, strands: [], page: nextPage, template, updated: Date.now() })
    setNote('Saved on this device.')
  }

  function applyPage(next: PageSize) {
    const from = pagePixels(page)
    const to = pagePixels(next)
    const sx = to.w / from.w
    const sy = to.h / from.h
    setShapes((current) => current.map((shape) => ({
      ...shape,
      x: Math.round(shape.x * sx),
      y: Math.round(shape.y * sy),
      w: Math.max(16, Math.round(shape.w * sx)),
      h: Math.max(16, Math.round(shape.h * sy)),
      size: Math.max(10, Math.round((shape.size || 22) * Math.min(sx, sy))),
    })))
    setPage(next)
  }

  function localPoint(event: { clientX: number; clientY: number }) {
    const bounds = stageRef.current?.getBoundingClientRect()
    if (!bounds) return null
    return {
      x: ((event.clientX - bounds.left) / Math.max(bounds.width, 1)) * pixels.w,
      y: ((event.clientY - bounds.top) / Math.max(bounds.height, 1)) * pixels.h,
    }
  }

  function add(kind: Kind, src = '') {
    remember()
    const id = `shape-${Date.now()}`
    const shape: CanvasShape = {
      id,
      kind,
      x: pixels.w * 0.12,
      y: pixels.h * 0.12,
      w: kind === 'text' ? pixels.w * 0.6 : kind === 'arrow' ? pixels.w * 0.55 : kind === 'image' ? pixels.w * 0.4 : pixels.w * 0.36,
      h: kind === 'text' ? pixels.h * 0.12 : kind === 'arrow' ? pixels.h * 0.12 : kind === 'image' ? pixels.h * 0.28 : pixels.h * 0.18,
      text: kind === 'text' ? 'Your text' : kind === 'image' ? 'Photo' : '',
      fill: kind === 'image' ? '#e7dcc8' : ink,
      src,
      font: 'Georgia',
      size: Math.max(14, Math.round(pixels.h * 0.06)),
      clip: 'none',
      align: 'left',
      bold: kind === 'text',
    }
    const next = [...shapes, shape]
    setShapes(next)
    setSelected(id)
    if (kind === 'text') setEditing(id)
  }

  function addDrawing(parts: DrawPart[]) {
    remember()
    const stamp = Date.now()
    const scale = Math.min(pixels.w, pixels.h) * 0.32 / 100
    const ox = pixels.w * 0.34
    const oy = pixels.h * 0.3
    const next = parts.map((part, index) => ({
      id: `draw-${stamp}-${index}`,
      kind: part.kind,
      x: Math.round(ox + part.x * scale),
      y: Math.round(oy + part.y * scale),
      w: Math.max(8, Math.round(part.w * scale)),
      h: Math.max(8, Math.round(part.h * scale)),
      text: part.text || '',
      fill: part.fill,
      src: '',
      font: 'Georgia',
      size: Math.max(28, Math.round(part.h * scale * 0.8)),
      clip: 'none' as const,
      align: 'center' as const,
      bold: true,
    }))
    setShapes((current) => [...current, ...next])
    setSelected(next[0]?.id ?? null)
    setNote('Drawing added. Drag any piece to move it.')
  }

  function patch(id: string, next: Partial<CanvasShape>) {
    setShapes((current) => current.map((shape) => (shape.id === id ? { ...shape, ...next } : shape)))
  }

  function paintInk(color: string) {
    setInk(color)
    if (!selected) return
    remember()
    patch(selected, { fill: color })
  }

  async function download(kind: 'png' | 'pdf') {
    const canvas = await paintShapes(shapes, paper, page)
    if (kind === 'pdf') downloadPdf(canvas, page, fileName(title, 'pdf'))
    else downloadPng(canvas, fileName(title, 'png'))
  }

  return (
    <div className="canvas-editor">
      <header className="topbar">
        <button
          type="button"
          className="icon-btn"
          aria-label="Back"
          onClick={() => {
            store()
            onBack()
          }}
        >
          <Icon name="back" size={18} />
        </button>
        <div>
          <h1 className="page-title">{title}</h1>
          {group && <p className="library-kicker">{group}</p>}
        </div>
      </header>
      <p className="lede library-lede">Free editor. Save keeps this canvas on this device. Nothing is sent to a server.</p>
      <div className="canvas-tools">
        <button type="button" onClick={() => add('text')}>
          Text
        </button>
        <button type="button" onClick={() => add('rect')}>
          Rectangle
        </button>
        <button type="button" onClick={() => add('ellipse')}>
          Circle
        </button>
        <button type="button" onClick={() => add('arrow')}>
          Banner
        </button>
        <button type="button" onClick={() => fileRef.current?.click()}>
          Image
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            void shrinkImage(file).then((src) => {
              if (active?.kind === 'image') {
                remember()
                patch(active.id, { src })
                setNote('Photo placed in the selected frame.')
                return
              }
              add('image', src)
            }).catch(() => setNote('That image could not be opened.'))
          }}
        />
        <button type="button" disabled={!canUndo} onClick={undo}>
          Undo
        </button>
        <button
          type="button"
          onClick={() => {
            if (!selected) {
              setNote('Select a shape, then delete it.')
              return
            }
            remember()
            setShapes((current) => current.filter((shape) => shape.id !== selected))
            setSelected(null)
            setEditing(null)
          }}
        >
          Delete
        </button>
        <button
          type="button"
          onClick={() => {
            if (!active) {
              setNote('Select a shape first.')
              return
            }
            remember()
            const copy: CanvasShape = { ...active, id: `shape-${Date.now()}`, x: active.x + 28, y: active.y + 28 }
            setShapes((current) => [...current, copy])
            setSelected(copy.id)
          }}
        >
          Duplicate
        </button>
        <button
          type="button"
          onClick={() => {
            if (!selected) return
            remember()
            setShapes((current) => {
              const index = current.findIndex((shape) => shape.id === selected)
              if (index < 0 || index === current.length - 1) return current
              const next = current.slice()
              const [item] = next.splice(index, 1)
              next.splice(index + 1, 0, item)
              return next
            })
          }}
        >
          Front
        </button>
        <button
          type="button"
          onClick={() => {
            if (!selected) return
            remember()
            setShapes((current) => {
              const index = current.findIndex((shape) => shape.id === selected)
              if (index <= 0) return current
              const next = current.slice()
              const [item] = next.splice(index, 1)
              next.splice(index - 1, 0, item)
              return next
            })
          }}
        >
          Back
        </button>
        <button type="button" onClick={() => store()}>
          Save
        </button>
        <button
          type="button"
          onClick={() => {
            remember()
            const fresh = starterLayout(title.replace(/ copy$/, '') || title)
            setPaper(fresh.paper)
            setPage(fresh.page)
            setShapes(fresh.shapes)
            setSelected(null)
            setEditing(null)
            setNote('Starter layout restored.')
          }}
        >
          Start fresh
        </button>
        <button type="button" onClick={() => void download('png')}>
          Download
        </button>
        <button type="button" onClick={() => void download('pdf')}>
          Download PDF
        </button>
      </div>
      <div className="canvas-tools">
        {drawings.map((item) => (
          <button key={item.name} type="button" onClick={() => addDrawing(item.parts)}>
            {item.name}
          </button>
        ))}
      </div>
      <div className="size-panel">
        {(Object.values(pagePresets)).map((preset) => (
          <button key={preset.preset} type="button" className={page.preset === preset.preset ? 'on' : ''} onClick={() => applyPage(preset)}>
            {preset.preset === 'card' ? 'Visiting card' : preset.preset === 'a4' ? 'A4' : preset.preset === 'letter' ? 'US Letter' : preset.preset === 'post' ? 'Square post' : 'Story'}
          </button>
        ))}
        <label>
          Width
          <input
            type="number"
            min={page.unit === 'in' ? 0.5 : 80}
            max={page.unit === 'in' ? 20 : 2000}
            step={page.unit === 'in' ? 0.1 : 1}
            value={page.width}
            onChange={(event) => applyPage({ preset: 'custom', width: Number(event.target.value) || page.width, height: page.height, unit: page.unit })}
          />
        </label>
        <label>
          Height
          <input
            type="number"
            min={page.unit === 'in' ? 0.5 : 80}
            max={page.unit === 'in' ? 20 : 2000}
            step={page.unit === 'in' ? 0.1 : 1}
            value={page.height}
            onChange={(event) => applyPage({ preset: 'custom', width: page.width, height: Number(event.target.value) || page.height, unit: page.unit })}
          />
        </label>
        <label>
          Unit
          <select
            value={page.unit}
            onChange={(event) => {
              const unit = event.target.value === 'in' ? 'in' : 'px'
              if (unit === page.unit) return
              const width = unit === 'in' ? Math.round((pagePixels(page).w / 96) * 100) / 100 : pagePixels(page).w
              const height = unit === 'in' ? Math.round((pagePixels(page).h / 96) * 100) / 100 : pagePixels(page).h
              setPage({ preset: 'custom', width, height, unit })
            }}
          >
            <option value="in">in</option>
            <option value="px">px</option>
          </select>
        </label>
      </div>
      <div className="canvas-swatches">
        {swatches.map((color) => (
          <button key={color} type="button" aria-label={color} style={{ background: color }} onClick={() => paintInk(color)} />
        ))}
        <label>
          Ink
          <input type="color" value={ink} onChange={(event) => paintInk(event.target.value)} />
        </label>
        <label>
          Paper
          <input type="color" value={paper} onChange={(event) => setPaper(event.target.value)} />
        </label>
      </div>
      {note && <p className="lede library-lede">{note}</p>}
      {active?.kind === 'text' && (
        <div className="canvas-type">
          <label className="field canvas-copy">
            <span>Selected text</span>
            <input
              value={active.text}
              onFocus={() => {
                textSnap.current = false
              }}
              onChange={(event) => {
                if (!textSnap.current) {
                  textSnap.current = true
                  remember()
                }
                patch(active.id, { text: event.target.value })
              }}
            />
          </label>
          <label>
            Font
            <select value={active.font || 'Georgia'} onChange={(event) => patch(active.id, { font: event.target.value })}>
              {fonts.map((font) => (
                <option key={font.value} value={font.value}>{font.label}</option>
              ))}
            </select>
          </label>
          <label>
            Size
            <input type="number" min={10} max={160} value={active.size || 22} onChange={(event) => patch(active.id, { size: Number(event.target.value) || 22 })} />
          </label>
          <button type="button" onClick={() => patch(active.id, { bold: !active.bold })}>
            {active.bold ? 'Bold on' : 'Bold'}
          </button>
          <button type="button" onClick={() => patch(active.id, { align: active.align === 'center' ? 'left' : 'center' })}>
            {active.align === 'center' ? 'Center' : 'Left'}
          </button>
        </div>
      )}
      {active?.kind === 'image' && (
        <div className="canvas-tools">
          <button type="button" onClick={() => fileRef.current?.click()}>
            Replace photo
          </button>
          <button type="button" onClick={() => patch(active.id, { clip: active.clip === 'circle' ? 'none' : 'circle' })}>
            {active.clip === 'circle' ? 'Square photo' : 'Round photo'}
          </button>
        </div>
      )}
      <p className="lede library-lede">Select a photo frame, then Image, to drop your picture in. Drag any piece to move it.</p>
      <div ref={frameRef} className="canvas-frame" style={{ height: pixels.h * fit }}>
      <div
        ref={stageRef}
        className="canvas-stage"
        style={{ background: paper, width: pixels.w, height: pixels.h, transform: `scale(${fit})` }}
        onPointerDown={(event) => {
          if (event.target === event.currentTarget) {
            setSelected(null)
            setEditing(null)
          }
        }}
        onPointerMove={(event) => {
          const move = drag.current
          const local = localPoint(event)
          if (!move || !local) return
          if (move.mode === 'resize') {
            const shape = shapes.find((item) => item.id === move.id)
            if (!shape) return
            patch(move.id, { w: Math.max(24, local.x - shape.x), h: Math.max(24, local.y - shape.y) })
            return
          }
          patch(move.id, { x: local.x - move.dx, y: local.y - move.dy })
        }}
        onPointerUp={() => {
          drag.current = null
        }}
      >
        {shapes.map((shape) => (
          <button
            key={shape.id}
            type="button"
            className={`canvas-shape ${shape.kind} ${shape.clip === 'circle' ? 'clip-circle' : ''} ${selected === shape.id ? 'on' : ''}`}
            style={{
              left: shape.x,
              top: shape.y,
              width: shape.w,
              height: shape.h,
              color: shape.kind === 'image' && !shape.src ? '#5e564e' : shape.fill,
              background: shape.kind === 'text' ? 'transparent' : shape.kind === 'image' && shape.src ? 'transparent' : shape.fill,
              fontFamily: shape.font || 'Georgia',
              fontSize: shape.kind === 'text' ? shape.size || 22 : 18,
              fontWeight: shape.bold ? 700 : 500,
              textAlign: shape.align || 'left',
            }}
            onPointerDown={(event) => {
              if (editing === shape.id) return
              event.stopPropagation()
              stageRef.current?.setPointerCapture(event.pointerId)
              const local = localPoint(event)
              if (!local) return
              remember()
              drag.current = { id: shape.id, mode: 'move', dx: local.x - shape.x, dy: local.y - shape.y }
              setSelected(shape.id)
            }}
            onDoubleClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              if (shape.kind !== 'text') return
              setSelected(shape.id)
              setEditing(shape.id)
            }}
          >
            {shape.kind === 'text' && editing !== shape.id ? shape.text : null}
            {shape.kind === 'image' && shape.src ? <img src={shape.src} alt="" /> : null}
            {shape.kind === 'image' && !shape.src ? shape.text || 'Photo' : null}
            {selected === shape.id && editing !== shape.id && (
              <span
                className="canvas-handle"
                onPointerDown={(event) => {
                  event.stopPropagation()
                  stageRef.current?.setPointerCapture(event.pointerId)
                  remember()
                  drag.current = { id: shape.id, mode: 'resize', dx: 0, dy: 0 }
                }}
              />
            )}
          </button>
        ))}
        {editing && active?.kind === 'text' && active.id === editing && (
          <input
            className="canvas-inline"
            autoFocus
            value={active.text}
            style={{ left: active.x, top: active.y, width: active.w, height: active.h, color: active.fill, fontFamily: active.font, fontSize: active.size }}
            onChange={(event) => {
              if (!textSnap.current) {
                textSnap.current = true
                remember()
              }
              patch(active.id, { text: event.target.value })
            }}
            onBlur={() => setEditing(null)}
            onPointerDown={(event) => event.stopPropagation()}
          />
        )}
      </div>
      </div>
    </div>
  )
}

type Strand = { a: number; b: number; color: string }

const textKinds = ['name-string-art', 'text-letter-string-art']

function chords(nails: number, step: number, color: string): Strand[] {
  return Array.from({ length: nails }, (_, index) => ({ a: index, b: (index + step) % nails, color }))
}

function preset(kind: string, nails: number): Strand[] {
  const wine = '#7a3048'
  const pine = '#2f5d50'
  const ink = '#1a140f'
  const gold = '#c4a574'
  if (kind.includes('heart') || kind.includes('wedding')) return Array.from({ length: nails }, (_, index) => ({ a: index, b: (index * 2) % nails, color: wine }))
  if (kind.includes('flower') || kind.includes('kids')) return [...chords(nails, 5, wine), ...chords(nails, 8, gold)]
  if (kind.includes('mandala') || kind === 'wall-art') return [...chords(nails, 2, ink), ...chords(nails, 6, wine)]
  if (kind.includes('geometric') || kind.includes('islamic')) return [...chords(nails, 5, ink), ...chords(nails, 7, gold)]
  if (kind.includes('abstract')) return [...chords(nails, 7, wine), ...chords(nails, 11, pine)]
  if (kind.includes('landscape') || kind.includes('nature')) return chords(nails, 3, pine)
  if (kind.includes('thread') || kind.includes('nail') || kind.includes('pdf') || kind.includes('printable') || kind.includes('laser')) return chords(nails, 5, ink)
  if (kind.includes('3d')) return [...chords(nails, 6, ink), ...chords(nails, 7, '#5e564e')]
  return []
}

function patternFromPixels(pixels: Uint8ClampedArray, width: number, height: number, nails: number, color: string, density: number) {
  const pins = Array.from({ length: nails }, (_, index) => {
    const angle = (Math.PI * 2 * index) / nails - Math.PI / 2
    return { x: width / 2 + Math.cos(angle) * width * 0.46, y: height / 2 + Math.sin(angle) * height * 0.46 }
  })
  const weight = new Float32Array(width * height)
  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4
    const tone = pixels[offset] * 0.3 + pixels[offset + 1] * 0.59 + pixels[offset + 2] * 0.11
    weight[index] = 255 - tone
  }
  const sample = (x: number, y: number) => {
    const px = Math.max(0, Math.min(width - 1, Math.round(x)))
    const py = Math.max(0, Math.min(height - 1, Math.round(y)))
    return weight[py * width + px]
  }
  const score = (start: { x: number; y: number }, end: { x: number; y: number }) => {
    let total = 0
    for (let step = 1; step < 28; step += 1) {
      const t = step / 28
      total += sample(start.x + (end.x - start.x) * t, start.y + (end.y - start.y) * t)
    }
    return total
  }
  const fade = (start: { x: number; y: number }, end: { x: number; y: number }) => {
    for (let step = 1; step < 28; step += 1) {
      const t = step / 28
      const px = Math.max(0, Math.min(width - 1, Math.round(start.x + (end.x - start.x) * t)))
      const py = Math.max(0, Math.min(height - 1, Math.round(start.y + (end.y - start.y) * t)))
      weight[py * width + px] = Math.max(0, weight[py * width + px] - 48)
    }
  }
  const strands: Strand[] = []
  let pin = 0
  for (let count = 0; count < density; count += 1) {
    let best = -1
    let bestScore = 0
    for (let other = 0; other < nails; other += 1) {
      if (Math.abs(other - pin) < 2 || Math.abs(other - pin) > nails - 2) continue
      const next = score(pins[pin], pins[other])
      if (next > bestScore) {
        bestScore = next
        best = other
      }
    }
    if (best < 0 || bestScore < 40) break
    strands.push({ a: pin, b: best, color })
    fade(pins[pin], pins[best])
    pin = best
  }
  return strands
}

function downloadPattern(title: string, lines: Strand[]) {
  const text = [`${title} pin pattern`, '', ...lines.map((line, index) => `${index + 1}. Pin ${line.a + 1} to pin ${line.b + 1}`)].join('\n')
  const escaped = text.replace(/[()\\]/g, '\\$&').slice(0, 2400)
  const stream = `BT /F1 11 Tf 36 760 Td (${escaped.split('\n').join(') Tj T* (')}) Tj ET`
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj`,
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ]
  let body = '%PDF-1.1\n'
  const offsets = [0]
  for (const object of objects) {
    offsets.push(body.length)
    body += `${object}\n`
  }
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets.slice(1)) body += `${String(offset).padStart(10, '0')} 00000 n \n`
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([body], { type: 'application/pdf' }))
  link.download = `${title.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'string-art'}-pattern.pdf`
  link.click()
}

function StringArt({ title, group, slug, kind, onBack }: { title: string; group: string; slug: string; kind: string; onBack: () => void }) {
  const mono = kind.includes('black-and-white')
  const saved = readDesign(slug)
  const [nails, setNails] = useState(36)
  const [density, setDensity] = useState(110)
  const [ink, setInk] = useState(mono ? '#111111' : '#7a3048')
  const [paper, setPaper] = useState(saved?.paper || (mono ? '#ffffff' : '#f7f1e8'))
  const [from, setFrom] = useState<number | null>(null)
  const [lines, setLines] = useState<Strand[]>(() => (saved?.mode === 'string' && saved.strands.length ? saved.strands : preset(kind, 36)))
  const [words, setWords] = useState(title)
  const [step, setStep] = useState(5)
  const [note, setNote] = useState(saved?.mode === 'string' ? 'Opened your saved pattern.' : '')
  const fileRef = useRef<HTMLInputElement>(null)
  const sourceRef = useRef<CanvasImageSource | null>(null)
  const size = 320
  const center = size / 2
  const radius = 132
  const wantsText = textKinds.includes(kind)

  function point(index: number) {
    const angle = (Math.PI * 2 * index) / nails - Math.PI / 2
    return { x: center + Math.cos(angle) * radius, y: center + Math.sin(angle) * radius }
  }

  function keep() {
    saveDesign({ slug, name: title, group, mode: 'string', paper, shapes: [], strands: lines, updated: Date.now() })
    setNote('Saved on this device.')
  }

  function tap(index: number) {
    if (from === null) {
      setFrom(index)
      return
    }
    if (from !== index) setLines((current) => [...current, { a: from, b: index, color: ink }])
    setFrom(null)
  }

  function drawPixels(source: CanvasImageSource, nailCount = nails, lineCount = density) {
    sourceRef.current = source
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 160
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 160, 160)
    ctx.save()
    ctx.beginPath()
    ctx.arc(80, 80, 72, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(source, 8, 8, 144, 144)
    ctx.restore()
    const pixels = ctx.getImageData(0, 0, 160, 160).data
    const next = patternFromPixels(pixels, 160, 160, nailCount, ink, lineCount)
    setLines(next)
    setNote(next.length ? `${next.length} strings drawn on this device.` : 'The picture was too light to place strings.')
  }

  function tune(nailCount: number, lineCount: number) {
    setNails(nailCount)
    setDensity(lineCount)
    setFrom(null)
    if (sourceRef.current) {
      drawPixels(sourceRef.current, nailCount, lineCount)
      return
    }
    setLines(preset(kind, nailCount).slice(0, lineCount).map((line) => ({ ...line, color: ink })))
  }

  function setCord(color: string) {
    setInk(color)
    setLines((current) => current.map((line) => ({ ...line, color })))
  }

  function usePhoto(file: File) {
    const image = new Image()
    image.onload = () => drawPixels(image)
    image.src = URL.createObjectURL(file)
  }

  function drawWords() {
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 160
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 160, 160)
    ctx.fillStyle = '#111111'
    ctx.font = '700 42px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(words.trim().slice(0, 18) || title, 80, 80)
    drawPixels(canvas)
  }

  function renderBoard() {
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1080
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const scale = 1080 / size
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, 1080, 1080)
    ctx.lineWidth = 2 * scale
    for (const line of lines) {
      const a = point(line.a)
      const b = point(line.b)
      ctx.strokeStyle = line.color
      ctx.beginPath()
      ctx.moveTo(a.x * scale, a.y * scale)
      ctx.lineTo(b.x * scale, b.y * scale)
      ctx.stroke()
      if (kind.includes('3d')) {
        ctx.strokeStyle = 'rgba(26,20,15,0.28)'
        ctx.beginPath()
        ctx.moveTo(a.x * scale + 8, a.y * scale + 8)
        ctx.lineTo(b.x * scale + 8, b.y * scale + 8)
        ctx.stroke()
      }
    }
    ctx.fillStyle = '#1a140f'
    for (let index = 0; index < nails; index += 1) {
      const nail = point(index)
      ctx.beginPath()
      ctx.arc(nail.x * scale, nail.y * scale, 4 * scale, 0, Math.PI * 2)
      ctx.fill()
    }
    return canvas
  }

  return (
    <div className="canvas-editor">
      <header className="topbar">
        <button
          type="button"
          className="icon-btn"
          aria-label="Back"
          onClick={() => {
            keep()
            onBack()
          }}
        >
          <Icon name="back" size={18} />
        </button>
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="library-kicker">{group}</p>
        </div>
      </header>
      <p className="lede library-lede">Upload a photo or tap two pins. Nails and lines stay on this device.</p>
      <div className="canvas-tools">
        <button type="button" onClick={() => fileRef.current?.click()}>
          Upload & convert
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) usePhoto(file)
          }}
        />
        {wantsText && (
          <button type="button" onClick={drawWords}>
            Draw the words
          </button>
        )}
        {kind.includes('thread') && (
          <>
            <label className="string-step">
              Step
              <input type="number" min={2} max={17} value={step} onChange={(event) => setStep(Number(event.target.value) || 2)} />
            </label>
            <button type="button" onClick={() => setLines(chords(nails, Math.max(2, step), ink))}>
              Generate
            </button>
          </>
        )}
        <button type="button" onClick={() => setLines((current) => current.slice(0, -1))}>
          Undo
        </button>
        <button type="button" onClick={keep}>
          Save
        </button>
        <button type="button" onClick={() => { setLines([]); setFrom(null); sourceRef.current = null }}>
          Clear
        </button>
        <button type="button" onClick={() => { const canvas = renderBoard(); if (canvas) downloadPng(canvas, fileName(title, 'png')) }}>
          Download
        </button>
        <button type="button" onClick={() => { const canvas = renderBoard(); if (canvas) downloadPdf(canvas, { preset: 'custom', width: 8, height: 8, unit: 'in' }, fileName(title, 'pdf')) }}>
          Download PDF
        </button>
        <button type="button" onClick={() => downloadPattern(title, lines)}>
          Pattern file
        </button>
      </div>
      <div className="size-panel">
        <label>
          Nails
          <input type="range" min={16} max={80} value={nails} onChange={(event) => tune(Number(event.target.value), density)} />
          <span>{nails}</span>
        </label>
        <label>
          Lines
          <input type="range" min={30} max={180} value={density} onChange={(event) => tune(nails, Number(event.target.value))} />
          <span>{density}</span>
        </label>
      </div>
      {wantsText && (
        <label className="field canvas-copy">
          <span>Words</span>
          <input value={words} onChange={(event) => setWords(event.target.value)} />
        </label>
      )}
      {note && <p className="lede library-lede">{note}</p>}
      <div className="canvas-swatches">
        {swatches.map((color) => (
          <button key={color} type="button" aria-label={color} style={{ background: color }} onClick={() => setCord(color)} />
        ))}
        <label>
          Cords
          <input type="color" value={ink} onChange={(event) => setCord(event.target.value)} />
        </label>
        <label>
          Paper
          <input type="color" value={paper} onChange={(event) => setPaper(event.target.value)} />
        </label>
      </div>
      <div className="string-board" style={{ background: paper, width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
          {lines.map((line, index) => {
            const a = point(line.a)
            const b = point(line.b)
            return <line key={`${line.a}-${line.b}-${index}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={line.color} strokeWidth={kind.includes('3d') ? 1.8 : 1.2} />
          })}
        </svg>
        {Array.from({ length: nails }, (_, index) => {
          const nail = point(index)
          return (
            <button
              key={index}
              type="button"
              className={`string-pin ${from === index ? 'on' : ''}`}
              style={{ left: nail.x, top: nail.y }}
              aria-label={`Pin ${index + 1}`}
              onClick={() => tap(index)}
            />
          )
        })}
      </div>
    </div>
  )
}
