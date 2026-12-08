import { useCallback, useEffect, useState } from 'react'
import { ChevronRight, KeyRound, Laptop, LogOut, MessageSquare, RotateCcw, Shield, Trash2, UserRound } from 'lucide-react'
import { currentSessionId, sameId } from '../../api/client'
import { auth, sessions } from '../../api/resources'
import { ErrorNotice, Field, IconButton, Loading, PreferenceSwitch } from '../../components/Controls'
import { ActionDialog, EmptySettings, SettingsHeader } from './SettingsUI'
import PromptTemplatesPanel from './PromptTemplatesPanel'

const date = new Intl.DateTimeFormat('ru', { dateStyle: 'medium', timeStyle: 'short' })
const promptRules = [
  ['match_user_language', 'Отвечать на языке пользователя'],
  ['short_replies', 'Короткие ответы, 20–35 слов'],
  ['dialogue_and_narration', 'Отделять реплику от повествования'],
  ['respect_user_agency', 'Оставлять пользователю его действия, слова и мысли'],
  ['third_person_narration', 'Повествовать от третьего лица'],
  ['gender_neutral_character', 'Описывать персонажа гендерно-нейтрально'],
  ['character_independence', 'Учитывать желания и границы персонажа'],
  ['advance_scene', 'Продвигать сцену на один шаг'],
  ['direct_language', 'Говорить прямо, без эвфемизмов'],
  ['scene_continuity', 'Соблюдать установленные факты сцены'],
  ['character_knowledge', 'Учитывать только то, что персонаж может знать'],
]

