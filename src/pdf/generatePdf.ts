import { jsPDF } from 'jspdf'
import type { Step, WorkMethod } from '../types'
import { getImage } from '../storage/db'
import { formatDate, formatDateTime, slugify } from '../utils/format'

/* ============================== Maquetación ============================== */

type RGB = [number, number, number]
const PAGE_W = 210
const PAGE_H = 297
const MARGIN = 15
const CONTENT_W = PAGE_W - MARGIN * 2
const TOP = 27 // inicio del contenido (bajo el encabezado)
const BOTTOM = 279 // fin del contenido (sobre el pie)

const NAVY: RGB = [15, 39, 66]
const NAVY_2: RGB = [30, 64, 104]
const ORANGE: RGB = [242, 140, 40]
const GRAY: RGB = [95, 107, 122]
const LIGHT: RGB = [238, 242, 246]
const CELL: RGB = [247, 249, 251]
const BORDER: RGB = [205, 212, 222]
const TEXT: RGB = [33, 37, 41]
const OBS_BG: RGB = [254, 244, 232]

const PT = 0.3528 // mm por punto tipográfico
const lineH = (size: number, factor = 1.35) => size * PT * factor

type FontStyle = 'normal' | 'bold' | 'italic' | 'bolditalic'

/**
 * Las fuentes estándar de PDF solo cubren WinAnsi (Latin‑1 + algunos signos).
 * Se sustituyen los caracteres habituales fuera de ese juego para que nunca
 * aparezcan símbolos corruptos.
 */
const CP1252_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ')
const REPLACEMENTS: Record<string, string> = {
  '≥': '>=',
  '≤': '<=',
  '≠': '!=',
  '→': '->',
  '←': '<-',
  '⇒': '=>',
  '✓': '-',
  '✔': '-',
  '✗': 'x',
  '•': '•',
  'Ω': 'Ohm',
  'Δ': 'Delta ',
  'π': 'pi',
  '′': "'",
  '″': '"',
  '\t': '    ',
  ' ': ' ',
  ' ': ' ',
}
function clean(text: string): string {
  let out = ''
  for (const ch of (text ?? '').normalize('NFC')) {
    const code = ch.codePointAt(0)!
    if (REPLACEMENTS[ch] !== undefined) out += REPLACEMENTS[ch]
    else if (code === 10 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255) || CP1252_EXTRA.has(ch)) out += ch
    else if (code >= 0x1f000) continue // emojis
    else out += '?'
  }
  return out
}

