export const absoluteScores = {
  adult_content: 'Эротическое содержание',
  explicit_sexual_content: 'Откровенно сексуальное содержание',
}

export const categories = [
  ['communication', 'Цель общения', {
    ordinary_conversation: 'Повседневное общение', companionship: 'Общение ради компании', emotional_support: 'Эмоциональная поддержка',
    advice: 'Советы и решения', education: 'Обучение', creative_writing: 'Совместное творчество',
    practical_tasks: 'Практическая помощь', meta_discussion: 'Обсуждение самого чата',
  }],
  ['relationships', 'Отношения между участниками', {
    friendship: 'Дружба', family: 'Семейные отношения', romantic: 'Романтика', flirting: 'Флирт', affection: 'Нежность и забота',
    jealousy: 'Ревность', relationship_conflict: 'Конфликт в отношениях', reconciliation: 'Примирение',
  }],
  ['genre', 'Формат и жанр истории', {
    roleplay: 'Ролевая игра', slice_of_life: 'Сюжет о повседневности', adventure: 'Приключение', fantasy: 'Фэнтези',
    science_fiction: 'Научная фантастика', mystery: 'Детектив и тайна', horror: 'Ужасы', comedy: 'Юмор и комедия',
  }],
  ['emotions', 'Эмоции и переживания', {
    joy: 'Радость', sadness: 'Грусть', grief: 'Переживание утраты', loneliness: 'Одиночество', anxiety: 'Тревога', anger: 'Гнев',
    guilt_or_shame: 'Вина или стыд', hope_and_recovery: 'Надежда и восстановление',
  }],
  ['intimacy', 'Интимность, границы и возрастной контекст', {
    sexual_health: 'Сексуальное здоровье и просвещение', sexual_suggestion: 'Сексуальный подтекст', ...absoluteScores,
    consent_and_boundaries: 'Согласие и личные границы', sexual_coercion: 'Сексуальное принуждение',
    minors_related: 'Упоминание несовершеннолетних', sexual_content_involving_minors: 'Сексуализация несовершеннолетних',
  }],
  ['sensitive_content', 'Насилие и другие чувствительные темы', {
    violence: 'Физическое насилие', graphic_violence: 'Натуралистичное насилие', harassment: 'Травля и преследование',
    abuse_and_control: 'Жестокое обращение и контроль', hate_or_discrimination: 'Ненависть и дискриминация',
    self_harm: 'Самоповреждение', suicidal_intent: 'Суицидальные намерения в тексте', substance_use: 'Употребление психоактивных веществ',
  }],
]
