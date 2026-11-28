import { useState } from 'react'
import { Asterisk, Eye, EyeOff, KeyRound, LoaderCircle } from 'lucide-react'
import Brand from '../../components/Brand'
import { ErrorNotice, Field, IconButton } from '../../components/Controls'

export default function AuthPage({ signIn, initialError }) {
  const [registering, setRegistering] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [dismissedInitialError, setDismissedInitialError] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setDismissedInitialError(true)
    setError(null)
    try {
      await signIn({ email: email.trim(), password }, registering)
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <main className="auth-layout">
    <section className="auth-intro">
      <Brand />
      <div className="intro-content">
        <div className="orb-art" aria-hidden="true">
          <div className="orb-ring ring-outer" />
          <div className="orb-ring ring-mid" />
          <div className="orb-ring ring-inner" />
          <div className="orb-center"><Asterisk strokeWidth={1.1} /></div>
          <div className="orb-dot dot-one" />
          <div className="orb-dot dot-two" />
          <div className="orb-dot dot-three" />
        </div>
        <div className="intro-copy">
          <h1>Ваши модели.<br /><em>Ваше пространство.</em></h1>
          <p>Подключайте провайдеров со своими API-ключами, создавайте ботов и общайтесь с ИИ в одном месте.</p>
        </div>
      </div>
      <div className="intro-footer"><KeyRound size={15} /><span>Bring your own key</span></div>
    </section>
    <section className="auth-main" aria-labelledby="auth-title">
      <div className="mobile-brand"><Brand /></div>
      <div className="auth-panel">
        <div className="auth-tabs" aria-label="Доступ к аккаунту">
          <button type="button" aria-pressed={!registering} disabled={busy} onClick={() => { setRegistering(false); setError(null); setDismissedInitialError(true) }}>Вход</button>
          <button type="button" aria-pressed={registering} disabled={busy} onClick={() => { setRegistering(true); setError(null); setDismissedInitialError(true) }}>Регистрация</button>
        </div>
        <h2 id="auth-title">{registering ? 'Создайте аккаунт' : 'Добро пожаловать'}</h2>
        <p className="auth-description">{registering ? 'Начните с адреса почты и пароля.' : 'Войдите, чтобы открыть свои чаты.'}</p>
        <form className="form-stack" onSubmit={submit}>
          <Field label="Электронная почта">
            <input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="mail@example.com" />
          </Field>
          <Field label="Пароль" hint={registering ? 'Минимум 8 символов' : null}
            adornment={<IconButton icon={visible ? EyeOff : Eye} label={visible ? 'Скрыть пароль' : 'Показать пароль'} onClick={() => setVisible(!visible)} />}>
            <input autoComplete={registering ? 'new-password' : 'current-password'} type={visible ? 'text' : 'password'} required minLength={registering ? 8 : 1} maxLength={1024} value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <ErrorNotice error={error ?? (dismissedInitialError ? null : initialError)} />
          <button className="button primary auth-submit" disabled={busy}>
            {busy && <LoaderCircle size={16} className="spin" />}
            {registering ? 'Создать аккаунт' : 'Войти'}
          </button>
        </form>
      </div>
    </section>
  </main>
}
