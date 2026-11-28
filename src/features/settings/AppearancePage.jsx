import { useState } from 'react'
import { Check, Palette, Send } from 'lucide-react'
import { ErrorNotice } from '../../components/Controls'
import { SettingsHeader } from './SettingsUI'
import { themes } from './appearance'

function ThemePreview({ theme }) {
  return <span className="theme-preview" data-theme-preview={theme} aria-hidden="true">
    <span className="theme-preview-sidebar">
      <i /><i /><i /><i />
    </span>
    <span className="theme-preview-chat">
      <span className="theme-preview-messages"><i /><i /><i /></span>
      <span className="theme-preview-composer"><i /><Send size={12} /></span>
    </span>
  </span>
}

export default function AppearancePage({ theme, onThemeChange }) {
  const [error, setError] = useState(null)

  function select(id) {
    setError(null)
    try {
      onThemeChange(id)
    } catch {
      setError('Не удалось сохранить тему в браузере.')
    }
  }

  return <>
    <SettingsHeader icon={Palette} title="Внешний вид" description="Тема применяется ко всему сайту, включая экран входа." />
    <fieldset className="theme-grid">
      <legend>Тема</legend>
      {themes.map(({ id, name }) => <label className="theme-card" key={id}>
        <input type="radio" name="site-theme" checked={theme === id} onChange={() => select(id)} />
        <ThemePreview theme={id} />
        <span className="theme-card-label">
          <strong>{name}</strong>
          {theme === id && <Check size={18} aria-hidden="true" />}
        </span>
      </label>)}
    </fieldset>
    <ErrorNotice error={error} />
  </>
}
