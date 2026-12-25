import { useState } from 'react'
import { Box, ChevronLeft, KeyRound, Pencil, RefreshCw, Star, Trash2 } from 'lucide-react'
import { providers } from '../../api/resources'
import { sameId } from '../../api/client'
import { ErrorNotice, Field, IconButton, Loading } from '../../components/Controls'
import { ActionDialog, EmptySettings, SettingsHeader } from './SettingsUI'
import { usableModel } from './modelPreferences'
import { changedNumbers, generationFields, limitFields, NumberFields } from './GenerationFields'

const responseTypes = ['chat_completions', 'responses', 'completions']
const limitParameters = { chat_completions: ['max_completion_tokens', 'max_tokens'], responses: ['max_output_tokens'], completions: ['max_tokens'] }

export function providerName(provider) {
  try { return new URL(provider.base_url).host } catch { return provider.base_url }
}

function ProviderEditor({ provider, onSaved, onClose }) {
  async function save(form) {
    const values = { base_url: form.get('base_url').trim(), response_type: form.get('response_type') }
    const key = form.get('auth_key').trim()
    if (key) values.auth_key = key
    else if (form.has('clear_key')) values.auth_key = null
    onSaved(await providers.save(values, provider?.id))
  }

  return <ActionDialog title={provider ? 'Настройки провайдера' : 'Добавить провайдера'} onClose={onClose} action={save} submitLabel={provider ? 'Сохранить' : 'Добавить'}>
    <Field label="Базовый URL" hint="Адрес OpenAI-совместимого API. Укажите префикс версии, если его требует провайдер.">
      <input type="url" name="base_url" maxLength={255} required defaultValue={provider?.base_url} placeholder="https://api.example.com/v1" />
    </Field>
    <Field label="API-ключ" hint={provider ? 'Пустое поле сохранит текущий ключ.' : 'Оставьте пустым, если провайдер работает без ключа.'}>
      <input type="password" name="auth_key" maxLength={512} autoComplete="new-password" spellCheck="false" />
    </Field>
    {provider && <label className="check-field"><input type="checkbox" name="clear_key" /> Удалить текущий ключ</label>}
    <Field label="Формат запроса">
      <select name="response_type" defaultValue={provider?.response_type}>{responseTypes.map((value) => <option key={value}>{value}</option>)}</select>
    </Field>
  </ActionDialog>
}

const manualModels = (provider) => Object.fromEntries(Object.entries(provider.models ?? {}).filter(([, model]) => model.type !== 'discovered'))

function ModelEditor({ provider, modelId, onClose, onSaved, reloadCatalog }) {
  const entry = provider.models?.[modelId]
  const { temperature, top_p, max_output_tokens: default_output_tokens } = entry?.generation_defaults ?? {}
  const values = entry ? { ...entry, temperature, top_p, default_output_tokens } : {}

  async function save(form) {
    const settings = changedNumbers(form, generationFields, values)
    for (const key of ['tokenizer', 'output_limit_parameter']) {
      const value = form.get(key).trim() || null
      if (value !== (values[key] ?? null)) settings[key] = value
    }
    if (entry) {
      if (!Object.keys(settings).length) return
      const { settings: saved } = await providers.saveModelSettings(provider.id, modelId, settings)
      const updated = { type: entry.type, available: entry.available, catalog: entry.catalog }
      for (const [key] of limitFields) updated[key] = saved[key] ?? entry.catalog?.[key]
      updated.tokenizer = saved.tokenizer
      updated.output_limit_parameter = saved.output_limit_parameter
      updated.generation_defaults = {
        temperature: saved.temperature, top_p: saved.top_p, max_output_tokens: saved.default_output_tokens,
      }
      await reloadCatalog({ ...provider, models: { ...provider.models, [modelId]: updated } })
      return
    }
    const id = form.get('model_id').trim()
    if (Object.hasOwn(provider.models ?? {}, id)) throw new Error('Модель с таким идентификатором уже есть в каталоге.')
    const { temperature, top_p, default_output_tokens, ...limits } = settings
    const model = { type: 'manual', ...limits, generation_defaults: { temperature, top_p, max_output_tokens: default_output_tokens } }
    onSaved(await providers.save({ models: { ...manualModels(provider), [id]: model } }, provider.id))
  }

  const parameters = limitParameters[provider.response_type] ?? limitParameters.chat_completions
  const outputParameter = values.output_limit_parameter
  const options = new Set([...parameters, 'none', ...(outputParameter ? [outputParameter] : [])])
  return <ActionDialog title={entry ? `Настроить ${modelId}` : 'Добавить модель'} action={save} onClose={onClose}>
    {!entry && <Field label="Идентификатор модели"><input name="model_id" required maxLength={64} pattern="[^\s]+" placeholder="Идентификатор из API провайдера" /></Field>}
    <p>Пустые поля наследуют значения. Каталог может показывать вычисленные лимиты; поля без изменений не отправляются.</p>
    <div className="settings-field-grid"><NumberFields fields={generationFields} values={values} /></div>
    <Field label="Токенизатор" hint="Оставьте пустым для автоматического выбора."><input name="tokenizer" maxLength={64} defaultValue={values.tokenizer ?? ''} /></Field>
    <Field label="Параметр лимита ответа"><select name="output_limit_parameter" defaultValue={outputParameter ?? ''}>
      <option value="">Автоматически</option>{[...options].map((value) => <option key={value}>{value}</option>)}
    </select></Field>
  </ActionDialog>
}

