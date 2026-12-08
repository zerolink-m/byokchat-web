import { useEffect, useState } from 'react'

const storageKey = 'byokchat.appearance.v1'
const messageLayoutKey = 'byokchat.message-layout.v1'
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

function readMessageLayout() {
  try {
    if (localStorage.getItem(messageLayoutKey) === 'compact') return 'compact'
  } catch {
    // Local preferences can be unavailable in restricted browser contexts.
  }
  return 'standard'
}

export function useMessageLayout() {
  const [layout, setLayout] = useState(readMessageLayout)

  useEffect(() => {
    function sync(event) {
      if (event.storageArea === localStorage && (event.key === messageLayoutKey || event.key === null)) {
        setLayout(readMessageLayout())
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function select(layout) {
    setLayout(layout)
    localStorage.setItem(messageLayoutKey, layout)
  }

  return [layout, select]
}
