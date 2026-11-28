import { useEffect, useState } from 'react'
import { Pencil, Trash2, Users } from 'lucide-react'
import { users } from '../../api/resources'
import { sameId } from '../../api/client'
import { ErrorNotice, Field, IconButton, Loading } from '../../components/Controls'
import { ActionDialog, SettingsHeader } from './SettingsUI'

export default function UsersPage({ user, onSignOut }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  function load() {
    setError(null)
    users.list().then(setItems).catch(setError)
  }

  useEffect(load, [])

  return <>
    <SettingsHeader icon={Users} title="Пользователи" description="Управляйте аккаунтами и ролями." action="Добавить пользователя" onAction={() => setEditing({})} />
    <ErrorNotice error={error} />
    {error && <button className="button secondary" type="button" onClick={load}>Повторить</button>}
    {!items && !error && <Loading />}
    {items && <div className="list-panel">{items.map((item) => <article className="list-row" key={item.id}>
      <div className="list-text"><h2>{item.email}</h2><p>{item.role === 'admin' ? 'Администратор' : 'Пользователь'}</p></div>
      <IconButton icon={Pencil} label={`Редактировать ${item.email}`} onClick={() => setEditing(item)} />
      <IconButton icon={Trash2} label={`Удалить ${item.email}`} onClick={() => setDeleting(item)} />
    </article>)}</div>}
    {editing && <ActionDialog title={editing.id ? 'Редактировать пользователя' : 'Добавить пользователя'} onClose={() => setEditing(null)} action={async (data) => {
      const payload = { email: data.get('email').trim(), role: data.get('role') }
      if (!editing.id) payload.password = data.get('password')
      const saved = await users.save(payload, editing.id)
      if (sameId(saved.id, user.id)) {
        window.location.reload()
        return
      }
      setItems((all) => [saved, ...(all ?? []).filter((item) => !sameId(item.id, saved.id))])
    }}>
      <Field label="Электронная почта"><input type="email" name="email" required defaultValue={editing.email} /></Field>
      {!editing.id && <Field label="Пароль"><input type="password" name="password" minLength={8} maxLength={1024} required autoComplete="new-password" /></Field>}
      <Field label="Роль"><select name="role" defaultValue={editing.role ?? 'user'}><option value="user">Пользователь</option><option value="admin">Администратор</option></select></Field>
    </ActionDialog>}
    {deleting && <ActionDialog title="Удалить пользователя?" onClose={() => setDeleting(null)} destructive submitLabel="Удалить" action={async () => {
      await users.remove(deleting.id)
      if (sameId(deleting.id, user.id)) onSignOut()
      else setItems((all) => all.filter((item) => !sameId(item.id, deleting.id)))
    }}><p>Аккаунт «{deleting.email}» будет удалён.</p></ActionDialog>}
  </>
}
