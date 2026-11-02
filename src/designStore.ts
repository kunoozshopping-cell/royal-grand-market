export type CanvasShape = {
  id: string
  kind: 'text' | 'rect' | 'ellipse' | 'image' | 'arrow'
  x: number
  y: number
  w: number
  h: number
  text: string
  fill: string
  src: string
  font: string
  size: number
  clip: 'none' | 'circle'
  align: 'left' | 'center'
  bold: boolean
}

export type StoredStrand = { a: number; b: number; color: string }

export type PageSize = {
  preset: 'card' | 'a4' | 'letter' | 'post' | 'story' | 'custom'
  width: number
  height: number
  unit: 'in' | 'px'
}

export type StoredDesign = {
  slug: string
  name: string
  group: string
  mode: 'canvas' | 'string'
  paper: string
  shapes: CanvasShape[]
  strands: StoredStrand[]
  page?: PageSize
  template?: string
  updated: number
}

const designKey = 'rgm-designs'

export const pagePresets: Record<Exclude<PageSize['preset'], 'custom'>, PageSize> = {
  card: { preset: 'card', width: 3.5, height: 2, unit: 'in' },
  a4: { preset: 'a4', width: 8.27, height: 11.69, unit: 'in' },
  letter: { preset: 'letter', width: 8.5, height: 11, unit: 'in' },
  post: { preset: 'post', width: 1080, height: 1080, unit: 'px' },
  story: { preset: 'story', width: 1080, height: 1920, unit: 'px' },
}

export function pagePixels(page: PageSize) {
  const width = page.unit === 'in' ? page.width * 96 : page.width
  const height = page.unit === 'in' ? page.height * 96 : page.height
  return { w: Math.max(80, Math.round(width)), h: Math.max(80, Math.round(height)) }
}

export function pageInches(page: PageSize) {
  if (page.unit === 'in') return { w: page.width, h: page.height }
  return { w: page.width / 96, h: page.height / 96 }
}

export function suggestedPage(title: string): PageSize {
  const name = title.toLowerCase()
  if (name.includes('business card') || name.includes('visiting')) return pagePresets.card
  if (name.includes('story')) return pagePresets.story
  if (name.includes('invoice') || name.includes('certificate') || name.includes('resume') || name.includes('letter') || name.includes('menu') || name.includes('report') || name.includes('proposal')) return pagePresets.a4
  if (name.includes('post') || name.includes('logo') || name.includes('flyer') || name.includes('banner') || name.includes('ad')) return pagePresets.post
  return pagePresets.post
}

function shape(
  id: string,
  kind: CanvasShape['kind'],
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  fill: string,
  size = 22,
  bold = false,
  clip: CanvasShape['clip'] = 'none',
  align: CanvasShape['align'] = 'left',
  font = 'Georgia',
): CanvasShape {
  return { id, kind, x, y, w, h, text, fill, src: '', font, size, clip, align, bold }
}

const script = '"Segoe Script", "Brush Script MT", cursive'

