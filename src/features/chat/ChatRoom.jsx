import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, History, RefreshCw, Settings2, Trash2 } from 'lucide-react'
import { sameId } from '../../api/client'
import { canReplayGeneration, messageText } from '../../api/errors'
import { conversations, messageApi } from '../../api/resources'
import { ErrorNotice, Field, IconButton, Loading, Modal } from '../../components/Controls'
import BotAvatar from '../../components/BotAvatar'
import { ActionDialog } from '../settings/SettingsUI'
import Composer from './Composer'
import GenerationSettings from './GenerationSettings'
import { modelIds } from '../settings/modelPreferences'
import Message, { MessageContent } from './Message'
import MessageDeletion, { canDeleteMessage, selectedMessageIds, toggleMessageSelection } from './MessageDeletion'
import ReplyMessage from './ReplyMessage'

function compareMessages(a, b) {
  const positionDifference = BigInt(a.position ?? a.id) - BigInt(b.position ?? b.id)
  return Math.sign(Number(positionDifference || (BigInt(a.id) - BigInt(b.id))))
}

function mergeReply(items, reply, userMessage, replacedId) {
  const updated = []
  for (const item of items ?? []) {
    if (sameId(item.id, reply.id) || sameId(item.id, userMessage?.id)) continue
    if (reply.is_current && item.is_current && (sameId(item.variant_group_id, reply.variant_group_id) || sameId(item.id, replacedId))) {
      if (item.kind === 'generation_error') updated.push({ ...item, is_current: false })
    } else {
      updated.push(item)
    }
  }
  if (userMessage) updated.push(userMessage)
  if (reply.is_current || reply.kind === 'generation_error') updated.push(reply)
  return updated.sort(compareMessages)
}

function requestKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export default function ChatRoom({ id, chat, bot, providers, defaultModel, openProviders, onChatUpdated, onLatestMessage, onRemoved, backButton, canEditNsfw, updateChatMode, compact }) {
  const api = useMemo(() => messageApi(id), [id])
  const botName = bot?.name || `Чат #${id}`
  const [messages, setMessages] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [draft, setDraft] = useState('')
  const [selection, setSelection] = useState(null)
  const [options, setOptions] = useState({})
  const [pending, setPending] = useState(null)
  const [delta, setDelta] = useState('')
  const [retry, setRetry] = useState(null)
  const [action, setAction] = useState(null)
  const [versions, setVersions] = useState(null)
  const [versionsError, setVersionsError] = useState(null)
  const [preview, setPreview] = useState(null)
  const [deletion, setDeletion] = useState(null)
  const [variantRevision, setVariantRevision] = useState(0)
  const composerInput = useRef(null)
  const controllerRef = useRef(null)
  const threadRef = useRef(null)
  const followRef = useRef(true)
  const loadSequence = useRef(0)

  function keepComposerFocus(event) {
    if (event.button === 0 && document.activeElement === composerInput.current) {
      event.preventDefault()
    }
  }

  // Keep the mouse handler for taps that Safari handles through a synthetic mousedown.
  const composerFocusHandlers = { onPointerDown: keepComposerFocus, onMouseDown: keepComposerFocus }

  const load = useCallback(async () => {
    const sequence = ++loadSequence.current
    setLoadError(null)
    try {
      const list = await api.list()
      if (sequence === loadSequence.current) {
        setMessages(list)
        onLatestMessage(id, list.at(-1))
        const latest = list.findLast((item) => item.is_current)
        setPreview((current) => sameId(latest?.variant_group_id, current?.groupId) && !sameId(latest.id, current.id) ? current : null)
      }
    } catch (failure) {
      if (sequence === loadSequence.current) setLoadError(failure)
    }
  }, [api, id, onLatestMessage])

  useEffect(() => {
    load()
    return () => { loadSequence.current++ }
  }, [load])

  useEffect(() => {
    if (followRef.current && threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight
  }, [messages, pending, delta])

  useEffect(() => {
    const thread = threadRef.current
    if (!('ResizeObserver' in window)) return
    const observer = new ResizeObserver(() => {
      if (followRef.current) thread.scrollTop = thread.scrollHeight
    })
    observer.observe(thread)
    return () => observer.disconnect()
  }, [])

  const explicitProvider = providers.find((item) => sameId(item.id, selection?.provider_id))
  const previousProvider = providers.find((item) => sameId(item.id, chat?.provider_id))
  const selectedProvider = explicitProvider ?? previousProvider
    ?? providers.find((item) => sameId(item.id, defaultModel?.provider_id))
    ?? providers[0]
  const models = modelIds(selectedProvider)
  const requestedModel = explicitProvider ? selection.model : previousProvider ? chat.model : defaultModel?.model
  const chosen = models.includes(requestedModel) ? requestedModel : models[0]
  const latestMessage = messages?.findLast((item) => item.is_current)
  const activePreview = sameId(latestMessage?.variant_group_id, preview?.groupId) ? preview : null
  const selectionRows = deletion?.variant ? (messages ?? []).map((message) => (
    message.is_current && sameId(message.variant_group_id, deletion.variant.variant_group_id) ? deletion.variant : message
  )) : messages ?? []
  const selectedIds = deletion ? selectedMessageIds(deletion, selectionRows) : []
  const selectedIdsSet = new Set(selectedIds)
  const selectingMessages = Boolean(deletion)

  useEffect(() => {
    if (selectingMessages) threadRef.current?.querySelector('.message-selected .message-select')?.focus({ preventScroll: true })
  }, [selectingMessages])

  const generationOptions = () => chosen && selectedProvider && { ...options, provider_id: selectedProvider.id, model: chosen }

  async function run(operation) {
    if (controllerRef.current || deletion) return
    const controller = new AbortController()
    controllerRef.current = controller
    setPending({ ...operation, applying: Boolean(operation.variant) })
    setDelta('')
    setError(null)
    setNotice(null)
    setRetry(null)
    const stream = { key: operation.key, signal: controller.signal, onDelta: (part) => setDelta((text) => text + part) }
    let next = operation

    try {
      if (operation.variant) {
        const reply = await api.activate(operation.variant.id, controller.signal)
        if (!reply?.is_current || !sameId(reply.id, operation.variant.id)) {
          throw new Error('Сервер не подтвердил применение варианта.')
        }
        loadSequence.current++
        setMessages((items) => mergeReply(items, reply))
        setPreview(null)
        if (!operation.key) {
          setNotice('Основной вариант ответа обновлён.')
          await load()
          onChatUpdated(id)
          return
        }
        controller.signal.throwIfAborted()
        const target = sameId(operation.targetGroup, reply.variant_group_id) ? reply.id : operation.target
        next = { ...operation, variant: null, target }
        setPending(next)
      }
      followRef.current = true
      if (next.content) setDraft((text) => text.trim() === next.content ? '' : text)

      if (next.continuation) {
        const reply = await api.continueReply(next.target, next.options, stream)
        if (!sameId(reply?.id, next.target) || typeof reply.content !== 'string') {
          throw new Error('API не вернул дополненный ответ.')
        }
        loadSequence.current++
        setMessages((items) => items.map((item) => sameId(item.id, reply.id) ? reply : item))
        onLatestMessage(id, reply)
        onChatUpdated(id)
        return
      }

      const result = next.target
        ? await api.regenerate(next.target, next.options, stream)
        : await api.send(next.content, next.options, stream)
      if (!result.assistant_message) throw new Error('API не вернул сохранённый ответ.')
      setMessages((items) => mergeReply(items, result.assistant_message, result.user_message, next.target))
      await load()
      onChatUpdated(id)
    } catch (failure) {
      if (next.continuation) {
        if (failure.name === 'AbortError') setNotice('Ожидание остановлено. Повторите запрос, чтобы получить результат продолжения.')
        else setError(failure.code === '395'
          ? 'Исходный ответ и обязательные инструкции не помещаются в контекст модели.'
          : failure)
        if (canReplayGeneration(failure)) setRetry(next)
        return
      }
      const savedResponse = failure.data?.assistant_message
      if (next.variant) {
        if (failure.name === 'AbortError') setNotice('Ожидание применения остановлено. Проверьте основной вариант в чате.')
        else setError(failure)
        if (failure.status === 404) {
          setPreview(null)
          setVariantRevision((value) => value + 1)
        }
      } else if (failure.name === 'AbortError') {
        setNotice('Ожидание остановлено. Если сервер сохранит ответ, он появится после обновления чата.')
        setRetry(next)
      } else {
        setError(failure)
        if (!savedResponse && canReplayGeneration(failure)) setRetry(next)
        else if (!savedResponse && next.content) setDraft((text) => text || next.content)
      }
      await load()
      if (savedResponse || next !== operation) onChatUpdated(id)
    } finally {
      controllerRef.current = null
      setPending(null)
      setDelta('')
    }
  }

  function submit() {
    const content = draft.trim()
    const generation = generationOptions()
    if (!content || !generation || !messages || controllerRef.current || deletion) return
    run({ content, variant: activePreview, options: generation, key: requestKey() })
  }

  function regenerate(message) {
    const generation = generationOptions()
    if (generation && sameId(message.id, latestMessage?.id)) {
      run({ target: message.id, targetGroup: message.variant_group_id, variant: activePreview, options: generation, key: requestKey() })
    }
  }

  function continueReply(message) {
    const generation = generationOptions()
    if (generation && !activePreview && sameId(message.id, latestMessage?.id)) {
      run(retry?.continuation && sameId(retry.target, message.id)
        ? retry : { continuation: true, target: message.id, options: generation, key: requestKey() })
    }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      setNotice('Сообщение скопировано.')
      setError(null)
    } catch {
      setError('Не удалось скопировать сообщение.')
    }
  }

  function openVersions() {
    setVersions(null)
    setVersionsError(null)
    setAction({ type: 'versions' })
    api.versions().then(setVersions).catch(setVersionsError)
  }

  function previewReply(reply, main) {
    if (controllerRef.current || !sameId(main.id, latestMessage?.id)) return
    setPreview(sameId(reply.id, main.id) ? null : { id: reply.id, groupId: main.variant_group_id })
  }

  function applyReply(reply) {
    if (sameId(reply.variant_group_id, latestMessage?.variant_group_id)) run({ variant: { id: reply.id } })
  }

  function openMessageMenu(message) {
    if (!controllerRef.current && !deletion) setAction({ type: 'message-menu', item: message })
  }

  function beginDeletion(message) {
    followRef.current = false
    setError(null)
    setNotice(null)
    setAction(null)
    setDeletion({
      mode: 'individual',
      endpoints: [String(message.id)],
      variant: messages?.some((item) => sameId(item.id, message.id)) ? null : message,
    })
  }

  function changeDeletionMode(mode) {
    setDeletion((current) => {
      if (current.mode === mode) return current
      const endpoints = mode === 'range' ? current.endpoints.slice(0, 1) : selectedIds
      return { ...current, mode, endpoints }
    })
  }

  async function removeSelectedMessages() {
    const deleted = new Set()
    const failures = []
    for (const messageId of selectedIds) {
      try {
        await api.remove(messageId)
        deleted.add(messageId)
      } catch (failure) {
        if (failure.status === 404 && ['215', '425'].includes(failure.code)) deleted.add(messageId)
        else failures.push({ id: messageId, failure })
      }
    }
    loadSequence.current++
    setMessages((items) => items?.filter((item) => !deleted.has(String(item.id))))
    setPreview((current) => current && !deleted.has(String(current.id)) ? current : null)
    await load()
    if (deleted.size) onChatUpdated(id)
    if (failures.length) {
      setDeletion((current) => ({
        ...current,
        mode: 'individual',
        endpoints: failures.map((item) => item.id),
        variant: current.variant && !deleted.has(String(current.variant.id)) ? current.variant : null,
      }))
      throw new Error(`Удалено: ${deleted.size}. Не удалось удалить: ${failures.length}. ${failures[0].failure.message}`)
    }
    setDeletion(null)
    setNotice(`Удалено сообщений: ${deleted.size}.`)
  }

  return <div className="room">
    <header className="topbar chat-topbar">
      <div className="topbar-start">{backButton}<BotAvatar bot={bot} className="chat-heading-avatar" /><h1 title={botName}>{botName}</h1></div>
      <div className="topbar-actions">
        <IconButton icon={RefreshCw} label="Обновить сообщения" disabled={Boolean(pending || deletion)} onClick={() => {
          load()
          setVariantRevision((value) => value + 1)
        }} />
        <IconButton icon={History} label="Версии ответов" disabled={!messages || Boolean(pending || deletion)} onClick={openVersions} />
        <IconButton icon={Settings2} label="Параметры генерации" disabled={Boolean(pending || deletion)}
          onClick={() => setAction({ type: 'settings' })} />
      </div>
    </header>
    <div className="thread" ref={threadRef} onScroll={(event) => {
      const node = event.currentTarget
      followRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 90
    }}>
      <div className="thread-inner">
        {loadError && <div className="form-stack"><ErrorNotice error={loadError} /><button type="button" className="button secondary" onClick={load}>Повторить</button></div>}
        {!messages && !loadError && <Loading>Загружаем сообщения…</Loading>}
        {messages?.length === 0 && <p className="empty-thread">Здесь появятся сообщения этого чата.</p>}
        {selectionRows.map((message) => {
          const isLatest = !deletion && sameId(latestMessage?.id, message.id) && message.role === 'assistant' && message.kind !== 'greeting'
          const props = {
            message, bot, busy: Boolean(pending), compact: compact && isLatest,
            canEdit: isLatest && message.kind === 'text',
            canContinue: isLatest && message.kind === 'text' && message.is_current === true,
            continuationDisabled: !chosen,
            onContinue: continueReply,
            canRegenerate: Boolean(isLatest && chosen && messages.some((item) => sameId(item.id, message.reply_to_id))),
            edit: (item) => setAction({ type: 'edit', item }),
            openMenu: !deletion && !pending ? openMessageMenu : null,
            onRegenerate: regenerate,
            composerFocusHandlers,
          }
          const selectionProps = deletion ? {
            checked: selectedIdsSet.has(String(message.id)),
            toggle: canDeleteMessage(message) ? () => setDeletion((current) => toggleMessageSelection(current, message.id)) : null,
          } : null
          return isLatest && message.variant_group_id != null
            ? <ReplyMessage key={`main-${message.variant_group_id}`} {...props} api={api} revision={variantRevision}
              preview={activePreview} onPreview={previewReply} onApply={applyReply} />
            : <Message key={message.id} {...props} selection={selectionProps} />
        })}
        {pending?.content && !pending.applying && <Message message={{ role: 'user', content: pending.content, pending: true }} />}
        {pending && (delta ? <Message message={{ role: 'assistant', content: delta, pending: true }} bot={bot} /> :
          <Loading>{pending.applying ? 'Применяем вариант…' : pending.continuation ? 'Продолжаем ответ…' : 'Готовим ответ…'}</Loading>)}
      </div>
    </div>
    <div className="composer-area">
      <div className="composer-container">
        <ErrorNotice error={error} />
        {notice && <p className="notice" role="status">{notice}</p>}
        {retry && !pending && !deletion && (!retry.continuation || (!activePreview && sameId(retry.target, latestMessage?.id))) &&
          <button type="button" className="button secondary retry-button" {...(retry.continuation ? composerFocusHandlers : {})}
            onClick={() => run(retry)}>Повторить запрос</button>}
        {deletion ? <MessageDeletion mode={deletion.mode} endpoints={deletion.endpoints} count={selectedIds.length}
          onModeChange={changeDeletionMode} onCancel={() => setDeletion(null)} onDelete={() => setAction({ type: 'confirm-deletion' })} /> :
          <Composer textarea={composerInput} composerFocusHandlers={composerFocusHandlers}
            draft={draft} setDraft={setDraft} submit={submit} modelReady={Boolean(chosen)}
            busy={Boolean(pending)} disabled={!messages} stop={() => controllerRef.current?.abort()} />}
      </div>
    </div>
    {action?.type === 'settings' && <GenerationSettings providers={providers} options={options}
      nsfw={typeof chat?.nsfw_mode === 'boolean' ? { enabled: chat.nsfw_mode, editable: canEditNsfw } : null}
      selection={{ provider_id: selectedProvider?.id, model: chosen }} save={async (updated, values, nsfwMode) => {
        if (typeof nsfwMode === 'boolean') await updateChatMode(nsfwMode)
        setSelection(updated)
        setOptions(values)
      }} openProviders={openProviders} onClose={() => setAction(null)}
      deleteChat={messages ? async () => {
        await conversations.remove(id)
        onRemoved(id)
      } : undefined} />}
    {action?.type === 'edit' && <ActionDialog title="Редактировать ответ" onClose={() => setAction(null)} action={async (form) => {
      await api.save({ content: form.get('content') }, action.item.id)
      await load()
    }}>
      <Field label="Ответ"><textarea name="content" rows={8} maxLength={16000} defaultValue={action.item.content} required /></Field>
    </ActionDialog>}
    {action?.type === 'message-menu' && <Modal title="Действия с сообщением" className="message-menu" onClose={() => setAction(null)}>
      <div className="dialog-form message-menu-actions">
        <button type="button" className="button secondary" onClick={() => {
          copy(messageText(action.item))
          setAction(null)
        }}><Copy size={17} />Копировать</button>
        {canDeleteMessage(action.item) && <button type="button" className="button secondary message-delete-action" onClick={() => beginDeletion(action.item)}>
          <Trash2 size={17} />Удалить
        </button>}
      </div>
    </Modal>}
    {action?.type === 'confirm-deletion' && <ActionDialog title="Удалить выбранные сообщения?" destructive submitLabel="Удалить"
      onClose={() => setAction(null)} action={removeSelectedMessages}>
      <p>Будет удалено сообщений: {selectedIds.length}.</p>
    </ActionDialog>}
    {action?.type === 'versions' && <Modal title="Версии ответов" onClose={() => setAction(null)}>
      <div className="dialog-form version-list">
        <ErrorNotice error={versionsError} />
        {!versions && !versionsError && <Loading />}
        {versions?.length === 0 && <p>Предыдущих версий пока нет.</p>}
        {versions?.map((version) => <article key={version.id} className="version">
          <b>Ответ #{version.id}</b><MessageContent>{version.content}</MessageContent>
        </article>)}
      </div>
    </Modal>}
  </div>
}
