import { useRef, useState } from 'react'
import { Bot, Lock, MessageSquare, Pencil, Trash2, Globe } from 'lucide-react'
import { bots, imageUploadTypes, uploadImage } from '../../api/resources'
import { sameId } from '../../api/client'
import BotAvatar from '../../components/BotAvatar'
import { Field, IconButton, PreferenceSwitch } from '../../components/Controls'
import { ActionDialog, EmptySettings, SettingsHeader } from './SettingsUI'

const optional = (data, name) => data.get(name)?.trim() || null
const numeric = (data, name) => optional(data, name) === null ? null : Number(data.get(name))

export function BotEditor({ bot, onClose, onSaved }) {
  const [useAvatarUrl, setUseAvatarUrl] = useState(false)
  const [avatarFile, setAvatarFile] = useState(null)
  const [clearAvatar, setClearAvatar] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const uploadedAvatar = useRef(null)

  async function getUploadedAvatar() {
    if (uploadedAvatar.current?.file === avatarFile) return uploadedAvatar.current.url
    setUploadingAvatar(true)
    try {
      const url = await uploadImage(avatarFile)
      uploadedAvatar.current = { file: avatarFile, url }
      return url
    } finally {
      setUploadingAvatar(false)
    }
  }

  async function save(data) {
    const settings = {
      temperature: numeric(data, 'temperature'),
      top_p: numeric(data, 'top_p'),
      max_output_tokens: numeric(data, 'max_output_tokens'),
    }
    const values = {
      name: data.get('name').trim(),
      description: data.get('description'),
      greeting: data.get('greeting').trim(),
      system_prompt: optional(data, 'system_prompt'),
      visibility: data.get('visibility'),
      generation_settings: Object.values(settings).some((value) => value !== null) ? settings : null,
    }
    if (clearAvatar) values.avatar_url = null
    else if (useAvatarUrl) {
      const avatar = optional(data, 'avatar_url')
      if (avatar && avatar !== bot?.avatar_source_url) values.avatar_url = avatar
    } else if (avatarFile) {
      values.avatar_url = await getUploadedAvatar()
    }
    onSaved(await bots.save(values, bot?.id))
  }

  const submitLabel = uploadingAvatar ? 'Загружаем изображение…' : bot ? 'Сохранить' : 'Создать бота'
  return <ActionDialog title={bot ? 'Редактировать бота' : 'Создать бота'} submitLabel={submitLabel} action={save} onClose={onClose}>
    <Field label="Название"><input name="name" required maxLength={128} defaultValue={bot?.name} placeholder="Например, Помощник" /></Field>
    <Field label="Описание"><textarea name="description" rows={2} maxLength={16000} defaultValue={bot?.description} placeholder="С чем помогает этот бот" /></Field>
    <Field label="Приветствие"><textarea name="greeting" required rows={2} maxLength={16000} defaultValue={bot?.greeting ?? 'Привет! Чем могу помочь?'} /></Field>
    <Field label="Системная инструкция"><textarea name="system_prompt" rows={3} maxLength={16000} defaultValue={bot?.system_prompt ?? ''} placeholder="Как бот должен отвечать" /></Field>
    <div className="bot-avatar-fields" role="group" aria-label="Аватар">
      <PreferenceSwitch label="Указать ссылку на аватар" checked={useAvatarUrl} disabled={clearAvatar} onChange={setUseAvatarUrl} />
      <div hidden={useAvatarUrl}>
        <Field label="Изображение аватара" hint="PNG, JPEG, GIF, WebP или AVIF до 2 МиБ. Загруженный файл доступен по публичной ссылке.">
          <input type="file" accept={imageUploadTypes.join(',')} disabled={useAvatarUrl || clearAvatar}
            onChange={(event) => setAvatarFile(event.target.files[0] ?? null)} />
        </Field>
      </div>
      <div hidden={!useAvatarUrl}>
        <Field label="URL аватара" hint={bot?.avatar_url ? 'Оставьте поле пустым, чтобы сохранить текущий аватар.' : null}>
          <input name="avatar_url" type="url" maxLength={2048} defaultValue={bot?.avatar_source_url ?? ''} disabled={!useAvatarUrl || clearAvatar} placeholder="https://…" />
        </Field>
      </div>
      {bot?.avatar_url && <label className="check-field">
        <input type="checkbox" checked={clearAvatar} onChange={(event) => setClearAvatar(event.target.checked)} /> Удалить текущий аватар
      </label>}
    </div>
    <Field label="Доступ"><select name="visibility" defaultValue={bot?.visibility ?? 'private'}><option value="private">Только я</option><option value="public">Все пользователи</option></select></Field>
    <details className="advanced">
      <summary>Параметры генерации</summary>
      <div className="form-stack">
        <Field label="Температура"><input name="temperature" type="number" min="0" max="2" step="any" defaultValue={bot?.generation_settings?.temperature ?? ''} /></Field>
        <Field label="Top P"><input name="top_p" type="number" min="0.000001" max="1" step="any" defaultValue={bot?.generation_settings?.top_p ?? ''} /></Field>
        <Field label="Максимум токенов ответа"><input name="max_output_tokens" type="number" min="1" defaultValue={bot?.generation_settings?.max_output_tokens ?? ''} /></Field>
      </div>
    </details>
  </ActionDialog>
}

