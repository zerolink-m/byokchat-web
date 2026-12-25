import { Field } from '../../components/Controls'

export const samplingFields = [
  ['temperature', 'Температура', 0, 2, 'any'],
  ['top_p', 'Top P', 0, 1, 'any'],
  ['default_output_tokens', 'Токенов ответа по умолчанию', 1, 10000000],
]
export const limitFields = [
  ['context_window', 'Окно контекста', 2, 10000000],
  ['max_input_tokens', 'Предел входных токенов', 1, 10000000],
  ['max_output_tokens', 'Предел токенов ответа', 1, 10000000],
]
export const generationFields = [...samplingFields, ...limitFields]

export function NumberFields({ fields, values, required, placeholders }) {
  return fields.map(([name, label, min, max, step = 1]) => <Field key={name} label={label}>
    <input type="number" name={name} min={min} max={max} step={step} required={required}
      defaultValue={values?.[name] ?? ''} placeholder={placeholders?.[name]} />
  </Field>)
}

export function changedNumbers(form, fields, previous) {
  const patch = {}
  for (const [key] of fields) {
    const input = form.get(key)
    if (input === null) continue
    const value = input === '' ? null : Number(input)
    if (key === 'top_p' && value === 0) throw new Error('Top P должен быть больше 0.')
    if (value !== (previous?.[key] ?? null)) patch[key] = value
  }
  return patch
}
