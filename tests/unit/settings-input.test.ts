import { describe, it, expect } from 'vitest'
import { DEFAULT_LAYOUT_RULES, mergeLayoutRules } from 'mywork-design-tokens'
import { DEFAULT_EDITOR_SETTINGS } from 'mywork-md-editor'
import {
  addTagStyle,
  applyLayoutField,
  checkTimeRange,
  cssSample,
  layoutFields,
  layoutText,
  moveState,
  normalizeFolder,
  normalizeTime,
  parseHolidays,
  parseList,
  parsePositiveInt,
  quickDayRows,
  removeTagStyle,
  setStateOn,
  snippetsFolder,
  stateRows,
  toggleQuickDay,
  updateTagStyle,
} from '../../src/features/settings-input'

describe('フォルダ・時刻・数の入力', () => {
  it('フォルダは末尾に / を付けてそろえる（案件 → 案件/）。空は空のまま、先頭の / ・重なった / は直す', () => {
    expect(normalizeFolder('案件')).toBe('案件/')
    expect(normalizeFolder('案件/')).toBe('案件/')
    expect(normalizeFolder(' /記録//週報 ')).toBe('記録/週報/')
    expect(normalizeFolder('')).toBe('')
    expect(normalizeFolder('/')).toBe('')
  })

  it('時刻は HH:MM。9:00 は 09:00 にそろえ、25:00・9:5・文字は受けない', () => {
    expect(normalizeTime('9:00')).toBe('09:00')
    expect(normalizeTime('19:30')).toBe('19:30')
    expect(normalizeTime('25:00')).toBeNull()
    expect(normalizeTime('9:5')).toBeNull()
    expect(normalizeTime('あさ')).toBeNull()
  })

  it('営業時間：始まり < 終わり。同じ・逆は「始まりは終わりより前にしてください」、時刻でなければ形の文', () => {
    expect(checkTimeRange('9:00', '18:00')).toEqual({ ok: true, start: '09:00', end: '18:00' })
    expect(checkTimeRange('19:00', '9:00')).toEqual({ ok: false, error: '始まりは終わりより前にしてください' })
    expect(checkTimeRange('12:00', '12:00')).toEqual({ ok: false, error: '始まりは終わりより前にしてください' })
    expect(checkTimeRange('9:00', 'x')).toEqual({ ok: false, error: '時刻は 09:00 の形で入れてください' })
  })

  it('1 以上の整数だけ受ける（0・-1・1.5・文字・空は null）', () => {
    expect(parsePositiveInt('10')).toBe(10)
    expect(parsePositiveInt(' 1 ')).toBe(1)
    for (const t of ['0', '-1', '1.5', 'あ', '']) expect(parsePositiveInt(t)).toBeNull()
  })

  it('会社の休み：1 行 1 つの日付。重複は 1 つ・日付の順。正しくない行があれば、その行を出して受けない', () => {
    expect(parseHolidays('2026-12-30\n\n2026-12-29\n2026-12-30\n')).toEqual({ dates: ['2026-12-29', '2026-12-30'], error: null })
    expect(parseHolidays('2026-13-01').error).toContain('2026-13-01')
    expect(parseHolidays('2026-02-30').error).toContain('2026-02-30')
    expect(parseHolidays('12/29').error).toContain('12/29')
    expect(parseHolidays('')).toEqual({ dates: [], error: null })
  })

  it('見出しの一覧：カンマ・読点・改行で区切り、空と重複を除く', () => {
    expect(parseList('タスク, メモ、タスク\n\n')).toEqual(['タスク', 'メモ'])
  })
})

