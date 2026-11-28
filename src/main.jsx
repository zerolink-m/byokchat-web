import { createRoot } from 'react-dom/client'
import App from './app/App'
import './styles/base.css'
import './styles/layout.css'
import './styles/chat.css'
import './styles/settings.css'

createRoot(document.getElementById('root')).render(<App />)