export default function ProvidersPage({ items, onSaved, onRemoved, defaultModel, modelPreference, onDefaultModelChange }) {
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [selected, setSelected] = useState(null)
  const [modelEdit, setModelEdit] = useState(null)
  const [modelDelete, setModelDelete] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [preferenceError, setPreferenceError] = useState(null)
  const [search, setSearch] = useState('')
  const provider = items.find((item) => sameId(item.id, selected))
  const models = Object.entries(provider?.models ?? {})
  const visibleModels = models.filter(([id]) => id.toLowerCase().includes(search.trim().toLowerCase()))

  function chooseDefault(selection) {
    setPreferenceError(null)
    try {
      onDefaultModelChange(selection)
    } catch (failure) {
      setPreferenceError(failure)
    }
  }

  async function loadCatalog(item, refresh = false) {
    setSelected(item.id)
    setBusy(true)
    setError(null)
    try {
      const catalog = await (refresh ? providers.refresh(item.id) : providers.catalog(item.id))
      onSaved({ ...item, ...catalog })
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <>
    {provider ? <>
      <button type="button" className="button back-button" onClick={() => { setSelected(null); setSearch(''); setError(null); setPreferenceError(null) }} disabled={busy}>
        <ChevronLeft size={17} /> Провайдеры
      </button>
      <SettingsHeader icon={Box} title="Каталог моделей" description={provider.base_url} action="Добавить модель" actionDisabled={busy} onAction={() => setModelEdit({})} />
      <div className="catalog-toolbar">
        <input type="search" aria-label="Поиск моделей" placeholder="Поиск моделей" value={search} onChange={(event) => setSearch(event.target.value)} />
        <button type="button" className="button secondary" disabled={busy} onClick={() => loadCatalog(provider, true)}><RefreshCw size={17} className={busy ? 'spin' : ''} />Синхронизировать</button>
      </div>
      <ErrorNotice error={error} />
      <ErrorNotice error={preferenceError} />
      {(models.length > 0 || modelPreference) && <div className="catalog-default">
        <p>Звёздочка задаёт модель для новых чатов.</p>
        {sameId(provider.id, modelPreference?.provider_id) && modelPreference.model && (
          <button type="button" className="button secondary"
            onClick={() => chooseDefault({ provider_id: provider.id })}>Сбросить модель</button>
        )}
      </div>}
      {busy ? <Loading /> : visibleModels.length ? <div className="list-panel">{visibleModels.map(([id, settings]) => {
        const ready = usableModel(settings)
        const isDefault = sameId(provider.id, defaultModel?.provider_id) && id === defaultModel?.model
        const status = ready ? 'Доступна' : 'Недоступна'
        return <article className="list-row" key={id}>
          <div className="list-text"><h2>{id}</h2><p>{isDefault ? 'По умолчанию' : status}</p></div>
          {ready && <IconButton icon={Star} className="default-choice-button" label={`Использовать ${id} по умолчанию`} aria-pressed={isDefault}
            onClick={() => chooseDefault({ provider_id: provider.id, model: id })} />}
          <IconButton icon={Pencil} label={`Настроить ${id}`} onClick={() => setModelEdit({ id })} />
          {settings.type !== 'discovered' && <IconButton icon={Trash2} label={`Удалить ${id}`} onClick={() => setModelDelete(id)} />}
        </article>
      })}</div> : <EmptySettings icon={Box} title={models.length ? 'Модели не найдены' : 'Каталог пуст'}>{models.length ? 'Попробуйте другой запрос.' : 'Синхронизируйте каталог или добавьте модель вручную.'}</EmptySettings>}
    </> : <>
      <SettingsHeader icon={KeyRound} title="Провайдеры" description="Подключайте свои API-ключи и управляйте каталогами моделей." action="Добавить провайдера" onAction={() => setEditing({})} />
      <ErrorNotice error={preferenceError} />
      {(items.length > 0 || modelPreference) && <div className="catalog-default">
        <p>Звёздочка задаёт провайдера для новых чатов.</p>
        {modelPreference && <button type="button" className="button secondary" onClick={() => chooseDefault(null)}>Сбросить выбор</button>}
      </div>}
      {items.length ? <div className="entity-grid">{items.map((item) => {
        const name = providerName(item)
        const models = Object.values(item.models ?? {})
        const isDefault = sameId(item.id, defaultModel?.provider_id)
        return <article key={item.id} className="entity-card">
          <div className="entity-top"><span className="entity-icon"><KeyRound size={21} /></span>
            <span className="tag">{isDefault ? 'По умолчанию' : `${models.length} в каталоге`}</span>
          </div>
          <h2>{name}</h2><p>{item.base_url}</p>
          <div className="entity-actions">
            <button type="button" className="button secondary" onClick={() => loadCatalog(item)}><Box size={16} />Модели</button>
            <div className="inline-actions">
              {models.some(usableModel) && <IconButton icon={Star} className="default-choice-button"
                label={`Использовать провайдера ${name} по умолчанию`} aria-pressed={isDefault}
                onClick={() => chooseDefault({
                  provider_id: item.id, model: sameId(item.id, modelPreference?.provider_id) ? modelPreference.model : null,
                })} />}
              <IconButton icon={Pencil} label={`Настроить ${name}`} onClick={() => setEditing({ provider: item })} />
              <IconButton icon={Trash2} label={`Удалить ${name}`} onClick={() => setDeleting(item)} />
            </div>
          </div>
        </article>
      })}</div> : <EmptySettings icon={KeyRound} title="Провайдеры ещё не подключены" action="Добавить провайдера" onAction={() => setEditing({})}>Подключите OpenAI-совместимый API, чтобы выбрать модель для чата.</EmptySettings>}
    </>}
    {editing && <ProviderEditor provider={editing.provider} onSaved={onSaved} onClose={() => setEditing(null)} />}
    {deleting && <ActionDialog title="Удалить провайдера?" action={async () => { await providers.remove(deleting.id); onRemoved(deleting.id) }} onClose={() => setDeleting(null)} destructive submitLabel="Удалить">
      <p>Подключение «{providerName(deleting)}» и настройки его моделей будут удалены.</p>
    </ActionDialog>}
    {modelEdit && provider && <ModelEditor provider={provider} modelId={modelEdit.id} onSaved={onSaved}
      reloadCatalog={async (updated) => {
        onSaved(updated)
        await loadCatalog(updated)
      }} onClose={() => setModelEdit(null)} />}
    {modelDelete && provider && <ActionDialog title="Удалить модель?" destructive submitLabel="Удалить" onClose={() => setModelDelete(null)} action={async () => {
      const catalog = manualModels(provider)
      delete catalog[modelDelete]
      onSaved(await providers.save({ models: catalog }, provider.id))
    }}><p>Настройки модели «{modelDelete}» будут удалены.</p></ActionDialog>}
  </>
}
