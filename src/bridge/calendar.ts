// パーサーの結果 → カレンダー（svelte-calendar-lib）の予定（doc-20 の 1.4・doc-21 の 3.4）。Obsidian に触れない。
import { KINDS } from 'mywork-design-tokens'
import {
  addDays,
  diffDays,
  endOfWeek,
  expandOccurrences,
  firstDate,
  formatTime,
  isEventLocked,
  itemAtLine,
  setProperty,
  type MdDocument,
  type TextChange,
  startOfWeek,
  lastDate,
  todayEntries,
  type Clock,
  type RRule,
  type TaskRef,
  type TimeValue,
  type VaultIndex,
} from 'mywork-md-parser'
import type { CalRole, CalendarItem, MoveTarget } from 'svelte-calendar-lib'
import type { IcsEvent } from '../ics/types'
import type { MyworkSettings } from '../settings/settings'
import { taskKey } from './dashboard'
import { fromMoveTarget, toCalTime } from './time'

type Range = { from: string; to: string }

/**
 * 表示（週・日・月）と、その表示を決める日（anchorDate）から、予定を作る日付の範囲（両端を含む）。
 * 月は、月のはじめの週の月曜から、月の終わりの週の日曜まで（月表示の格子の端まで）。
 */
export function calendarRange(view: 'week' | 'day' | 'month', anchorDate: string): Range {
  if (view === 'day') return { from: anchorDate, to: anchorDate }
  if (view === 'week') return { from: startOfWeek(anchorDate), to: endOfWeek(anchorDate) }
  const first = `${anchorDate.slice(0, 7)}-01`
  const nextMonthFirst = `${addDays(first, 31).slice(0, 7)}-01`
  return { from: startOfWeek(first), to: endOfWeek(addDays(nextMonthFirst, -1)) }
}

const isTimeValue = (v: unknown): v is TimeValue => typeof v === 'object' && v !== null && !Array.isArray(v) && 'type' in v
const isRRule = (v: unknown): v is RRule => typeof v === 'object' && v !== null && !Array.isArray(v) && 'freq' in v

/** メタ行の値（書き方が正しく、空でないときだけ） */
function metaValue(ref: TaskRef, prop: 'schedule' | 'plan' | 'due' | 'repeat'): unknown {
  const m = ref.item.props[prop]
  return m && m.valid && !m.empty ? m.value : null
}

/**
 * md の行（項目・会議メモの見出し）の、予定の場所（吹き出しに出す文字・行は 1 始まり）と、ロック（TASK-30）。
 * ロックは @EVENT_LOCK の行があるとき（値は見ない）。期限・影・繰り返しの回も、元の行のロックを使う
 */
function placeOf(path: string, line: number, node: Parameters<typeof isEventLocked>[0]): Pick<CalendarItem, 'where' | 'lock'> {
  return { where: `${path} ・ ${line + 1} 行目`, ...(isEventLocked(node) ? { lock: 'user' as const } : {}) }
}

/** 値が表示の範囲（両端を含む）にかかるか */
const overlaps = (v: TimeValue, r: Range): boolean => firstDate(v) <= r.to && lastDate(v) >= r.from

/**
 * 写し（持ち越しのダミー）の吹き出しに出す、元の予定の時間（TASK-89・質問-306）。
 * 日は M/D（先頭の 0 なし）、時刻は値の文字のまま。例: 11/9 10:00〜11:00
 */
export function originText(v: TimeValue): string {
  const md = (d: string): string => {
    const [, m, day] = d.split('-')
    return `${Number(m)}/${Number(day)}`
  }
  switch (v.type) {
    case 'date':
      return md(v.date)
    case 'instant':
      return `${md(v.date)} ${v.time}`
    case 'timeRange':
      return `${md(v.date)} ${v.start}〜${v.end}`
    case 'dateRange':
      return `${md(v.start)}〜${md(v.end)}`
    case 'dateTimeRange':
      return `${md(v.start.date)} ${v.start.time}〜${md(v.end.date)} ${v.end.time}`
  }
}

