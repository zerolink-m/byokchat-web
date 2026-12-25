import { createRoot } from 'react-dom/client'
import App from './app/App'
import IPhoneInstallGuide from './components/IPhoneInstallGuide'
import { applyTheme, readTheme } from './features/settings/appearance'
import './styles/themes.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/chat.css'
import './styles/settings.css'

const initialTheme = readTheme()
applyTheme(initialTheme)
createRoot(document.getElementById('root')).render(<>
  <App initialTheme={initialTheme} />
  <IPhoneInstallGuide />
</>)
