import { useState } from 'react'
import { Check, Palette, Send } from 'lucide-react'
import { ErrorNotice, PreferenceSwitch } from '../../components/Controls'
import { SettingsHeader } from './SettingsUI'
import { themes } from './appearance'

const messageLayouts = [['standard', 'Стандартный'], ['compact', 'Компактный']]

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

export default function AppearancePage({ theme, onThemeChange, messageLayout, onMessageLayoutChange, chatMotion, onChatMotionChange }) {
  const [error, setError] = useState(null)

  function select(update, id, errorMessage) {
    setError(null)
    try {
      update(id)
    } catch {
      setError(errorMessage)
    }
  }

  return <>
    <SettingsHeader icon={Palette} title="Внешний вид" description="Тема применяется ко всему сайту, включая экран входа." />
    <fieldset className="theme-grid">
      <legend>Тема</legend>
      {themes.map(({ id, name }) => <label className="theme-card" key={id}>
        <input type="radio" name="site-theme" checked={theme === id}
          onChange={() => select(onThemeChange, id, 'Не удалось сохранить тему в браузере.')} />
        <ThemePreview theme={id} />
        <span className="theme-card-label">
          <strong>{name}</strong>
          {theme === id && <Check size={18} aria-hidden="true" />}
        </span>
      </label>)}
    </fieldset>
    <fieldset className="theme-grid message-layout-grid">
      <legend>Действия с ответом</legend>
      {messageLayouts.map(([id, name]) => <label className="theme-card" key={id}>
        <input type="radio" name="message-layout" checked={messageLayout === id}
          onChange={() => select(onMessageLayoutChange, id, 'Не удалось сохранить режим в браузере.')} />
        <span className="theme-card-label">
          <strong>{name}</strong>
          {messageLayout === id && <Check size={18} aria-hidden="true" />}
        </span>
      </label>)}
    </fieldset>
    <div className="list-panel chat-motion-preference">
      <div className="list-row">
        <PreferenceSwitch label="Chat animMAXXING" checked={chatMotion}
          hint="Добавляет 3D-анимации в диалогах. Системное уменьшение движения имеет приоритет."
          onChange={(enabled) => select(onChatMotionChange, enabled, 'Не удалось сохранить настройку анимаций в браузере.')} />
      </div>
    </div>
    <ErrorNotice error={error} />
  </>
}
