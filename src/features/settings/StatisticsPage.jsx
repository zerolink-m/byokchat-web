import { useEffect, useState } from 'react'
import { BarChart3, ChevronLeft, ChevronRight } from 'lucide-react'
import { admin } from '../../api/resources'
import { ErrorNotice, Field, Loading, Modal } from '../../components/Controls'
import { SettingsHeader } from './SettingsUI'

const currentFields = [
  ['bots', 'Боты'], ['conversations', 'Чаты'], ['messages', 'Активные текстовые сообщения'], ['variants', 'Неактивные варианты'],
]
const totalFields = [
  ['bot_created', 'Создано ботов'], ['bot_deleted', 'Удалено ботов'],
  ['conversation_created', 'Создано чатов'], ['conversation_deleted', 'Удалено чатов'], ['conversation_imported', 'Импортировано чатов'],
  ['message_sent', 'Отправлено реплик пользователя'], ['message_deleted', 'Удалено сообщений'], ['message_edited', 'Правки сообщений'],
  ['message_regenerated', 'Перегенерации'], ['message_continued', 'Продолжения'], ['message_imported', 'Импортировано сообщений'],
  ['generation_succeeded', 'Успешные генерации'], ['generation_failed', 'Ошибки генерации'],
]
const pageSize = 50
const formatCount = (value) => typeof value === 'string' ? BigInt(value).toLocaleString('ru') : value?.toLocaleString('ru') ?? '—'
const botTitle = ({ name, id }) => name ? `${name} · #${id}` : `Бот #${id}`

function dayBound(date, end) {
  const timestamp = new Date(`${date}T${end ? '23:59:59' : '00:00:00'}`).getTime() / 1000
  if (!Number.isFinite(timestamp) || timestamp < 0) throw new Error('Выберите дату не раньше начала отсчёта Unix.')
  return timestamp
}

function StatisticsFilter({ apply }) {
  const [error, setError] = useState(null)
  return <form className="form-stack settings-form-panel" onSubmit={(event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError(null)
    try {
      const period = {}
      if (form.get('from')) period.from = dayBound(form.get('from'), false)
      if (form.get('to')) period.to = dayBound(form.get('to'), true)
      if (period.from > period.to) throw new Error('Дата начала не может быть позже даты окончания.')
      apply(period)
    } catch (failure) { setError(failure) }
  }} onReset={() => { setError(null); apply({}) }}>
    <p>Период включает обе даты по вашему местному времени. Он ограничивает события, но не текущие счётчики.</p>
    <div className="statistics-filter">
      <Field label="С даты"><input type="date" name="from" /></Field>
      <Field label="По дату"><input type="date" name="to" /></Field>
      <button className="button primary">Применить</button>
      <button className="button secondary" type="reset">Сбросить</button>
    </div>
    <ErrorNotice error={error} />
  </form>
}

function useStatistics(type, period, idOrOffset) {
  const [state, setState] = useState({})
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const pending = type === 'overview' ? admin.statistics(period, signal) : type === 'detail'
      ? admin.botDetail(idOrOffset, period, signal) : admin.botStatistics({ ...period, limit: pageSize, offset: idOrOffset }, signal)
    pending.then((data) => {
      if (!signal.aborted) setState({ data, period, idOrOffset, version })
    }).catch((error) => {
      if (!signal.aborted) setState({ error, period, idOrOffset, version })
    })
    return () => controller.abort()
  }, [type, period, idOrOffset, version])
  const current = state.period === period && state.idOrOffset === idOrOffset && state.version === version
  return { ...(current ? state : {}), reload: () => setVersion((count) => count + 1) }
}

function StatisticsResult({ state, children }) {
  if (state.error) return <div className="form-stack"><ErrorNotice error={state.error} /><div>
    <button type="button" className="button secondary" onClick={state.reload}>Повторить загрузку</button>
  </div></div>
  if (!state.data) return <Loading>Загружаем статистику…</Loading>
  return children(state.data)
}

function Counts({ fields, values }) {
  return <dl className="statistics-counts">{fields.filter(([key]) => Object.hasOwn(values, key)).map(([key, label]) => (
    <div key={key}><dt>{label}</dt><dd>{formatCount(values[key])}</dd></div>
  ))}</dl>
}

function StatisticsSummary({ data, isBot = false }) {
  return <>
    {!isBot && <p className="statistics-caption">{data.collection_started == null ? 'Дата начала сбора не указана.' :
      `История собирается с ${new Date(data.collection_started * 1000).toLocaleString('ru')}.`}</p>}
    <h2 className="group-title">Сейчас</h2>
    <Counts fields={currentFields} values={data.current} />
    <h2 className="group-title">События за выбранный период</h2>
    <p className="statistics-caption">Успешные генерации включают продолжения и перегенерации: эти счётчики не складываются.</p>
    <Counts fields={totalFields} values={data.totals} />
  </>
}

function BotDetail({ bot, period, onClose }) {
  const state = useStatistics('detail', period, bot.id)
  return <Modal title={botTitle(bot)} onClose={onClose}>
    <div className="dialog-form"><StatisticsResult state={state}>{(data) => <>
      {!data.exists && <p className="notice">Бот удалён. История событий сохранена.</p>}
      <StatisticsSummary data={data} isBot />
    </>}</StatisticsResult></div>
  </Modal>
}

function BotStatistics({ period, offset, setOffset }) {
  const state = useStatistics('bots', period, offset)
  const [bot, setBot] = useState(null)
  return <>
    <h2 className="group-title">По ботам</h2>
    <StatisticsResult state={state}>{({ items, offset: start, limit, total }) => <>
      {items.length ? <div className="list-panel">{items.map((item) => <div key={item.id} className="list-row">
        <div className="list-text"><h3>{botTitle(item)}</h3><p>{!item.exists && 'Удалён · '}{formatCount(item.current.conversations)} чатов · {formatCount(item.current.messages)} сообщ.</p></div>
        <button type="button" className="button secondary" aria-label={`Статистика: ${botTitle(item)}`} onClick={() => setBot(item)}>Подробнее</button>
      </div>)}</div> : <p className="statistics-caption">На этой странице нет ботов.</p>}
      {(start > 0 || total > limit) && <nav className="statistics-pagination" aria-label="Страницы статистики ботов">
        <button type="button" className="button secondary" disabled={!start} onClick={() => setOffset(Math.max(0, start - limit))}><ChevronLeft size={17} />Назад</button>
        <span role="status">{items.length ? `${formatCount(start + 1)}–${formatCount(start + items.length)} из ${formatCount(total)}` : `Всего: ${formatCount(total)}`}</span>
        <button type="button" className="button secondary" disabled={start + limit >= total} onClick={() => setOffset(start + limit)}>Дальше<ChevronRight size={17} /></button>
      </nav>}
    </>}</StatisticsResult>
    {bot && <BotDetail bot={bot} period={period} onClose={() => setBot(null)} />}
  </>
}

export default function StatisticsPage() {
  const [period, setPeriod] = useState({})
  const [offset, setOffset] = useState(0)
  const state = useStatistics('overview', period)
  return <>
    <SettingsHeader icon={BarChart3} title="Статистика" description="Текущие счётчики и журнал событий без текста переписок." />
    <StatisticsFilter apply={(range) => { setOffset(0); setPeriod(range) }} />
    <section className="statistics-overview" aria-label="Общая статистика">
      <StatisticsResult state={state}>{(data) => <StatisticsSummary data={data} />}</StatisticsResult>
    </section>
    <section aria-label="Статистика по ботам"><BotStatistics period={period} offset={offset} setOffset={setOffset} /></section>
  </>
}
