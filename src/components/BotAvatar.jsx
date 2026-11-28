import { useEffect, useRef, useState } from 'react'
import { Bot } from 'lucide-react'
import { getAvatar } from '../api/client'

const avatars = new Map()

function revokeAvatar(entry) {
  if (!entry.url) return
  URL.revokeObjectURL(entry.url)
  entry.url = null
}

function acquireAvatar(key, id) {
  let entry = avatars.get(key)
  if (!entry) {
    const controller = new AbortController()
    entry = { controller, url: null, users: 0 }
    const avatar = entry
    avatar.ready = getAvatar(id, controller.signal).then(async (blob) => {
      controller.signal.throwIfAborted()
      avatar.url = URL.createObjectURL(blob)
      const image = new Image()
      image.src = avatar.url
      await image.decode()
      return avatar.url
    }).catch(() => {
      revokeAvatar(avatar)
      return null
    })
    avatars.set(key, entry)
  }
  entry.users++

  return {
    ready: entry.ready,
    release() {
      if (--entry.users > 0) return
      entry.controller.abort()
      revokeAvatar(entry)
      avatars.delete(key)
    },
  }
}

export default function BotAvatar({ bot, className = 'entity-icon', lazy = false }) {
  const element = useRef(null)
  const [loaded, setLoaded] = useState(null)
  const id = bot?.id
  const key = id != null && bot?.avatar_url
    ? JSON.stringify([id, bot.avatar_url, bot.avatar_source_url, bot.updated_at]) : null

  useEffect(() => {
    if (!key) return
    let active = true
    let avatar
    let observer

    function load() {
      avatar = acquireAvatar(key, id)
      avatar.ready.then((url) => {
        if (active) setLoaded({ key, url })
      })
    }

    if (lazy && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || !active) return
        observer.disconnect()
        load()
      })
      observer.observe(element.current)
    } else {
      load()
    }

    return () => {
      active = false
      observer?.disconnect()
      avatar?.release()
    }
  }, [id, key, lazy])

  const source = loaded?.key === key ? loaded?.url : null
  return <span ref={element} className={`bot-avatar ${className}`} aria-hidden="true">
    {source ? <img src={source} alt="" onError={() => setLoaded({ key, url: null })} /> : <Bot size={21} />}
  </span>
}
