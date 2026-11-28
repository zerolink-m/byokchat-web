import { useEffect, useState } from 'react'
import { hasSession, sameId, setSession } from '../api/client'
import { auth } from '../api/resources'
import Brand from '../components/Brand'
import { ErrorNotice, Loading } from '../components/Controls'
import AuthPage from '../features/auth/AuthPage'
import { useTheme } from '../features/settings/appearance'
import Workspace from './Workspace'

export default function App({ initialTheme }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(hasSession)
  const [error, setError] = useState(null)
  const [theme, selectTheme] = useTheme(initialTheme)

  function clear(message) {
    setSession(null)
    setUser(null)
    setError(message ?? null)
    setLoading(false)
  }

  useEffect(() => {
    let active = true
    const expired = (event) => clear(event.detail || 'Сессия завершилась. Войдите снова.')
    window.addEventListener('byokchat:expired', expired)
    if (hasSession()) {
      auth.profile().then((profile) => {
        if (active) setUser(profile)
      }).catch((failure) => {
        if (active && hasSession()) setError(failure)
      }).finally(() => {
        if (active) setLoading(false)
      })
    }
    return () => {
      active = false
      window.removeEventListener('byokchat:expired', expired)
    }
  }, [])

  async function signIn(credentials, register) {
    const tokens = await (register ? auth.register(credentials) : auth.login(credentials))
    setSession(tokens)
    setUser(await auth.profile())
    setError(null)
  }

  if (loading) return <main className="center-screen"><Brand /><Loading>Открываем рабочее пространство…</Loading></main>
  if (user) return <Workspace user={user} theme={theme} onThemeChange={selectTheme} onSignOut={() => clear()}
    onUserUpdated={(updated) => setUser((current) => sameId(current?.id, updated.id) ? updated : current)} />
  if (hasSession() && error) return <main className="center-screen">
    <Brand />
    <ErrorNotice error={error} />
    <button type="button" className="button primary" onClick={() => window.location.reload()}>Повторить</button>
    <button type="button" className="button" onClick={() => clear()}>Войти снова</button>
  </main>
  return <AuthPage signIn={signIn} initialError={error} />
}
