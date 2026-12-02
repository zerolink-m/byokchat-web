import { useState } from 'react'
import { Asterisk, Bot, KeyRound, MessageSquare, Plus } from 'lucide-react'
import { ActionDialog } from '../settings/SettingsUI'
import ChatList from './ChatList'

export default function ChatHome({ bots, providers, chats, previews, loadPreview, newChat, open, deleteChat }) {
  const [selected, setSelected] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  function toggleChat(id) {
    const key = String(id)
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function deleteSelected() {
    const remaining = new Set(selected)
    let firstError
    for (const id of selected) {
      try {
        await deleteChat(id)
        remaining.delete(id)
        setSelected(new Set(remaining))
      } catch (error) {
        firstError ??= error
      }
    }
    if (remaining.size) throw new Error(`Не удалось удалить чаты (${remaining.size}). ${firstError.message}`)
    setSelected(null)
  }

  return <>
    {chats.length > 0 && <section className="mobile-chat-list" aria-labelledby="mobile-chats-title">
      <div className={`mobile-chats-header${selected ? ' mobile-chats-selecting' : ''}`}>
        <h1 id="mobile-chats-title">Чаты</h1>
        {selected ? <div className="chat-selection-actions">
          <span role="status">Выбрано: {selected.size}</span>
          <button type="button" className="button secondary" onClick={() => setSelected(null)}>Отмена</button>
          <button type="button" className="button danger" disabled={!selected.size} onClick={() => setConfirmDelete(true)}>Удалить</button>
        </div> : <button type="button" className="button primary" onClick={newChat}><Plus size={18} />Новый чат</button>}
      </div>
      <ChatList chats={chats} bots={bots} previews={previews} previewLimit={40} loadPreview={loadPreview}
        onOpen={(id) => open('chat', id)} searchLabel="Поиск чатов" selected={selected} onSelect={toggleChat} />
    </section>}
    <div className={`chat-home ${chats.length ? 'chat-home-desktop' : ''}`}>
      <div className="home-emblem" aria-hidden="true"><Asterisk size={39} strokeWidth={1.8} /></div>
      <h1>{chats.length ? 'Что обсудим?' : 'Ваше рабочее пространство'}</h1>
      <p>{chats.length ? 'Откройте чат из истории или начните новый.' : 'Выберите бота и модель, чтобы начать разговор.'}</p>
      <button type="button" className="button primary" onClick={newChat}><Plus size={18} />Новый чат</button>
      <div className="home-cards">
        <button type="button" onClick={() => open('bots')}>
          <span className="home-card-icon"><Bot size={20} /></span><strong>Боты</strong><small>{bots.length ? 'Управлять ботами' : 'Создать первого бота'}</small>
        </button>
        <button type="button" onClick={() => open('providers')}>
          <span className="home-card-icon"><KeyRound size={20} /></span><strong>Провайдеры</strong><small>{providers.length ? 'Настроить модели' : 'Подключить API-ключ'}</small>
        </button>
      </div>
      {chats.length > 0 && <button type="button" className="button secondary" onClick={() => open('chat', chats[0].id)}><MessageSquare size={17} />Последний чат</button>}
    </div>
    {confirmDelete && <ActionDialog title="Удалить выбранные чаты?" destructive submitLabel="Удалить"
      action={deleteSelected} onClose={() => setConfirmDelete(false)}>
      <p>Будут удалены выбранные чаты и их сообщения. Выбрано чатов: {selected?.size ?? 0}.</p>
    </ActionDialog>}
  </>
}
