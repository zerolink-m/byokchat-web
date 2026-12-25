import { useEffect, useState } from 'react'
import { LoaderCircle, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { sameId, wireId } from '../../api/client'
import { admin, users } from '../../api/resources'
import { ErrorNotice, Field, Loading, PreferenceSwitch } from '../../components/Controls'
import { changedNumbers, generationFields, NumberFields } from './GenerationFields'
import { modelIds } from './modelPreferences'
import { providerName } from './ProvidersPage'
import { SettingsHeader } from './SettingsUI'

const analysisFields = [
  ['analysis_output_tokens', 'Резерв токенов ответа', 1, 10000000],
  ['analysis_interval_seconds', 'Интервал обработки, сек.', 1, 4294967295],
  ['analysis_batch_size', 'Чатов за один проход', 1, 4294967295],
  ['analysis_max_attempts', 'Максимум попыток', 1, 4294967295],
  ['analysis_lease_seconds', 'Время резервирования задачи, сек.', 1, 4294967295],
]
const thresholds = [
  ['adult_content', 'Эротическое содержание, %', 0, 100, 'any'],
  ['explicit_sexual_content', 'Откровенно сексуальное содержание, %', 0, 100, 'any'],
]

const configurationErrors = {
  CHAT_PROVIDER_NOT_FOUND: 'Выберите провайдера, принадлежащего администратору.',
  MODEL_UNAVAILABLE: 'Выберите доступную модель у этого провайдера.',
  OUTPUT_LIMIT_EXCEEDED: 'Уменьшите резерв токенов: он превышает возможности модели.',
}

function AnalysisFields({ settings, providers, adminIds, enabled, setEnabled, providerId, setProviderId, model, setModel }) {
  const availableProviders = providers.filter((provider) => adminIds.has(String(provider.user_id)))
  const selected = availableProviders.find((provider) => sameId(provider.id, providerId))
  const models = modelIds(selected)
  const requiresConsent = enabled && (!settings.analysis_enabled || providerId !== String(settings.analysis_provider_id ?? '') || model !== (settings.analysis_model ?? ''))

  return <>
    <div className="notice" role="note"><TriangleAlert size={18} aria-hidden="true" /><span>Фоновый анализ отправляет тексты активной ветки всех чатов, в том числе старых, выбранному провайдеру. Запросы расходуют токены и могут быть платными. Перед включением предупредите пользователей о передаче переписки и проверьте тариф.</span></div>
    {settings.configuration_error && <ErrorNotice error={configurationErrors[settings.configuration_error] ?? 'Проверьте конфигурацию анализа.'} />}
    <PreferenceSwitch label="Фоновый ИИ-анализ" checked={enabled} onChange={setEnabled} />
    <div className="settings-field-grid">
      <Field label="Провайдер анализа" hint="В списке только провайдеры администраторов.">
        <select value={providerId} required={enabled} onChange={(event) => { setProviderId(event.target.value); setModel('') }}>
          <option value="">Не выбран</option>
          {!selected && providerId && <option value={providerId} disabled>Провайдер #{providerId} недоступен</option>}
          {availableProviders.map((provider) => <option value={provider.id} key={provider.id}>{providerName(provider)} · #{provider.id}</option>)}
        </select>
      </Field>
      <Field label="Модель анализа">
        <select value={model} required={enabled} onChange={(event) => setModel(event.target.value)}>
          <option value="">Не выбрана</option>
          {model && !models.includes(model) && <option value={model} disabled>{model} (недоступна)</option>}
          {models.map((id) => <option value={id} key={id}>{id}</option>)}
        </select>
      </Field>
      <NumberFields fields={analysisFields.slice(0, 1)} values={settings} required />
    </div>
    <details className="advanced">
      <summary>Расписание и повторные попытки</summary>
      <div className="form-stack"><div className="settings-field-grid"><NumberFields fields={analysisFields.slice(1)} values={settings} required /></div></div>
    </details>
    <details className="advanced">
      <summary>Пороги отметки NSFW</summary>
      <div className="form-stack"><p>Сервер ставит отметку, когда хотя бы одна оценка достигает своего порога. Отметка не меняет режим генерации чата.</p>
        <div className="settings-field-grid"><NumberFields fields={thresholds} values={settings.real_nsfw_rules} required /></div>
      </div>
    </details>
    {requiresConsent && <label className="check-field" key={`${providerId}/${model}`}>
      <input type="checkbox" required name="analysis_consent" /> Подтверждаю отправку переписки выбранному провайдеру и возможные расходы.
    </label>}
  </>
}

function SettingsForm({ section, settings, providers, adminIds, onSaved }) {
  const isAnalysis = section === 'analysis'
  const [enabled, setEnabled] = useState(settings.analysis_enabled ?? false)
  const [providerId, setProviderId] = useState(String(settings.analysis_provider_id ?? ''))
  const [model, setModel] = useState(settings.analysis_model ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError(null)
    try {
      const patch = changedNumbers(form, isAnalysis ? analysisFields : generationFields, settings)
      if (isAnalysis) {
        if (enabled !== settings.analysis_enabled) patch.analysis_enabled = enabled
        if (providerId !== String(settings.analysis_provider_id ?? '')) patch.analysis_provider_id = providerId ? wireId(providerId) : null
        if (model !== (settings.analysis_model ?? '')) patch.analysis_model = model || null
        const rules = changedNumbers(form, thresholds, settings.real_nsfw_rules)
        if (Object.keys(rules).length) patch.real_nsfw_rules = rules
      }
      if (!Object.keys(patch).length) return
      setBusy(true)
      onSaved(await admin[section].save(patch))
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <form className="form-stack settings-form-panel" onSubmit={submit} onInvalidCapture={(event) => {
    const details = event.target.closest('details')
    if (details) details.open = true
  }}>
    <fieldset disabled={busy}>
      {isAnalysis ? <AnalysisFields {...{ settings, providers, adminIds, enabled, setEnabled, providerId, setProviderId, model, setModel }} /> : <>
        <p>Порядок применения: запрос чата → настройки бота → настройки модели → общие значения → каталог провайдера → встроенные значения. Очистите поле, чтобы снять общее переопределение.</p>
        <div className="settings-field-grid"><NumberFields fields={generationFields} values={settings} /></div>
      </>}
    </fieldset>
    <ErrorNotice error={error} />
    <div><button className="button primary" disabled={busy}>{busy && <LoaderCircle size={16} className="spin" />}Сохранить</button></div>
  </form>
}

function SettingsSection({ section, providers }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [requestNumber, setRequestNumber] = useState(0)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([admin[section].get(controller.signal), section === 'analysis' ? users.list() : []]).then(([settings, accounts]) => {
      if (!controller.signal.aborted) setResult({ settings, adminIds: new Set(accounts.filter(({ role }) => role === 'admin').map(({ id }) => String(id))) })
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure) })
    return () => controller.abort()
  }, [section, requestNumber])

  if (error) return <div className="form-stack"><ErrorNotice error={error} /><div><button type="button" className="button secondary" onClick={() => {
    setError(null)
    setRequestNumber((count) => count + 1)
  }}>Повторить загрузку</button></div></div>
  if (!result) return <Loading>Загружаем настройки…</Loading>
  return <div className="form-stack">
    {revision > 0 && <p className="notice success" role="status">Настройки сохранены.</p>}
    <SettingsForm key={revision} section={section} settings={result.settings} adminIds={result.adminIds} providers={providers} onSaved={(settings) => {
      setResult({ ...result, settings })
      setRevision((value) => value + 1)
    }} />
  </div>
}

export default function AdminSettingsPage({ providers }) {
  const [section, setSection] = useState('generation')
  return <>
    <SettingsHeader icon={SlidersHorizontal} title="Настройки сервиса" description="Общие параметры генерации и фонового анализа чатов." />
    <div className="segmented admin-sections" role="group" aria-label="Раздел настроек сервиса">
      <button type="button" aria-pressed={section === 'generation'} onClick={() => setSection('generation')}>Генерация</button>
      <button type="button" aria-pressed={section === 'analysis'} onClick={() => setSection('analysis')}>ИИ-анализ</button>
    </div>
    <SettingsSection key={section} section={section} providers={providers} />
  </>
}