function resumeSheet(): CanvasShape[] {
  const ink = '#1c1915'
  const mute = '#6b6258'
  const line = '#d9d0c4'
  const wine = '#7a3048'
  return [
    shape('sheet', 'rect', 28, 24, 738, 1074, '', '#fffdf8'),
    shape('name', 'text', 48, 56, 698, 58, 'YOUR NAME', ink, 40, true, 'none', 'center'),
    shape('role', 'text', 48, 118, 698, 28, 'YOUR ROLE', mute, 14, true, 'none', 'center'),
    shape('rule', 'rect', 72, 158, 650, 2, '', line),
    shape('contact', 'text', 48, 172, 698, 26, '+00 000 0000     ·     City     ·     you@email.com', mute, 13, false, 'none', 'center'),
    shape('about', 'text', 56, 224, 680, 28, 'ABOUT', ink, 15, true),
    shape('about-line', 'rect', 56, 256, 72, 3, '', wine),
    shape('about-body', 'text', 56, 272, 682, 48, 'A short note about your work. Replace this with your own words.', mute, 15),
    shape('edu', 'text', 56, 340, 680, 28, 'EDUCATION', ink, 15, true),
    shape('edu-line', 'rect', 56, 372, 72, 3, '', wine),
    shape('edu-y1', 'text', 56, 390, 180, 26, '2020 — 2024', wine, 14, true),
    shape('edu-c1', 'text', 250, 388, 460, 28, 'Course name', ink, 16, true),
    shape('edu-s1', 'text', 250, 418, 460, 24, 'School name', mute, 14),
    shape('edu-y2', 'text', 56, 460, 180, 26, '2016 — 2020', wine, 14, true),
    shape('edu-c2', 'text', 250, 458, 460, 28, 'Earlier course', ink, 16, true),
    shape('edu-s2', 'text', 250, 488, 460, 24, 'School name', mute, 14),
    shape('exp', 'text', 56, 540, 680, 28, 'EXPERIENCE', ink, 15, true),
    shape('exp-line', 'rect', 56, 572, 72, 3, '', wine),
    shape('exp-y1', 'text', 56, 590, 180, 26, '2024 — NOW', wine, 14, true),
    shape('exp-r1', 'text', 250, 588, 460, 28, 'Role title', ink, 16, true),
    shape('exp-p1', 'text', 250, 618, 460, 24, 'Studio name', mute, 14),
    shape('exp-n1', 'text', 250, 646, 460, 40, 'One line about what you did there.', mute, 14),
    shape('exp-y2', 'text', 56, 700, 180, 26, '2022 — 2024', wine, 14, true),
    shape('exp-r2', 'text', 250, 698, 460, 28, 'Earlier role', ink, 16, true),
    shape('exp-p2', 'text', 250, 728, 460, 24, 'Studio name', mute, 14),
    shape('skills', 'text', 56, 790, 680, 28, 'SKILLS', ink, 15, true),
    shape('sk-line', 'rect', 56, 822, 72, 3, '', wine),
    shape('sk1', 'text', 56, 840, 150, 26, 'Planning', ink, 14, true),
    shape('sk2', 'text', 220, 840, 170, 26, 'Writing', ink, 14, true),
    shape('sk3', 'text', 400, 840, 160, 26, 'Clients', ink, 14, true),
    shape('sk4', 'text', 570, 840, 160, 26, 'Tools', ink, 14, true),
    shape('refs', 'text', 56, 900, 680, 28, 'REFERENCES', ink, 15, true),
    shape('ref-line', 'rect', 56, 932, 72, 3, '', wine),
    shape('ref-a', 'text', 56, 952, 300, 26, 'Reference name', ink, 15, true),
    shape('ref-ar', 'text', 56, 980, 300, 22, 'Their role', mute, 13),
    shape('ref-ap', 'text', 56, 1004, 300, 22, '+00 000 0000', mute, 13),
    shape('ref-b', 'text', 420, 952, 300, 26, 'Reference name', ink, 15, true),
    shape('ref-br', 'text', 420, 980, 300, 22, 'Their role', mute, 13),
    shape('ref-bp', 'text', 420, 1004, 300, 22, '+00 000 0000', mute, 13),
  ]
}

function ceremonyCard(): CanvasShape[] {
  const wine = '#7a3048'
  const ink = '#3a241c'
  const leaf = '#3d6b52'
  const gold = '#c4a574'
  const bloom = '#a33b45'
  return [
    shape('card', 'rect', 28, 24, 424, 624, '', '#fffaf3'),
    shape('b1', 'ellipse', 18, 8, 78, 78, '', bloom),
    shape('b2', 'ellipse', 58, 28, 46, 46, '', wine),
    shape('b3', 'ellipse', 36, 58, 36, 28, '', leaf),
    shape('b4', 'ellipse', 390, 8, 78, 78, '', bloom),
    shape('b5', 'ellipse', 378, 48, 40, 32, '', leaf),
    shape('b6', 'ellipse', 18, 560, 70, 70, '', wine),
    shape('b7', 'ellipse', 70, 590, 40, 40, '', gold),
    shape('b8', 'ellipse', 390, 568, 72, 72, '', bloom),
    shape('lantern-l', 'ellipse', 78, 118, 28, 40, '', gold),
    shape('lantern-r', 'ellipse', 374, 118, 28, 40, '', gold),
    shape('invite', 'text', 48, 168, 384, 28, 'You are invited', ink, 16, false, 'none', 'center'),
    shape('title', 'text', 36, 206, 408, 92, 'House Ceremony', wine, 40, false, 'none', 'center', script),
    shape('line', 'text', 48, 310, 384, 48, 'Come and celebrate with us.', ink, 15, false, 'none', 'center'),
    shape('date', 'text', 48, 372, 384, 36, 'Month 00, 2026', wine, 22, true, 'none', 'center'),
    shape('place', 'text', 48, 416, 384, 44, 'Street, City', ink, 14, false, 'none', 'center'),
    shape('reply', 'text', 48, 500, 384, 28, 'Please reply', '#6b6258', 13, false, 'none', 'center'),
  ]
}