export default function AccountPage({ user, onSignOut, onUserUpdated, promptCatalog }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [editingPassword, setEditingPassword] = useState(false)
  const [editingPrompt, setEditingPrompt] = useState(false)
  const [revoking, setRevoking] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [savingPreference, setSavingPreference] = useState(false)
  const [preferenceError, setPreferenceError] = useState(null)

  const load = useCallback(() => {
    setError(null)
    return sessions.list().then(setItems).catch(setError)
  }, [])

  useEffect(() => { load() }, [load])

  async function changePassword(form) {
    const old_password = form.get('current')
    const new_password = form.get('password')
    if (new_password !== form.get('confirm')) throw new Error('Новые пароли не совпадают.')
    await auth.password({ old_password, new_password })
    setNotice('Пароль обновлён.')
    await load()
  }

  async function savePreference(update, field) {
    setSavingPreference(true)
    setPreferenceError(null)
    try {
      onUserUpdated(await auth.savePreferences(update))
    } catch (failure) {
      setPreferenceError({ field, failure })
    } finally {
      setSavingPreference(false)
    }
  }

  const availableRules = promptRules.filter(([key]) => typeof user.prompt_rules?.[key] === 'boolean')
  const hasPrompt = Object.hasOwn(user, 'prompt')
  const inheritedRule = user.prompt_rules_default ?? true

  function setPromptRule(key, value) {
    return savePreference({ prompt_rule_overrides: { [key]: value } }, key)
  }

  function preferenceFailure(field) {
    return preferenceError?.field === field ? preferenceError.failure : null
  }

  return <>
    <SettingsHeader icon={UserRound} title="Аккаунт" description="Управляйте настройками аккаунта, паролем и активными сеансами." />
    <div className="list-panel">
      <div className="list-row"><span className="entity-icon"><UserRound size={19} /></span><div className="list-text"><h2>{user.email}</h2><p>{user.role === 'admin' ? 'Администратор' : 'Пользователь'}</p></div></div>
      <div className="list-row"><span className="entity-icon"><KeyRound size={19} /></span><div className="list-text"><h2>Пароль</h2></div><button type="button" className="button secondary" onClick={() => setEditingPassword(true)}>Изменить</button></div>
      {typeof user.nsfw_mode === 'boolean' && <div className="list-row">
        <PreferenceSwitch label="Режим NSFW" checked={user.nsfw_mode} disabled={savingPreference} onChange={(nsfw_mode) => savePreference({ nsfw_mode }, 'nsfw_mode')}
          hint="Новые чаты наследуют эту настройку. При отключении режим перестаёт действовать во всех чатах." />
      </div>}
    </div>
    <ErrorNotice error={preferenceFailure('nsfw_mode')} />
    {notice && <p className="notice success" role="status">{notice}</p>}
    {(hasPrompt || availableRules.length > 0) && <details className="prompt-settings">
      <summary>
        <MessageSquare size={19} aria-hidden="true" />Системный промт<ChevronRight size={17} aria-hidden="true" />
      </summary>
      <div className="prompt-settings-content">
        {hasPrompt && <div className="list-panel"><div className="list-row">
          <div className="list-text"><h3>Личный промт</h3><p>{user.prompt || 'Применяется ко всем чатам'}</p></div>
          <button type="button" className="button secondary" disabled={savingPreference} onClick={() => setEditingPrompt(true)}>Редактировать</button>
        </div></div>}
        {availableRules.length > 0 && <>
          <div className="prompt-rule-actions">
            <button type="button" className="button secondary" disabled={savingPreference}
              onClick={() => savePreference({ prompt_rules_default: true }, 'prompt_rules_default')}>Включить всё</button>
            <button type="button" className="button secondary" disabled={savingPreference}
              onClick={() => savePreference({ prompt_rules_default: false }, 'prompt_rules_default')}>Выключить всё</button>
          </div>
          <div className="list-panel" aria-busy={savingPreference}>
            {availableRules.map(([key, label]) => <div className="list-row prompt-rule-row" key={key}>
              <div className="prompt-rule-control">
                <PreferenceSwitch label={label} checked={user.prompt_rules[key]} disabled={savingPreference}
                  onChange={(value) => setPromptRule(key, value === inheritedRule ? null : value)} />
                {Object.hasOwn(user.prompt_rule_overrides ?? {}, key) && <IconButton icon={RotateCcw}
                  label={`Вернуть общее значение: ${label}`} disabled={savingPreference} onClick={() => setPromptRule(key, null)} />}
              </div>
              <ErrorNotice error={preferenceFailure(key)} />
            </div>)}
          </div>
          <ErrorNotice error={preferenceFailure('prompt_rules_default')} />
        </>}
      </div>
    </details>}
    <PromptTemplatesPanel catalog={promptCatalog} />
    <h2 className="group-title"><Shield size={19} />Активные сеансы</h2>
    <ErrorNotice error={error} />
    {error && <button type="button" className="button secondary" onClick={load}>Повторить</button>}
    {!items && !error && <Loading />}
    {items && (items.length ? <div className="list-panel">{items.map((item) => {
      const current = sameId(item.id, currentSessionId())
      return <div className="list-row" key={item.id}>
        <span className="entity-icon"><Laptop size={19} /></span>
        <div className="list-text"><h2>{current ? 'Текущий сеанс' : item.ip || `Сеанс #${item.id}`}</h2>
          <p title={item.user_agent ?? ''}>{[item.last_login && date.format(new Date(item.last_login * 1000)), item.user_agent].filter(Boolean).join(' · ')}</p>
        </div>
        {!current && <IconButton icon={Trash2} label={`Завершить сеанс ${item.id}`} onClick={() => setRevoking(item)} />}
      </div>
    })}</div> : <EmptySettings icon={Laptop} title="Список сеансов пуст">Здесь отображаются активные сеансы аккаунта.</EmptySettings>)}
    <button type="button" className="button secondary sign-out" onClick={() => setLeaving(true)}><LogOut size={17} />Выйти из аккаунта</button>
    {editingPrompt && <ActionDialog title="Личный системный промт" onClose={() => setEditingPrompt(false)} action={async (form) => {
      onUserUpdated(await auth.savePreferences({ prompt: form.get('prompt').trim() || null }))
      setNotice('Личный промт сохранён.')
    }}>
      <Field label="Инструкция для всех чатов" hint="Чтобы очистить личный промт, оставьте поле пустым и сохраните.">
        <textarea name="prompt" rows={7} maxLength={16000} defaultValue={user.prompt ?? ''} placeholder="Например, отвечай кратко и по-русски." />
      </Field>
    </ActionDialog>}
    {editingPassword && <ActionDialog title="Изменить пароль" action={changePassword} onClose={() => setEditingPassword(false)}>
      <Field label="Текущий пароль"><input name="current" type="password" autoComplete="current-password" maxLength={1024} required /></Field>
      <Field label="Новый пароль" hint="Минимум 8 символов"><input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={1024} required /></Field>
      <Field label="Повторите новый пароль"><input name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={1024} required /></Field>
    </ActionDialog>}
    {revoking && <ActionDialog title="Завершить сеанс?" destructive submitLabel="Завершить" onClose={() => setRevoking(null)} action={async () => {
      await sessions.remove(revoking.id)
      setItems((all) => all.filter((item) => !sameId(item.id, revoking.id)))
    }}><p>На этом устройстве потребуется снова войти в аккаунт.</p></ActionDialog>}
    {leaving && <ActionDialog title="Выйти из аккаунта?" submitLabel="Выйти" onClose={() => setLeaving(false)} action={async () => {
      const id = currentSessionId()
      if (id) {
        try { await sessions.remove(id) } catch (failure) {
          if (![401, 404].includes(failure.status)) throw failure
        }
      }
      onSignOut()
    }}><p>Текущий сеанс будет завершён.</p></ActionDialog>}
  </>
}