describe('すぐ選べる日（6 つまで）', () => {
  const def = DEFAULT_EDITOR_SETTINGS.quickDays

  it('既定の 4 つが ON、そのほかの候補は OFF で並ぶ。設定にだけある値も出る', () => {
    const rows = quickDayRows([...def, 'bd+3'])
    expect(rows.filter((r) => r.on).map((r) => r.id)).toEqual(['today', 'tomorrow', 'bd+5', 'bd+10', 'bd+3'])
    expect(rows.find((r) => r.id === 'nextMonday')?.on).toBe(false)
    expect(rows.find((r) => r.id === 'bd+3')?.label).toBe('bd+3')
  })

  it('6 つ目までは ON にでき、並びは候補の順。7 つ目は受けず、前の値のまま・文を返す', () => {
    const six = toggleQuickDay(toggleQuickDay(def, 'nextMonday', true).presets, 'thisFriday', true)
    expect(six.error).toBeNull()
    expect(six.presets).toEqual(['today', 'tomorrow', 'bd+5', 'bd+10', 'thisFriday', 'nextMonday'])
    const seven = toggleQuickDay(six.presets, 'endOfMonth', true)
    expect(seven.error).toBe('すぐ選べる日は 6 つまでです')
    expect(seven.presets).toEqual(six.presets)
  })

  it('OFF にすると外れる', () => {
    expect(toggleQuickDay(def, 'tomorrow', false).presets).toEqual(['today', 'bd+5', 'bd+10'])
  })
})

describe('状態を回す順', () => {
  const cycle = ['todo', 'doing', 'waiting', 'done', 'later', 'cancelled', 'planning'] as const

  it('回す順の状態が先、外した状態があとに並ぶ', () => {
    const rows = stateRows(['todo', 'doing', 'done'])
    expect(rows.map((r) => [r.id, r.on])).toEqual([
      ['todo', true],
      ['doing', true],
      ['done', true],
      ['waiting', false],
      ['planning', false],
      ['later', false],
      ['cancelled', false],
    ])
    expect(rows[0].label).toBe('まだ')
  })

  it('順番を動かせる。端は変えない', () => {
    expect(moveState(cycle, 'doing', -1).slice(0, 3)).toEqual(['doing', 'todo', 'waiting'])
    expect(moveState(cycle, 'todo', -1)).toEqual([...cycle])
    expect(moveState(cycle, 'planning', 1)).toEqual([...cycle])
  })

  it('外す・入れる。2 つ未満になる外しは受けない', () => {
    expect(setStateOn(cycle, 'later', false).cycle).not.toContain('later')
    expect(setStateOn(['todo', 'done'], 'todo', false)).toEqual({ cycle: ['todo', 'done'], error: '状態は 2 つ以上、回す順に入れてください' })
    expect(setStateOn(['todo', 'done'], 'later', true).cycle).toEqual(['todo', 'done', 'later'])
  })
})

describe('タグの見た目の表', () => {
  const base = DEFAULT_EDITOR_SETTINGS.tagStyles

  it('名前を足す：# は付けても付けなくてもよい。初期は配下にも ON・背景 OFF・たたまない・作業の色', () => {
    const r = addTagStyle(base, ' #重要 ')
    expect(r.error).toBeNull()
    expect(r.styles.at(-1)).toEqual({ tag: '重要', inherit: true, color: 'work', background: false, collapsed: false })
    expect(r.styles).toHaveLength(base.length + 1)
  })

  it('空・空白や # を含む名前・すでにある名前は足さない', () => {
    expect(addTagStyle(base, ' ').error).toBe('タグの名前を入れてください')
    expect(addTagStyle(base, 'a b').error).toBe('タグの名前に空白と # は使えません')
    expect(addTagStyle(base, '#MTGメモ').error).toBe('#MTGメモ はもう表にあります')
    expect(addTagStyle(base, 'a b').styles).toEqual(base)
  })

  it('1 行を直す・消す', () => {
    const r = updateTagStyle(base, 'メモ', { background: true, color: 'meeting' })
    expect(r.find((s) => s.tag === 'メモ')).toMatchObject({ background: true, color: 'meeting' })
    expect(r.find((s) => s.tag === 'MTGメモ')).toEqual(base.find((s) => s.tag === 'MTGメモ'))
    expect(removeTagStyle(base, 'メモ').map((s) => s.tag)).toEqual(['MTGメモ'])
  })

  it('CSS の見本の 1 行は、表の最初のタグで作る。スニペットのフォルダは設定のフォルダの中', () => {
    expect(cssSample(base)).toBe('[data-md-scope~="MTGメモ"] { /* ここに書く */ }')
    expect(cssSample([])).toBe('[data-md-scope~="MTGメモ"] { /* ここに書く */ }')
    expect(snippetsFolder('.obsidian')).toBe('.obsidian/snippets')
    expect(snippetsFolder('.obsidian/')).toBe('.obsidian/snippets')
  })
})