function weddingCard(): CanvasShape[] {
  const wine = '#6e3048'
  const ink = '#2c211c'
  const gold = '#c4a574'
  const lilac = '#e7d5e4'
  return [
    shape('wash', 'rect', 18, 16, 444, 640, '', lilac),
    shape('card', 'rect', 40, 48, 400, 590, '', '#fffaf4'),
    shape('arch', 'ellipse', 78, 70, 324, 250, '', '#f6efe6'),
    shape('lamp-l', 'ellipse', 70, 150, 26, 38, '', gold),
    shape('lamp-r', 'ellipse', 384, 150, 26, 38, '', gold),
    shape('kicker', 'text', 70, 188, 340, 36, 'You are invited to the wedding', ink, 13, false, 'none', 'center'),
    shape('name-a', 'text', 50, 230, 380, 48, 'Name', wine, 32, false, 'none', 'center', script),
    shape('and', 'text', 50, 278, 380, 28, '&', gold, 18, false, 'none', 'center', script),
    shape('name-b', 'text', 50, 306, 380, 48, 'Name', wine, 32, false, 'none', 'center', script),
    shape('when', 'text', 60, 370, 360, 32, 'Sunday    00    at 7pm', ink, 16, true, 'none', 'center'),
    shape('year', 'text', 60, 404, 360, 28, '2026', wine, 16, true, 'none', 'center'),
    shape('where', 'text', 60, 440, 360, 36, 'Street, City', ink, 13, false, 'none', 'center'),
    shape('photo', 'image', 70, 488, 340, 120, 'Photo', '#f0e6ea'),
  ]
}

function shopPoster(): CanvasShape[] {
  const ink = '#1a140f'
  const pine = '#1f6f86'
  const paper = '#f7f4ef'
  return [
    shape('top', 'rect', 0, 0, 1080, 18, '', pine),
    shape('bottom', 'rect', 0, 1332, 1080, 18, '', pine),
    shape('mark', 'ellipse', 64, 64, 28, 28, '', pine),
    shape('shop', 'text', 104, 60, 360, 36, 'YOUR SHOP', ink, 16, true),
    shape('h1', 'text', 64, 150, 520, 86, 'Your shop', ink, 54, true),
    shape('h2', 'text', 64, 240, 520, 86, 'opens here', ink, 54, true),
    shape('pill', 'rect', 64, 360, 340, 56, '', pine),
    shape('pill-t', 'text', 64, 372, 340, 36, 'Easy to find', '#f7f4ef', 18, true, 'none', 'center'),
    shape('body', 'text', 64, 444, 460, 90, 'Write one calm line about what you sell.', ink, 18),
    shape('btn', 'rect', 64, 560, 220, 52, '', ink),
    shape('btn-t', 'text', 64, 572, 220, 32, 'CONTACT', paper, 14, true, 'none', 'center'),
    shape('phone', 'rect', 620, 150, 390, 760, '', '#1a140f'),
    shape('screen', 'image', 648, 210, 334, 640, 'Photo', '#d7e3ea'),
    shape('web', 'text', 64, 1220, 500, 36, 'your website', pine, 18, true),
  ]
}

