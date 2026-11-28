import { sameId } from '../../api/client'

export function canDeleteMessage(message) {
  return message.kind !== 'greeting' && !message.pending
}

export function selectedMessageIds(selection, messages) {
  if (selection.mode === 'individual' || selection.endpoints.length < 2) {
    const ids = new Set(selection.endpoints)
    return messages.filter((message) => canDeleteMessage(message) && ids.has(String(message.id)))
      .map((message) => String(message.id))
  }
  const indexes = selection.endpoints.map((id) => messages.findIndex((message) => sameId(message.id, id)))
  if (indexes.some((index) => index < 0)) return []
  return messages.slice(Math.min(...indexes), Math.max(...indexes) + 1)
    .filter(canDeleteMessage).map((message) => String(message.id))
}

export function toggleMessageSelection(selection, id) {
  const key = String(id)
  const { mode, endpoints } = selection
  if (mode === 'range' && endpoints.length === 2) return { ...selection, endpoints: [key] }
  return { ...selection, endpoints: endpoints.includes(key) ? endpoints.filter((value) => value !== key) : [...endpoints, key] }
}

export default function MessageDeletion({ mode, endpoints, count, onModeChange, onCancel, onDelete }) {
  const chooseRange = mode === 'range'
  return <section className="message-deletion" aria-label="Выбор сообщений для удаления">
    <div className="message-deletion-options">
      <div className="segmented" role="group" aria-label="Способ выбора сообщений">
        <button type="button" aria-pressed={!chooseRange} onClick={() => onModeChange('individual')}>Отдельные</button>
        <button type="button" aria-pressed={chooseRange} onClick={() => onModeChange('range')}>Диапазон</button>
      </div>
      <span className="deletion-count" role="status">Выбрано: {count}</span>
    </div>
    {chooseRange && endpoints.length < 2 && <p>{endpoints.length ? 'Выберите второе сообщение диапазона.' : 'Выберите первое сообщение диапазона.'}</p>}
    <div className="dialog-actions">
      <button type="button" className="button secondary" onClick={onCancel}>Отмена</button>
      <button type="button" className="button danger" disabled={!count || (chooseRange && endpoints.length < 2)}
        onClick={onDelete}>Удалить выбранные</button>
    </div>
  </section>
}
