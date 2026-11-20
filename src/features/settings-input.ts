import { DEFAULT_LAYOUT_RULES, mergeLayoutRules, STATES, type LayoutRules, type LayoutRulesPatch, type StateId } from 'mywork-design-tokens'
import type { QuickDayPreset } from 'mywork-md-parser'
import type { TagColor, TagStyle } from 'mywork-md-editor'

// 設定画面の入力の確かめ（純粋な関数。Obsidian には触れない）。正しくない値は null かエラーの文を返し、呼ぶ側は保存しない。

/** すぐ選べる日の数の上限 */
export const QUICK_DAY_LIMIT = 6

/**
 * フォルダの項目：前後の空白と先頭の / を除き、末尾に / を 1 つ付けてそろえる（`案件` → `案件/`）。
 * 空は空のまま（Vault の直下・「なし」の意味）。
 */
export function normalizeFolder(text: string): string {
  const t = text.trim().replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/')
  if (t === '' || t === '/') return ''
  return t.endsWith('/') ? t : `${t}/`
}

const TIME = /^(\d{1,2}):(\d{2})$/

/** 'H:MM'・'HH:MM' → 'HH:MM'。時刻でなければ null */
export function normalizeTime(text: string): string | null {
  const m = TIME.exec(text.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return `${String(h).padStart(2, '0')}:${m[2]}`
}

export const TIME_FORMAT_ERROR = '時刻は 09:00 の形で入れてください'
export const TIME_ORDER_ERROR = '始まりは終わりより前にしてください'

/** 始まりと終わり（営業時間・昼休み）を確かめる。正しければ 'HH:MM' にそろえた値を返す */
export function checkTimeRange(start: string, end: string): { ok: true; start: string; end: string } | { ok: false; error: string } {
  const s = normalizeTime(start)
  const e = normalizeTime(end)
  if (s === null || e === null) return { ok: false, error: TIME_FORMAT_ERROR }
  if (s >= e) return { ok: false, error: TIME_ORDER_ERROR }
  return { ok: true, start: s, end: e }
}

/** 1 以上の整数。そうでなければ null（1 つのファイルに置く案件の目安の数・作業の長さの初期値） */
export function parsePositiveInt(text: string): number | null {
  const t = text.trim()
  if (!/^\d+$/.test(t)) return null
  const n = Number(t)
  return n >= 1 && Number.isSafeInteger(n) ? n : null
}

export const POSITIVE_INT_ERROR = '1 以上の整数にしてください'

/** 会社の休み：1 行に 1 つ、YYYY-MM-DD。空行は無視し、重複は 1 つにして日付の順に並べる */
export function parseHolidays(text: string): { dates: string[]; error: string | null } {
  const dates = new Set<string>()
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line === '') continue
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(line)
    const d = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null
    if (!m || !d || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) {
      return { dates: [], error: `日付は 2026-12-29 の形で入れてください（${line}）` }
    }
    dates.add(line)
  }
  return { dates: [...dates].sort(), error: null }
}

/** 「所属の行に出さない見出し」：カンマか改行で区切る。空は除き、重複は 1 つにする */
export function parseList(text: string): string[] {
  return [...new Set(text.split(/[,、\n]/).map((s) => s.trim()).filter((s) => s !== ''))]
}

// ---- すぐ選べる日 ----

/** 設定画面で選べる日の候補（ここにない値が設定に入っていても、そのまま残して出す） */
export const QUICK_DAY_CHOICES: ReadonlyArray<{ id: QuickDayPreset; label: string }> = [
  { id: 'today', label: '今日' },
  { id: 'tomorrow', label: '明日' },
  { id: 'bd+5', label: '5 営業日後' },
  { id: 'bd+10', label: '10 営業日後' },
  { id: 'thisFriday', label: '今週の金曜' },
  { id: 'nextMonday', label: '次の月曜' },
  { id: 'd+7', label: '7 日後' },
  { id: 'endOfMonth', label: '今月末' },
]

