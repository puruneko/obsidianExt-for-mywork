import { DEFAULT_SETTINGS as PARSER_DEFAULTS, withDefaults } from 'mywork-md-parser'
import type { ParserSettings, QuickDayPreset, QueryConditions } from 'mywork-md-parser'
import { DEFAULT_EDITOR_SETTINGS } from 'mywork-md-editor'
import type { TagStyle } from 'mywork-md-editor'
import type { LayoutRulesPatch } from 'mywork-design-tokens'

/** 保存したマイビュー（名前と条件。builtin は組み込みのビュー） */
export interface SavedViewData {
  name: string
  conditions: QueryConditions
  builtin: boolean
}

/** 設定の全体（doc-20 の 1.2・doc-21 の 3.2）。設定画面は TASK-19 */
export interface MyworkSettings {
  parser: ParserSettings
  weeklyReportFolder: string
  quickDays: QuickDayPreset[]
  dateHintEnabled: boolean
  askGoalOnStart: boolean
  shelfOpenLimit: number
  templateFolder: string
  projectTemplateFile: string
  tagStyles: TagStyle[]
  layoutRules: LayoutRulesPatch
  notifications: boolean
  ics: { mode: 'manual' | 'url'; folder: string; url: string }
  gantt: { writeTarget: 'plan' | 'schedule'; scale: 'day' | 'halfDay' | 'threeHours' | 'hour' }
  dashboard: {
    sortMode: 'priority' | 'nextMilestone' | 'standard'
    views: SavedViewData[]
    currentView: string
  }
  recentShelves: string[]
}

/** 既定の設定。parser は markdownParser の既定のまま（置き場所・時間の値が doc-20 の 1.2 の表と同じ） */
export const DEFAULT_SETTINGS: Readonly<MyworkSettings> = Object.freeze<MyworkSettings>({
  parser: PARSER_DEFAULTS,
  weeklyReportFolder: '週報/',
  quickDays: DEFAULT_EDITOR_SETTINGS.quickDays,
  dateHintEnabled: DEFAULT_EDITOR_SETTINGS.dateHintEnabled,
  askGoalOnStart: DEFAULT_EDITOR_SETTINGS.askGoalOnStart,
  shelfOpenLimit: 10,
  templateFolder: '',
  projectTemplateFile: '',
  tagStyles: DEFAULT_EDITOR_SETTINGS.tagStyles,
  layoutRules: {},
  notifications: true,
  ics: { mode: 'manual', folder: '外部予定/', url: '' },
  gantt: { writeTarget: 'plan', scale: 'day' },
  dashboard: { sortMode: 'standard', views: [], currentView: '' },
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
    } else if (typeof sv === 'number' && !Number.isFinite(sv)) {
      errors.push(`${path}: 有限の数が必要です`)
    } else {
      base[key] = sv
    }
  }
}

/**
 * 保存された値を既定にかぶせる。型の違う項目は既定のまま（errors に入れる）。知らない項目は捨てる。
 * saved が undefined・null のときは既定そのまま（errors なし）。
 */
export function mergeSettings(saved: unknown): { settings: MyworkSettings; errors: string[] } {
  // 既定を複製して書き換える（既定そのものは凍ったまま触らない）
  const settings = structuredClone(DEFAULT_SETTINGS) as MyworkSettings
  settings.parser = withDefaults()
  const errors: string[] = []
  if (saved === undefined || saved === null) return { settings, errors }
  if (!isPlainObject(saved)) {
    return { settings, errors: ['設定: オブジェクトが必要です'] }
  }
  mergeInto(settings as unknown as Record<string, unknown>, saved, '', errors)
  return { settings, errors }
}