/** 実施日時の値から、カレンダーの役割（A1・5.2）。日付だけは、会議・枠なら band、ほかは todo */
function scheduleRole(v: TimeValue, kind: string, quickSlot: boolean): CalRole {
  switch (v.type) {
    case 'date':
      return kind === 'meeting' || kind === 'block' ? 'band' : 'todo'
    case 'instant':
      return 'line'
    case 'timeRange':
      return quickSlot ? 'quickSlot' : 'block'
    case 'dateRange':
    case 'dateTimeRange':
      return 'band'
  }
}

/**
 * 表示の範囲の予定を作る。
 * - 予定の行（entries）の実施日時：日付だけ→todo（会議・枠は band）・一瞬→line・時刻の範囲→block（小タスク枠は quickSlot）・日の範囲→band
 * - 会議メモ（見出し 1 の ##会議）の実施日時も、会議の予定として同じ決まりで出す
 * - 想定期間（実施日時がないとき）：日の範囲だけ band。時刻の範囲は出さない（ガントの仕事）
 * - 期限：日付だけ→deadlineChip、時刻つき→deadline（id は `<行の id>#due`）
 * - 他人の作業は出さない。完了・中止は出す（state で薄くなる）
 * - 持ち越し：元の予定は真として元の id・元の時刻のまま出す（ふつうの見た目）。今日の todo を写し（id は `<元の id>#carry`・dummyOf・origin・carriedDays）として足す（2026-11-28 の要望。ゴーストの廃止）
 * - 繰り返し：範囲で expandOccurrences し、各回を `<id>#<日付>` で出す（持ち越さない）
 * - ICS の予定：読み取り専用の会議として出す（TASK-22 で細かくする）
 * - 同じ会議を 1 つにまとめる：会議メモと同じ @EVENT の元の会議（md の行・ICS の予定）は出さない
 */