function logoBoard(): CanvasShape[] {
  const ink = '#1c1915'
  const card = '#f7f4ee'
  return [
    shape('c1', 'rect', 36, 36, 480, 480, '', card),
    shape('c1a', 'text', 70, 150, 410, 70, 'STUDIO', ink, 36, true, 'none', 'center'),
    shape('c1b', 'text', 70, 230, 410, 70, 'STUDIO', ink, 36, true, 'none', 'center'),
    shape('c2', 'rect', 564, 36, 480, 480, '', card),
    shape('c2a', 'text', 590, 180, 430, 120, 'mark', ink, 72, true, 'none', 'center'),
    shape('c2b', 'text', 590, 310, 430, 28, 'YOUR LINE', '#6b6258', 12, true, 'none', 'center'),
    shape('c3', 'rect', 36, 564, 480, 480, '', card),
    shape('c3a', 'text', 70, 700, 410, 160, 'R', ink, 120, false, 'none', 'center', script),
    shape('c4', 'rect', 564, 564, 480, 480, '', '#e7e2da'),
    shape('c4a', 'text', 590, 720, 430, 100, 'hello', ink, 64, false, 'none', 'center', script),
    shape('c4b', 'text', 590, 830, 430, 28, 'YOUR STUDIO', '#6b6258', 13, true, 'none', 'center'),
  ]
}

function shopMark(): CanvasShape[] {
  const blue = '#1d4e89'
  const cream = '#f4efe4'
  return [
    shape('tile', 'rect', 120, 80, 840, 840, '', blue),
    shape('cup', 'ellipse', 390, 220, 300, 220, '', cream),
    shape('cup-body', 'rect', 430, 320, 220, 150, '', cream),
    shape('word', 'text', 160, 500, 760, 140, 'daily', cream, 92, true, 'none', 'center'),
    shape('kind', 'text', 160, 660, 760, 36, 'SHOP', cream, 16, true, 'none', 'center'),
  ]
}

function brandKit(): CanvasShape[] {
  const word = 'mark'
  return [
    shape('a', 'rect', 48, 180, 300, 720, '', '#7a3048'),
    shape('at', 'text', 48, 470, 300, 80, word, '#f6f0e6', 42, true, 'none', 'center'),
    shape('b', 'rect', 390, 180, 300, 720, '', '#1a140f'),
    shape('bt', 'text', 390, 470, 300, 80, word, '#f6f0e6', 42, true, 'none', 'center'),
    shape('c', 'rect', 732, 180, 300, 720, '', '#e7d7b8'),
    shape('ct', 'text', 732, 470, 300, 80, word, '#1a140f', 42, true, 'none', 'center'),
  ]
}

function salePoster(): CanvasShape[] {
  const brown = '#7a5428'
  const ink = '#1a140f'
  const frame = '#e7dcc8'
  const cream = '#fffaf3'
  return [
    shape('logo', 'text', 56, 48, 240, 40, 'YOUR LOGO', brown, 20, true),
    shape('h1', 'text', 48, 130, 440, 96, 'HOME', ink, 78, true),
    shape('h2', 'text', 48, 230, 440, 96, 'FOR', ink, 78, true),
    shape('h3', 'text', 48, 330, 440, 96, 'SALE', ink, 78, true),
    shape('hero', 'image', 500, 28, 540, 540, 'Photo', frame, 22, false, 'circle'),
    shape('banner', 'arrow', 0, 470, 560, 124, '', brown),
    shape('from', 'text', 36, 492, 420, 34, 'START FROM', cream, 20, true),
    shape('price', 'text', 36, 532, 440, 52, '$ 1,234.56', cream, 36, true),
    shape('p1', 'image', 48, 650, 300, 200, 'Photo', frame),
    shape('p2', 'image', 380, 650, 300, 200, 'Photo', frame),
    shape('foot', 'rect', 0, 960, 1080, 120, '', brown),
    shape('phone', 'text', 28, 996, 300, 44, '+00 000 0000', cream, 22, true),
    shape('web', 'text', 360, 996, 360, 44, 'your website', cream, 22, true, 'none', 'center'),
    shape('handle', 'text', 740, 996, 300, 44, '@yourname', cream, 22, true, 'none', 'center'),
  ]
}

