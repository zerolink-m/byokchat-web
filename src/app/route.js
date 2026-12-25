import { useEffect, useState } from 'react'

const sections = new Set(['bots', 'providers', 'account', 'users', 'settings', 'admin-settings', 'statistics'])

function readRoute() {
  const hash = window.location.hash.slice(1)
  const chat = /^chat\/(\d+)$/.exec(hash)
  if (chat) return { page: 'chat', chatId: chat[1] }
  return { page: sections.has(hash) ? hash : 'chat', chatId: null }
}

export function navigate(page, id) {
  window.location.hash = id ? `chat/${id}` : page
}

export function useRoute() {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const update = () => setRoute(readRoute())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return route
}
