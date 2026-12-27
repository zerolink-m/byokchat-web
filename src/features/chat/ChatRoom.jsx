import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Copy, History, RefreshCw, ScanText, Settings2, Trash2 } from 'lucide-react'
import { sameId } from '../../api/client'
import { canReplayGeneration, messageText } from '../../api/errors'
import { conversations, messageApi } from '../../api/resources'
import { ErrorNotice, Field, IconButton, Loading, Modal } from '../../components/Controls'
import BotAvatar from '../../components/BotAvatar'
import { ActionDialog } from '../settings/SettingsUI'
import Composer from './Composer'
import ChatTransfer from './ChatTransfer'
import GenerationOrb from './GenerationOrb'
import GenerationSettings from './GenerationSettings'
import { modelIds } from '../settings/modelPreferences'
import Message, { MessageContent } from './Message'
import MessageDeletion, { canDeleteMessage, selectedMessageIds, toggleMessageSelection } from './MessageDeletion'
import ReplyMessage from './ReplyMessage'
import ConversationAnalysis from './ConversationAnalysis'
import { combinePromptTemplates, promptLength, promptLimit, readPromptSelection, savePromptSelection } from './promptSelection'
import { useChatDiorama } from './useChatDiorama'
import '../../styles/chat-motion.css'
import '../../styles/chat-diorama-stage.css'

const ChatScene = lazy(() => import('./ChatScene'))

function compareMessages(a, b) {
  const positionDifference = BigInt(a.position ?? a.id) - BigInt(b.position ?? b.id)
  return Math.sign(Number(positionDifference || (BigInt(a.id) - BigInt(b.id))))
}

function latestActiveMessage(items) {
  return items?.findLast((item) => item.is_current && item.kind !== 'generation_error')
}

function isCitable(message) {
  return message.is_current === true && (message.kind === 'text' || message.kind === 'greeting') &&
    (message.role === 'user' || message.role === 'assistant') && typeof message.content === 'string'
}

function citationParts(content, { quote, start_offset: start, end_offset: end }) {
  if (typeof quote !== 'string' || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start) return null
  // Analysis offsets index the raw source by Unicode code points, not UTF-16 units or rendered Markdown.
  const points = Array.from(content)
  if (end > points.length || points.slice(start, end).join('') !== quote) return null
  return { before: points.slice(0, start).join(''), quote, after: points.slice(end).join('') }
}

