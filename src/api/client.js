import { LosslessNumber, parse, stringify } from 'lossless-json'
import { API_BASE } from './base'
import { errorDescription } from './errors'

export const decode = (source) => parse(source, null, {
  parseNumber: (value) => {
    const number = Number(value)
    return /^-?\d+$/.test(value) && !Number.isSafeInteger(number) ? value : number
  },
})

export const wireId = (id) => new LosslessNumber(String(id))
export const sameId = (a, b) => a != null && b != null && String(a) === String(b)

export class ApiError extends Error {
  constructor(status, envelope) {
    const fields = envelope?.error?.fields ?? envelope?.error?.details?.fields
    const details = Object.entries(fields ?? {}).map(([key, value]) => (
      typeof value?.error === 'string' ? `${key}: ${value.error}` : null
    )).filter(Boolean).join(' · ')
    super(details || errorDescription(envelope?.code) || envelope?.error?.error || envelope?.code_detail || `Ошибка сервера (HTTP ${status}).`)
    this.status = status
    this.code = envelope?.code
    this.data = envelope?.data
  }
}

const storageKey = 'byokchat.session.v1'
const closedSessions = new Set(['415', '416'])
const refreshableTokens = new Set(['167', '170', '177'])

function restoreSession() {
  const savedToken = localStorage.getItem(storageKey)
  const legacyToken = sessionStorage.getItem(storageKey)
  if (legacyToken) {
    if (!savedToken) localStorage.setItem(storageKey, legacyToken)
    sessionStorage.removeItem(storageKey)
  }
  return savedToken ?? legacyToken
}

let refreshToken = restoreSession()
let accessToken = null
let refreshing = null

window.addEventListener('storage', (event) => {
  if (event.storageArea !== localStorage || (event.key !== storageKey && event.key !== null)) return
  if (localStorage.getItem(storageKey) !== refreshToken) window.location.reload()
})

export function hasSession() {
  return Boolean(refreshToken)
}

export function setSession(tokens) {
  const previousToken = refreshToken
  refreshToken = tokens?.refresh_token ?? null
  accessToken = tokens?.access_token ?? null
  refreshing = null
  if (refreshToken) localStorage.setItem(storageKey, refreshToken)
  else if (localStorage.getItem(storageKey) === previousToken) localStorage.removeItem(storageKey)
}

function expireSession(error) {
  setSession(null)
  window.dispatchEvent(new CustomEvent('byokchat:expired', { detail: errorDescription(error.code) }))
}

export function currentSessionId() {
  try {
    const payload = refreshToken.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')
    return decode(atob(payload)).session_id
  } catch {
    return null
  }
}

async function fetchApi(path, { method = 'GET', data, body, token, signal, stream, key } = {}) {
  const headers = new Headers({ Accept: stream ? 'text/event-stream, application/json' : 'application/json' })
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (key) headers.set('Idempotency-Key', key)
  if (data !== undefined) headers.set('Content-Type', 'application/json')

  try {
    return await fetch(API_BASE + path, {
      method,
      headers,
      body: body ?? (data === undefined ? undefined : stringify({ data })),
      signal,
      redirect: 'error',
      cache: 'no-store',
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Не удалось связаться с API. Проверьте подключение и повторите попытку.', { cause: error })
  }
}

async function envelopeOf(response) {
  let envelope
  try {
    envelope = decode(await response.text())
  } catch (error) {
    if (error.name === 'AbortError') throw error
    if (!response.ok) throw new ApiError(response.status)
    throw new Error('API вернул неожиданный формат ответа.')
  }
  if (!response.ok) throw new ApiError(response.status, envelope)
  if (typeof envelope?.code !== 'string' || !Object.hasOwn(envelope, 'data')) {
    throw new Error('В ответе API отсутствуют данные CursedJSON.')
  }
  return envelope
}

async function renew() {
  if (!refreshToken) throw new ApiError(401)
  if (refreshing) return refreshing
  const token = refreshToken
  const pending = (async () => {
    try {
      const response = await fetchApi('/auth/refresh', { method: 'POST', token })
      const { data } = await envelopeOf(response)
      if (refreshToken !== token || !data.access_token) throw new ApiError(401)
      accessToken = data.access_token
      return accessToken
    } catch (error) {
      if (refreshToken === token && [401, 403].includes(error.status)) {
        expireSession(error)
      }
      throw error
    }
  })()
  refreshing = pending
  try {
    return await pending
  } finally {
    if (refreshing === pending) refreshing = null
  }
}

async function unauthorizedFailure(response, session) {
  if (response.status !== 401 || refreshToken !== session) return null
  return envelopeOf(response).catch((error) => {
    if (!(error instanceof ApiError)) throw error
    if (closedSessions.has(error.code) && refreshToken === session) expireSession(error)
    return error
  })
}

async function authorized(path, options) {
  const session = refreshToken
  const token = accessToken ?? await renew()
  if (refreshToken !== session) throw new ApiError(401)
  const response = await fetchApi(path, { ...options, token })
  const failure = await unauthorizedFailure(response, session)
  if (!failure) return response
  if (refreshToken !== session || (failure.code && !refreshableTokens.has(failure.code))) throw failure
  const nextToken = accessToken && token !== accessToken ? accessToken : await renew()
  if (refreshToken !== session) throw new ApiError(401)
  const retried = await fetchApi(path, { ...options, token: nextToken })
  const retryFailure = await unauthorizedFailure(retried, session)
  if (retryFailure) throw retryFailure
  return retried
}

export async function request(path, { public: isPublic, ...options } = {}) {
  const response = await (isPublic ? fetchApi(path, options) : authorized(path, options))
  return (await envelopeOf(response)).data
}

export async function getAvatar(id, signal) {
  const response = await authorized(`/bots/${id}/avatar`, { signal })
  if (!response.ok) await envelopeOf(response)
  if (!response.headers.get('content-type')?.startsWith('image/')) throw new Error('Некорректное изображение.')
  return response.blob()
}

async function readEvents(response, onDelta) {
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader()
  if (!reader) throw new Error('API не вернул поток ответа.')

  let buffer = ''
  let eventData = []
  let result
  let completed = false

  function consume(line) {
    if (line.startsWith('data:')) {
      eventData.push(line.slice(5).replace(/^ /, ''))
    } else if (!line && eventData.length) {
      const event = eventData.join('\n')
      eventData = []
      if (event === '[DONE]') {
        completed = true
        return
      }
      const envelope = decode(event)
      const data = envelope?.data
      if (errorDescription(envelope?.code) || Object.keys(envelope?.error ?? {}).length) throw new ApiError(502, envelope)
      if (typeof data?.delta === 'string') onDelta(data.delta)
      if (data?.assistant_message) result = data
    }
  }

  try {
    while (!completed) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop()
      for (const line of lines) {
        consume(line)
        if (completed) break
      }
    }
    if (!completed) {
      if (buffer) consume(buffer.replace(/\r$/, ''))
      consume('')
    }
    if (!result) throw new Error('Поток завершился до сохранения ответа. Проверьте историю чата.')
    return result
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

export async function generate(path, data, { key, signal, onDelta }) {
  const response = await authorized(path, { method: 'POST', stream: true, data, key, signal })
  if (response.ok && response.headers.get('content-type')?.includes('text/event-stream')) {
    return readEvents(response, onDelta)
  }
  return (await envelopeOf(response)).data
}
