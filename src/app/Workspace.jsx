import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, Menu, MessageSquare, Settings2 } from 'lucide-react'
import { sameId, wireId } from '../api/client'
import { messageText } from '../api/errors'
import { bots as botsApi, conversations, messageApi, promptTemplates, providers as providersApi } from '../api/resources'
import { ErrorNotice, IconButton, Loading } from '../components/Controls'
import ChatHome from '../features/chat/ChatHome'
import { chatBot } from '../features/chat/ChatList'
import NewChatDialog from '../features/chat/NewChatDialog'
import AccountPage from '../features/settings/AccountPage'
import AppearancePage from '../features/settings/AppearancePage'
import { useChatMotion, useMessageLayout } from '../features/settings/appearance'
import BotsPage from '../features/settings/BotsPage'
import ProvidersPage from '../features/settings/ProvidersPage'
import { defaultModelFor, useModelPreference } from '../features/settings/modelPreferences'
import UsersPage from '../features/settings/UsersPage'
import Sidebar from './Sidebar'
import { navigate, useRoute } from './route'

const ChatRoom = lazy(() => import('../features/chat/ChatRoom'))
const AdminSettingsPage = lazy(() => import('../features/settings/AdminSettingsPage'))
const StatisticsPage = lazy(() => import('../features/settings/StatisticsPage'))
const adminPages = new Set(['users', 'admin-settings', 'statistics'])

function upsert(items, item) {
  const index = items.findIndex((entry) => sameId(entry.id, item.id))
  if (index === -1) return [item, ...items]
  return items.map((entry, position) => position === index ? item : entry)
}

function messagePreview(message) {
  const text = messageText(message)?.trim().replace(/\s+/g, ' ')
  if (!text) return null
  const snippet = text.match(/^.{1,180}/u)[0]
  return snippet.length < text.length ? `${snippet}…` : snippet
}