/** Divide un texto en elementos de lista (una línea = un elemento). */
function toItems(text: string): string[] {
  return (text || '')
    .split('\n')
    .map((l) => l.replace(/^\s*(?:[-•*·–]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
}

interface LoadedImage {
  data: Uint8Array
  width: number
  height: number
  caption: string
  id: string
}

class PdfWriter {
  readonly doc: jsPDF
  y = TOP

  constructor() {
    this.doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true })
    this.doc.setLineHeightFactor(1.35)
  }

  get remaining() {
    return BOTTOM - this.y
  }

  newPage() {
    this.doc.addPage('a4', 'portrait')
    this.y = TOP
  }

  /** Salta de página si no caben `h` mm. */
  ensure(h: number) {
    if (this.y + h > BOTTOM) this.newPage()
  }

  font(style: FontStyle, size: number, color: RGB = TEXT) {
    this.doc.setFont('helvetica', style)
    this.doc.setFontSize(size)
    this.doc.setTextColor(...color)
  }

  split(text: string, width: number): string[] {
    return this.doc.splitTextToSize(clean(text), width) as string[]
  }

  text(t: string | string[], x: number, y: number, opts: Record<string, unknown> = {}) {
    this.doc.text(t, x, y, { baseline: 'top', ...opts })
  }

  /** Párrafo con salto de página línea a línea. */
  paragraph(
    text: string,
    o: { x?: number; width?: number; size?: number; style?: FontStyle; color?: RGB; bg?: RGB; bar?: RGB; after?: number } = {},
  ) {
    const { x = MARGIN, width = CONTENT_W, size = 10, style = 'normal', color = TEXT, bg, bar, after = 2.5 } = o
    const lh = lineH(size)
    const pad = bg ? 2.2 : 0
    const paragraphs = clean(text).replace(/\r/g, '').split('\n')
    this.font(style, size, color)
    const allLines: string[] = []
    paragraphs.forEach((p, idx) => {
      if (!p.trim()) {
        if (idx > 0 && idx < paragraphs.length - 1) allLines.push('')
        return
      }
      allLines.push(...(this.doc.splitTextToSize(p, width - pad * 2) as string[]))
    })
    // Evitar dejar una única línea huérfana al final de la página.
    this.ensure(Math.min(allLines.length, 2) * lh + pad * 2)
    let blockStart = this.y
    if (bg) this.y += pad
    const flushBg = (end: number) => {
      if (bg) {
        this.doc.setFillColor(...bg)
        this.doc.rect(x, blockStart, width, end - blockStart, 'F')
      }
      if (bar) {
        this.doc.setFillColor(...bar)
        this.doc.rect(x, blockStart, 1, end - blockStart, 'F')
      }
    }
    // Se pinta primero el texto en un buffer de líneas por página para poder dibujar fondos debajo.
    let pageLines: { t: string; y: number }[] = []
    const drawPageLines = () => {
      for (const l of pageLines) this.text(l.t, x + pad + (bar ? 2 : 0), l.y)
      pageLines = []
    }
    for (const line of allLines) {
      if (this.y + lh > BOTTOM) {
        flushBg(this.y + (bg ? pad : 0))
        this.font(style, size, color)
        drawPageLines()
        this.newPage()
        blockStart = this.y
        if (bg) this.y += pad
      }
      pageLines.push({ t: line, y: this.y })
      this.y += lh
    }
    if (bg) this.y += pad
    flushBg(this.y)
    this.font(style, size, color)
    drawPageLines()
    this.y += after
  }

  /** Lista con viñetas; cada elemento corto se mantiene entero en la página. */
  bullets(text: string, o: { emptyText?: string } = {}) {
    const items = toItems(text)
    if (!items.length) {
      this.paragraph(o.emptyText ?? 'No especificado.', { style: 'italic', color: GRAY, size: 9.5 })
      return
    }
    const size = 10
    const lh = lineH(size)
    for (const item of items) {
      this.font('normal', size)
      const lines = this.split(item, CONTENT_W - 7)
      this.ensure(Math.min(lines.length, 4) * lh)
      this.doc.setFillColor(...ORANGE)
      this.doc.rect(MARGIN + 1.2, this.y + lh / 2 - 0.9, 1.8, 1.8, 'F')
      for (const line of lines) {
        if (this.y + lh > BOTTOM) this.newPage()
        this.font('normal', size)
        this.text(line, MARGIN + 6, this.y)
        this.y += lh
      }
      this.y += 0.8
    }
    this.y += 2
  }

  /** Banda de título de sección. `keep` = espacio mínimo que debe seguirle. */
  sectionTitle(title: string, keep = 20) {
    const h = 8.5
    if (this.y > TOP) this.y += 2
    this.ensure(h + keep)
    this.doc.setFillColor(...NAVY)
    this.doc.rect(MARGIN, this.y, CONTENT_W, h, 'F')
    this.doc.setFillColor(...ORANGE)
    this.doc.rect(MARGIN, this.y, 2.5, h, 'F')
    this.font('bold', 11, [255, 255, 255])
    this.text(clean(title.toUpperCase()), MARGIN + 6, this.y + (h - 11 * PT) / 2 - 0.2)
    this.y += h + 4.5
  }

  subTitle(title: string, keep = 12) {
    this.ensure(7 + keep)
    this.font('bold', 10.5, NAVY)
    this.text(clean(title), MARGIN, this.y)
    this.doc.setFillColor(...ORANGE)
    this.doc.rect(MARGIN, this.y + 5, 14, 0.8, 'F')
    this.y += 8
  }

  label(text: string, keep = 10) {
    this.ensure(5 + keep)
    this.font('bold', 9, GRAY)
    this.text(clean(text.toUpperCase()), MARGIN, this.y, { charSpace: 0.2 })
    this.y += 5
  }
}

/* ============================== Contenido ============================== */

function drawCover(w: PdfWriter, m: WorkMethod) {
  const { doc } = w
  w.y = TOP + 3
  w.font('bold', 9, ORANGE)
  w.text('MÉTODO DE TRABAJO DE MANTENIMIENTO', MARGIN, w.y, { charSpace: 0.4 })
  w.y += 6

  w.font('bold', 20, NAVY)
  const titleLines = w.split(m.title || 'Sin título', CONTENT_W)
  for (const l of titleLines) {
    w.text(l, MARGIN, w.y)
    w.y += lineH(20, 1.2)
  }
  doc.setFillColor(...ORANGE)
  doc.rect(MARGIN, w.y + 1.5, 32, 1.4, 'F')
  w.y += 8

  // Tabla de datos generales (2 columnas)
  const rows: [string, string][][] = [
    [
      ['Código del documento', m.code],
      ['Revisión', m.revision],
    ],
    [
      ['Máquina o instalación', m.machine],
      ['Ubicación', m.location],
    ],
    [
      ['Departamento', m.department],
      ['Responsable', m.responsible],
    ],
    [
      ['Fecha de elaboración', formatDate(m.date)],
      ['Nº de pasos del procedimiento', String(m.steps.length)],
    ],
  ]
  const cellW = CONTENT_W / 2
  const pad = 3
  for (const row of rows) {
    w.font('bold', 10.5, NAVY)
    const values = row.map(([, v]) => w.split(v?.trim() ? v : '—', cellW - pad * 2))
    const rowH = pad + 4 + Math.max(...values.map((v) => v.length)) * lineH(10.5) + pad - 0.5
    w.ensure(rowH)
    row.forEach(([label], c) => {
      const x = MARGIN + c * cellW
      doc.setFillColor(...CELL)
      doc.setDrawColor(...BORDER)
      doc.setLineWidth(0.25)
      doc.rect(x, w.y, cellW, rowH, 'FD')
      w.font('bold', 7.2, GRAY)
      w.text(clean(label.toUpperCase()), x + pad, w.y + pad - 0.4, { charSpace: 0.15 })
      w.font('bold', 10.5, NAVY)
      w.text(values[c], x + pad, w.y + pad + 4)
    })
    w.y += rowH
  }
  // Acento lateral de la tabla
  w.y += 8

  w.sectionTitle('Objetivo del mantenimiento', 12)
  if (m.objective.trim()) w.paragraph(m.objective)
  else w.paragraph('No especificado.', { style: 'italic', color: GRAY, size: 9.5 })

  w.sectionTitle('Descripción general', 12)
  if (m.description.trim()) w.paragraph(m.description)
  else w.paragraph('No especificada.', { style: 'italic', color: GRAY, size: 9.5 })
}

function drawSafety(w: PdfWriter, m: WorkMethod) {
  w.newPage()
  w.sectionTitle('Materiales y herramientas')
  w.subTitle('Materiales necesarios')
  w.bullets(m.materials)
  w.subTitle('Herramientas necesarias')
  w.bullets(m.tools)

  w.sectionTitle('Equipos de protección individual (EPI)')
  w.bullets(m.ppe)

  w.sectionTitle('Riesgos y medidas preventivas')
  w.subTitle('Riesgos identificados')
  w.bullets(m.risks)
  w.subTitle('Medidas preventivas')
  w.bullets(m.preventiveMeasures)
}

async function loadStepImages(step: Step): Promise<LoadedImage[]> {
  const out: LoadedImage[] = []
  for (const p of step.photos) {
    const rec = await getImage(p.id)
    if (!rec) continue
    out.push({
      id: p.id,
      data: new Uint8Array(await rec.blob.arrayBuffer()),
      width: rec.width,
      height: rec.height,
      caption: p.caption,
    })
  }
  return out
}

function drawPhotos(w: PdfWriter, stepNo: number, images: LoadedImage[]) {
  const { doc } = w
  const single = images.length === 1
  const cols = single ? 1 : 2
  const gap = 6
  const cellW = single ? 130 : (CONTENT_W - gap) / 2
  const maxH = single ? 110 : 88
  const capSize = 8.5
  const capLh = lineH(capSize, 1.25)

  for (let r = 0; r * cols < images.length; r++) {
    const row = images.slice(r * cols, r * cols + cols)
    const cells = row.map((img, c) => {
      const ar = img.width / img.height
      let dw = cellW
      let dh = dw / ar
      if (dh > maxH) {
        dh = maxH
        dw = dh * ar
      }
      const n = r * cols + c + 1
      w.font('italic', capSize, GRAY)
      const cap = w.split(`Foto ${stepNo}.${n}${img.caption.trim() ? ` – ${img.caption.trim()}` : ''}`, cellW)
      const capH = 2.2 + cap.length * capLh
      return { img, dw, dh, cap, capH, h: dh + capH }
    })
    let rowH = Math.max(...cells.map((c) => c.h))
    // Si la fila casi cabe en el hueco restante, se reduce proporcionalmente
    // (sin recortar) para no dejar media página en blanco ni separarla de su paso.
    const avail = BOTTOM - w.y - (r === 0 ? 5 : 0)
    if (rowH > avail && avail >= Math.max(50, rowH * 0.55)) {
      const maxCap = Math.max(...cells.map((c) => c.capH))
      const scale = (avail - maxCap - 0.5) / Math.max(...cells.map((c) => c.dh))
      for (const c of cells) {
        c.dw *= scale
        c.dh *= scale
        c.h = c.dh + c.capH
      }
      rowH = Math.max(...cells.map((c) => c.h))
    }
    // La primera fila arrastra la etiqueta "Fotografías" para no separarla.
    if (r === 0) {
      w.label('Fotografías', rowH)
    } else {
      w.ensure(rowH)
    }
    cells.forEach((cell, c) => {
      const cellX = single ? MARGIN + (CONTENT_W - cellW) / 2 : MARGIN + c * (cellW + gap)
      const x = cellX + (cellW - cell.dw) / 2
      doc.addImage(cell.img.data, 'JPEG', x, w.y, cell.dw, cell.dh, `img-${cell.img.id}`, 'NONE')
      doc.setDrawColor(...BORDER)
      doc.setLineWidth(0.3)
      doc.rect(x, w.y, cell.dw, cell.dh, 'S')
      w.font('italic', capSize, GRAY)
      cell.cap.forEach((line, i) => {
        w.text(line, cellX + cellW / 2, w.y + cell.dh + 2.2 + i * capLh, { align: 'center' })
      })
    })
    w.y += rowH + 5
  }
}

async function drawProcedure(w: PdfWriter, m: WorkMethod, onProgress?: (msg: string) => void) {
  const { doc } = w
  w.sectionTitle('Desarrollo del procedimiento', 40)
  if (!m.steps.length) {
    w.paragraph('El procedimiento no contiene pasos.', { style: 'italic', color: GRAY })
    return
  }
  for (let i = 0; i < m.steps.length; i++) {
    const step = m.steps[i]
    onProgress?.(`Procesando paso ${i + 1} de ${m.steps.length}…`)
    const images = await loadStepImages(step)
    const no = i + 1

    // Cabecera del paso (se mantiene unida al inicio de su contenido)
    w.font('bold', 11.5, NAVY)
    const head = w.split(`PASO ${no}. ${(step.title || 'Sin título').toUpperCase()}`, CONTENT_W - 10)
    const headH = head.length * lineH(11.5) + 5
    const firstContent = step.description.trim()
      ? 5 + lineH(10) * 3
      : step.observations.trim()
        ? 5 + lineH(10) * 2
        : images.length
          ? 60
          : 0
    if (w.y > TOP) w.y += 2
    w.ensure(headH + Math.min(firstContent, 90) + 3)
    doc.setFillColor(...LIGHT)
    doc.rect(MARGIN, w.y, CONTENT_W, headH, 'F')
    doc.setFillColor(...ORANGE)
    doc.rect(MARGIN, w.y, 2.5, headH, 'F')
    w.font('bold', 11.5, NAVY)
    w.text(head, MARGIN + 6, w.y + 2.6)
    w.y += headH + 3.5

    if (step.description.trim()) {
      w.label('Descripción', lineH(10) * 2)
      w.paragraph(step.description)
    }
    if (step.observations.trim()) {
      w.label('Observaciones', lineH(10) * 2 + 4)
      w.paragraph(step.observations, { bg: OBS_BG, bar: ORANGE, size: 9.5, after: 3 })
    }
    if (images.length) drawPhotos(w, no, images)
    if (!step.description.trim() && !step.observations.trim() && !images.length) {
      w.paragraph('Sin descripción.', { style: 'italic', color: GRAY, size: 9.5 })
    }

    // Separador entre pasos
    if (i < m.steps.length - 1 && w.y + 4 < BOTTOM) {
      doc.setDrawColor(...BORDER)
      doc.setLineWidth(0.2)
      doc.setLineDashPattern([1, 1], 0)
      doc.line(MARGIN, w.y + 1, PAGE_W - MARGIN, w.y + 1)
      doc.setLineDashPattern([], 0)
      w.y += 4
    }
  }
}

function drawSignatures(w: PdfWriter, m: WorkMethod) {
  const { doc } = w
  const boxH = 30
  w.sectionTitle('Control del documento', boxH + 2)
  const labels = ['Elaborado por', 'Revisado por', 'Aprobado por']
  const bw = CONTENT_W / 3
  labels.forEach((label, i) => {
    const x = MARGIN + i * bw
    doc.setDrawColor(...BORDER)
    doc.setLineWidth(0.3)
    doc.rect(x, w.y, bw, boxH, 'S')
    doc.setFillColor(...CELL)
    doc.rect(x, w.y, bw, 7, 'FD')
    w.font('bold', 8, NAVY)
    w.text(clean(label.toUpperCase()), x + 3, w.y + 2)
    w.font('normal', 8, GRAY)
    if (i === 0 && m.responsible.trim()) {
      w.font('bold', 9, TEXT)
      w.text(w.split(m.responsible, bw - 6)[0], x + 3, w.y + 9.5)
    }
    w.font('normal', 8, GRAY)
    w.text('Firma:', x + 3, w.y + 17)
    w.text('Fecha:', x + 3, w.y + 24)
  })
  w.y += boxH + 4
}

function drawHeadersAndFooters(w: PdfWriter, m: WorkMethod, generatedAt: Date) {
  const { doc } = w
  const total = doc.getNumberOfPages()
  const truncate = (text: string, width: number) => {
    const lines = doc.splitTextToSize(clean(text), width) as string[]
    return lines.length > 1 ? `${lines[0].replace(/\s+\S*$/, '')}…` : lines[0] ?? ''
  }
  for (let p = 1; p <= total; p++) {
    doc.setPage(p)
    // Encabezado
    doc.setFillColor(...NAVY)
    doc.rect(0, 0, PAGE_W, 17, 'F')
    doc.setFillColor(...ORANGE)
    doc.rect(0, 17, PAGE_W, 1.3, 'F')
    doc.setFillColor(...NAVY_2)
    doc.rect(PAGE_W - MARGIN - 58, 3, 58, 11, 'F')

    w.font('bold', 9, [255, 255, 255])
    w.text('MÉTODO DE TRABAJO', MARGIN, 4.2, { charSpace: 0.3 })
    w.font('normal', 8.5, [214, 222, 232])
    w.text(truncate(m.title || 'Sin título', CONTENT_W - 66), MARGIN, 9.2)

    const rx = PAGE_W - MARGIN - 3
    w.font('bold', 8.5, [255, 255, 255])
    w.text(truncate(`Código: ${m.code || '—'}`, 52), rx, 4.6, { align: 'right' })
    w.font('normal', 8, [214, 222, 232])
    w.text(`Rev. ${clean(m.revision || '—')}  ·  ${formatDate(m.date) || '—'}`, rx, 9.4, { align: 'right' })

    // Pie
    doc.setDrawColor(...BORDER)
    doc.setLineWidth(0.3)
    doc.line(MARGIN, PAGE_H - 13, PAGE_W - MARGIN, PAGE_H - 13)
    w.font('normal', 7.5, GRAY)
    w.text(`Generado el ${formatDateTime(generatedAt)}`, MARGIN, PAGE_H - 10.5)
    w.text(truncate([m.department, m.machine].filter(Boolean).join(' · '), 80), PAGE_W / 2, PAGE_H - 10.5, { align: 'center' })
    w.font('bold', 8, NAVY)
    w.text(`Página ${p} de ${total}`, PAGE_W - MARGIN, PAGE_H - 10.6, { align: 'right' })
  }
}

/* ============================== API pública ============================== */

export interface PdfResult {
  blob: Blob
  filename: string
  pages: number
}

export async function generateMethodPdf(m: WorkMethod, onProgress?: (msg: string) => void): Promise<PdfResult> {
  const generatedAt = new Date()
  const w = new PdfWriter()
  w.doc.setProperties({
    title: clean(m.title || 'Método de trabajo'),
    subject: clean(`Método de trabajo de mantenimiento – ${m.machine}`),
    author: clean(m.responsible),
    keywords: clean([m.code, m.machine, m.department].filter(Boolean).join(', ')),
    creator: 'Métodos de Trabajo de Mantenimiento (PWA)',
  })

  onProgress?.('Maquetando portada…')
  drawCover(w, m)
  drawSafety(w, m)
  await drawProcedure(w, m, onProgress)
  drawSignatures(w, m)
  onProgress?.('Numerando páginas…')
  drawHeadersAndFooters(w, m, generatedAt)

  const blob = w.doc.output('blob') as Blob
  const base = [m.code && slugify(m.code), slugify(m.title || 'metodo-de-trabajo'), m.revision && `rev${slugify(m.revision)}`]
    .filter(Boolean)
    .join('_')
  return { blob, filename: `${base}.pdf`, pages: w.doc.getNumberOfPages() }
}
