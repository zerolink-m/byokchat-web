import { useEffect, useRef, useState } from 'react'
import { BarChart3, Bot, ChevronDown, ChevronRight, KeyRound, MessageSquare, Plus, Settings2, SlidersHorizontal, Users, X } from 'lucide-react'
import Brand from '../components/Brand'
import { IconButton } from '../components/Controls'
import { navigate } from './route'
import ChatList from '../features/chat/ChatList'

export default function Sidebar({ user, route, chats, bots, previews, loadPreview, mobileOpen, closeMobile, newChat }) {
  const [expanded, setExpanded] = useState(true)
  const closeButton = useRef(null)
  const initials = user.email.slice(0, 2).toUpperCase()

  useEffect(() => {
    if (mobileOpen) closeButton.current?.focus()
  }, [mobileOpen])

  function go(page, id) {
    navigate(page, id)
    closeMobile()
  }

  return <>
    {mobileOpen && <button type="button" className="sidebar-scrim" onClick={closeMobile} aria-label="Закрыть меню" />}
    <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`} aria-label="Навигация" id="workspace-sidebar">
      <div className="sidebar-top">
        <Brand />
        <IconButton ref={closeButton} icon={X} label="Закрыть меню" className="mobile-only" onClick={closeMobile} />
      </div>
      <div className="sidebar-content">
        <button type="button" className="button primary new-chat" onClick={() => { closeMobile(); newChat() }}><Plus size={19} />Новый чат</button>
        <nav className="sidebar-nav" aria-label="Рабочее пространство">
          <span className="nav-caption">Рабочее пространство</span>
          <button type="button" className="nav-item" aria-current={route.page === 'chat' && !route.chatId ? 'page' : undefined} onClick={() => go('chat')}><MessageSquare size={17} />Чаты</button>
          <button type="button" className="nav-item" aria-current={route.page === 'bots' ? 'page' : undefined} onClick={() => go('bots')}><Bot size={17} />Боты</button>
          <button type="button" className="nav-item" aria-current={route.page === 'providers' ? 'page' : undefined} onClick={() => go('providers')}><KeyRound size={17} />Провайдеры</button>
          {user.role === 'admin' && <>
            <button type="button" className="nav-item" aria-current={route.page === 'users' ? 'page' : undefined} onClick={() => go('users')}><Users size={17} />Пользователи</button>
            <button type="button" className="nav-item" aria-current={route.page === 'admin-settings' ? 'page' : undefined} onClick={() => go('admin-settings')}><SlidersHorizontal size={17} />Настройки сервиса</button>
            <button type="button" className="nav-item" aria-current={route.page === 'statistics' ? 'page' : undefined} onClick={() => go('statistics')}><BarChart3 size={17} />Статистика</button>
          </>}
        </nav>
        <section className="history" aria-label="История чатов">
          <button type="button" className="history-heading" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            <span className="nav-caption">История</span>{expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>
          <div hidden={!expanded}>
            <ChatList chats={chats} bots={bots} previews={previews} loadPreview={loadPreview}
              activeId={route.chatId} onOpen={(id) => go('chat', id)} searchLabel="Поиск по истории" />
          </div>
        </section>
      </div>
      <div className="sidebar-footer">
        <button type="button" className="nav-item" aria-current={route.page === 'settings' ? 'page' : undefined} onClick={() => go('settings')}>
          <Settings2 size={17} />Настройки
        </button>
        <button type="button" className="profile-button" aria-current={route.page === 'account' ? 'page' : undefined} onClick={() => go('account')}>
          <span className="profile-avatar">{initials}</span><span className="profile-info"><b>{user.email}</b><small>Аккаунт</small></span><ChevronRight size={16} />
        </button>
      </div>
    </aside>
  </>
}
