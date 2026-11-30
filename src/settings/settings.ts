import { DEFAULT_SETTINGS as PARSER_DEFAULTS, withDefaults } from 'mywork-md-parser'
import type { ParserSettings, QuickDayPreset, QueryConditions } from 'mywork-md-parser'
import { DEFAULT_EDITOR_SETTINGS, TIME_STEP_CHOICES } from 'mywork-md-editor'
import type { TagStyle } from 'mywork-md-editor'
import type { LayoutRulesPatch } from 'mywork-design-tokens'

/** 保存したマイビュー（名前と条件。builtin は組み込みのビュー） */
export interface SavedViewData {
  name: string
  conditions: QueryConditions
  builtin: boolean
}

/** ガントの見た目（行の高さ・文字の大きさ・字下げの幅。px）。ない項目は ganttchart の既定 */
export interface GanttLookSetting {
  rowPx?: number
  fontPx?: number
  indentPx?: number
}

/** ガントの見た目の範囲と既定（設定ページの入力と、保存された値の確かめに使う。ganttchart の LOOK_SPEC と同じ値） */
export const GANTT_LOOK_SPEC: Record<keyof GanttLookSetting, { label: string; def: number; min: number; max: number }> = {
  rowPx: { label: '行の高さ（px）', def: 24, min: 20, max: 40 },
  fontPx: { label: '文字の大きさ（px）', def: 12, min: 10, max: 16 },
  indentPx: { label: '字下げの幅（px）', def: 18, min: 8, max: 32 },
}

/** 保存された見た目：数で、範囲に入る項目だけを残す。ほかは捨てる */
export function validGanttLook(v: unknown): GanttLookSetting {
  const out: GanttLookSetting = {}
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return out
  const src = v as Record<string, unknown>
  for (const key of Object.keys(GANTT_LOOK_SPEC) as (keyof GanttLookSetting)[]) {
    const n = src[key]
    const s = GANTT_LOOK_SPEC[key]
    if (typeof n === 'number' && Number.isFinite(n) && n >= s.min && n <= s.max) out[key] = n
  }
  return out
}

/** 設定の全体（doc-20 の 1.2・doc-21 の 3.2）。設定画面は TASK-19 */
export interface MyworkSettings {
  parser: ParserSettings
  quickDays: QuickDayPreset[]
  /** 日時ヘルパーの時刻の刻み（分。5・10・15・30・60 のどれか。TASK-84。既定 15） */
  timeStepMinutes: number
  askGoalOnStart: boolean
  shelfOpenLimit: number
  templateFolder: string
  projectTemplateFile: string
  tagStyles: TagStyle[]
  layoutRules: LayoutRulesPatch
  /** md の変更をビューに出すまでの待ち（ミリ秒。50・100・150・200・300・500・1000 のどれか。既定 150。TASK-96） */
  refreshDelayMs: number
  notifications: boolean
  ics: { mode: 'manual' | 'url'; folder: string; url: string }
  /** showFileRows：ツリーのいちばん上に、案件の md ファイルの行を出す（既定 ON。TASK-103）。showSpecialProjects：Vault 全体・フォルダ・条件のとき、特別なファイル（_その他・_calendar）の案件も出す（既定 OFF。TASK-104） */
  gantt: { writeTarget: 'plan' | 'schedule'; scale: 'day' | 'halfDay' | 'threeHours' | 'hour'; look: GanttLookSetting; showFileRows: boolean; showSpecialProjects: boolean }
  /** overlapMore：時間の欄で重なった予定を「＋n」にまとめる（既定 OFF＝全部並べる。2026-11-30 の要望・TASK-111） */
  calendar: { showWeekend: boolean; showLineTime: boolean; showTodo: boolean; showCarry: boolean; showAllday: boolean; overlapMore: boolean }
  dashboard: {
    sortMode: 'priority' | 'nextMilestone' | 'standard'
    /** 並びの既定を「優先度」に移し終えたか（今までの利用者の「標準」を 1 回だけ優先度へ移す。TASK-71） */
    sortModeMigrated: boolean
    views: SavedViewData[]
    currentView: string
    /** 案件をフォルダごとにまとめる（案件タブの「見え方」） */
    groupByFolder: boolean
  }
  recentShelves: string[]
}

/** 既定の設定。parser は markdownParser の既定のまま（置き場所・時間の値が doc-20 の 1.2 の表と同じ） */
export const DEFAULT_SETTINGS: Readonly<MyworkSettings> = Object.freeze<MyworkSettings>({
  parser: PARSER_DEFAULTS,
  quickDays: DEFAULT_EDITOR_SETTINGS.quickDays,
  timeStepMinutes: DEFAULT_EDITOR_SETTINGS.timeStepMinutes,
  askGoalOnStart: DEFAULT_EDITOR_SETTINGS.askGoalOnStart,
  shelfOpenLimit: 10,
  templateFolder: '',
  projectTemplateFile: '',
  tagStyles: DEFAULT_EDITOR_SETTINGS.tagStyles,
  layoutRules: {},
  refreshDelayMs: 150,
  notifications: true,
  ics: { mode: 'manual', folder: '外部予定/', url: '' },
  gantt: { writeTarget: 'plan', scale: 'day', look: {}, showFileRows: true, showSpecialProjects: false },
  calendar: { showWeekend: true, showLineTime: false, showTodo: true, showCarry: true, showAllday: true, overlapMore: false },
  dashboard: { sortMode: 'priority', sortModeMigrated: false, views: [], currentView: '', groupByFolder: false },
  recentShelves: [],
})

// ---- 検証の表（キーは「親.子」のパス） ----