export function toCalendarItems(
  index: VaultIndex,
  range: Range,
  clock: Clock,
  ics: IcsEvent[],
  settings: MyworkSettings,
): CalendarItem[] {
  const items: CalendarItem[] = []

  // 持ち越し（今日が表示の範囲にあるときだけ）
  const carried = new Map<string, number>()
  if (clock.today >= range.from && clock.today <= range.to) {
    for (const e of todayEntries(index, clock.today, clock)) {
      if (e.carriedDays > 0) carried.set(taskKey(e.ref.path, e.ref.item.line), e.carriedDays)
    }
  }

  // 小タスク枠の「未完了 n 件」（Vault 全体の、終わっていない小タスク）
  const quickCount = index.tasks().filter((t) => t.item.kind === 'quick' && t.item.state !== 'done' && t.item.state !== 'cancelled').length

  const durationOf = (kind: string): number => (kind === 'quick' ? 15 : settings.parser.defaultDurationMin)

  // 同じ会議を 1 つにまとめる：会議メモ（見出し 1 の ##会議）の @EVENT と同じ @EVENT の元の会議
  // （md の会議の行・ICS の予定）は出さず、会議メモの方を出す
  const memoEvents = meetingMemoEvents(index)

  for (const ref of index.entries()) {
    const item = ref.item
    if (item.empty || item.kind === 'others') continue // 空のタスク・他人の作業は出さない
    const eventId = stringValue(item.props.event)
    if (eventId !== null && memoEvents.has(eventId)) continue
    const id = taskKey(ref.path, item.line)
    // 小タスク枠（##小タスク枠）の項目は、パーサーでは種類が作業のままだが、見た目・長さは小タスクにする
    const kind = item.quickSlot ? 'quick' : item.kind
    const people = item.props.people?.value
    // 属す見出しのレベル（1〜6）。見出しに属さない項目は入れない（TASK-59）
    const headingLevel = item.heading === null ? undefined : index.doc(ref.path)?.headings[item.heading]?.level
    const base = {
      ...(headingLevel !== undefined ? { headingDepth: headingLevel } : {}),
      title: item.title,
      shape: KINDS[kind],
      state: item.state ?? ('todo' as const),
      ...(kind === 'request' && Array.isArray(people) && people.length > 0 ? { person: people[0] } : {}),
      ...(ref.project ? { project: ref.project.name } : {}),
      durationMin: durationOf(kind),
      ...placeOf(ref.path, item.line, item),
    }
    const make = (itemId: string, role: CalRole, v: TimeValue, extra: Partial<CalendarItem> = {}): CalendarItem => ({
      ...base,
      id: itemId,
      role,
      time: toCalTime(v, role),
      rankKey: role === 'deadline' || role === 'deadlineChip' ? 'due' : KINDS[kind].rankKey,
      ...(v.tentative ? { tentative: true } : {}),
      ...(role === 'quickSlot' ? { quickCount } : {}),
      ...extra,
    })

    const schedule = metaValue(ref, 'schedule')
    const plan = metaValue(ref, 'plan')
    const due = metaValue(ref, 'due')
    const repeat = metaValue(ref, 'repeat')

    if (isTimeValue(schedule)) {
      if (isRRule(repeat)) {
        // 繰り返し：範囲の中の各回を別の id で出す
        for (const occ of expandOccurrences(schedule, repeat, range)) {
          items.push(make(`${id}#${firstDate(occ)}`, scheduleRole(occ, kind, item.quickSlot), occ, { immovable: 'repeat' }))
        }
      } else if (carried.has(id)) {
        // 持ち越し：元の予定は真として、元の id・元の時刻のまま出す（役割を問わず。ふつうの見た目）。
        // 今日の todo は写し（ダミー）。id は `<元の id>#carry`。写しの吹き出しに元の予定の時間（origin）を出す
        if (overlaps(schedule, range)) items.push(make(id, scheduleRole(schedule, kind, item.quickSlot), schedule))
        items.push(
          make(`${id}#carry`, 'todo', { type: 'date', date: clock.today, tentative: false }, {
            carriedDays: carried.get(id),
            dummyOf: id,
            origin: originText(schedule),
          }),
        )
      } else if (overlaps(schedule, range)) {
        items.push(make(id, scheduleRole(schedule, kind, item.quickSlot), schedule))
      }
    } else if (isTimeValue(plan) && plan.type === 'dateRange' && overlaps(plan, range)) {
      // 想定期間（実施日時がないとき）：日の範囲だけ band。時刻の範囲はガントの仕事。
      // id は #plan（動かしたら @想定期間 に書く。行の id のままだと @実施日時 に書いてしまう。TASK-35）
      items.push(make(`${id}#plan`, 'band', plan))
    }

    if (isTimeValue(due) && overlaps(due, range)) {
      const role: CalRole = due.type === 'date' ? 'deadlineChip' : 'deadline'
      items.push(make(`${id}#due`, role, due))
    }
  }

  // 会議メモ（見出し 1 の ##会議）：見出しの直下の実施日時を、会議の予定として出す
  for (const path of index.paths()) {
    const doc = index.doc(path)
    if (!doc) continue
    for (const h of doc.headings) {
      if (h.level !== 1 || h.kind !== 'meeting') continue
      const m = h.props.schedule
      const v = m && m.valid && !m.empty ? m.value : null
      if (!isTimeValue(v) || !overlaps(v, range)) continue
      const role = scheduleRole(v, 'meeting', false)
      items.push({
        id: taskKey(path, h.line),
        role,
        title: h.title,
        time: toCalTime(v, role),
        shape: KINDS.meeting,
        rankKey: KINDS.meeting.rankKey,
        state: 'todo',
        headingDepth: 1, // 会議メモの見出し 1 から作る予定は 1
        durationMin: durationOf('meeting'),
        ...(v.tentative ? { tentative: true } : {}),
        ...placeOf(path, h.line, h),
      })
    }
  }

  for (const ev of ics) {
    if (memoEvents.has(ev.uid)) continue
    const item = icsToItem(ev, range)
    if (item) items.push(item)
  }
  return items
}

/** @EVENT のメタ行の値（文字）。なければ・読めなければ・空なら null */
function stringValue(meta: { valid: boolean; empty: boolean; value: unknown } | undefined): string | null {
  return meta && meta.valid && !meta.empty && typeof meta.value === 'string' ? meta.value : null
}

/** 会議メモ（見出し 1 の ##会議）が持つ @EVENT の集まり（Vault 全体） */
export function meetingMemoEvents(index: VaultIndex): Set<string> {
  const ids = new Set<string>()
  for (const path of index.paths()) {
    for (const h of index.doc(path)?.headings ?? []) {
      if (h.level !== 1 || h.kind !== 'meeting') continue
      const id = stringValue(h.props.event)
      if (id !== null) ids.add(id)
    }
  }
  return ids
}