function mergeReply(items, reply, userMessage, replacedId, removedErrorId) {
  const updated = []
  for (const item of items ?? []) {
    if (sameId(item.id, reply.id) || sameId(item.id, userMessage?.id) || sameId(item.id, removedErrorId)) continue
    if (reply.kind !== 'generation_error' && reply.is_current && item.is_current &&
        (sameId(item.variant_group_id, reply.variant_group_id) || sameId(item.id, replacedId))) {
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

export default function ChatRoom({ id, userId, promptCatalog, chat, bot, providers, defaultModel, openProviders, onChatUpdated, onLatestMessage, onRemoved, backButton, canEditNsfw, updateChatMode, compact, animateChat, isAdmin = false }) {
  const api = useMemo(() => messageApi(id), [id])
  const botName = bot?.name || `Чат #${id}`
  const [messages, setMessages] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [draft, setDraft] = useState('')
  const [selection, setSelection] = useState(null)
  const [options, setOptions] = useState({})
  const [selectedPrompts, setSelectedPrompts] = useState(() => readPromptSelection(userId, id))
  const [pending, setPending] = useState(null)
  const [delta, setDelta] = useState('')
  const [retry, setRetry] = useState(null)
  const [action, setAction] = useState(null)
  const [citationTarget, setCitationTarget] = useState(null)
  const [versions, setVersions] = useState(null)
  const [versionsError, setVersionsError] = useState(null)
  const [preview, setPreview] = useState(null)
  const [deletion, setDeletion] = useState(null)
  const [variantRevision, setVariantRevision] = useState(0)
  const [messageMotion, setMessageMotion] = useState(null)
  const composerInput = useRef(null)
  const controllerRef = useRef(null)
  const threadRef = useRef(null)
  const followRef = useRef(true)
  const loadSequence = useRef(0)
  const generating = pending?.settled ? null : pending
  const diorama = useChatDiorama(animateChat, Boolean(messages), Boolean(generating), Boolean(delta), threadRef)
  const playScene = diorama.trigger

  useEffect(() => {
    if (action) playScene('menu')
  }, [action, playScene])

  useEffect(() => {
    if (!diorama.active) setMessageMotion(null)
  }, [diorama.active])

  function animateMessage(messageId, effect, previous, direction) {
    if (!diorama.active) return
    setMessageMotion((current) => ({ id: messageId, effect, previous, revision: (current?.revision ?? 0) + 1 }))
    playScene(effect, { messageId, direction })
  }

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
      const list = (await api.list()).sort(compareMessages)
      if (sequence === loadSequence.current) {
        setMessages(list)
        onLatestMessage(id, list.at(-1))
        const latest = latestActiveMessage(list)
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
  const latestMessage = latestActiveMessage(messages)
  const activePreview = sameId(latestMessage?.variant_group_id, preview?.groupId) ? preview : null
  const selectionRows = deletion?.variant ? (messages ?? []).map((message) => (
    message.is_current && sameId(message.variant_group_id, deletion.variant.variant_group_id) ? deletion.variant : message
  )) : messages ?? []
  const selectedIds = deletion ? selectedMessageIds(deletion, selectionRows) : []
  const selectedIdsSet = new Set(selectedIds)
  const selectingMessages = Boolean(deletion)
  const citedMessage = citationTarget && !selectingMessages && messages?.find((message) =>
    sameId(message.id, citationTarget.id) && isCitable(message) &&
    message.role === citationTarget.role && message.content === citationTarget.content &&
    !(activePreview && sameId(latestMessage.id, message.id)))
  const citationVisible = Boolean(citedMessage)

  useLayoutEffect(() => {
    if (!citationTarget || !citationVisible) return
    // Modal cleanup restores opener focus before layout effects run.
    const mark = threadRef.current?.querySelector('.chat-citation-mark')
    if (!mark) return
    mark.closest('article')?.focus({ preventScroll: true })
    mark.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' })
  }, [citationTarget, citationVisible])

  useEffect(() => {
    if (citationTarget && !citationVisible) setCitationTarget(null)
  }, [citationTarget, citationVisible])

  useEffect(() => {
    if (selectingMessages) threadRef.current?.querySelector('.message-selected .message-select')?.focus({ preventScroll: true })
  }, [selectingMessages])

  function navigateCitation(citation) {
    setAction(null)
    const message = messages?.find((item) => sameId(item.id, citation?.message_id) && isCitable(item))
    const parts = message && message.role === citation.role && citationParts(message.content, citation)
    if (!parts) {
      setCitationTarget(null)
      setNotice('Цитата больше не совпадает с сообщением в активной ветке.')
      return
    }

    followRef.current = false
    setNotice(null)
    // Reveal the cited main reply without applying or activating any variant on the server.
    if (activePreview && sameId(message.id, latestMessage.id)) setPreview(null)
    setCitationTarget({ id: message.id, role: message.role, content: message.content, parts })
  }

  function generationOptions() {
    if (!chosen || !selectedProvider) return null
    if (!promptCatalog.items && Object.keys(selectedPrompts).length) {
      setError('Не удалось получить выбранные шаблоны. Проверьте шаблоны в параметрах генерации.')
      return null
    }
    const prompt = combinePromptTemplates(promptCatalog.items, selectedPrompts)
    if (promptLength(prompt) > promptLimit) {
      setError('Общая инструкция длиннее 16 000 символов. Сократите её в параметрах генерации.')
      return null
    }
    return { ...options, provider_id: selectedProvider.id, model: chosen, ...(prompt ? { prompt } : {}) }
  }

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
        animateMessage(reply.id, 'apply')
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
      if (next.continuation) playScene('extend', { messageId: next.target })
      else if (next.retryingError) playScene('retry', { messageId: next.target })
      else if (next.content) playScene('launch', { text: next.content })
      else playScene('fold', { messageId: next.target })

      if (next.continuation) {
        const reply = await api.continueReply(next.target, next.options, stream)
        if (!sameId(reply?.id, next.target) || typeof reply.content !== 'string') {
          throw new Error('API не вернул дополненный ответ.')
        }
        loadSequence.current++
        setMessages((items) => items.map((item) => sameId(item.id, reply.id) ? reply : item))
        animateMessage(reply.id, 'extend')
        onLatestMessage(id, reply)
        onChatUpdated(id)
        return
      }

      const { data: result, metadata } = next.target
        ? await api.regenerate(next.target, next.options, stream)
        : await api.send(next.content, next.options, stream)
      if (!result?.assistant_message) throw new Error('API не вернул сохранённый ответ.')
      loadSequence.current++
      setMessages((items) => mergeReply(items, result.assistant_message, result.user_message,
        next.replacedReplyId ?? next.target, metadata?.removed_generation_error_id))
      animateMessage(result.assistant_message.id, result.assistant_message.kind === 'generation_error' ? 'fracture' : 'arrive')
      if (diorama.active) setPending({ ...next, settled: true })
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
      } else if (savedResponse?.kind === 'generation_error') {
        loadSequence.current++
        setMessages((items) => mergeReply(items, savedResponse, failure.data.user_message))
        animateMessage(savedResponse.id, 'fracture')
        if (diorama.active) setPending({ ...next, settled: true })
      } else if (failure.name === 'AbortError') {
        setNotice('Ожидание остановлено. Если сервер сохранит ответ, он появится после обновления чата.')
        setRetry(next)
      } else {
        setError(failure)
        if (canReplayGeneration(failure)) setRetry(next)
        else if (failure.code !== '398' && next.content) setDraft((text) => text || next.content)
      }
      await load()
      if (savedResponse || next !== operation || failure.code === '398') onChatUpdated(id)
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

  function retryGeneration(message) {
    const generation = generationOptions()
    if (!generation) return
    const replacedReplyId = latestMessage?.role === 'assistant' && sameId(latestMessage.reply_to_id, message.reply_to_id)
      ? latestMessage.id : undefined
    run({ target: message.id, replacedReplyId, retryingError: true, options: generation, key: requestKey() })
  }

  function continueReply(message) {
    if (activePreview || !sameId(message.id, latestMessage?.id)) return
    if (retry?.continuation && sameId(retry.target, message.id)) {
      run(retry)
      return
    }
    const generation = generationOptions()
    if (generation) {
      run({ continuation: true, target: message.id, options: generation, key: requestKey() })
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

  function previewReply(reply, main, previous, direction) {
    if (controllerRef.current || !sameId(main.id, latestMessage?.id)) return
    animateMessage(reply.id, direction > 0 ? 'next' : 'previous', previous.content, direction)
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

  const waitingLabel = pending?.applying ? 'Применяем вариант…' : pending?.continuation ? 'Продолжаем ответ…' : 'Готовим ответ…'

  return <div ref={diorama.roomRef} className="room" data-chat-motion={animateChat || undefined} data-chat-ready={Boolean(messages) || undefined}
    data-generating={generating?.applying ? 'apply' : generating ? 'reply' : undefined} data-motion-impact={diorama.sceneEvent?.effect}>
    {diorama.active && <Suspense fallback={null}><ChatScene event={diorama.sceneEvent} /></Suspense>}
    {diorama.active && diorama.transfer && <ChatTransfer key={diorama.transfer.revision}
      flight={diorama.transfer} onFinish={diorama.finishTransfer} />}
    <header className="topbar chat-topbar">
      <div className="topbar-start">{backButton}<BotAvatar bot={bot} className="chat-heading-avatar" /><h1 title={botName}>{botName}</h1></div>
      <div className="topbar-actions">
        <IconButton icon={RefreshCw} label="Обновить сообщения" disabled={Boolean(pending || deletion)} onClick={() => {
          load()
          setVariantRevision((value) => value + 1)
        }} />
        <IconButton icon={History} label="Версии ответов" disabled={!messages || Boolean(pending || deletion)} onClick={openVersions} />
        <IconButton icon={ScanText} label="ИИ-анализ чата" disabled={!messages || Boolean(pending || deletion)} onClick={() => setAction({ type: 'analysis' })} />
        <IconButton icon={Settings2} label="Параметры генерации" disabled={Boolean(pending || deletion)}
          onClick={() => setAction({ type: 'settings' })} />
      </div>
    </header>
    <div className="thread" ref={threadRef} onScroll={(event) => {
      const node = event.currentTarget
      followRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 90
      diorama.scroll(node)
    }}>
      <div className="thread-inner">
        {loadError && <div className="form-stack"><ErrorNotice error={loadError} /><button type="button" className="button secondary" onClick={load}>Повторить</button></div>}
        {!messages && !loadError && <Loading>Загружаем сообщения…</Loading>}
        {messages?.length === 0 && <p className="empty-thread">Здесь появятся сообщения этого чата.</p>}
        {selectionRows.map((message) => {
          const isLatest = !deletion && sameId(latestMessage?.id, message.id) && message.role === 'assistant' && message.kind !== 'greeting'
          const folding = generating && !pending.applying && !pending.continuation &&
            (sameId(pending.target, message.id) || sameId(pending.replacedReplyId, message.id))
          const props = {
            message, bot, busy: Boolean(pending), compact: compact && isLatest,
            citation: citedMessage === message ? citationTarget : null,
            onClearCitation: () => setCitationTarget(null),
            animated: diorama.active, motion: messageMotion, motionStage: folding ? 'fold' : undefined,
            canEdit: isLatest && message.kind === 'text',
            canContinue: isLatest && message.kind === 'text' && message.is_current === true,
            continuationDisabled: !chosen,
            onContinue: continueReply,
            canRegenerate: Boolean(isLatest && chosen && messages.some((item) => sameId(item.id, message.reply_to_id))),
            edit: (item) => setAction({ type: 'edit', item }),
            openMenu: !deletion && !pending ? openMessageMenu : null,
            onRegenerate: regenerate,
            onRetryGeneration: message.kind === 'generation_error' ? retryGeneration : undefined,
            retryDisabled: !chosen,
            composerFocusHandlers,
          }
          const selectionProps = deletion ? {
            checked: selectedIdsSet.has(String(message.id)),
            toggle: canDeleteMessage(message) ? () => setDeletion((current) => toggleMessageSelection(current, message.id)) : null,
          } : null
          return isLatest && message.variant_group_id != null
            ? <ReplyMessage key={`main-${message.variant_group_id}`} {...props} api={api} revision={variantRevision}
              preview={activePreview} onPreview={previewReply} onApply={applyReply}
              onDisclosure={(messageId) => playScene('menu', { messageId })} />
            : <Message key={message.id} {...props} selection={selectionProps} />
        })}
        {generating?.content && !pending.applying && <Message message={{ role: 'user', content: pending.content, pending: true }}
          animated={diorama.active} motionStage="launch" />}
        {generating && (delta ? <Message message={{ role: 'assistant', content: delta, pending: true }} bot={bot}
          animated={diorama.active} motionStage="stream" /> : diorama.active ? <GenerationOrb bot={bot}
          mode={pending.retryingError ? 'retry' : pending.continuation ? 'extend' : undefined}>{waitingLabel}</GenerationOrb> :
          <Loading>{waitingLabel}</Loading>)}
        {diorama.closingChamber && <GenerationOrb bot={bot} closing />}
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
      promptCatalog={promptCatalog} selectedPrompts={selectedPrompts}
      nsfw={typeof chat?.nsfw_mode === 'boolean' ? { enabled: chat.nsfw_mode, editable: canEditNsfw } : null}
      selection={{ provider_id: selectedProvider?.id, model: chosen }} save={async (updated, values, nsfwMode, prompts) => {
        if (typeof nsfwMode === 'boolean') await updateChatMode(nsfwMode)
        if (prompts !== selectedPrompts) {
          savePromptSelection(userId, id, prompts)
          setSelectedPrompts(prompts)
        }
        setSelection(updated)
        setOptions(values)
      }} openProviders={openProviders} onClose={() => setAction(null)}
      deleteChat={messages ? async () => {
        await conversations.remove(id)
        onRemoved(id)
      } : undefined} />}
    {action?.type === 'edit' && <ActionDialog title="Редактировать ответ" onClose={() => setAction(null)} action={async (form) => {
      const saved = await api.save({ content: form.get('content') }, action.item.id)
      await load()
      animateMessage(saved?.id ?? action.item.id, 'apply')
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
    {action?.type === 'analysis' && <ConversationAnalysis id={id} canRunAnalysis={isAdmin}
      onCitation={navigateCitation} onClose={() => setAction(null)} />}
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
