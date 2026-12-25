import { useState } from 'react'
import { ArrowDown, Equal, Share, SquarePlus } from 'lucide-react'
import { Modal } from './Controls'
import '../styles/iphone-install.css'

const preferenceKey = 'byokchat.iphone-install-guide.dismissed.v1'

function shouldShowGuide() {
  if (!/\biPhone\b/i.test(navigator.userAgent) || /\biPad\b/i.test(navigator.userAgent)) return false
  if (navigator.standalone || window.matchMedia('(display-mode: standalone)').matches) return false
  try { return localStorage.getItem(preferenceKey) !== 'true' } catch { return true }
}

const steps = [
  { title: 'Откройте меню', detail: 'Нажмите кнопку с двумя полосками или «…» в нижней панели Safari.', icon: Equal, scene: 'toolbar' },
  { title: 'Нажмите «Поделиться»', detail: 'Найдите значок со стрелкой вверх.', icon: Share },
  { title: 'Прокрутите список вниз', detail: 'В меню «Поделиться» смахните список вверх.', icon: ArrowDown },
  { title: 'Добавьте на экран «Домой»', detail: 'Выберите «На экран “Домой”», затем нажмите «Добавить».', icon: SquarePlus },
]

function StepDrawing({ icon: Icon, scene }) {
  return <svg className="iphone-install-drawing" viewBox="0 0 142 52" fill="none" aria-hidden="true">
    {scene === 'toolbar' ? <>
      <rect x="5" y="8" width="132" height="36" rx="17" className="iphone-install-outline" />
      <path d="m22 21-5 5 5 5m-5-5h12" className="iphone-install-line" />
      <rect x="36" y="22" width="55" height="8" rx="4" className="iphone-install-fill" />
    </> : <>
      <path d="M5 43V18a9 9 0 0 1 9-9h114a9 9 0 0 1 9 9v25M60 15h22" className="iphone-install-outline" />
      <path d="M17 25h63M17 32h47M17 39h54" className="iphone-install-line" />
    </>}
    <rect x="100" y="14" width="30" height="28" rx="8" className="iphone-install-highlight" />
    <Icon x={105} y={18} width={20} height={20} />
  </svg>
}

export default function IPhoneInstallGuide() {
  const [open, setOpen] = useState(shouldShowGuide)
  const [dismissed, setDismissed] = useState(false)
  if (!open) return null

  function close() {
    if (dismissed) {
      try { localStorage.setItem(preferenceKey, 'true') } catch { /* The guide can still close for this visit. */ }
    }
    setOpen(false)
  }

  return <Modal title="Добавьте чат на экран «Домой»" className="iphone-install-guide" onClose={close}>
    <div className="dialog-form form-stack">
      <p>Сейчас чат открыт в браузере. Чтобы запускать его с домашнего экрана как приложение, откройте эту страницу в Safari и выполните четыре шага.</p>
      <ol className="iphone-install-steps">
        {steps.map(({ title, detail, icon, scene }, index) => <li key={title}>
          <StepDrawing icon={icon} scene={scene} />
          <div className="iphone-install-caption"><span aria-hidden="true">{index + 1}</span><div><strong>{title}</strong><p>{detail}</p></div></div>
        </li>)}
      </ol>
      <p className="iphone-install-note">Если значок «Поделиться» уже есть на панели Safari, начните с шага 2. Если появится переключатель «Открыть как веб‑приложение», оставьте его включённым.</p>
    </div>
    <div className="iphone-install-actions">
      <label className="check-field"><input type="checkbox" checked={dismissed} onChange={(event) => setDismissed(event.target.checked)} />Больше не показывать</label>
      <button type="button" className="button primary" onClick={close}>Хорошо</button>
    </div>
  </Modal>
}
