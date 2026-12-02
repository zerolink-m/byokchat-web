import { useEffect, useRef, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { sameId } from '../../api/client'
import BotAvatar from '../../components/BotAvatar'

const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null

function truncatePreview(preview, limit) {
  if (!preview || !limit) return preview
  const characters = graphemes ? Array.from(graphemes.segment(preview), ({ segment }) => segment) : Array.from(preview)
  if (characters.length <= limit) return preview
  return `${characters.slice(0, limit - 1).join('').trimEnd()}…`
}

export function chatBot(chat, bots) {
  return bots.find((bot) => sameId(bot.id, chat?.bot_id)) ?? chat?.bot
}

function ChatRow({ id, bot, name, preview, active, onOpen, loadPreview, onSelect, checked }) {
  const row = useRef(null)
  const press = useRef(null)
  const handledPress = useRef(false)
  const selecting = checked !== undefined

  function cancelPress() {
    clearTimeout(press.current?.timer)
    press.current = null
  }

  useEffect(() => cancelPress, [])

  useEffect(() => {
    if (preview !== undefined) return
    if (!('IntersectionObserver' in window)) {
      loadPreview(id)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      loadPreview(id)
    })
    observer.observe(row.current)
    return () => observer.disconnect()
  }, [id, loadPreview, preview])

  const selectionEvents = onSelect && {
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0) return
      handledPress.current = false
      cancelPress()
      if (selecting) return
      const { clientX, clientY, pointerId } = event
      press.current = { clientX, clientY, pointerId, timer: setTimeout(() => {
        handledPress.current = true
        onSelect(id)
      }, 500) }
    },
    onPointerMove(event) {
      const start = press.current
      if (start?.pointerId === event.pointerId && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 10) cancelPress()
    },
    onPointerUp: cancelPress,
    onPointerCancel: cancelPress,
    onPointerLeave: cancelPress,
    onContextMenu(event) {
      event.preventDefault()
      if (!selecting && !handledPress.current) {
        cancelPress()
        handledPress.current = true
        onSelect(id)
      }
    },
    'aria-keyshortcuts': selecting ? undefined : 'Shift+F10 ContextMenu',
    onKeyDown(event) {
      if (!selecting && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
        event.preventDefault()
        onSelect(id)
      }
    },
  }

  return <button ref={row} type="button" className="history-item" aria-current={active ? 'page' : undefined}
    role={selecting ? 'checkbox' : undefined} aria-checked={checked} {...selectionEvents}
    onClick={(event) => {
      if (event.detail > 0 && handledPress.current) {
        handledPress.current = false
        return
      }
      if (selecting) onSelect(id)
      else onOpen(id)
    }} title={name}>
    {selecting && <span className="chat-selection-check" aria-hidden="true">{checked && <Check size={14} />}</span>}
    <BotAvatar bot={bot} className="history-avatar" lazy />
    <span className="history-label">{name}<small className="history-preview">{preview === null ? 'Нет сообщений' : preview}</small></span>
  </button>
}

export default function ChatList({ chats, bots, previews, previewLimit, loadPreview, activeId, onOpen, searchLabel, selected, onSelect }) {
  const [search, setSearch] = useState('')
  const query = search.trim().toLocaleLowerCase()
  const visible = chats.map((chat) => {
    const bot = chatBot(chat, bots)
    return { chat, bot, name: bot?.name || `Чат #${chat.id}` }
  })
    .filter(({ chat, name }) => `${name} ${chat.model ?? ''} ${chat.id}`.toLocaleLowerCase().includes(query))

  return <>
    {chats.length > 0 && <label className="history-search"><Search size={16} aria-hidden="true" /><input aria-label={searchLabel} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск чатов" /></label>}
    <div className="history-list">
      {visible.map(({ chat, bot, name }) => <ChatRow key={chat.id} id={chat.id} bot={bot} name={name} preview={truncatePreview(previews[chat.id], previewLimit)}
        active={sameId(activeId, chat.id)} onOpen={onOpen} loadPreview={loadPreview}
        onSelect={onSelect} checked={selected?.has(String(chat.id))} />)}
      {!visible.length && <p className="history-empty">{chats.length ? 'Чаты не найдены' : 'Здесь появятся ваши чаты'}</p>}
    </div>
  </>
}
