import { useState } from 'react'
import { ChevronRight, FileText, Pencil, Plus, Trash2 } from 'lucide-react'
import { promptTemplates } from '../../api/resources'
import { ErrorNotice, Field, IconButton, Loading } from '../../components/Controls'
import { promptLength, promptLimit } from '../chat/promptSelection'
import { ActionDialog } from './SettingsUI'

export default function PromptTemplatesPanel({ catalog }) {
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const { items, error, reload, saved, removed } = catalog

  return <>
    <details className="prompt-settings">
      <summary><FileText size={19} aria-hidden="true" />Шаблоны промта<ChevronRight size={17} aria-hidden="true" /></summary>
      <div className="prompt-settings-content prompt-template-panel">
        {error ? <>
          <ErrorNotice error={error} />
          <button type="button" className="button secondary" onClick={reload}>Повторить загрузку</button>
        </> : !items ? <Loading>Загружаем шаблоны…</Loading> : <>
          <button type="button" className="button secondary" onClick={() => setEditing({})}><Plus size={17} aria-hidden="true" />Создать шаблон</button>
          {items.length > 0 && <div className="list-panel">
            {items.map((item) => <div className="list-row" key={item.id}>
              <div className="list-text"><h3>{item.name}</h3><p>{item.text}</p></div>
              <IconButton icon={Pencil} label={`Редактировать шаблон «${item.name}»`} onClick={() => setEditing(item)} />
              <IconButton icon={Trash2} label={`Удалить шаблон «${item.name}»`} onClick={() => setDeleting(item)} />
            </div>)}
          </div>}
        </>}
      </div>
    </details>
    {editing && <ActionDialog title={editing.id == null ? 'Создать шаблон' : 'Редактировать шаблон'} onClose={() => setEditing(null)}
      action={async (form) => {
        const name = form.get('name').trim()
        const text = form.get('text').trim()
        if (!name || promptLength(name) > 128) throw new Error('Введите название от 1 до 128 символов.')
        if (!text || promptLength(text) > promptLimit) throw new Error('Введите инструкцию от 1 до 16 000 символов.')
        saved(await promptTemplates.save({ name, text }, editing.id))
      }}>
      <Field label="Название"><input name="name" defaultValue={editing.name ?? ''} required /></Field>
      <Field label="Текст шаблона"><textarea name="text" rows={7} defaultValue={editing.text ?? ''} required /></Field>
    </ActionDialog>}
    {deleting && <ActionDialog title="Удалить шаблон?" destructive submitLabel="Удалить" onClose={() => setDeleting(null)}
      action={async () => {
        try { await promptTemplates.remove(deleting.id) } catch (failure) { if (failure.status !== 404) throw failure }
        removed(deleting.id)
      }}>
      <p>Шаблон «{deleting.name}» будет удалён из профиля и перестанет применяться в чатах.</p>
    </ActionDialog>}
  </>
}
