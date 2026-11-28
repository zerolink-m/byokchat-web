import { useCallback, useLayoutEffect } from 'react'
import { Send, Square } from 'lucide-react'
import { IconButton } from '../../components/Controls'

export default function Composer({ textarea, composerFocusHandlers, draft, setDraft, submit, modelReady, busy, stop, disabled }) {
  const fitDraft = useCallback(() => {
    const input = textarea.current
    input.style.height = ''
    if (input.value) input.style.height = `${input.scrollHeight}px`
  }, [textarea])

  useLayoutEffect(fitDraft, [draft, fitDraft])
  useLayoutEffect(() => {
    window.addEventListener('resize', fitDraft)
    return () => window.removeEventListener('resize', fitDraft)
  }, [fitDraft])

  return <form className="composer" onSubmit={(event) => { event.preventDefault(); submit() }}>
    <textarea ref={textarea} aria-label="Сообщение" aria-keyshortcuts="Enter Shift+Enter"
      placeholder={modelReady ? 'Напишите сообщение…' : 'Выберите модель в настройках'}
      rows={1} maxLength={16383} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault()
          submit()
        }
      }} />
    {busy ? <IconButton icon={Square} label="Остановить ожидание" className="send-button" onClick={stop} /> :
      <button className="icon-button send-button" type="submit" disabled={disabled || !modelReady || !draft.trim()}
        {...composerFocusHandlers}
        aria-label="Отправить сообщение" title="Отправить сообщение"><Send size={18} /></button>}
  </form>
}