function scaleTo(page: PageSize, shapes: CanvasShape[]) {
  const px = pagePixels(page)
  const sx = px.w / 360
  const sy = px.h / 480
  const fontScale = Math.min(sx, sy)
  return shapes.map((item) => ({
    ...item,
    x: Math.round(item.x * sx),
    y: Math.round(item.y * sy),
    w: Math.max(12, Math.round(item.w * sx)),
    h: Math.max(12, Math.round(item.h * sy)),
    size: Math.max(12, Math.round(item.size * fontScale)),
  }))
}

export function starterLayout(title: string): { paper: string; page: PageSize; shapes: CanvasShape[] } {
  const name = title.toLowerCase()
  if (name.includes('business card') || name.includes('visiting')) {
    return {
      paper: '#fffaf3',
      page: pagePresets.card,
      shapes: [
        shape('s1', 'rect', 0, 0, 336, 192, '', '#16342c'),
        shape('s2', 'rect', 10, 10, 316, 172, '', '#fffaf3'),
        shape('s3', 'text', 24, 28, 190, 36, 'Company', '#16342c', 26),
        shape('s4', 'text', 24, 72, 190, 28, 'Phone number', '#1a140f', 16),
        shape('s5', 'text', 24, 104, 190, 28, 'Email or address', '#5e564e', 14),
        shape('s6', 'ellipse', 248, 56, 64, 64, '', '#7a3048'),
      ],
    }
  }
  if (name.includes('menu')) {
    const page = pagePresets.a4
    return {
      paper: '#fffaf3',
      page,
      shapes: scaleTo(page, [
        shape('s1', 'rect', 28, 28, 300, 64, '', '#7a3048'),
        shape('s2', 'text', 48, 40, 250, 40, 'Menu', '#f6f0e6', 28),
        shape('s3', 'text', 48, 120, 250, 36, 'Starter', '#1a140f'),
        shape('s4', 'text', 48, 168, 250, 36, 'Main plate', '#1a140f'),
        shape('s5', 'text', 48, 216, 250, 36, 'Sweet', '#1a140f'),
      ]),
    }
  }
  if (name.includes('property') || name.includes('for sale') || name.includes('estate') || name.includes('house')) {
    return { paper: '#f6efe4', page: pagePresets.post, shapes: salePoster() }
  }
  if (name.includes('poster') || name.includes('flyer') || name.includes('banner') || name.includes('ad') || name.includes('discount')) {
    return { paper: '#f4f7f8', page: { preset: 'custom', width: 1080, height: 1350, unit: 'px' }, shapes: shopPoster() }
  }
  if (name.includes('resume')) {
    return { paper: '#efeae2', page: pagePresets.a4, shapes: resumeSheet() }
  }
  if (name.includes('wedding')) {
    return { paper: '#f3e6ef', page: { preset: 'custom', width: 5, height: 7, unit: 'in' }, shapes: weddingCard() }
  }
  if (name.includes('invitation') || name.includes('greeting') || name.includes('birthday')) {
    return { paper: '#f8f1e8', page: { preset: 'custom', width: 5, height: 7, unit: 'in' }, shapes: ceremonyCard() }
  }
  if (name.includes('certificate')) {
    const page = name.includes('certificate') ? pagePresets.a4 : pagePresets.post
    return {
      paper: '#f6f1e8',
      page,
      shapes: scaleTo(page, [
        shape('s1', 'rect', 36, 36, 280, 300, '', '#fffaf3'),
        shape('s2', 'text', 56, 78, 240, 48, title, '#7a3048', 28),
        shape('s3', 'text', 56, 140, 240, 32, 'A line for the date', '#1a140f'),
        shape('s4', 'ellipse', 146, 210, 60, 60, '', '#c4a574'),
      ]),
    }
  }
  if (name.includes('brand kit') || name.includes('guideline')) {
    return { paper: '#f4efe8', page: pagePresets.post, shapes: brandKit() }
  }
  if (name.includes('business logo') || name.includes('product logo') || name.includes('app logo')) {
    return { paper: '#eef2f6', page: pagePresets.post, shapes: shopMark() }
  }
  if (name.includes('logo')) {
    return { paper: '#f3f1ec', page: pagePresets.post, shapes: logoBoard() }
  }
  if (name.includes('icon') || name.includes('game')) {
    const page = pagePresets.post
    return {
      paper: '#f7f1e8',
      page,
      shapes: scaleTo(page, [
        shape('s1', 'ellipse', 110, 70, 140, 140, '', '#16342c'),
        shape('s2', 'text', 40, 240, 280, 48, 'Mark', '#1a140f', 28, true, 'none', 'center'),
      ]),
    }
  }
  if (name.includes('fitness') || name.includes('gym') || name.includes('workout')) {
    const page = pagePresets.post
    return {
      paper: '#16342c',
      page,
      shapes: scaleTo(page, [
        shape('s1', 'text', 28, 48, 300, 56, title, '#f6f0e6', 32),
        shape('s2', 'rect', 28, 130, 180, 12, '', '#c4a574'),
        shape('s3', 'text', 28, 170, 260, 36, 'Class times', '#f4efe8'),
      ]),
    }
  }
  if (name.includes('letter') || name.includes('invoice') || name.includes('report') || name.includes('proposal')) {
    const page = pagePresets.a4
    return {
      paper: '#fffaf3',
      page,
      shapes: scaleTo(page, [
        shape('s1', 'rect', 0, 0, 360, 72, '', '#1a140f'),
        shape('s2', 'text', 24, 18, 280, 40, title, '#f6f0e6', 26),
        shape('s3', 'text', 24, 100, 280, 32, 'First line', '#1a140f'),
        shape('s4', 'text', 24, 144, 280, 32, 'Second line', '#5e564e'),
      ]),
    }
  }
  if (name.includes('ui') || name.includes('dashboard') || name.includes('website') || name.includes('app')) {
    const page = pagePresets.post
    return {
      paper: '#f4efe8',
      page,
      shapes: scaleTo(page, [
        shape('s1', 'rect', 20, 20, 90, 280, '', '#1a140f'),
        shape('s2', 'rect', 126, 20, 210, 70, '', '#ffffff'),
        shape('s3', 'rect', 126, 106, 98, 90, '', '#7a3048'),
        shape('s4', 'rect', 236, 106, 100, 90, '', '#2f5d50'),
        shape('s5', 'text', 140, 36, 180, 32, title, '#1a140f'),
      ]),
    }
  }
  const page = suggestedPage(title)
  return {
    paper: '#f7f1e8',
    page,
    shapes: scaleTo(page, [
      shape('s1', 'rect', 28, 36, 72, 8, '', '#c4a574'),
      shape('s2', 'text', 28, 56, 300, 52, title, '#1a140f', 28),
      shape('s3', 'rect', 28, 140, 180, 110, '', '#7a3048'),
    ]),
  }
}

