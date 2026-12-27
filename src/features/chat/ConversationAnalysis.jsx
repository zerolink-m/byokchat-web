import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { conversations } from '../../api/resources'
import { errorDescription } from '../../api/errors'
import { ErrorNotice, Loading, Modal } from '../../components/Controls'
import ConversationAnalysisResults from './ConversationAnalysisResults'

const analysisLabels = {
  pending: 'Ожидает обработки', processing: 'Анализ выполняется', completed: 'Анализ завершён',
  failed: 'Анализ не удался', paused: 'Анализ приостановлен',
}
const explanationLabels = {
  disabled: 'Объяснения отключены', not_requested: 'Задание на объяснения ещё не создано',
  pending: 'Объяснения ожидают обработки', processing: 'Готовятся объяснения',
  completed: 'Объяснения готовы', partial: 'Объяснения готовы частично',
  failed: 'Не удалось подготовить объяснения', stale: 'Нет актуальных объяснений',
}
const pollInterval = 5000
const maxPolls = 12
const inProgress = (status) => status === 'pending' || status === 'processing'
const analysisStatus = (chat) => chat?.analysis_status
const explanationStatus = (response) => response?.detail?.status
const readAnalysis = (id, signal) => conversations.readAnalysis(id, signal)
const readyForDetails = (status) => status === 'completed' || status === 'partial'
const hasCurrentNumbers = (chat) => Boolean(chat?.analysis_analyzed && chat.analysis_is_current && chat.analysis_result)
const sameRevision = (chat, detail) => chat?.analysis_source_revision != null && detail?.source_revision != null
  && String(chat.analysis_source_revision) === String(detail.source_revision)

// A revision can be rerun. The detail endpoint does not expose a run ID, so compare
// the published numerical snapshot too, not just the transcript revision.
function numericSnapshot(chat) {
  if (!hasCurrentNumbers(chat) || chat.analysis_result.schema_version !== 2) return null
  return JSON.stringify([chat.analysis_source_revision, chat.analysis_analyzed_revision, chat.analysis_config_version,
    chat.analysis_completed_at, chat.analysis_last_message_id, chat.real_nsfw, chat.analysis_result])
}

async function readExplanations(id, signal, snapshot) {
  const detail = await conversations.explanations(id, signal)
  if (!snapshot || signal.aborted || detail?.schema_version !== 1 || !(detail.is_current || detail.nsfw_decision)) return { detail }
  // Bracket the detail read with numerical snapshots so a new publication on the
  // same transcript cannot be paired with the previously read scores.
  const latest = await readAnalysis(id, signal)
  const changedNumbers = numericSnapshot(latest) !== snapshot
  return { detail, changedNumbers, verified: !changedNumbers && sameRevision(latest, detail),
    textAvailable: latest?.analysis_explanations_available === true }
}

const initialRead = { value: null, error: null, exhausted: false, loading: true }

