import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Pencil, RotateCcw, UserRound } from 'lucide-react'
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
}) {
  const user = message.role === 'user'
  const failed = message.kind === 'generation_error'
  const content = messageText(message)
  const menu = useMessageMenu(openMenu ? () => openMenu(message) : null)
  const selecting = Boolean(selection)
  const canSelect = selecting && Boolean(selection.toggle)

  return <article ref={articleRef} {...menu}
    className={`message ${user ? 'user-message' : 'assistant-message'} ${failed ? 'failed-message' : ''}${openMenu ? ' message-with-menu' : ''}${selecting ? ' message-selecting' : ''}${selection?.checked ? ' message-selected' : ''}`}
    onClick={canSelect ? (event) => {
      if (!(event.target instanceof HTMLInputElement)) selection.toggle()
    } : undefined}>
    {selecting && (canSelect ? <input className="message-select" type="checkbox" checked={selection.checked}
      aria-label={`Выбрать сообщение: ${content.slice(0, 70)}`} onChange={selection.toggle} /> : <span aria-hidden="true" />)}
    {user ? <span className="message-avatar" aria-hidden="true"><UserRound size={19} /></span> :
      <BotAvatar bot={bot} className="message-avatar" />}
    <div className="message-main">
      {failed && <p className="message-status">Ошибка генерации</p>}
      {user ? <p className="user-content">{content}</p> : <MessageContent selectable={selecting}>{content}</MessageContent>}
      {variantControls}
      {!selecting && (canEdit || canRegenerate) && <div className="message-actions">
        {canEdit && <IconButton icon={Pencil} label="Редактировать ответ" disabled={busy || previewing} onClick={() => edit(message)} />}
        {canRegenerate && <IconButton icon={RotateCcw} label="Повторить генерацию" disabled={busy}
          {...composerFocusHandlers} onClick={() => onRegenerate(message)} />}
      </div>}
    </div>
  </article>
}
