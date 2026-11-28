import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Copy, Pencil, RotateCcw, Trash2, UserRound } from 'lucide-react'
import { messageText } from '../../api/errors'
import BotAvatar from '../../components/BotAvatar'
import { IconButton } from '../../components/Controls'

const markdownPlugins = [remarkGfm]

export function MessageContent({ children }) {
  return <div className="markdown">
    <Markdown remarkPlugins={markdownPlugins} disallowedElements={['img']} components={{
      a: ({ node, ...props }) => <a {...props} target="_blank" rel="noreferrer noopener" />,
    }}>{children}</Markdown>
  </div>
}

export default function Message({ message, bot, botName, busy, canRegenerate, copy, edit, remove, onRegenerate, variantControls, previewing, articleRef }) {
  const user = message.role === 'user'
  const greeting = message.kind === 'greeting'
  const failed = message.kind === 'generation_error'
  const content = messageText(message)
  return <article ref={articleRef} className={`message ${user ? 'user-message' : 'assistant-message'} ${failed ? 'failed-message' : ''}`}>
    {user ? <span className="message-avatar" aria-hidden="true"><UserRound size={19} /></span> :
      <BotAvatar bot={bot} className="message-avatar" />}
    <div className="message-main">
      <header className="message-author">{user ? 'Вы' : botName}{failed && <span>Ошибка генерации</span>}</header>
      {user ? <p className="user-content">{content}</p> : <MessageContent>{content}</MessageContent>}
      {variantControls}
      {!message.pending && <div className="message-actions">
        <IconButton icon={Copy} label="Копировать сообщение" onClick={() => copy(content)} />
        {!user && !greeting && !failed && <IconButton icon={Pencil} label="Редактировать ответ" disabled={busy || previewing} onClick={() => edit(message)} />}
        {canRegenerate && <IconButton icon={RotateCcw} label="Повторить генерацию" disabled={busy} onClick={() => onRegenerate(message)} />}
        {!greeting && <IconButton icon={Trash2} label="Удалить сообщение" disabled={busy || previewing} onClick={() => remove(message)} />}
      </div>}
    </div>
  </article>
}