/** 選べる日の表に出す行：候補すべて、それに設定にだけある値 */
export function quickDayRows(current: readonly QuickDayPreset[]): Array<{ id: QuickDayPreset; label: string; on: boolean }> {
  const known = new Set<string>(QUICK_DAY_CHOICES.map((c) => c.id))
  const extra = current.filter((p) => !known.has(p)).map((p) => ({ id: p, label: p }))
  return [...QUICK_DAY_CHOICES, ...extra].map((c) => ({ ...c, on: current.includes(c.id) }))
}

/** 1 つの日を ON／OFF する。6 つを超える ON は受けない（presets は変えない）。並びは候補の並び */
export function toggleQuickDay(
  current: readonly QuickDayPreset[],
  id: QuickDayPreset,
  on: boolean,
): { presets: QuickDayPreset[]; error: string | null } {
  const set = new Set(current)
  if (on) set.add(id)
  else set.delete(id)
  if (set.size > QUICK_DAY_LIMIT) return { presets: [...current], error: `すぐ選べる日は ${QUICK_DAY_LIMIT} つまでです` }
  const order = quickDayRows(current).map((r) => r.id)
  return { presets: order.filter((p) => set.has(p)), error: null }
}

// ---- 状態を回す順 ----

/** 状態の並び：回す順の状態（ON）を先に、そのあと回さない状態（OFF）を決まった順で */
export function stateRows(cycle: readonly StateId[]): Array<{ id: StateId; label: string; on: boolean }> {
  const all = Object.keys(STATES) as StateId[]
  const off = all.filter((s) => !cycle.includes(s))
  return [...cycle, ...off].map((id) => ({ id, label: STATES[id].label, on: cycle.includes(id) }))
}

export const STATE_MIN_ERROR = '状態は 2 つ以上、回す順に入れてください'

/** 回す順の中で 1 つ前（delta -1）・後（+1）に動かす。端なら変えない */
export function moveState(cycle: readonly StateId[], id: StateId, delta: -1 | 1): StateId[] {
  const at = cycle.indexOf(id)
  const to = at + delta
  if (at < 0 || to < 0 || to >= cycle.length) return [...cycle]
  const next = [...cycle]
  ;[next[at], next[to]] = [next[to], next[at]]
  return next
}

/** 状態を回す順に入れる（最後に足す）・外す。2 つ未満になる外しは受けない */
export function setStateOn(cycle: readonly StateId[], id: StateId, on: boolean): { cycle: StateId[]; error: string | null } {
  if (on) return { cycle: cycle.includes(id) ? [...cycle] : [...cycle, id], error: null }
  const next = cycle.filter((s) => s !== id)
  if (next.length < 2) return { cycle: [...cycle], error: STATE_MIN_ERROR }
  return { cycle: next, error: null }
}

// ---- タグの見た目 ----

/** 線の色（種類の 6 色） */
export const TAG_COLORS: ReadonlyArray<TagColor> = ['work', 'quick', 'meeting', 'block', 'request', 'remind']

export interface TagAdd {
  styles: TagStyle[]
  error: string | null
}

