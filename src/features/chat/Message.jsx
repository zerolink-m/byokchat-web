import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ArrowRight, Pencil, RotateCcw, UserRound } from 'lucide-react'
import { messageText } from '../../api/errors'
import BotAvatar from '../../components/BotAvatar'
import { IconButton } from '../../components/Controls'
import useMessageMenu from './useMessageMenu'

const markdownPlugins = [remarkGfm]

export function MessageContent({ children, selectable = false }) {
  return <div className="markdown">
    <Markdown remarkPlugins={markdownPlugins} disallowedElements={['img']} components={{
      a: ({ node, children, ...props }) => selectable ? <span>{children}</span> : <a {...props} target="_blank" rel="noreferrer noopener">{children}</a>,
    }}>{children}</Markdown>
  </div>
}

export default function Message({
  message, bot, busy, canEdit, canRegenerate, edit, onRegenerate, composerFocusHandlers, openMenu, selection, variantControls, previewing, articleRef,
  canContinue, continuationDisabled, onContinue, compact, variantToggle,
}) {
  const user = message.role === 'user'
  const failed = message.kind === 'generation_error'
  const content = messageText(message)
  const menu = useMessageMenu(openMenu ? () => openMenu(message) : null)
  const selecting = Boolean(selection)
  const canSelect = selecting && Boolean(selection.toggle)
  const canShowContinue = canContinue && !previewing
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

  return <article ref={articleRef} {...menu}
    className={`message ${user ? 'user-message' : 'assistant-message'} ${failed ? 'failed-message' : ''}${openMenu ? ' message-with-menu' : ''}${selecting ? ' message-selecting' : ''}${selection?.checked ? ' message-selected' : ''}`}
    onClick={canSelect ? (event) => {
      if (!(event.target instanceof HTMLInputElement)) selection.toggle()
    } : undefined}>
    {selecting && (canSelect ? <input className="message-select" type="checkbox" checked={selection.checked}
      aria-label={`Выбрать сообщение: ${content.slice(0, 70)}`} onChange={selection.toggle} /> : <span aria-hidden="true" />)}
    {compact ? <div className="message-avatar-column">{avatar}{actions}{variantToggle}</div> : avatar}
    <div className="message-main">
      {failed && <p className="message-status">Ошибка генерации</p>}
      {user ? <p className="user-content">{content}</p> : <MessageContent selectable={selecting}>{content}</MessageContent>}
      {variantControls}
      {!compact && actions}
    </div>
  </article>
}
