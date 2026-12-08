export const promptLimit = 16000
export const promptLength = (text) => Array.from(text).length

const storageKey = (userId, chatId) => `byokchat.chat-prompts.v1.${userId}.${chatId}`

export function readPromptSelection(userId, chatId) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(userId, chatId)))
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      return Object.fromEntries(Object.entries(stored).filter(([, value]) => value === null || typeof value === 'string'))
    }
  } catch {
    // The user can start with an empty selection if storage is unavailable or invalid.
  }
  return {}
}

export function savePromptSelection(userId, chatId, selected) {
  try {
    const key = storageKey(userId, chatId)
    if (Object.keys(selected).length) localStorage.setItem(key, JSON.stringify(selected))
    else localStorage.removeItem(key)
  } catch {
    throw new Error('Не удалось сохранить выбор шаблонов в браузере.')
  }
}

export function combinePromptTemplates(templates, selected) {
  const byId = new Map((templates ?? []).map(({ id, text }) => [String(id), text]))
  return Object.entries(selected).filter(([id]) => byId.has(id))
    .map(([id, override]) => (override ?? byId.get(id)).trim()).filter(Boolean).join('\n\n')
}
