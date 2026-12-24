import { useId } from 'react'
import { t } from '../i18n/i18n'
import type { Locale } from '../model/types'
import { selectActive, useStore } from '../store/store'

const LANGUAGES: { value: Locale; name: string }[] = [
  { value: 'pt-BR', name: 'Português (Brasil)' },
  { value: 'en', name: 'English' },
  { value: 'es', name: 'Español' },
  { value: 'fr', name: 'Français' },
]

export default function ScheduleSettings() {
  const id = useId()
  const title = useStore((s) => selectActive(s).title)
  const locale = useStore((s) => selectActive(s).locale)
  const weekStartsOn = useStore((s) => selectActive(s).weekStartsOn)
  const updateSettings = useStore((s) => s.updateSettings)

  return (
    <fieldset className="card settings">
      <legend className="card-title">{t(locale, 'settings.title')}</legend>
      <div className="field">
        <label htmlFor={`${id}-title`}>{t(locale, 'settings.titleField')}</label>
        <input
          id={`${id}-title`}
          type="text"
          value={title}
          onChange={(e) => updateSettings({ title: e.target.value })}
        />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor={`${id}-locale`}>{t(locale, 'settings.locale')}</label>
          <select
            id={`${id}-locale`}
            value={locale}
            onChange={(e) => updateSettings({ locale: e.target.value as Locale })}
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-week`}>{t(locale, 'settings.weekStart')}</label>
          <select
            id={`${id}-week`}
            value={weekStartsOn}
            onChange={(e) => updateSettings({ weekStartsOn: e.target.value === '0' ? 0 : 1 })}
          >
            <option value={1}>{t(locale, 'settings.monday')}</option>
            <option value={0}>{t(locale, 'settings.sunday')}</option>
          </select>
        </div>
      </div>
    </fieldset>
  )
}