/** タグを 1 行足す（`#` は付けても付けなくてもよい）。空・空白や # を含む・すでにある名前は受けない */
export function addTagStyle(styles: readonly TagStyle[], name: string): TagAdd {
  const tag = name.trim().replace(/^#/, '')
  if (tag === '') return { styles: [...styles], error: 'タグの名前を入れてください' }
  if (/[\s#]/.test(tag)) return { styles: [...styles], error: 'タグの名前に空白と # は使えません' }
  if (styles.some((s) => s.tag === tag)) return { styles: [...styles], error: `#${tag} はもう表にあります` }
  return { styles: [...styles, { tag, inherit: true, color: 'work', background: false, collapsed: false }], error: null }
}

/** タグの 1 行を直す（tag の名前で探す）。ない名前は何も変えない */
export function updateTagStyle(styles: readonly TagStyle[], tag: string, patch: Partial<Omit<TagStyle, 'tag'>>): TagStyle[] {
  return styles.map((s) => (s.tag === tag ? { ...s, ...patch } : s))
}

export function removeTagStyle(styles: readonly TagStyle[], tag: string): TagStyle[] {
  return styles.filter((s) => s.tag !== tag)
}

/** 使える属性（エディタの行の要素に付く） */
export const CSS_ATTRIBUTES = ['data-md-tags', 'data-md-scope', 'data-md-kind'] as const

/** CSS の見本の 1 行（コピーできる）。表の最初のタグの名前で作る。なければ MTGメモ */
export function cssSample(styles: readonly TagStyle[]): string {
  const tag = styles[0]?.tag ?? 'MTGメモ'
  return `[data-md-scope~="${tag}"] { /* ここに書く */ }`
}

/** Obsidian の CSS スニペットのフォルダ（Vault の設定のフォルダの中） */
export function snippetsFolder(configDir: string): string {
  return `${configDir.replace(/\/+$/, '')}/snippets`
}

// ---- 上級：表示の決まり（LayoutRules の上書き） ----

export type LayoutKind = 'int' | 'list'

/** 画面に出す 1 欄（rank と、各まとまりの項目） */
export interface LayoutField {
  /** 'rank' か 'cal.shortEventPx' のような名前 */
  path: string
  section: string | null
  key: string
  kind: LayoutKind
}

/** 既定の LayoutRules の形から、欄の一覧を作る。rank・widthSteps は「,」で区切った 1 欄 */
export function layoutFields(): LayoutField[] {
  const fields: LayoutField[] = [{ path: 'rank', section: null, key: 'rank', kind: 'list' }]
  for (const [section, group] of Object.entries(DEFAULT_LAYOUT_RULES)) {
    if (section === 'rank') continue
    for (const [key, v] of Object.entries(group as Record<string, unknown>)) {
      fields.push({ path: `${section}.${key}`, section, key, kind: Array.isArray(v) ? 'list' : 'int' })
    }
  }
  return fields
}

/** 今の（上書きを重ねた）値を、欄に出す文字にする */
export function layoutText(rules: LayoutRules, f: LayoutField): string {
  const v = f.section === null ? rules.rank : (rules[f.section as Exclude<keyof LayoutRules, 'rank'>] as unknown as Record<string, unknown>)[f.key]
  return Array.isArray(v) ? v.join(', ') : String(v)
}

/** 欄の文字を、mergeLayoutRules に渡す値にする（数に読めない文字は、文のまま渡して mergeLayoutRules に断らせる） */
function layoutValue(text: string, kind: LayoutKind): unknown {
  const t = text.trim()
  if (kind === 'list') {
    const items = t === '' ? [] : t.split(/\s*,\s*/)
    return items.every((s) => /^\d+$/.test(s)) && items.length > 0 ? items.map(Number) : items
  }
  return /^-?\d+$/.test(t) ? Number(t) : t
}

/**
 * 1 欄を直す。mergeLayoutRules にその 1 欄だけを渡し、正しくなければ、その文を error に入れて patch は変えない。
 * 正しければ patch に入れた新しい patch を返す（既定と同じ値になったら、その欄は patch から外す）。
 */
export function applyLayoutField(patch: LayoutRulesPatch, f: LayoutField, text: string): { patch: LayoutRulesPatch; error: string | null } {
  const value = layoutValue(text, f.kind)
  const probe = f.section === null ? { rank: value } : { [f.section]: { [f.key]: value } }
  const { rules, errors } = mergeLayoutRules(DEFAULT_LAYOUT_RULES, probe)
  if (errors.length > 0) return { patch, error: errors[0] }
  const next = structuredClone(patch) as Record<string, unknown>
  const good = f.section === null ? rules.rank : (rules[f.section as Exclude<keyof LayoutRules, 'rank'>] as unknown as Record<string, unknown>)[f.key]
  const def = f.section === null ? DEFAULT_LAYOUT_RULES.rank : (DEFAULT_LAYOUT_RULES[f.section as Exclude<keyof LayoutRules, 'rank'>] as unknown as Record<string, unknown>)[f.key]
  const same = JSON.stringify(good) === JSON.stringify(def)
  if (f.section === null) {
    if (same) delete next.rank
    else next.rank = good
  } else {
    const sec = { ...((next[f.section] as Record<string, unknown> | undefined) ?? {}) }
    if (same) delete sec[f.key]
    else sec[f.key] = good
    if (Object.keys(sec).length === 0) delete next[f.section]
    else next[f.section] = sec
  }
  return { patch: next as LayoutRulesPatch, error: null }
}