describe('上級：表示の決まり', () => {
  const fields = layoutFields()
  const field = (path: string) => fields.find((f) => f.path === path)!

  it('欄は rank と、各まとまりの全項目（LayoutRules の形のとおり）', () => {
    const expected = 1 + Object.entries(DEFAULT_LAYOUT_RULES).filter(([k]) => k !== 'rank').reduce((n, [, g]) => n + Object.keys(g).length, 0)
    expect(fields).toHaveLength(expected)
    expect(field('cal.shortEventPx')).toMatchObject({ section: 'cal', key: 'shortEventPx', kind: 'int' })
    expect(field('text.widthSteps').kind).toBe('list')
  })

  it('既定の値を欄の文字にする', () => {
    expect(layoutText(DEFAULT_LAYOUT_RULES, field('cal.shortEventPx'))).toBe('22')
    expect(layoutText(DEFAULT_LAYOUT_RULES, field('text.widthSteps'))).toBe('96, 48, 24')
    expect(layoutText(DEFAULT_LAYOUT_RULES, field('rank'))).toBe('due, remind, meeting, request, work, quick, block, others')
  })

  it('正しい値は patch に入る。既定と同じ値に戻すと patch から外れる', () => {
    const a = applyLayoutField({}, field('cal.shortEventPx'), '30')
    expect(a).toEqual({ patch: { cal: { shortEventPx: 30 } }, error: null })
    const b = applyLayoutField(a.patch, field('cal.maxColumns'), '2')
    expect(b.patch).toEqual({ cal: { shortEventPx: 30, maxColumns: 2 } })
    expect(mergeLayoutRules(DEFAULT_LAYOUT_RULES, b.patch).errors).toEqual([])
    const c = applyLayoutField(b.patch, field('cal.shortEventPx'), '22')
    expect(c.patch).toEqual({ cal: { maxColumns: 2 } })
    expect(applyLayoutField(c.patch, field('cal.maxColumns'), '3').patch).toEqual({})
  })

  it('正しくない値は mergeLayoutRules の文を error にし、patch は変えない', () => {
    const start = { cal: { maxColumns: 2 } }
    const r = applyLayoutField(start, field('cal.shortEventPx'), 'abc')
    expect(r.error).toBe('cal.shortEventPx の値が正しくありません: abc')
    expect(r.patch).toEqual(start)
    expect(applyLayoutField({}, field('text.minFontPx'), '4').error).toBe('text.minFontPx の値が正しくありません: 4')
    expect(applyLayoutField({}, field('gantt.snapMinutes'), '7').error).toContain('gantt.snapMinutes')
  })

  it('3 つの数・並び（カンマ区切り）の欄も読める', () => {
    expect(applyLayoutField({}, field('text.widthSteps'), '100, 50, 25').patch).toEqual({ text: { widthSteps: [100, 50, 25] } })
    expect(applyLayoutField({}, field('text.widthSteps'), '10, 50, 25').error).toContain('text.widthSteps')
    const order = 'work, due, remind, meeting, request, quick, block, others'
    expect(applyLayoutField({}, field('rank'), order).patch).toEqual({ rank: order.split(', ') })
    expect(applyLayoutField({}, field('rank'), 'due, due').error).toContain('rank')
  })
})
