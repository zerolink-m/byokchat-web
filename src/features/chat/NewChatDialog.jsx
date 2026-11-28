import { useState } from 'react'
import { MessageSquare, Plus, Search } from 'lucide-react'
import { sameId } from '../../api/client'
import BotAvatar from '../../components/BotAvatar'
import { ErrorNotice, Modal } from '../../components/Controls'
import { BotEditor } from '../settings/BotsPage'

export default function NewChatDialog({ bots, suggested, create, onBotSaved, onClose }) {
  const [selected, setSelected] = useState(suggested ?? bots[0]?.id)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const visible = bots.filter((bot) => `${bot.name} ${bot.description}`.toLowerCase().includes(query.trim().toLowerCase()))

  async function submit(event) {
    event.preventDefault()
    if (!selected) return
    setBusy(true)
    setError(null)
    try {
      await create(selected)
    } catch (failure) {
      setError(failure)
      setBusy(false)
    }
  }

  if (editing) return <BotEditor
    onClose={() => setEditing(false)}
    onSaved={(bot) => { onBotSaved(bot); setSelected(bot.id); setQuery('') }}
  />

  return <Modal title="Новый чат" onClose={onClose} busy={busy}>
    <form className="form-stack dialog-form" onSubmit={submit}>
      <p>Выберите бота, с которым хотите поговорить.</p>
      {bots.length > 5 && <label className="history-search"><Search size={16} /><input aria-label="Поиск ботов" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск ботов" /></label>}
      <div className="bot-options">
        {visible.map((bot) => <label className="bot-option" key={bot.id}>
          <BotAvatar bot={bot} />
          <span><strong>{bot.name}</strong>{bot.description && <small>{bot.description}</small>}</span>
          <input type="radio" name="bot" checked={sameId(bot.id, selected)} disabled={busy} onChange={() => setSelected(bot.id)} aria-label={bot.name} />
        </label>)}
        {!visible.length && <p>{bots.length ? 'Боты не найдены.' : 'Сначала создайте бота с приветствием и инструкциями.'}</p>}
      </div>
      <ErrorNotice error={error} />
      <div className="dialog-actions split">
        <button type="button" className="button secondary" disabled={busy} onClick={() => setEditing(true)}><Plus size={17} />Создать бота</button>
        <button className="button primary" disabled={busy || !selected}><MessageSquare size={17} />{busy ? 'Создаём…' : 'Начать чат'}</button>
      </div>
    </form>
  </Modal>
}
