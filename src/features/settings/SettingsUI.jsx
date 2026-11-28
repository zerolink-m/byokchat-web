import { useState } from 'react'
import { LoaderCircle, Plus } from 'lucide-react'
import { ErrorNotice, Modal } from '../../components/Controls'

export function SettingsHeader({ icon: Icon, title, description, action, onAction, actionDisabled }) {
  return <header className="settings-heading">
    <div>
      <span className="section-emblem"><Icon size={23} /></span>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
    {action && <button type="button" className="button primary" onClick={onAction} disabled={actionDisabled}><Plus size={18} />{action}</button>}
  </header>
}

export function EmptySettings({ icon: Icon, title, children, action, onAction }) {
  return <div className="settings-empty"><Icon size={28} /><h2>{title}</h2><p>{children}</p>
    {action && <button type="button" className="button secondary" onClick={onAction}><Plus size={17} />{action}</button>}
  </div>
}

export function ActionDialog({ title, onClose, action, submitLabel = 'Сохранить', destructive = false, children }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await action(new FormData(event.currentTarget))
      onClose()
    } catch (failure) {
      setError(failure)
      setBusy(false)
    }
  }

  return <Modal title={title} busy={busy} onClose={onClose}>
    <form onSubmit={submit} className="form-stack dialog-form">
      <fieldset disabled={busy}>{children}</fieldset>
      <ErrorNotice error={error} />
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={onClose} disabled={busy}>Отмена</button>
        <button className={`button ${destructive ? 'danger' : 'primary'}`} disabled={busy}>
          {busy && <LoaderCircle size={16} className="spin" />}{submitLabel}
        </button>
      </div>
    </form>
  </Modal>
}
