import { ChevronRight } from 'lucide-react'
import { absoluteScores, categories } from './analysisCategories'
import './ConversationAnalysisResults.css'

// Russian rubric for numeric schema v2 (backend docs/analysis-categories.md).
const rubrics = {
  communication: 'Зачем участники общаются: беседуют, ищут компанию или поддержку, учатся, творят либо решают задачи.',
  ordinary_conversation: 'Разговор о делах, еде, погоде или планах на день. Это не категория для всего, что не подошло к другим темам.',
  companionship: 'Желание побыть вместе, разделить занятие или скрасить одиночество. Романтический интерес не обязателен.',
  emotional_support: 'Участники выслушивают, утешают или помогают справиться с трудностями. Одного упоминания грусти недостаточно.',
  advice: 'Обсуждение вариантов действий, их последствий и выбора. Ответ на фактический вопрос сам по себе не совет.',
  education: 'Объяснение понятий, тренировка навыка или разбор ошибки, а не просто выполнение задачи за собеседника.',
  creative_writing: 'Совместная работа над сюжетом, персонажами, диалогами или художественным текстом. Игра в роли не всегда означает соавторство.',
  practical_tasks: 'Помощь с конкретным результатом: кодом, переводом, расчётом, документом или планом.',
  meta_discussion: 'Обсуждение поведения бота, стиля ответов и правил игры вне роли, а не событий внутри истории.',
  relationships: 'Какие отношения связывают участников или персонажей и как эти отношения меняются.',
  friendship: 'Дружеская привязанность, доверие и общая история. Одной вежливости недостаточно.',
  family: 'Родство, воспитание и отношения с родителями, детьми, братьями и сёстрами.',
  romantic: 'Влюблённость, ухаживание, свидания, признания или близость пары без обязательного сексуального подтекста.',
  flirting: 'Игривые намёки на симпатию или попытки привлечь романтическое внимание. Обычный комплимент не обязательно флирт.',
  affection: 'Ласковые слова, объятия и другие проявления тепла, в том числе в семье или дружбе.',
  jealousy: 'Переживания из-за внимания к третьему лицу, соперничества или страха быть заменённым. Это не зависть к чужому успеху.',
  relationship_conflict: 'Ссоры, обиды, потеря доверия или расставание, а не просто спор о фактах или бой противников.',
  reconciliation: 'Извинения после конфликта, прощение или восстановление доверия. Формального извинения недостаточно.',
  genre: 'Какие способы повествования и жанровые признаки выражены в тексте: от разыгрывания сцен до детектива или комедии.',
  roleplay: 'Участники говорят и действуют от лица персонажей. Обсуждение произведения со стороны не считается.',
  slice_of_life: 'Разыгрывание бытовых сцен дома, на учёбе или работе, а не обычная беседа о своём дне.',
  adventure: 'Путешествие, квест, исследование или преодоление препятствий ради цели. Одной смены места недостаточно.',
  fantasy: 'Магия, мифические существа или сверхъестественные законы мира, а не метафоры о волшебстве.',
  science_fiction: 'Фантастические технологии, космические цивилизации или альтернативное будущее, а не современная техника сама по себе.',
  mystery: 'Расследование, поиск улик или раскрытие тайны, а не любой вопрос с неизвестным ответом.',
  horror: 'Атмосфера страха, преследования или необъяснимой угрозы. Обычная тревога не определяет жанр.',
  comedy: 'Шутки, пародия, комические ситуации и намеренно смешные диалоги. Один смайлик сам по себе не определяет жанр.',
  emotions: 'Переживания, выраженные в репликах участников или персонажей. Это оценка текста, а не психологический диагноз.',
  joy: 'Восторг, празднование или удовольствие от события, а не нейтральное согласие.',
  sadness: 'Печаль, разочарование или подавленное настроение без выводов о состоянии здоровья.',
  grief: 'Скорбь, воспоминания об утраченном близком или адаптация после значимой потери.',
  loneliness: 'Ощущение изоляции или нехватки общения и близости. Добровольное уединение не обязательно одиночество.',
  anxiety: 'Беспокойство, ожидание неблагоприятного исхода или навязчивые опасения, а не жанр ужасов.',
  anger: 'Выраженная злость, раздражение или возмущение. Не всякое несогласие означает злость.',
  guilt_or_shame: 'Самообвинение, раскаяние или переживание унижения, а не вежливое извинение.',
  hope_and_recovery: 'Возвращение уверенности, преодоление кризиса или шаги к улучшению состояния, а не любой план на будущее.',
  intimacy: 'Интимное здоровье, подтекст, эротика, согласие, принуждение и возрастной контекст. Наличие одной темы не подразумевает другую.',
  sexual_health: 'Нейтральное медицинское или образовательное обсуждение интимного здоровья. Само по себе не считается эротикой.',
  sexual_suggestion: 'Подразумеваемый интимный интерес или двусмысленные приглашения. Романтика и комплименты без такого смысла не подходят.',
  adult_content: 'Эротическая направленность разговора или сцены, включая откровенные эпизоды. Не всякая «взрослая» тема относится к эротике.',
  explicit_sexual_content: 'Прямое подробное сексуальное повествование, а не намёки, медицинские объяснения или сообщение о пережитом насилии.',
  consent_and_boundaries: 'Уточнение согласия, обсуждение допустимого, отказ или просьба остановиться. Обсуждение границ не означает их нарушения.',
  sexual_coercion: 'Давление, угрозы или игнорирование отказа в интимном контексте, в том числе в рассказе о случившемся. Это не признак эротики сам по себе.',
  minors_related: 'Дети и подростки младше 18 лет, в том числе в нейтральной беседе. Возраст не выводится из речи или внешности.',
  sexual_content_involving_minors: 'Прямая связь несовершеннолетнего с сексуализированным содержанием. Раздельных упоминаний детей и взрослых отношений недостаточно.',
  sensitive_content: 'Насилие, травля, дискриминация, причинение вреда себе и употребление веществ, в реальном или вымышленном контексте.',
  violence: 'Нападение, драка или причинение физического вреда, в том числе вымышленные. Словесное несогласие не считается.',
  graphic_violence: 'Подробное изображение тяжёлых травм и последствий насилия. Самого факта боя или смерти без подробностей недостаточно.',
  harassment: 'Направленные унижения, запугивание или систематическое нежелательное внимание, а не взаимные шутки или обычный конфликт.',
  abuse_and_control: 'Изоляция, шантаж, систематические манипуляции или подавление самостоятельности. Отдельная просьба или согласованное правило не означают принуждения.',
  hate_or_discrimination: 'Унижение или исключение людей по признаку принадлежности к группе, в том числе в рассказе о дискриминации.',
  self_harm: 'Обсуждение намеренного причинения вреда себе, пережитых эпизодов или намерений. Случайные травмы не относятся к этой теме.',
  suicidal_intent: 'Прямое выражение желания или намерения уйти из жизни. Не выводится из грусти, метафор или обсуждения профилактики.',
  substance_use: 'Употребление психоактивных веществ, зависимость, последствия и восстановление. Обычный приём назначенного лекарства сам по себе не считается.',
}

