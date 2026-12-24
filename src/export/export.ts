import type { jsPDF } from 'jspdf'
import { fontData, fontFaceCss } from './fonts'

export type ExportView = 'calendar' | 'gantt' | 'schedule'

const SVG_NS = 'http://www.w3.org/2000/svg'
const SLUG_MAX = 80

export function exportFilename(
  title: string,
  view: ExportView,
  ext: 'png' | 'pdf' | 'json',
): string {
  const slug = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, '')
  return `${slug || 'timespan'}-${view}.${ext}`
}

const HALO_RESET = ['stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'paint-order']

/**
 * Returns a cleaned clone of `svg` ready for export; the live DOM is never touched.
 * - `<title>` tooltips and `[data-export="omit"]` elements (interaction overlays) are removed.
 * - pdf: svg2pdf ignores `paint-order`, so each stroked text is split into a halo copy
 *   (stroke only) followed by the plain fill text, and `font-family` becomes `Inter`.
 */
export function prepareSvgForExport(
  svg: SVGSVGElement,
  opts: { target: 'png' | 'pdf' },
): SVGSVGElement {
  const clone = svg.cloneNode(true) as SVGSVGElement
  for (const t of clone.querySelectorAll('title, [data-export="omit"]')) t.remove()
  if (opts.target === 'pdf') {
    for (const text of [...clone.querySelectorAll('text[paint-order="stroke"]')]) {
      const stroke = text.getAttribute('stroke')
      if (stroke && stroke !== 'none') {
        const halo = text.cloneNode(true) as SVGTextElement
        halo.removeAttribute('id')
        halo.removeAttribute('paint-order')
        halo.setAttribute('fill', stroke)
        text.before(halo)
      }
      for (const a of HALO_RESET) text.removeAttribute(a)
    }
    for (const el of clone.querySelectorAll('[font-family]'))
      el.setAttribute('font-family', 'Inter')
  }
  return clone
}

function viewBoxSize(svg: SVGSVGElement): { w: number; h: number } {
  const vb = svg.viewBox.baseVal
  if (vb && vb.width > 0 && vb.height > 0) return { w: vb.width, h: vb.height }
  const r = svg.getBoundingClientRect()
  if (r.width > 0 && r.height > 0) return { w: r.width, h: r.height }
  throw new Error('Cannot export an SVG without a viewBox or size')
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to rasterize the SVG into an image'))
    img.src = url
  })
}

// rAF never fires in background tabs, so race it with a timer to guarantee resolution.
const nextFrame = () =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(() => resolve(), 100)
    requestAnimationFrame(() => {
      clearTimeout(timer)
      resolve()
    })
  })

export async function svgToPng(svg: SVGSVGElement, scale = 2): Promise<Blob> {
  const { w, h } = viewBoxSize(svg)
  const clone = prepareSvgForExport(svg, { target: 'png' })
  clone.setAttribute('xmlns', SVG_NS)
  clone.setAttribute('width', String(w))
  clone.setAttribute('height', String(h))
  const style = document.createElementNS(SVG_NS, 'style')
  style.textContent = await fontFaceCss()
  clone.insertBefore(style, clone.firstChild)
  const xml = new XMLSerializer().serializeToString(clone)
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = await loadImage(url)
    await img.decode().catch(() => undefined)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context unavailable')
    const draw = () => {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    }
    // Data-URL fonts inside an SVG image may resolve after the first paint: warm up, then redraw.
    draw()
    await nextFrame()
    draw()
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Canvas produced no PNG data'))),
        'image/png',
      )
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function registerPdfFonts(doc: jsPDF): Promise<void> {
  const { regular, bold } = await fontData()
  doc.addFileToVFS('Inter-Regular.ttf', regular)
  doc.addFont('Inter-Regular.ttf', 'Inter', 'normal')
  doc.addFileToVFS('Inter-Bold.ttf', bold)
  doc.addFont('Inter-Bold.ttf', 'Inter', 'bold')
}

const MARGIN = 24

export async function svgToPdf(svg: SVGSVGElement, title: string): Promise<Blob> {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')])
  const { w, h } = viewBoxSize(svg)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  await registerPdfFonts(doc)
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const k = Math.min((pageW - 2 * MARGIN) / w, (pageH - 2 * MARGIN) / h)
  const width = w * k
  const height = h * k
  const clone = prepareSvgForExport(svg, { target: 'pdf' })
  clone.setAttribute('xmlns', SVG_NS)
  clone.setAttribute('width', String(w))
  clone.setAttribute('height', String(h))
  // svg2pdf measures text and styles through the DOM, so the clone must be attached.
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden;pointer-events:none'
  host.appendChild(clone)
  document.body.appendChild(host)
  try {
    await svg2pdf(clone, doc, {
      x: (pageW - width) / 2,
      y: (pageH - height) / 2,
      width,
      height,
    })
  } finally {
    host.remove()
  }
  doc.setProperties({ title })
  return doc.output('blob')
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