export default function BotsPage({ items, user, onSaved, onRemoved, newChat }) {
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [scope, setScope] = useState('all')
  const canEdit = (bot) => sameId(bot.user_id, user.id) || user.role === 'admin'
  const visible = scope === 'mine' ? items.filter((bot) => sameId(bot.user_id, user.id)) : items

  return <>
    <SettingsHeader icon={Bot} title="Боты" description="Настраивайте характер бота и используйте его в новых чатах." action="Создать бота" onAction={() => setEditing({})} />
    {items.length > 0 && <div className="segmented" aria-label="Показывать ботов">
      <button type="button" aria-pressed={scope === 'all'} onClick={() => setScope('all')}>Все боты</button>
      <button type="button" aria-pressed={scope === 'mine'} onClick={() => setScope('mine')}>Мои боты</button>
    </div>}
    {visible.length ? <div className="entity-grid">{visible.map((bot) => <article className="entity-card" key={bot.id}>
      <div className="entity-top">
        <BotAvatar bot={bot} />
        <span className="tag">{bot.visibility === 'public' ? <Globe size={14} /> : <Lock size={14} />}
          {bot.visibility === 'public' ? 'Публичный' : 'Приватный'}
        </span>
      </div>
      <h2>{bot.name}</h2>
      {bot.description && <p>{bot.description}</p>}
      <div className="entity-actions">
        <button type="button" className="button secondary" onClick={() => newChat(bot.id)}><MessageSquare size={16} />Открыть чат</button>
        {canEdit(bot) && <div className="inline-actions">
          <IconButton icon={Pencil} label={`Редактировать ${bot.name}`} onClick={() => setEditing({ bot })} />
          <IconButton icon={Trash2} label={`Удалить ${bot.name}`} onClick={() => setDeleting(bot)} />
        </div>}
      </div>
    </article>)}</div> : <EmptySettings icon={Bot} title="Список ботов пуст" action="Создать бота" onAction={() => setEditing({})}>Задайте приветствие и инструкции для своего ассистента.</EmptySettings>}
    {editing && <BotEditor bot={editing.bot} onSaved={onSaved} onClose={() => setEditing(null)} />}
    {deleting && <ActionDialog title="Удалить бота?" destructive submitLabel="Удалить" onClose={() => setDeleting(null)} action={async () => {
      await bots.remove(deleting.id)
      onRemoved(deleting.id)
    }}><p>Бот «{deleting.name}» будет удалён.</p></ActionDialog>}
  </>
}