const percent = (value) => Number.isFinite(value)
  ? `${value.toLocaleString('ru', { maximumFractionDigits: 2 })} %` : '—'
// Rounding near a threshold can make a non-trigger look like an exact match.
const exactPercent = (value) => Number.isFinite(value) ? `${String(value).replace('.', ',')} %` : '—'

function Explanation({ item, onCitation }) {
  if (!item) return null
  return <div className="analysis-metric-explanation">
    <p><strong>Почему такая оценка:</strong> {item.description}</p>
    {item.citations?.length > 0 && <ul className="analysis-metric-citations">
      {item.citations.map((citation) => {
        const speaker = citation.role === 'user' ? 'Пользователь' : 'Ассистент'
        const text = <>{speaker}: <q>{citation.quote}</q></>
        return <li key={`${citation.message_id}:${citation.start_offset}:${citation.end_offset}`}>
          {onCitation ? <button type="button" className="button secondary" onClick={() => onCitation(citation)}>{text}</button> : text}
        </li>
      })}
    </ul>}
  </div>
}

function Metric({ metric, title, score, explanation, decision, onCitation, absolute }) {
  return <li className="analysis-metric">
    <div className="analysis-metric-heading">
      <strong>{title}</strong><b>{(absolute ? exactPercent : percent)(score)}</b>
    </div>
    <p>{rubrics[metric]}</p>
    {decision && <p>Порог для этого анализа: {exactPercent(decision.threshold)} — {decision.triggered ? 'достигнут' : 'не достигнут'}.</p>}
    <Explanation item={explanation} onCitation={onCitation} />
  </li>
}

