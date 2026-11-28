import { useState } from 'react'
import { Send, Settings2, Square } from 'lucide-react'
import { IconButton } from '../../components/Controls'
import GenerationSettings from './GenerationSettings'

export default function Composer({ draft, setDraft, submit, providers, selection, options, nsfw, saveSettings, openProviders, busy, stop, disabled }) {
  const [settings, setSettings] = useState(false)
  const modelReady = Boolean(selection.model)

  return <>
    <form className="composer" onSubmit={(event) => { event.preventDefault(); submit() }}>
      <textarea aria-label="Сообщение" placeholder={modelReady ? 'Напишите сообщение…' : 'Выберите модель в параметрах генерации'} rows={2} maxLength={16383}
        value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            submit()
          }
        }} />
      <div className="composer-footer">
        <div className="composer-tools">
          <IconButton icon={Settings2} label="Параметры генерации" disabled={busy} onClick={() => setSettings(true)} />
          <small><kbd>Enter</kbd> отправить <span>·</span> <kbd>Shift+Enter</kbd> перенос строки</small>
        </div>
        {busy ? <IconButton icon={Square} label="Остановить ожидание" className="send-button" onClick={stop} /> :
          <button className="icon-button send-button" type="submit" disabled={disabled || !modelReady || !draft.trim()} aria-label="Отправить сообщение" title="Отправить сообщение"><Send size={18} /></button>}
      </div>
    </form>
    {settings && <GenerationSettings providers={providers} selection={selection} options={options} nsfw={nsfw} save={saveSettings}
      onClose={() => setSettings(false)} openProviders={openProviders} />}
  </>
}
