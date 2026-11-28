import { Asterisk, Bot, KeyRound, MessageSquare, Plus } from 'lucide-react'
import ChatList from './ChatList'

export default function ChatHome({ bots, providers, chats, previews, loadPreview, newChat, open }) {
  return <>
    {chats.length > 0 && <section className="mobile-chat-list" aria-labelledby="mobile-chats-title">
      <div className="mobile-chats-header">
        <h1 id="mobile-chats-title">Чаты</h1>
        <button type="button" className="button primary" onClick={newChat}><Plus size={18} />Новый чат</button>
      </div>
      <ChatList chats={chats} bots={bots} previews={previews} previewLimit={40} loadPreview={loadPreview}
        onOpen={(id) => open('chat', id)} searchLabel="Поиск чатов" />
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
  </>
}
