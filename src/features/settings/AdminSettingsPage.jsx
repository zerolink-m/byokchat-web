import { useEffect, useState } from 'react'
import { LoaderCircle, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { sameId, wireId } from '../../api/client'
import { admin, users } from '../../api/resources'
import { ErrorNotice, Field, Loading, PreferenceSwitch } from '../../components/Controls'
import { changedNumbers, generationFields, NumberFields } from './GenerationFields'
import { modelIds } from './modelPreferences'
import { providerName } from './ProvidersPage'
import { ActionDialog, SettingsHeader } from './SettingsUI'

const analysisFields = [
  ['analysis_output_tokens', 'Резерв токенов ответа', 1, 10000000],
  ['analysis_interval_seconds', 'Интервал обработки, сек.', 1, 4294967295],
  ['analysis_batch_size', 'Чатов за один проход', 1, 4294967295],
  ['analysis_max_attempts', 'Максимум попыток', 1, 4294967295],
  ['analysis_lease_seconds', 'Время резервирования задачи, сек.', 1, 4294967295],
]
const explanationFields = [
  ['analysis_explanation_output_tokens', 'Резерв токенов для объяснений', 1, 10000000],
  ['analysis_description_max_chars', 'Максимум символов в описании', 1, 4294967295],
  ['analysis_max_citations', 'Максимум цитат на объяснение', 1, 4294967295],
  ['analysis_quote_max_chars', 'Максимум символов в цитате', 1, 4294967295],
]
const explanationLanguagePattern = '[a-z]{2,3}(-[A-Za-z0-9]{2,8})*'
const analysisNumberFields = [...analysisFields, ...explanationFields]
const thresholds = [
  ['adult_content', 'Эротическое содержание, %', 0, 100, 'any'],
  ['explicit_sexual_content', 'Откровенно сексуальное содержание, %', 0, 100, 'any'],
]

const configurationErrors = {
  CHAT_PROVIDER_NOT_FOUND: 'Выберите провайдера, принадлежащего администратору.',
  MODEL_UNAVAILABLE: 'Выберите доступную модель у этого провайдера.',
  OUTPUT_LIMIT_EXCEEDED: 'Проверьте резервы токенов для анализа и, если они включены, для объяснений: резерв должен быть меньше окна контекста и не больше предела ответа модели.',
}
const configurationErrorCodes = {
  423: 'CHAT_PROVIDER_NOT_FOUND',
  392: 'MODEL_UNAVAILABLE',
  394: 'OUTPUT_LIMIT_EXCEEDED',
}

function ExplanationFields({ settings, enabled, onChange, analysisEnabled }) {
  return <section className="form-stack" aria-labelledby="analysis-explanations-heading">
    <h3 id="analysis-explanations-heading">Объяснения оценок</h3>
    <PreferenceSwitch label="Генерировать объяснения с цитатами" checked={enabled} onChange={onChange}
      hint={analysisEnabled ? 'Используются провайдер и модель числового анализа.' : 'Настройку можно сохранить, но для генерации объяснений должен быть включён ИИ-анализ.'} />
    <div className="notice" role="note"><TriangleAlert size={18} aria-hidden="true" /><span>При включении или изменении настроек объяснений сервер может повторно отправить провайдеру тексты активных веток, в том числе старых чатов. Запросы расходуют токены и могут быть платными.</span></div>
    <p>Когда включены оба переключателя, сервер автоматически готовит недостающие объяснения к актуальным оценкам и обновляет устаревшие. Изменение настроек объяснений не пересчитывает оценки и не меняет отметку NSFW.</p>
    <p>Не обязательно запускать объяснения вручную. Администратор может принудительно поставить задачу в очередь из окна «ИИ-анализ чата». Для этого нужен актуальный числовой результат.</p>
    <details className="advanced">
      <summary>Параметры объяснений</summary>
      <div className="form-stack"><div className="settings-field-grid">
        <NumberFields fields={explanationFields} values={settings} required />
        <Field label="Язык объяснений" hint="Код до 16 символов, например ru, en или pt-BR. Цитаты остаются на языке переписки.">
          <input type="text" name="analysis_explanation_language" defaultValue={settings.analysis_explanation_language}
            required maxLength={16} pattern={explanationLanguagePattern} title="Например: ru, en или pt-BR" autoCapitalize="none" spellCheck={false} />
        </Field>
      </div></div>
    </details>
  </section>
}

function AnalysisFields({ settings, providers, adminIds, enabled, setEnabled, providerId, setProviderId, model, setModel, explanationsEnabled, setExplanationsEnabled }) {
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
    {typeof settings.analysis_explanations_enabled === 'boolean' && <ExplanationFields settings={settings}
      enabled={explanationsEnabled} onChange={setExplanationsEnabled} analysisEnabled={enabled} />}
  </>
}

function SettingsForm({ section, settings, providers, adminIds, onSaved }) {
  const isAnalysis = section === 'analysis'
  const [enabled, setEnabled] = useState(settings.analysis_enabled ?? false)
  const [explanationsEnabled, setExplanationsEnabled] = useState(settings.analysis_explanations_enabled ?? false)
  const [providerId, setProviderId] = useState(String(settings.analysis_provider_id ?? ''))
  const [model, setModel] = useState(settings.analysis_model ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [pendingPatch, setPendingPatch] = useState(null)

  async function save(patch) {
    try {
      onSaved(await admin[section].save(patch))
    } catch (failure) {
      const message = isAnalysis && configurationErrors[configurationErrorCodes[failure.code]]
      throw message ? new Error(message) : failure
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setError(null)
    try {
      const patch = changedNumbers(form, isAnalysis ? analysisNumberFields : generationFields, settings)
      if (isAnalysis) {
        if (enabled !== settings.analysis_enabled) patch.analysis_enabled = enabled
        if (typeof settings.analysis_explanations_enabled === 'boolean' && explanationsEnabled !== settings.analysis_explanations_enabled) {
          patch.analysis_explanations_enabled = explanationsEnabled
        }
        const language = form.get('analysis_explanation_language')
        if (language !== null && language !== settings.analysis_explanation_language) patch.analysis_explanation_language = language
        if (providerId !== String(settings.analysis_provider_id ?? '')) patch.analysis_provider_id = providerId ? wireId(providerId) : null
        if (model !== (settings.analysis_model ?? '')) patch.analysis_model = model || null
        const rules = changedNumbers(form, thresholds, settings.real_nsfw_rules)
        if (Object.keys(rules).length) patch.real_nsfw_rules = rules
      }
      if (!Object.keys(patch).length) return
      const reschedulesExplanations = isAnalysis && enabled && explanationsEnabled && (
        Object.hasOwn(patch, 'analysis_enabled') || Object.hasOwn(patch, 'analysis_explanations_enabled') ||
        Object.hasOwn(patch, 'analysis_explanation_language') || explanationFields.some(([key]) => Object.hasOwn(patch, key)) ||
        Object.hasOwn(patch, 'analysis_provider_id') || Object.hasOwn(patch, 'analysis_model')
      )
      if (reschedulesExplanations) {
        setPendingPatch(patch)
        return
      }
      setBusy(true)
      await save(patch)
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <><form className="form-stack settings-form-panel" onSubmit={submit} onInvalidCapture={(event) => {
    const details = event.target.closest('details')
    if (details) details.open = true
  }}>
    <fieldset disabled={busy}>
      {isAnalysis ? <AnalysisFields {...{ settings, providers, adminIds, enabled, setEnabled, providerId, setProviderId, model, setModel, explanationsEnabled, setExplanationsEnabled }} /> : <>
        <p>Порядок применения: запрос чата → настройки бота → настройки модели → общие значения → каталог провайдера → встроенные значения. Очистите поле, чтобы снять общее переопределение.</p>
        <div className="settings-field-grid"><NumberFields fields={generationFields} values={settings} /></div>
      </>}
    </fieldset>
    <ErrorNotice error={error} />
    <div><button className="button primary" disabled={busy}>{busy && <LoaderCircle size={16} className="spin" />}Сохранить</button></div>
  </form>
    {pendingPatch && <ActionDialog title="Подтвердите изменения объяснений" submitLabel="Подтвердить и сохранить"
      onClose={() => setPendingPatch(null)} action={() => save(pendingPatch)}>
      <p>После сохранения сервер сможет заново отправить провайдеру тексты активных веток, включая старые переписки, чтобы подготовить недостающие или обновить устаревшие объяснения.</p>
      <p>На один чат может потребоваться несколько платных запросов. Перед подтверждением проверьте тариф провайдера и убедитесь, что пользователи предупреждены о передаче переписки.</p>
    </ActionDialog>}
  </>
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
