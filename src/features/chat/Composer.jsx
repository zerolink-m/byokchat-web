import { useCallback, useLayoutEffect, useRef } from 'react'
import { Send, Square } from 'lucide-react'
import { IconButton } from '../../components/Controls'

export default function Composer({ draft, setDraft, submit, modelReady, busy, stop, disabled }) {
  const textarea = useRef(null)
  const fitDraft = useCallback(() => {
    const input = textarea.current
    input.style.height = ''
    if (input.value) input.style.height = `${input.scrollHeight}px`
  }, [])

  useLayoutEffect(fitDraft, [draft, fitDraft])
  useLayoutEffect(() => {
    window.addEventListener('resize', fitDraft)
    return () => window.removeEventListener('resize', fitDraft)
  }, [fitDraft])

  function keepInputFocus(event) {
    if (event.button === 0 && document.activeElement === textarea.current) {
      event.preventDefault()
    }
  }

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
        onPointerDown={keepInputFocus} onMouseDown={keepInputFocus}
        aria-label="Отправить сообщение" title="Отправить сообщение"><Send size={18} /></button>}
  </form>
}
