import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowRight, Pencil, RotateCcw, UserRound } from 'lucide-react'
import { sameId } from '../../api/client'
import { messageText } from '../../api/errors'
import BotAvatar from '../../components/BotAvatar'
import { IconButton } from '../../components/Controls'
import useMessageMenu from './useMessageMenu'
import './chat-citation-highlight.css'

const markdownPlugins = [remarkGfm]

function CassetteHardware() {
  return <div className="cassette-hardware" aria-hidden="true">
    <i className="cassette-glass" />
    <i className="cassette-rail cassette-rail-left" /><i className="cassette-rail cassette-rail-right" />
    <i className="cassette-lock cassette-lock-top" /><i className="cassette-lock cassette-lock-bottom" />
    <i className="cassette-shutter" /><i className="cassette-fragments" />
  </div>
}

export function MessageContent({ children, selectable = false }) {
  return <div className="markdown">
    <Markdown remarkPlugins={markdownPlugins} disallowedElements={['img']} components={{
      a: ({ node, children, ...props }) => selectable ? <span>{children}</span> : <a {...props} target="_blank" rel="noreferrer noopener">{children}</a>,
    }}>{children}</Markdown>
  </div>
}

export default function Message({
  message, bot, busy, canEdit, canRegenerate, edit, onRegenerate, composerFocusHandlers, openMenu, selection, variantControls, previewing, articleRef,
  canContinue, continuationDisabled, onContinue, compact, variantToggle, onRetryGeneration, retryDisabled,
  animated, motion, motionStage, variantStack, citation, onClearCitation,
}) {
  const user = message.role === 'user'
  const failed = message.kind === 'generation_error'
  const content = messageText(message)
  const menu = useMessageMenu(openMenu ? () => openMenu(message) : null)
  const selecting = Boolean(selection)
  const canSelect = selecting && Boolean(selection.toggle)
  const canShowContinue = canContinue && !previewing
  const highlight = !selecting && !previewing && sameId(message.id, citation?.id) ? citation.parts : null
  const activeMotion = !highlight && sameId(message.id, motion?.id) ? motion : null
  const body = highlight ? <p className="user-content">{highlight.before}<mark className="chat-citation-mark">{highlight.quote}</mark>{highlight.after}</p>
    : user ? <p className="user-content">{content}</p> : <MessageContent selectable={selecting}>{content}</MessageContent>
  const actions = !selecting && (canEdit || canRegenerate || canShowContinue) && <div className="message-actions">
    {canEdit && <IconButton icon={Pencil} label="Редактировать ответ" disabled={busy || previewing} onClick={() => edit(message)} />}
    {canRegenerate && <IconButton icon={RotateCcw} label="Повторить генерацию" disabled={busy}
      {...composerFocusHandlers} onClick={() => onRegenerate(message)} />}
    {canShowContinue && <button type="button" className={`button continue-reply${compact ? ' icon-button' : ''}`}
      aria-label={compact ? 'Продолжить' : undefined} title={compact ? 'Продолжить' : undefined}
      disabled={busy || continuationDisabled} {...composerFocusHandlers} onClick={() => onContinue(message)}>
      <ArrowRight aria-hidden="true" />{!compact && 'Продолжить'}
    </button>}
  </div>
  const avatar = user ? <span className="message-avatar" aria-hidden="true"><UserRound size={19} /></span> :
    <BotAvatar bot={bot} className="message-avatar" />

  return <article ref={articleRef} {...menu} data-message-id={animated ? message.id : undefined} tabIndex={message.id != null ? -1 : undefined}
    className={`message ${user ? 'user-message' : 'assistant-message'} ${failed ? 'failed-message' : ''}${openMenu ? ' message-with-menu' : ''}${selecting ? ' message-selecting' : ''}${selection?.checked ? ' message-selected' : ''}${highlight ? ' chat-citation-target' : ''}`}
    onClick={canSelect ? (event) => {
      if (!(event.target instanceof HTMLInputElement)) selection.toggle()
    } : undefined}>
    {selecting && (canSelect ? <input className="message-select" type="checkbox" checked={selection.checked}
      aria-label={`Выбрать сообщение: ${content.slice(0, 70)}`} onChange={selection.toggle} /> : <span aria-hidden="true" />)}
    {compact ? <div className="message-avatar-column">{avatar}{actions}{variantToggle}</div> : avatar}
    <div className="message-main">
      {failed && <p className="message-status">Ошибка генерации</p>}
      {animated && !selecting ? <div className="message-motion" data-motion-stage={motionStage}>
        {activeMotion?.previous && variantStack?.length > 0 && <div className="chat-variant-stack" data-motion-effect={activeMotion.effect}
          key={`stack-${activeMotion.revision}`} aria-hidden="true" inert>
          {variantStack.map(({ id, content }) => <i key={id}>{Array.from(content).slice(0, 100).join('')}</i>)}
        </div>}
        <div className="message-motion-content" key={activeMotion?.revision} data-motion-effect={activeMotion?.effect}>
          <CassetteHardware />
          {body}
        </div>
        {activeMotion?.previous && <div className="message-motion-previous" key={`outgoing-${activeMotion.revision}`}
          data-motion-effect={activeMotion.effect} aria-hidden="true" inert>
          <CassetteHardware />
          <MessageContent selectable>{activeMotion.previous}</MessageContent>
        </div>}
      </div> : body}
      {highlight && <button type="button" className="button secondary chat-citation-clear" onClick={(event) => {
        event.currentTarget.closest('article')?.focus({ preventScroll: true })
        onClearCitation()
      }}>Снять выделение цитаты</button>}
      {onRetryGeneration && !selecting && <button type="button" className="button generation-error-retry"
        disabled={busy || retryDisabled} {...composerFocusHandlers} onClick={() => onRetryGeneration(message)}>
        <RotateCcw size={16} aria-hidden="true" />Повторить
      </button>}
      {variantControls}
      {!compact && actions}
    </div>
  </article>
}