function readyShape(item: CanvasShape): CanvasShape {
  return {
    ...item,
    src: item.src || '',
    font: item.font || 'Georgia',
    size: item.size || 22,
    clip: item.clip === 'circle' ? 'circle' : 'none',
    align: item.align === 'center' ? 'center' : 'left',
    bold: Boolean(item.bold),
  }
}

export function readDesigns(): StoredDesign[] {
  try {
    const raw = localStorage.getItem(designKey)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is StoredDesign => Boolean(item) && typeof item === 'object' && typeof (item as StoredDesign).slug === 'string')
      .map((item) => ({ ...item, shapes: Array.isArray(item.shapes) ? item.shapes.map(readyShape) : [], strands: Array.isArray(item.strands) ? item.strands : [] }))
  } catch {
    return []
  }
}

export function readDesign(slug: string) {
  return readDesigns().find((item) => item.slug === slug) ?? null
}

export function saveDesign(design: StoredDesign) {
  const next = [design, ...readDesigns().filter((item) => item.slug !== design.slug)].slice(0, 40)
  localStorage.setItem(designKey, JSON.stringify(next))
}

export function removeDesign(slug: string) {
  localStorage.setItem(designKey, JSON.stringify(readDesigns().filter((item) => item.slug !== slug)))
}

export function shrinkImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 720 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('canvas'))
        return
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.72))
    }
    image.onerror = () => reject(new Error('image'))
    image.src = URL.createObjectURL(file)
  })
}
