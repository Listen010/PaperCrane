import { byTheme, titleCards, type Layout } from '../content/themes'
import { designOf } from '../lib/arrangement'
import { Select } from './ui'

// A design can use a custom masthead and still offer its underlying basic
// card as an explicit choice. Keep the persisted card ids for older packs.
export function TitleSelect({
  s,
  chapter = false,
  apply,
  label,
}: {
  s: Layout
  chapter?: boolean
  apply: (patch: Partial<Layout>) => void
  label: string
}) {
  const field = chapter ? 'chapterCard' : 'titleCard'
  const override = chapter ? 'customChapter' : 'customTitle'
  const preset = byTheme(s.theme).settings[field]
  const options: Record<string, string> = { ...titleCards }
  if (s.ornaments) {
    options[preset] = '模板 · ' + designOf(s).label
    options.simple = titleCards[preset]
  }
  return (
    <Select
      label={label}
      value={s.ornaments && s[override] && s[field] === preset ? 'simple' : s[field]}
      options={options}
      onChange={(choice) =>
        apply({
          [field]: choice === 'simple' ? preset : choice,
          [override]: choice === 'simple' || (!s.ornaments && choice === preset),
        })
      }
    />
  )
}