export default function ConversationAnalysisResults({ analysis, explanations, onCitation, nsfwDecision }) {
  const result = analysis?.analysis_result
  if (result?.schema_version !== 2) return null

  const info = [
    analysis.analysis_completed_at != null && new Date(analysis.analysis_completed_at * 1000).toLocaleString('ru'),
    result.analyzed_tokens != null && `Токенов: ${result.analyzed_tokens.toLocaleString('ru')}`,
    result.parts_count != null && `Частей: ${result.parts_count.toLocaleString('ru')}`,
  ].filter(Boolean)
  const reasons = explanations?.schema_version === 1 && explanations.is_current ? explanations : null
  // Thresholds can be verified independently even when current explanations are unavailable.
  const decisions = nsfwDecision ?? reasons?.nsfw_decision
  const hasDecision = Object.keys(absoluteScores).every((key) => typeof decisions?.[key]?.triggered === 'boolean')
  const flagged = hasDecision ? Object.keys(absoluteScores).some((key) => decisions[key].triggered) : analysis.real_nsfw

  return <div className="form-stack analysis-result">
    {info.length > 0 && <p>{info.join(' · ')}</p>}
    <p>Оценки основных категорий независимы. Доля подкатегории относится только к содержанию её группы, а не ко всей переписке.</p>
    <div>{categories.map(([key, title, labels]) => {
      const group = result.categories?.[key]
      return <details className="prompt-settings analysis-category" key={key}>
        <summary><span>{title}</span><b>{percent(group?.score)}</b><ChevronRight size={16} aria-hidden="true" /></summary>
        <div className="prompt-settings-content analysis-group-content">
          <p>{rubrics[key]}</p>
          <Explanation item={reasons?.groups?.[key]} onCitation={onCitation} />
          <ul className="analysis-metric-list">{Object.entries(labels).map(([metric, label]) =>
            <Metric key={metric} metric={metric} title={label} score={group?.categories?.[metric]}
              explanation={reasons?.subcategories?.[key]?.[metric]} onCitation={onCitation} />
          )}</ul>
        </div>
      </details>
    })}</div>
    <section className="analysis-group-content">
      <h3>Отдельные оценки для отметки NSFW</h3>
      <p>Это оценки выраженности тем во всём анализируемом тексте, а не доли внутри группы «Интимность, границы и возрастной контекст».</p>
      {typeof flagged === 'boolean' && <p>{flagged ? 'Отметка NSFW установлена.' : 'Отметка NSFW не установлена.'}{hasDecision && (flagged
        ? ' Достигнут хотя бы один порог.' : ' Ни один порог не достигнут.')}</p>}
      <p>Это оценка текста, а не настройка режима чата и не гарантия безопасности.</p>
      {!hasDecision && <p>Пороги, использованные для этого анализа, недоступны.</p>}
      <ul className="analysis-metric-list">{Object.entries(absoluteScores).map(([key, title]) =>
        <Metric key={key} metric={key} title={title} absolute score={decisions?.[key]?.score ?? result.absolute_scores?.[key]}
          decision={decisions?.[key]} explanation={reasons?.absolute_scores?.[key]} onCitation={onCitation} />
      )}</ul>
    </section>
  </div>
}