/** ICS の予定 → 読み取り専用の会議の予定（範囲の外なら null）。終日は band、時刻つきは block */
function icsToItem(ev: IcsEvent, range: Range): CalendarItem | null {
  const startDate = ev.start.slice(0, 10)
  const endDate = (ev.end ?? ev.start).slice(0, 10)
  if (startDate > range.to || endDate < range.from) return null
  const base = {
    id: `ics:${ev.uid}#${ev.start}`,
    title: ev.title,
    shape: KINDS.meeting,
    rankKey: KINDS.meeting.rankKey,
    state: 'todo' as const,
    readOnly: true,
    source: 'ics' as const,
    lock: 'ics' as const, // 取り込んだ予定は、ロックとして灰色にする（場所の文字は付けない）
  }
  if (ev.allDay) {
    return { ...base, role: 'band', time: startDate === endDate ? { type: 'date', date: startDate } : { type: 'dateRange', start: startDate, end: endDate } }
  }
  const startTime = ev.start.slice(11, 16)
  const endTime = ev.end ? ev.end.slice(11, 16) : startTime
  // 日をまたぐ予定は、始まりの時刻つきの band
  if (endDate !== startDate) {
    return { ...base, role: 'band', time: { type: 'dateRange', start: startDate, end: endDate, label: `${Number(startTime.slice(0, 2))}:${startTime.slice(3)}〜` } }
  }
  return { ...base, role: 'block', time: { type: 'range', date: startDate, start: startTime, end: endTime } }
}

// ---- ドラッグで動かしたときの書き換え ----

export const MSG_RECURRING = '繰り返しの回は動かせません。元の行の @実施日時 を直してください'
export const MSG_NOT_FOUND = 'タスクが見つかりませんでした'
export const MSG_ICS = '取り込んだ予定は動かせません'

