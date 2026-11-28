import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { sameId } from '../../api/client'
import { Field, PreferenceSwitch } from '../../components/Controls'
import { ActionDialog } from '../settings/SettingsUI'
import { providerName } from '../settings/ProvidersPage'
import { modelIds } from '../settings/modelPreferences'

export default function GenerationSettings({ providers, selection, options, nsfw, save, onClose, openProviders, deleteChat }) {
  const [providerId, setProviderId] = useState(selection.provider_id ?? '')
  const [model, setModel] = useState(selection.model ?? '')
  const [nsfwMode, setNsfwMode] = useState(nsfw?.enabled ?? false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const provider = providers.find((item) => sameId(item.id, providerId))
  const models = modelIds(provider)

  function selectProvider(event) {
    const id = event.target.value
    setProviderId(id)
    setModel(modelIds(providers.find((item) => sameId(item.id, id)))[0] ?? '')
  }

  return <>
    <ActionDialog title="Параметры генерации" onClose={onClose} action={(form) => {
      const keys = ['temperature', 'top_p', 'max_output_tokens']
      const values = Object.fromEntries(keys.filter((key) => form.get(key) !== '').map((key) => [key, Number(form.get(key))]))
      const changedMode = nsfw?.editable && nsfwMode !== nsfw.enabled ? nsfwMode : undefined
      return save({ provider_id: providerId, model }, values, changedMode)
    }}>
      {nsfw && <PreferenceSwitch label="Режим NSFW в этом чате" checked={nsfw.editable && nsfwMode}
        disabled={!nsfw.editable} onChange={setNsfwMode}
        hint={nsfw.editable ? 'Режим применяется к следующим ответам в этом чате.' : 'Сначала включите режим NSFW в настройках аккаунта.'} />}
      <Field label="Провайдер">
        <select value={providerId} onChange={selectProvider} disabled={!providers.length}>
          {!providers.length && <option value="">Нет провайдеров</option>}
          {providers.map((item) => <option key={item.id} value={item.id}>{providerName(item)}</option>)}
        </select>
      </Field>
      <Field label="Модель">
        <select value={model} onChange={(event) => setModel(event.target.value)} disabled={!models.length}>
          {!models.length && <option value="">Нет готовых моделей</option>}
          {models.map((id) => <option key={id} value={id}>{id}</option>)}
        </select>
      </Field>
      {!models.length && <button type="button" className="button secondary" onClick={() => { onClose(); openProviders() }}>
        {providers.length ? 'Настроить модели' : 'Подключить провайдера'}
      </button>}
      <p>Пустые поля используют настройки бота и модели.</p>
      <Field label="Температура"><input name="temperature" type="number" min="0" max="2" step="any" defaultValue={options.temperature ?? ''} /></Field>
      <Field label="Top P"><input name="top_p" type="number" min="0.000001" max="1" step="any" defaultValue={options.top_p ?? ''} /></Field>
      <Field label="Максимум токенов ответа"><input name="max_output_tokens" type="number" min="1" defaultValue={options.max_output_tokens ?? ''} /></Field>
      {deleteChat && <div className="chat-settings-delete">
        <button type="button" className="button" onClick={() => setConfirmDelete(true)}><Trash2 size={17} />Удалить чат</button>
      </div>}
    </ActionDialog>
    {confirmDelete && <ActionDialog title="Удалить чат?" destructive submitLabel="Удалить"
      onClose={() => setConfirmDelete(false)} action={deleteChat}>
      <p>Чат и его история будут удалены.</p>
    </ActionDialog>}
  </>
}
