import { useEffect, useState } from 'react'
import { sameId } from '../../api/client'

export const tokenFields = [
  ['context_window', 'Контекстное окно'],
  ['max_input_tokens', 'Максимум входных токенов'],
  ['max_output_tokens', 'Максимум токенов ответа'],
]

export function usableModel(model) {
  return model.available !== false && tokenFields.every(([key]) => Number.isInteger(model[key]) && model[key] > 0)
}

export function modelIds(provider) {
  return Object.entries(provider?.models ?? {}).filter(([, model]) => usableModel(model)).map(([id]) => id)
}

export function defaultModelFor(providers, preference) {
  const preferred = providers.find((provider) => sameId(provider.id, preference?.provider_id))
  if (preferred) {
    const models = modelIds(preferred)
    const model = models.includes(preference.model) ? preference.model : models[0]
    if (model) return { provider_id: preferred.id, model }
  }

  for (const provider of providers) {
    const [model] = modelIds(provider)
    if (model) return { provider_id: provider.id, model }
  }
  return null
}

function readPreference(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (typeof saved?.provider_id === 'string' && (saved.model === null || typeof saved.model === 'string')) return saved
  } catch {
    // A missing or damaged preference falls back to automatic selection.
  }
  return null
}

export function useModelPreference(userId) {
  const key = `byokchat.default-model.v1.${userId}`
  const [preference, setPreference] = useState(() => readPreference(key))

  useEffect(() => {
    const update = (event) => {
      if (event.storageArea === localStorage && (event.key === key || event.key === null)) {
        setPreference(readPreference(key))
      }
    }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [key])

  function save(selection) {
    const value = selection ? { provider_id: String(selection.provider_id), model: selection.model ?? null } : null
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value))
      else localStorage.removeItem(key)
    } catch {
      throw new Error('Не удалось сохранить настройки провайдера и модели в браузере.')
    }
    setPreference(value)
  }

  return [preference, save]
}