/** カレンダーの id（`<パス>#<行>`・`#due`・`#<日付>`）を分ける。ICS の id・形の違う id は null */
export function parseCalendarId(id: string): { path: string; line: number; suffix: string | null } | null {
  if (id.startsWith('ics:')) return null
  const m = id.match(/^(.*)#(\d+)(?:#(.+))?$/)
  return m ? { path: m[1], line: Number(m[2]), suffix: m[3] ?? null } : null
}

/**
 * カレンダーの id から、元の行の鍵（`<パス>#<行>`）を返す（TASK-90）。写し（#carry）・期限（#due）・想定期間（#plan）の印は落とす。
 * 写しの操作は、この鍵で元の行に書く（写しはデータを持たない）。ICS など読めない id は null
 */
export function lineIdOf(id: string): string | null {
  const key = parseCalendarId(id)
  return key ? taskKey(key.path, key.line) : null
}

/**
 * 同じ行を指す動きが、真（印のないもの）と写し（#carry）の両方にあるとき、写しを落とす（TASK-90）。
 * 真がなく写しだけなら残す。順序は元のまま。真と写しを同時に動かすと、同じ行に 2 回書くことになるため。
 */
export function dropShadowedMoves(moves: { id: string; to: MoveTarget }[]): { id: string; to: MoveTarget }[] {
  const realLines = new Set(
    moves.filter((m) => parseCalendarId(m.id)?.suffix !== 'carry').map((m) => lineIdOf(m.id)),
  )
  return moves.filter((m) => {
    if (parseCalendarId(m.id)?.suffix !== 'carry') return true
    const line = lineIdOf(m.id)
    return line === null || !realLines.has(line)
  })
}

/** 動かせる id の後ろの印。なし（@実施日時）・'due'（@期限）・'plan'（@想定期間の帯）・'carry'（持ち越しの写し。元の行の @実施日時を書く） */
export type MoveSuffix = 'due' | 'plan' | 'carry' | null

/** 動かせる印か（繰り返しの回の日付は動かさない。持ち越しの写し #carry は元の行の @実施日時を動かす） */
export function isMovableSuffix(suffix: string | null): suffix is MoveSuffix {
  return suffix === null || suffix === 'due' || suffix === 'plan' || suffix === 'carry'
}

/**
 * 動かした先の値を、元の値の形に合わせる（TASK-35）。
 * - 日をまたぐ時刻の範囲（dateTimeRange）の帯を日の範囲（dateRange）へ動かしたら、時刻は元のまま、日だけを同じ日数ずらす
 * - 元の値が仮（tentative）なら、仮のまま
 */
export function keepShape(current: TimeValue | null, moved: TimeValue): TimeValue {
  let v: TimeValue = moved
  if (current?.type === 'dateTimeRange' && moved.type === 'dateRange') {
    const days = diffDays(moved.start, current.start.date)
    v = {
      type: 'dateTimeRange',
      start: { date: addDays(current.start.date, days), time: current.start.time },
      end: { date: addDays(current.end.date, days), time: current.end.time },
      tentative: false,
    }
  }
  return current?.tentative ? { ...v, tentative: true } : v
}

export type MoveResult ={ ok: true; path: string; changes: TextChange[] } | { ok: false; message: string }

/**
 * 1 つの文書の中で、line の項目（または会議メモの見出し 1）の時間を to に書き換える変更を作る。
 * suffix が 'due' なら @期限、'plan' なら @想定期間（想定期間の帯。TASK-35）、なければ @実施日時。
 * 見出し 1 なら、見出しの直下の @実施日時（setProperty の heading）。
 */
export function planMove(doc: MdDocument, line: number, suffix: MoveSuffix, to: MoveTarget): TextChange[] | null {
  // 期限は一瞬か日付だけ。時刻の範囲を渡されたら、始まりの時刻の一瞬にする
  const moved = suffix === 'due' && to.type === 'range' ? fromMoveTarget({ type: 'instant', date: to.date, time: to.start }) : fromMoveTarget(to)
  const prop = suffix === 'due' ? 'due' : suffix === 'plan' ? 'plan' : 'schedule'
  const item = itemAtLine(doc, line)
  const m = item?.props[prop]
  const current = m && m.valid && !m.empty && isTimeValue(m.value) ? m.value : null
  const raw = formatTime(keepShape(current, moved))
  if (item && (item.role === 'task' || item.isEntry)) return setProperty(doc, { item: item.id }, prop, raw)
  if (suffix === 'plan') return null // 想定期間は項目にだけ書く
  const heading = doc.headings.find((h) => h.line === line && h.level === 1 && h.kind === 'meeting')
  if (heading && prop === 'schedule') return setProperty(doc, { heading: heading.index }, prop, raw)
  return null
}

/** id の項目を to へ動かす変更。動かせないときは、知らせの文つき */
export function resolveMove(index: VaultIndex, id: string, to: MoveTarget): MoveResult {
  if (id.startsWith('ics:')) return { ok: false, message: MSG_ICS }
  const key = parseCalendarId(id)
  if (!key) return { ok: false, message: MSG_NOT_FOUND }
  if (!isMovableSuffix(key.suffix)) {
    return { ok: false, message: /^\d{4}-\d{2}-\d{2}$/.test(key.suffix ?? '') ? MSG_RECURRING : MSG_NOT_FOUND }
  }
  const doc = index.doc(key.path)
  const changes = doc ? planMove(doc, key.line, key.suffix, to) : null
  return changes ? { ok: true, path: key.path, changes } : { ok: false, message: MSG_NOT_FOUND }
}

/**
 * まとめて動かしたあとの知らせ（TASK-34）。動かした数と、動かせなかった数から文を作る。
 * 0 件（moves が空）のときは知らせない（null）
 */
export function moveManyMessage(moved: number, failed: number): string | null {
  if (moved + failed === 0) return null
  return failed === 0 ? `${moved} 件を動かしました` : `${moved} 件を動かしました（${failed} 件は動かせませんでした）`
}

/** doc-21 の 3.4 の形：動かせないときは null（知らせの文は resolveMove） */
export function calendarMoveToChanges(index: VaultIndex, id: string, to: MoveTarget): { path: string; changes: TextChange[] } | null {
  const r = resolveMove(index, id, to)
  return r.ok ? { path: r.path, changes: r.changes } : null
}