/** 決まった値だけを受ける項目 */
const ENUMS: Record<string, readonly string[]> = {
  'ics.mode': ['manual', 'url'],
  'gantt.writeTarget': ['plan', 'schedule'],
  'gantt.scale': ['day', 'halfDay', 'threeHours', 'hour'],
  'dashboard.sortMode': ['priority', 'nextMilestone', 'standard'],
}

/** md の変更をビューに出すまでの待ち（ミリ秒）の選べる値（TASK-96。横断調査の質問-402。0 は入れない） */
export const REFRESH_DELAY_CHOICES: readonly number[] = [50, 100, 150, 200, 300, 500, 1000]

/** 決まった数だけを受ける項目（TASK-84。時刻の刻みは部品の選べる値 5・10・15・30・60 分） */
const NUMBER_ENUMS: Record<string, readonly number[]> = {
  timeStepMinutes: TIME_STEP_CHOICES,
  refreshDelayMs: REFRESH_DELAY_CHOICES,
}

/** 配列の中身の種類（string の配列か、オブジェクトの配列か）。表にない配列は受けない */
const ARRAY_ITEMS: Record<string, 'string' | 'object'> = {
  'parser.extraHolidays': 'string',
  'parser.hiddenHeadings': 'string',
  'parser.stateCycle': 'string',
  quickDays: 'string',
  tagStyles: 'object',
  'dashboard.views': 'object',
  recentShelves: 'string',
}

/** 中身を LayoutRules など別の場所で検証するので、オブジェクトならそのまま受ける項目 */
const OPAQUE_OBJECTS = new Set(['layoutRules'])

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** 昼休み：{ start, end }（どちらも文字）か null */
function isLunch(v: unknown): boolean {
  if (v === null) return true
  return isPlainObject(v) && typeof v.start === 'string' && typeof v.end === 'string'
}

/**
 * 既定（base）の形に沿って、保存された値（saved）を重ねる。
 * 型の違う項目は base のまま errors に入れる。base にない（知らない）項目は捨てる。
 */
function mergeInto(base: Record<string, unknown>, saved: Record<string, unknown>, prefix: string, errors: string[]): void {
  for (const key of Object.keys(base)) {
    const sv = saved[key]
    if (sv === undefined) continue
    const path = prefix ? `${prefix}.${key}` : key
    const bv = base[key]

    if (path === 'parser.lunch') {
      if (isLunch(sv)) base[key] = sv
      else errors.push(`${path}: { start, end } か null が必要です`)
    } else if (path === 'gantt.look') {
      // 範囲に入る数の項目だけ使い、ほかは捨てる（既定として読む）
      base[key] = validGanttLook(sv)
    } else if (OPAQUE_OBJECTS.has(path)) {
      if (isPlainObject(sv)) base[key] = structuredClone(sv)
      else errors.push(`${path}: オブジェクトが必要です`)
    } else if (Array.isArray(bv)) {
      const kind = ARRAY_ITEMS[path]
      const ok = Array.isArray(sv) && kind !== undefined && sv.every((x) => (kind === 'string' ? typeof x === 'string' : isPlainObject(x)))
      if (ok) base[key] = structuredClone(sv)
      else errors.push(`${path}: ${kind === 'string' ? '文字の配列' : 'オブジェクトの配列'}が必要です`)
    } else if (isPlainObject(bv)) {
      if (isPlainObject(sv)) mergeInto(bv, sv, path, errors)
      else errors.push(`${path}: オブジェクトが必要です`)
    } else if (typeof sv !== typeof bv) {
      errors.push(`${path}: ${typeof bv} が必要です（${typeof sv} が入っていた）`)
    } else if (ENUMS[path] && !ENUMS[path].includes(sv as string)) {
      errors.push(`${path}: ${ENUMS[path].join('・')} のどれかが必要です`)
    } else if (NUMBER_ENUMS[path] && !NUMBER_ENUMS[path].includes(sv as number)) {
      errors.push(`${path}: ${NUMBER_ENUMS[path].join('・')} のどれかが必要です`)
    } else if (typeof sv === 'number' && !Number.isFinite(sv)) {
      errors.push(`${path}: 有限の数が必要です`)
    } else {
      base[key] = sv
    }
  }
}

/**
 * 保存された値を既定にかぶせる。型の違う項目は既定のまま（errors に入れる）。知らない項目は捨てる。
 * saved が undefined・null のときは既定そのまま（errors なし。新しい利用者なので、並びの移行は済みとする）。
 * 並びの既定の移行（TASK-71）：sortModeMigrated が true でない保存値は、sortMode が 'standard' なら 'priority' にして
 * sortModeMigrated を true にする（migrated: true。呼び出し側が保存し直す）。'nextMilestone' は保つ。true なら何もしない。
 */
export function mergeSettings(saved: unknown): { settings: MyworkSettings; errors: string[]; migrated: boolean } {
  // 既定を複製して書き換える（既定そのものは凍ったまま触らない）
  const settings = structuredClone(DEFAULT_SETTINGS) as MyworkSettings
  settings.parser = withDefaults()
  const errors: string[] = []
  if (saved === undefined || saved === null) {
    settings.dashboard.sortModeMigrated = true
    return { settings, errors, migrated: false }
  }
  if (!isPlainObject(saved)) {
    settings.dashboard.sortModeMigrated = true
    return { settings, errors: ['設定: オブジェクトが必要です'], migrated: false }
  }
  mergeInto(settings as unknown as Record<string, unknown>, saved, '', errors)
  // boolean でない値は errors に入って false のまま。true でなければ移行を行う
  let migrated = false
  if (!settings.dashboard.sortModeMigrated) {
    if (settings.dashboard.sortMode === 'standard') settings.dashboard.sortMode = 'priority'
    settings.dashboard.sortModeMigrated = true
    migrated = true
  }
  return { settings, errors, migrated }
}
