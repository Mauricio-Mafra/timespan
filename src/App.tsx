import { useEffect } from 'react'
import LogoMark from './brand/LogoMark'
import MilestoneTable from './editor/MilestoneTable'
import PhaseTable from './editor/PhaseTable'
import ScheduleList from './editor/ScheduleList'
import ScheduleSettings from './editor/ScheduleSettings'
import { t } from './i18n/i18n'
import PreviewPane from './preview/PreviewPane'
import { selectActive, useStore } from './store/store'

export default function App() {
  const locale = useStore((s) => selectActive(s).locale)
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  return (
    <div className="app">
      <header className="app-header">
        <LogoMark size={36} />
        <h1 className="wordmark">{t(locale, 'app.title')}</h1>
      </header>
      <main className="panes">
        <section className="pane pane-editor" aria-label={t(locale, 'editor.label')}>
          <ScheduleList />
          <ScheduleSettings />
          <PhaseTable />
          <MilestoneTable />
        </section>
        <section className="pane pane-preview" aria-label={t(locale, 'preview.label')}>
          <PreviewPane />
        </section>
      </main>
    </div>
  )
}