function useStatusRead({ id, read, getStatus, snapshot = null, revision, suspended }) {
  const [state, setState] = useState(initialRead)
  useEffect(() => {
    if (suspended) return
    const controller = new AbortController()
    let timer
    const update = (next) => setState({ ...next, snapshot, revision })
    async function poll(remaining) {
      try {
        const value = await read(id, controller.signal, snapshot)
        if (controller.signal.aborted) return
        const active = inProgress(getStatus(value))
        update({ value, error: null, loading: false, exhausted: active && remaining === 0 })
        if (active && remaining > 0) timer = setTimeout(() => poll(remaining - 1), pollInterval)
      } catch (error) {
        if (!controller.signal.aborted) update({ value: null, error, loading: false, exhausted: false })
      }
    }
    poll(maxPolls)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [getStatus, id, read, revision, snapshot, suspended])
  return suspended || state.snapshot !== snapshot || state.revision !== revision ? initialRead : state
}

function actionError(failure, kind) {
  switch (String(failure?.code)) {
    case '248': return kind === 'analysis' ? 'Анализ уже выполняется.' : 'Объяснения уже ожидают обработки или готовятся.'
    case '155': return kind === 'analysis' ? 'Анализ отключён администратором.' : 'Анализ или объяснения отключены администратором.'
    case '234':
      if (kind === 'explanations') return 'Для объяснений нужен актуальный числовой результат. Сначала запустите числовой анализ.'
      break
  }
  return errorDescription(failure?.code) ?? failure
}

function RefreshStatus({ onClick, disabled, children }) {
  return <div><button type="button" className="button secondary" onClick={onClick} disabled={disabled}>
    <RefreshCw size={17} aria-hidden="true" />{children}
  </button></div>
}

function AnalysisAction({ label, warning, onRun }) {
  const [confirmed, setConfirmed] = useState(false)
  return <form className="form-stack analysis-actions" onSubmit={(event) => {
    event.preventDefault()
    if (!confirmed) return
    setConfirmed(false)
    onRun()
  }}>
    <label className="check-field"><input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />{warning}</label>
    <div><button type="submit" className="button primary" disabled={!confirmed}>{label}</button></div>
  </form>
}

export default function ConversationAnalysis(props) {
  return <ConversationAnalysisDialog key={props.id} {...props} />
}

function ConversationAnalysisDialog({ id, onClose, canRunAnalysis, onCitation }) {
  const [analysisRevision, setAnalysisRevision] = useState(0)
  const [explanationRevision, setExplanationRevision] = useState(0)
  const [posting, setPosting] = useState(null)
  const [accepted, setAccepted] = useState(null)
  const [triggerError, setTriggerError] = useState(null)
  const action = useRef(null)
  useEffect(() => () => action.current?.abort(), [])

  const numerical = useStatusRead({ id, read: readAnalysis, getStatus: analysisStatus,
    revision: analysisRevision, suspended: posting === 'analysis' })
  const chat = numerical.value
  const status = analysisStatus(chat)
  const snapshot = numericSnapshot(chat)
  const details = useStatusRead({ id, read: readExplanations, getStatus: explanationStatus, snapshot,
    revision: explanationRevision, suspended: posting !== null })
  const detail = details.value?.detail
  const expStatus = explanationStatus(details.value)
  const changedNumbers = details.value?.changedNumbers
  const usableNumbers = snapshot !== null && !changedNumbers
  const verified = usableNumbers && details.value?.verified
  const currentExplanations = verified && details.value.textAvailable && detail.is_current && readyForDetails(expStatus) ? detail : null
  const canAnalyze = canRunAnalysis && !posting && !numerical.error && typeof status === 'string'
    && status !== 'processing' && !(accepted === 'analysis' && status === 'pending')
  const canExplain = canRunAnalysis && !posting && usableNumbers && sameRevision(chat, detail) && detail?.schema_version === 1
    && ['not_requested', 'completed', 'partial', 'failed', 'stale'].includes(expStatus)

  useEffect(() => {
    const acceptedStatus = accepted === 'analysis' ? status : expStatus
    if (accepted && acceptedStatus && !inProgress(acceptedStatus)) setAccepted(null)
  }, [accepted, status, expStatus])

  function refreshAnalysis() {
    setAnalysisRevision((value) => value + 1)
  }

  function refreshExplanations() {
    setExplanationRevision((value) => value + 1)
  }

  async function enqueue(kind) {
    if (!canRunAnalysis || action.current || !(kind === 'analysis' ? canAnalyze : canExplain)) return
    const controller = new AbortController()
    action.current = controller
    setPosting(kind)
    setAccepted(null)
    setTriggerError(null)
    try {
      if (kind === 'analysis') await conversations.analyze(id, controller.signal)
      else await conversations.explain(id, controller.signal)
      if (!controller.signal.aborted) setAccepted(kind)
    } catch (failure) {
      if (!controller.signal.aborted) {
        setTriggerError({ kind, error: actionError(failure, kind) })
        if (kind === 'explanations' && String(failure?.code) === '234') refreshAnalysis()
      }
    } finally {
      if (!controller.signal.aborted) {
        action.current = null
        if (kind === 'analysis') refreshAnalysis()
        refreshExplanations()
        setPosting(null)
      }
    }
  }

  return <Modal title="ИИ-анализ чата" onClose={onClose}>
    <div className="form-stack dialog-form">
      <section className="form-stack" aria-label="Числовой анализ">
        <h3>Числовой анализ</h3>
        <ErrorNotice error={numerical.error} />
        <ErrorNotice error={triggerError?.kind === 'analysis' ? triggerError.error : null} />
        {posting === 'analysis' ? <Loading>Ставим числовой анализ в очередь…</Loading>
          : numerical.loading && <Loading>Проверяем состояние числового анализа…</Loading>}
        {chat && (typeof status === 'string'
          ? <div className="notice" role="status">{analysisLabels[status] ?? 'Неизвестный статус анализа'}</div>
          : <p>Текущая версия сервера не сообщает состояние анализа.</p>)}
        {accepted === 'analysis' && <p role="status">Запрос на числовой анализ принят.</p>}
        {numerical.exhausted && <p>Автообновление остановлено. Проверьте статус анализа вручную.</p>}
        {(status === 'failed' || status === 'paused') && chat.analysis_error && <ErrorNotice
          error={errorDescription(chat.analysis_error) ?? `Ошибка анализа: ${chat.analysis_error}`} />}
        {chat && !usableNumbers && <p>{changedNumbers
          ? 'Числовой результат изменился. Обновите статус анализа.'
          : hasCurrentNumbers(chat)
            ? `Эта версия результата (${chat.analysis_result.schema_version ?? 'не указана'}) не поддерживается клиентом.`
            : chat.analysis_result ? 'Сохранённый числовой результат устарел.' : 'Пока нет актуального числового результата.'}</p>}
        <RefreshStatus onClick={refreshAnalysis} disabled={numerical.loading}>Обновить статус анализа</RefreshStatus>
        {canAnalyze && <AnalysisAction label={chat.analysis_analyzed || status === 'failed' ? 'Повторить анализ' : 'Запустить анализ'}
          warning="Отправить текст активной ветки провайдеру анализа. Запрос может быть платным."
          onRun={() => enqueue('analysis')} />}
      </section>
      <section className="form-stack analysis-actions" aria-label="Объяснения оценок">
        <h3>Объяснения оценок</h3>
        <ErrorNotice error={details.error} />
        <ErrorNotice error={triggerError?.kind === 'explanations' ? triggerError.error : null} />
        {posting === 'explanations' ? <Loading>Ставим объяснения в очередь…</Loading>
          : posting !== 'analysis' && details.loading && <Loading>Проверяем состояние объяснений…</Loading>}
        {(detail || chat?.analysis_explanation_status) && <div className="notice" role="status">
          {explanationLabels[expStatus ?? chat.analysis_explanation_status] ?? 'Неизвестный статус объяснений'}
        </div>}
        {expStatus === 'not_requested' && usableNumbers && sameRevision(chat, detail) &&
          <p>Если числовой результат подходит для объяснений, сервер сам поставит задачу в очередь.</p>}
        {accepted === 'explanations' && <p role="status">Запрос на объяснения принят.</p>}
        {details.exhausted && <p>Автообновление остановлено. Проверьте статус объяснений вручную.</p>}
        {detail && detail.schema_version !== 1 && <p>Эта версия объяснений не поддерживается клиентом.</p>}
        {detail && snapshot && !sameRevision(chat, detail) && !changedNumbers && <p>Версии переписки не совпадают. Обновите статус анализа.</p>}
        {currentExplanations && <p>Объяснено: {currentExplanations.explained_count} из {currentExplanations.eligible_count} ненулевых оценок.</p>}
        {canRunAnalysis && detail && chat && !snapshot && !inProgress(status) && expStatus !== 'disabled' && <p>Для запуска объяснений нужен актуальный числовой результат.</p>}
        <RefreshStatus onClick={refreshExplanations} disabled={details.loading}>Обновить статус объяснений</RefreshStatus>
        {canExplain && <AnalysisAction label="Принудительно запустить объяснения"
          warning="Повторно отправить текст активной ветки провайдеру. Оценки не изменятся; запрос может быть платным."
          onRun={() => enqueue('explanations')} />}
      </section>
      {usableNumbers && <ConversationAnalysisResults analysis={chat} explanations={currentExplanations}
        nsfwDecision={verified ? detail.nsfw_decision : null} onCitation={onCitation} />}
    </div>
  </Modal>
}
