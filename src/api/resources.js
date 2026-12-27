import { ApiError, request, generate, wireId } from './client'

async function list(path, key, params = {}) {
  const items = []
  const limit = 100
  while (true) {
    const query = new URLSearchParams({ ...params, limit, offset: items.length })
    const data = await request(`${path}?${query}`)
    const page = data[key]
    if (!Array.isArray(page)) throw new Error('API не вернул список записей.')
    items.push(...page)
    if (page.length < limit) return items
  }
}

function resource(path, singular, plural, params) {
  const projection = params?.fields ? `?fields=${params.fields}` : ''
  return {
    list: () => list(path, plural, params),
    get: async (id) => (await request(`${path}/${id}${projection}`))[singular],
    save: async (data, id) => {
      const url = id ? `${path}/${id}` : path
      const result = await request(url + projection, {
        method: id ? 'PATCH' : 'POST',
        data: { [singular]: data },
      })
      return result[singular]
    },
    remove: (id) => request(`${path}/${id}${projection}`, { method: 'DELETE' }),
  }
}

export const bots = resource('/bots', 'bot', 'bots')
export const imageUploadTypes = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif']

export async function uploadImage(file) {
  if (file.size > 2 * 1024 * 1024) throw new ApiError(413, { code: '427' })
  if (!file.size || (file.type && file.type !== 'application/octet-stream' && !imageUploadTypes.includes(file.type))) {
    throw new ApiError(422, { code: '428' })
  }
  const body = new FormData()
  body.set('file', file)
  const { url } = await request('/files/upload', { method: 'PUT', body })
  if (typeof url !== 'string' || !url) throw new Error('Сервер не вернул ссылку на изображение.')
  return url
}

const providerFields = 'id,user_id,base_url,api_type,response_type,models,models_synced_at,added_at,updated_at'
export const providers = {
  ...resource('/providers', 'provider', 'providers', { fields: providerFields }),
  catalog: (id) => request(`/providers/${id}/models`),
  refresh: (id) => request(`/providers/${id}/models/refresh`, { method: 'POST' }),
  saveModelSettings: async (id, model_id, settings) => (
    await request(`/providers/${id}/models/settings`, { method: 'PATCH', data: { model_id, settings } })
  ).model,
}
export const conversations = {
  ...resource('/conversations', 'conversation', 'conversations', { sort_by: 'updated_at,id', order: 'desc', expand: 'bot' }),
  readAnalysis: async (id, signal) => (await request(`/conversations/${id}`, { signal })).conversation,
  analyze: async (id, signal) => (await request(`/conversations/${id}/analyze`, { method: 'POST', signal })).analysis,
  explanations: async (id, signal) => (await request(`/conversations/${id}/analysis/explanations`, { signal })).explanations,
  explain: async (id, signal) => (await request(`/conversations/${id}/analysis/explain`, { method: 'POST', signal })).analysis,
}

function adminSetting(section) {
  const path = `/admin/settings/${section}`
  return {
    get: async (signal) => (await request(path, { signal })).settings,
    save: async (data) => (await request(path, { method: 'PATCH', data })).settings,
  }
}

async function getStatistics(path, params, signal) {
  const query = new URLSearchParams(params).toString()
  return (await request(`/admin/statistics${path}${query ? `?${query}` : ''}`, { signal })).statistics
}

export const admin = {
  generation: adminSetting('generation'),
  analysis: adminSetting('analysis'),
  statistics: (params, signal) => getStatistics('', params, signal),
  botStatistics: (params, signal) => getStatistics('/bots', params, signal),
  botDetail: (id, params, signal) => getStatistics(`/bots/${id}`, params, signal),
}
export const sessions = resource('/sessions', 'session', 'sessions', { sort_by: 'id', order: 'desc' })
export const users = resource('/users', 'user', 'users')
export const promptTemplates = resource('/prompt-templates', 'prompt_template', 'prompt_templates', { sort_by: 'id', order: 'asc' })
export const auth = {
  login: (data) => request('/auth/login', { method: 'POST', public: true, data }),
  register: (data) => request('/auth/register', { method: 'POST', public: true, data }),
  profile: async () => (await request('/users/me')).user,
  savePreferences: async (data) => (await request('/users/me', { method: 'PATCH', data })).user,
  password: (data) => request('/auth/password', { method: 'PATCH', data }),
}

export const messageApi = (id) => {
  const conversation = `/conversations/${id}`
  const path = `${conversation}/messages`
  return {
    ...resource(path, 'message', 'messages', { sort_by: 'position,id', order: 'asc' }),
    latest: async () => (await request(`${path}?limit=1&sort_by=position,id&order=desc`)).messages[0] ?? null,
    versions: () => list(`${conversation}/message-versions`, 'messages', { sort_by: 'id', order: 'desc' }),
    variants: (messageId) => request(`${path}/${messageId}/variants`),
    activate: async (messageId, signal) => (
      await request(`${path}/${messageId}/activate`, { method: 'POST', signal })
    ).message,
    send: (content, { provider_id, ...options }, stream) => generate(
      path, { message: { ...options, provider_id: wireId(provider_id), content } }, stream,
    ),
    regenerate: (messageId, { provider_id, ...options }, stream) => generate(
      `${path}/${messageId}/regenerate`, { ...options, provider_id: wireId(provider_id) }, stream,
    ),
    continueReply: async (messageId, { provider_id, ...options }, { key, signal }) => (
      await request(`${path}/${messageId}/continue`, {
        method: 'POST', data: { ...options, provider_id: wireId(provider_id) }, key, signal,
      })
    ).message,
  }
}
