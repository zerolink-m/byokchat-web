import { cloneElement, useId, useLayoutEffect, useRef } from 'react'
import { CircleAlert, LoaderCircle, X } from 'lucide-react'

export function IconButton({ icon: Icon, label, className = '', ...props }) {
  return <button type="button" aria-label={label} title={label} className={`icon-button ${className}`} {...props}>
    <Icon size={18} aria-hidden="true" />
  </button>
}

export function ErrorNotice({ error }) {
  if (!error) return null
  return <div className="notice error" role="alert"><CircleAlert size={17} /><span>{error.message ?? error}</span></div>
}

export function Loading({ children = 'Загрузка…' }) {
  return <div className="loading" role="status"><LoaderCircle size={19} className="spin" />{children}</div>
}

export function Modal({ title, onClose, children, busy = false, className }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  return <dialog ref={ref} className={className} aria-label={title} onCancel={(event) => {
    event.preventDefault()
    if (!busy) onClose()
  }}>
    <div className="dialog-header">
      <h2>{title}</h2>
      <IconButton icon={X} label="Закрыть" onClick={onClose} disabled={busy} />
    </div>
    {children}
  </dialog>
}

export function Field({ label, hint, adornment, children }) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const control = cloneElement(children, { id, 'aria-describedby': hintId })
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {adornment ? <div className="password-input">{control}{adornment}</div> : control}
    {hint && <small id={hintId}>{hint}</small>}
  </div>
}

export function PreferenceSwitch({ label, hint, checked, disabled, onChange }) {
  const hintId = useId()
  return <label className="preference-switch">
    <span className="preference-copy">
      <strong>{label}</strong>
      {hint && <small id={hintId}>{hint}</small>}
    </span>
    <span className="preference-control">
      <input type="checkbox" role="switch" aria-label={label} aria-describedby={hint ? hintId : undefined}
        checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="preference-track" aria-hidden="true" />
    </span>
  </label>
}
