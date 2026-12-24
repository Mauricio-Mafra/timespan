import { type ChangeEvent, useState } from 'react'
import { downloadBlob, exportFilename } from '../export/export'
import { t } from '../i18n/i18n'
import { parseScheduleJson } from '../model/validate'
import { appStore, selectActive, useStore } from '../store/store'

const MAX_BYTES = 5 * 1024 * 1024

type JsonError = 'too-large' | 'invalid-json' | 'not-a-schedule' | 'unsupported-version'

export default function JsonIO() {
  const locale = useStore((s) => selectActive(s).locale)
  const [error, setError] = useState<JsonError | null>(null)

  const onDownload = () => {
    const s = selectActive(appStore.getState())
    const blob = new Blob([`${JSON.stringify(s, null, 2)}\n`], { type: 'application/json' })
    downloadBlob(blob, exportFilename(s.title, 'schedule', 'json'))
  }

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    setError(null)
    if (file.size > MAX_BYTES) {
      setError('too-large')
      return
    }
    let text: string
    try {
      text = await file.text()
    } catch {
      setError('invalid-json')
      return
    }
    const result = parseScheduleJson(text)
    if (result.ok) appStore.getState().importSchedule(result.schedule)
    else setError(result.error)
  }

  return (
    <div className="json-io">
      <div className="button-row">
        <button type="button" className="btn" onClick={onDownload}>
          {t(locale, 'json.download')}
        </button>
        <label className="btn file-btn">
          {t(locale, 'json.open')}
          <input
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={onPick}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="export-error">
          {t(locale, `json.error.${error}`)}
        </p>
      )}
    </div>
  )
}
