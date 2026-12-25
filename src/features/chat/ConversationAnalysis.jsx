import { useEffect, useRef, useState } from 'react'
import { ChevronRight, RefreshCw } from 'lucide-react'
import { conversations } from '../../api/resources'
import { errorDescription } from '../../api/errors'
import { ErrorNotice, Loading, Modal } from '../../components/Controls'
import { absoluteScores, categories } from './analysisCategories'

const statusLabels = {
  pending: 'Ожидает обработки', processing: 'Анализ выполняется', completed: 'Анализ завершён',
  failed: 'Анализ не удался', paused: 'Анализ приостановлен',
}
const pollInterval = 5000
const maxPolls = 12
const percent = (value) => typeof value === 'number' ? `${value.toLocaleString('ru', { maximumFractionDigits: 2 })} %` : '—'
const inProgress = (status) => status === 'pending' || status === 'processing'

function ScoreList({ labels, values }) {
  return <dl className="analysis-scores">{Object.entries(labels).map(([key, title]) => <div key={key}>
    <dt>{title}</dt><dd>{percent(values?.[key])}</dd>
  </div>)}</dl>
}

function AnalysisResult({ chat }) {
  const result = chat.analysis_result
  if (!result || !chat.analysis_analyzed) return <p>Пока нет сохранённого результата.</p>
  if (!chat.analysis_is_current) return <p>Сохранённый результат устарел. Дождитесь актуального анализа или запустите его повторно.</p>
  if (result.schema_version !== 2) return <p>Эта версия результата ({result.schema_version ?? 'не указана'}) не поддерживается клиентом.</p>

  const info = [
    chat.analysis_completed_at != null && new Date(chat.analysis_completed_at * 1000).toLocaleString('ru'),
    result.analyzed_tokens != null && `Токенов: ${result.analyzed_tokens.toLocaleString('ru')}`,
    result.parts_count != null && `Частей: ${result.parts_count.toLocaleString('ru')}`,
  ].filter(Boolean)

  return <div className="form-stack analysis-result">
    {info.length > 0 && <p>{info.join(' · ')}</p>}
    <p>{chat.real_nsfw ? 'Анализ поставил отметку NSFW.' : 'Анализ не поставил отметку NSFW.'} Это оценка текста, а не настройка режима чата и не гарантия безопасности.</p>
    <p>Оценки основных категорий независимы. Внутри каждой группы указаны доли её подкатегорий, а не доли всей переписки.</p>
    <div>{categories.map(([key, title, labels]) => {
      const group = result.categories?.[key]
      if (!group) return null
      return <details className="prompt-settings analysis-category" key={key}>
        <summary><span>{title}</span><b>{percent(group.score)}</b><ChevronRight size={16} aria-hidden="true" /></summary>
        <div className="prompt-settings-content"><ScoreList labels={labels} values={group.categories} /></div>
      </details>
    })}</div>
    <div><h3>Отдельные оценки для отметки NSFW</h3><ScoreList labels={absoluteScores} values={result.absolute_scores} /></div>
  </div>
}

export default function ConversationAnalysis({ id, onClose }) {
  const [chat, setChat] = useState(null)
  const [readError, setReadError] = useState(null)
  const [triggerError, setTriggerError] = useState(null)
  const [posting, setPosting] = useState(false)
  const [polling, setPolling] = useState(false)
  const [revision, setRevision] = useState(0)
  const [queued, setQueued] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const action = useRef(null)

  useEffect(() => () => action.current?.abort(), [])
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function read(remaining) {
      try {
        const next = await conversations.readAnalysis(id, controller.signal)
        if (controller.signal.aborted) return
        setChat(next)
        const repeat = remaining > 0 && inProgress(next.analysis_status)
        setPolling(repeat)
        if (repeat) timer = setTimeout(() => read(remaining - 1), pollInterval)
      } catch (failure) {
        if (!controller.signal.aborted) {
          setReadError(failure)
          setPolling(false)
        }
      }
    }
    if (!posting) read(maxPolls)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [id, revision, posting])

  function refresh() {
    setReadError(null)
    setRevision((value) => value + 1)
  }

  async function enqueue(event) {
    event.preventDefault()
    if (!confirm || action.current) return
    const controller = new AbortController()
    action.current = controller
    setPosting(true)
    setPolling(false)
    setQueued(false)
    setTriggerError(null)
    setReadError(null)
    try {
      await conversations.analyze(id, controller.signal)
      if (!controller.signal.aborted) {
        setQueued(true)
        setChat((value) => ({ ...value, analysis_status: 'pending', analysis_is_current: false }))
      }
    } catch (failure) {
      if (!controller.signal.aborted) setTriggerError(failure.code === '248' ? 'Анализ уже выполняется.' : failure.code === '155' ? 'Анализ отключён администратором.' : failure)
    } finally {
      if (!controller.signal.aborted) {
        action.current = null
        setPosting(false)
        setConfirm(false)
      }
    }
  }

  const status = chat?.analysis_status
  const supported = typeof status === 'string'
  return <Modal title="ИИ-анализ чата" onClose={onClose}>
    <div className="form-stack dialog-form">
      <ErrorNotice error={readError} />
      <ErrorNotice error={triggerError} />
      {!chat && !readError && <Loading>Проверяем состояние анализа…</Loading>}
      {chat && !supported && <p>Текущая версия сервера не сообщает состояние анализа.</p>}
      {supported && <>
        <div className="notice" role="status">{statusLabels[status] ?? 'Неизвестный статус'}{queued && status === 'pending' ? ' · Запрос принят' : ''}</div>
        {!readError && !polling && inProgress(status) && <p>Автообновление остановлено. Проверьте статус вручную. Ожидание не означает, что фоновый анализ включён.</p>}
        {(status === 'failed' || status === 'paused') && chat.analysis_error && <ErrorNotice error={errorDescription(chat.analysis_error) ?? `Ошибка анализа: ${chat.analysis_error}`} />}
        {!readError && <AnalysisResult chat={chat} />}
      </>}
      {(readError || supported) && <div><button type="button" className="button secondary" onClick={refresh} disabled={posting}><RefreshCw size={17} />Обновить статус</button></div>}
      {supported && !readError && status !== 'processing' && !(queued && status === 'pending') && <form className="form-stack analysis-actions" onSubmit={enqueue}>
        <label className="check-field"><input type="checkbox" required checked={confirm} disabled={posting} onChange={(event) => setConfirm(event.target.checked)} />Отправить текст активной ветки провайдеру анализа. Запрос может быть платным.</label>
        <div><button className="button primary" disabled={!confirm || posting}>{posting ? 'Ставим в очередь…' : chat.analysis_analyzed || status === 'failed' ? 'Повторить анализ' : 'Запустить анализ'}</button></div>
      </form>}
    </div>
  </Modal>
}
