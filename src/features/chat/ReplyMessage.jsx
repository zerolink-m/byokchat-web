import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Layers } from 'lucide-react'
import { sameId } from '../../api/client'
import { IconButton } from '../../components/Controls'
import Message from './Message'

function compareIds(a, b) {
  const left = BigInt(a.id)
  const right = BigInt(b.id)
  return left < right ? -1 : left > right ? 1 : 0
}

export default function ReplyMessage({ api, message, preview, onPreview, onApply, onDisclosure, revision, composerFocusHandlers, compact, ...actions }) {
  const articleRef = useRef(null)
  const controlsId = useId()
  const [visible, setVisible] = useState(false)
  const [members, setMembers] = useState([])
  const [expandedFor, setExpandedFor] = useState(null)

  useEffect(() => {
    const article = articleRef.current
    if (!('IntersectionObserver' in window)) {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    }, { rootMargin: '160px 0px' })
    observer.observe(article)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return
    let active = true
    api.variants(message.id).then(({ main_message, alternatives }) => {
      if (active) setMembers([main_message, ...alternatives].filter((item) => item?.kind === 'text'))
    }).catch(() => {
      // A refresh retries variant discovery. Keep the main reply readable if discovery fails.
    })
    return () => { active = false }
  }, [api, message.id, revision, visible])

  const replies = [message, ...members.filter((item) => !sameId(item.id, message.id))].sort(compareIds)
  const displayed = replies.find((item) => sameId(item.id, preview?.id)) ?? message
  const index = replies.indexOf(displayed)
  const isPreview = !sameId(displayed.id, message.id)
  const expanded = sameId(expandedFor, message.id)
  const showControls = !compact || expanded
  const variantStack = actions.animated ? [replies[index - 1], replies[index + 1]].filter(Boolean).map(({ id, content }) => ({ id, content })) : []
  const variantStatus = <span className="variant-position" role="status">
    {index + 1} из {replies.length}{isPreview ? ' · Предпросмотр' : ' · Основной'}
  </span>

  function browse(offset) {
    const next = replies[index + offset]
    if (next) onPreview(next, message, displayed, offset)
  }

  return <Message {...actions} message={displayed} composerFocusHandlers={composerFocusHandlers} onRegenerate={() => actions.onRegenerate(message)}
    articleRef={articleRef} previewing={isPreview} compact={compact} variantStack={variantStack}
    variantToggle={compact && replies.length > 1 && <IconButton icon={Layers} label="Варианты ответа"
      className="variant-toggle" aria-expanded={expanded} aria-controls={controlsId} {...composerFocusHandlers}
      onClick={() => {
        setExpandedFor(expanded ? null : message.id)
        onDisclosure(message.id)
      }} />}
    variantControls={replies.length > 1 && <>
      <div id={controlsId} className="reply-variant-controls" role="group" aria-label="Варианты ответа" hidden={!showControls}>
        <IconButton icon={ChevronLeft} label="Предыдущий вариант" {...composerFocusHandlers}
          onClick={() => browse(-1)} disabled={actions.busy || index === 0} />
        <button type="button" className="button variant-apply" {...composerFocusHandlers}
          onClick={() => onApply(displayed)} disabled={actions.busy || !isPreview}>Применить</button>
        <IconButton icon={ChevronRight} label="Следующий вариант" {...composerFocusHandlers}
          onClick={() => browse(1)} disabled={actions.busy || index === replies.length - 1} />
        {showControls && variantStatus}
      </div>
      {!showControls && isPreview && <div className="variant-preview-status">{variantStatus}</div>}
    </>} />
}
