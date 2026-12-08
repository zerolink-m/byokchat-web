import { useEffect, useState } from 'react'

const storageKey = 'byokchat.appearance.v1'
const messageLayoutKey = 'byokchat.message-layout.v1'
const chatMotionKey = 'byokchat.chat-animmaxxing.v1'
const defaultTheme = 'mint'

export const themes = [
  { id: 'mint', name: 'Мятная' },
  { id: 'full-dark', name: 'Full Dark' },
  { id: 'dark', name: 'Тёмная' },
  { id: 'light', name: 'Светлая' },
  { id: 'twilight', name: 'Сумерки' },
  { id: 'warm', name: 'Тёплая' },
]

export function readTheme() {
  try {
    const saved = localStorage.getItem(storageKey)
    if (themes.some((theme) => theme.id === saved)) return saved
  } catch {
    // Local preferences can be unavailable in restricted browser contexts.
  }
  return defaultTheme
}

export function applyTheme(theme) {
  const root = document.documentElement
  root.dataset.theme = theme
  const color = getComputedStyle(root).getPropertyValue('--bg').trim()
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
}

export function useTheme(initialTheme) {
  const [theme, setTheme] = useState(initialTheme)

  function select(id) {
    applyTheme(id)
    setTheme(id)
    localStorage.setItem(storageKey, id)
  }

  useEffect(() => {
    function sync(event) {
      if (event.storageArea !== localStorage || (event.key !== storageKey && event.key !== null)) return
      const saved = readTheme()
      applyTheme(saved)
      setTheme(saved)
    }

    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  return [theme, select]
}

function useLocalAppearance(key, defaultValue, enabledValue) {
  function read() {
    try {
      if (localStorage.getItem(key) === String(enabledValue)) return enabledValue
    } catch {
      // Local preferences can be unavailable in restricted browser contexts.
    }
    return defaultValue
  }
  const [value, setValue] = useState(read)

  useEffect(() => {
    function sync(event) {
      if (event.storageArea === localStorage && (event.key === key || event.key === null)) {
        setValue(read())
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key, defaultValue, enabledValue])

  function select(next) {
    setValue(next)
    localStorage.setItem(key, String(next))
  }

  return [value, select]
}

export function useMessageLayout() {
  return useLocalAppearance(messageLayoutKey, 'standard', 'compact')
}

export function useChatMotion() {
  return useLocalAppearance(chatMotionKey, false, true)
}
