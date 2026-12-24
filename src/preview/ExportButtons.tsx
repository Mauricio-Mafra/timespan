import { type RefObject, useState } from 'react'
import { downloadBlob, exportFilename, svgToPdf, svgToPng } from '../export/export'
import { t } from '../i18n/i18n'
import type { Locale } from '../model/types'

interface Props {
  svgRef: RefObject<SVGSVGElement | null>
  view: 'calendar' | 'gantt'
  title: string
  locale: Locale
  disabled: boolean
}

export default function ExportButtons({ svgRef, view, title, locale, disabled }: Props) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function run(ext: 'png' | 'pdf') {
    if (busy) return
    // Capture now: the view or title may change while the export is awaited.
    const svg = svgRef.current
    const filename = exportFilename(title, view, ext)
    setFailed(false)
    if (!svg) {
      setFailed(true)
      return
    }
    setBusy(true)
    try {
      const blob = ext === 'png' ? await svgToPng(svg) : await svgToPdf(svg, title)
      downloadBlob(blob, filename)
    } catch (err) {
      console.error('Export failed', err)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const off = disabled || busy
  return (
    <div className="preview-actions">
      {failed && (
        <span role="alert" className="export-error">
          {t(locale, 'export.error')}
        </span>
      )}
      <button
        type="button"
        className="btn"
        disabled={off}
        aria-label={t(locale, 'export.pngLabel')}
        onClick={() => run('png')}
      >
        {t(locale, 'export.png')}
      </button>
      <button
        type="button"
        className="btn"
        disabled={off}
        aria-label={t(locale, 'export.pdfLabel')}
        onClick={() => run('pdf')}
      >
        {t(locale, 'export.pdf')}
      </button>
    </div>
  )
}