export default function Workspace({ user, theme, onThemeChange, onSignOut, onUserUpdated }) {
  const route = useRoute()
  const settingsOpen = route.page === 'settings'
  const [messageLayout, selectMessageLayout] = useMessageLayout()
  const [chatMotion, selectChatMotion] = useChatMotion()
  const [bots, setBots] = useState([])
  const [providers, setProviders] = useState([])
  const [modelPreference, saveModelPreference] = useModelPreference(user.id)
  const defaultModel = useMemo(() => defaultModelFor(providers, modelPreference), [providers, modelPreference])
  const [chats, setChats] = useState([])
  const [previews, setPreviews] = useState({})
  const requestedPreviews = useRef(new Set())
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState([])
  const [mobileOpen, setMobileOpen] = useState(false)
  const [newChat, setNewChat] = useState(null)
  const [templates, setTemplates] = useState(null)
  const [templatesError, setTemplatesError] = useState(null)

  const loadTemplates = useCallback(async () => {
    setTemplatesError(null)
    try { setTemplates(await promptTemplates.list()) } catch (failure) { setTemplatesError(failure) }
  }, [])

  useEffect(() => { loadTemplates() }, [loadTemplates])

  const promptCatalog = { items: templates, error: templatesError, reload: loadTemplates }

  const loadPreview = useCallback((id) => {
    const key = String(id)
    if (requestedPreviews.current.has(key)) return
    requestedPreviews.current.add(key)
    messageApi(id).latest().then((message) => {
      const preview = messagePreview(message)
      setPreviews((all) => Object.hasOwn(all, key) ? all : { ...all, [key]: preview })
    }).catch(() => requestedPreviews.current.delete(key))
  }, [])

  const savePreview = useCallback((id, message) => {
    const key = String(id)
    const preview = messagePreview(message)
    requestedPreviews.current.add(key)
    setPreviews((all) => all[key] === preview ? all : { ...all, [key]: preview })
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setErrors([])
    const tasks = [[botsApi, setBots], [providersApi, setProviders], [conversations, setChats]]
    const results = await Promise.allSettled(tasks.map(([resource]) => resource.list()))
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') tasks[index][1](result.value)
    })
    setErrors(results.filter((result) => result.status === 'rejected').map((result) => result.reason))
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!mobileOpen) return
    const compact = window.matchMedia('(max-width: 690px)')
    function escape(event) {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    function resize() {
      if (!compact.matches) setMobileOpen(false)
    }
    window.addEventListener('keydown', escape)
    compact.addEventListener('change', resize)
    return () => {
      window.removeEventListener('keydown', escape)
      compact.removeEventListener('change', resize)
    }
  }, [mobileOpen])

  const chat = chats.find((item) => sameId(item.id, route.chatId))
  const bot = chatBot(chat, bots)
  const savedBot = (bot) => setBots((all) => upsert(all, bot))
  const savedProvider = (provider) => setProviders((all) => upsert(all, provider))
  const removeBot = (id) => {
    setBots((all) => all.filter((bot) => !sameId(bot.id, id)))
    setChats((all) => all.map((item) => sameId(item.bot_id, id) ? { ...item, bot: null, bot_id: null } : item))
  }
  const menuButton = <IconButton icon={Menu} label="Открыть меню" className="mobile-only" aria-controls="workspace-sidebar" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)} />

  async function createChat(botId) {
    const item = await conversations.save({ bot_id: wireId(botId) })
    setChats((all) => [item, ...all.filter((value) => !sameId(value.id, item.id))])
    setNewChat(null)
    navigate('chat', item.id)
  }

  function removeChat(id) {
    setChats((all) => all.filter((item) => !sameId(item.id, id)))
  }

  async function deleteChat(id) {
    try {
      await conversations.remove(id)
    } catch (error) {
      if (error.status !== 404) throw error
    }
    removeChat(id)
  }

  function refreshChat(id) {
    conversations.get(id).then((item) => setChats((all) => {
      const existing = all.find((entry) => sameId(entry.id, id))
      if (!existing) return all
      return [{ ...existing, model: item.model, provider_id: item.provider_id, updated_at: item.updated_at },
        ...all.filter((entry) => !sameId(entry.id, id))]
    })).catch(() => {})
  }

  async function updateChatMode(id, nsfw_mode) {
    const updated = await conversations.save({ nsfw_mode }, id)
    setChats((all) => all.map((item) => sameId(item.id, id) ? { ...item, ...updated } : item))
  }

  const chooseChat = (suggested) => {
    if (!loading) setNewChat({ suggested })
  }

  return <div className="workspace">
    <Sidebar user={user} route={route} chats={chats} bots={bots} newChat={chooseChat}
      previews={previews} loadPreview={loadPreview} mobileOpen={mobileOpen} closeMobile={() => setMobileOpen(false)} />
    <main className="workspace-main" inert={mobileOpen || undefined}>
      {route.page === 'chat' && route.chatId ? <Suspense fallback={<div className="workspace-scroll"><Loading>Открываем чат…</Loading></div>}>
        <ChatRoom key={route.chatId} id={route.chatId} compact={messageLayout === 'compact'} animateChat={chatMotion}
          userId={user.id} isAdmin={user.role === 'admin'} promptCatalog={promptCatalog}
          chat={chat} bot={bot} providers={providers} defaultModel={defaultModel} openProviders={() => navigate('providers')}
          canEditNsfw={sameId(chat?.user_id, user.id) ? user.nsfw_mode === true : user.role === 'admin'}
          updateChatMode={(mode) => updateChatMode(route.chatId, mode)}
          backButton={<IconButton icon={ChevronLeft} label="К списку чатов" className="mobile-only" onClick={() => navigate('chat')} />}
          onChatUpdated={refreshChat} onLatestMessage={savePreview} onRemoved={(id) => {
            removeChat(id)
            navigate('chat')
          }} />
      </Suspense> : <>
        <header className="topbar">
          <div className="topbar-start">{menuButton}
            {settingsOpen ? <Settings2 size={17} className="topbar-symbol" /> : <MessageSquare size={17} className="topbar-symbol" />}
            <span>{settingsOpen ? 'Настройки' : 'Рабочее пространство'}</span>
          </div>
        </header>
        <div className={`workspace-scroll ${route.page === 'chat' ? 'home-scroll' : 'settings-scroll'}`}>
          {!settingsOpen && !adminPages.has(route.page) && errors.length > 0 && <div className="workspace-error">
            <ErrorNotice error={errors[0]} /><button type="button" className="button secondary" onClick={load}>Повторить</button>
          </div>}
          {!settingsOpen && !adminPages.has(route.page) && loading && <Loading>Синхронизируем рабочее пространство…</Loading>}
          {settingsOpen && <AppearancePage theme={theme} onThemeChange={onThemeChange}
            messageLayout={messageLayout} onMessageLayoutChange={selectMessageLayout}
            chatMotion={chatMotion} onChatMotionChange={selectChatMotion} />}
          {!loading && route.page === 'chat' &&
            <ChatHome bots={bots} providers={providers} chats={chats} previews={previews} loadPreview={loadPreview}
              newChat={() => chooseChat()} open={navigate} deleteChat={deleteChat} />}
          {!loading && route.page === 'bots' &&
            <BotsPage items={bots} user={user} onSaved={savedBot} onRemoved={removeBot} newChat={chooseChat} />}
          {!loading && route.page === 'providers' &&
            <ProvidersPage items={providers} defaultModel={defaultModel} modelPreference={modelPreference} onDefaultModelChange={saveModelPreference}
              onSaved={savedProvider} onRemoved={(id) => {
                setProviders((all) => all.filter((item) => !sameId(item.id, id)))
              }} />}
          {route.page === 'account' && <AccountPage user={user} onSignOut={onSignOut} onUserUpdated={onUserUpdated}
            promptCatalog={{ ...promptCatalog, saved: (item) => setTemplates((all) => upsert(all, item)),
              removed: (id) => setTemplates((all) => all.filter((item) => !sameId(item.id, id))) }} />}
          {route.page === 'users' && user.role === 'admin' && <UsersPage user={user} onSignOut={onSignOut} />}
          {route.page === 'admin-settings' && user.role === 'admin' && <Suspense fallback={<Loading>Загружаем настройки сервиса…</Loading>}><AdminSettingsPage providers={providers} /></Suspense>}
          {route.page === 'statistics' && user.role === 'admin' && <Suspense fallback={<Loading>Загружаем статистику…</Loading>}><StatisticsPage /></Suspense>}
          {adminPages.has(route.page) && user.role !== 'admin' && <ErrorNotice error="Для этого раздела нужны права администратора." />}
        </div>
      </>}
    </main>
    {newChat && <NewChatDialog bots={bots} suggested={newChat.suggested} create={createChat} onBotSaved={savedBot} onClose={() => setNewChat(null)} />}
  </div>
}
