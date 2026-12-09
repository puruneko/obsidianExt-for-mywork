// パーサーの結果 → ガント（svelte-gantt-lib）の行（doc-20 の 1.4・doc-21 の 3.4）。Obsidian に触れない。
import { KINDS } from 'mywork-design-tokens'
import {
  classifyFile,
  formatTime,
  type Scope,
  groupsOf,
  itemAtLine,
  listProjects,
  projectHead,
  setProperty,
  type Clock,
  type HeadingNode,
  type ItemNode,
  type MdDocument,
  type MetaLine,
  type ProjectNode,
  type PropName,
  type TextChange,
  type TimeValue,
  type VaultIndex,
} from 'mywork-md-parser'
import type { GanttField, GanttRow, GanttSpan } from 'svelte-gantt-lib'
import { parseTaskKey, taskKey } from './dashboard'
import { lockedAt } from './lock'
import { fromGanttSpan, toGanttSpan } from './time'

/** ガントに出す範囲：1 つの案件（カーソルのある案件）か、案件ファイルの全部の案件（閉じた案件を除く） */
export type GanttMode =
  | { type: 'project'; project: ProjectNode }
  | { type: 'shelf'; path: string }
  /** 「対象」で絞った案件（Vault 全体・フォルダ・条件）。keys が null でなければ、タスク・予定の行のうち id が keys にあるものだけを出す */
  | { type: 'projects'; projects: ProjectNode[]; keys: Set<string> | null }

type PropBag = Partial<Record<PropName, MetaLine>>

/** 項目・見出しの時間のメタ行（plan・schedule・due）の値。読めない・空なら null */
function timeOf(props: PropBag, name: 'plan' | 'schedule' | 'due'): TimeValue | null {
  const m = props[name]
  const v = m && m.valid && !m.empty ? m.value : null
  return typeof v === 'object' && v !== null && !Array.isArray(v) && 'type' in v ? (v as TimeValue) : null
}

const spanOf = (v: TimeValue | null): GanttSpan | null => (v ? toGanttSpan(v) : null)

/**
 * 案件 1 つの中の行（md の上からの順）。baseDepth・baseParent は、案件の行の下に入れるときの深さと親。
 * 期限が過ぎた印の文字は、ganttchart が today から作る（ganttchart の TASK-10 で GanttRow.dueOverdueText はなくなった）。clock は今は使わない。
 */
function projectRows(index: VaultIndex, p: ProjectNode, _clock: Clock, baseDepth: number, baseParent: string | null): GanttRow[] {
  const doc = index.doc(p.path)
  if (!doc) return []
  // どの案件にもある見出し（設定の hiddenHeadings。既定は「タスク」）と、案件の「メモ」は、まとまりの行にしない
  const hidden = new Set([...index.settings.hiddenHeadings, 'メモ'])
  const groups = new Map(groupsOf(doc, p).map((g) => [g.item, g]))

  type Entry = { line: number; heading: HeadingNode } | { line: number; item: ItemNode }
  const entries: Entry[] = []
  // どの案件にもある見出し（タスク・メモ）は出さない。案件の見出し 1 自身も出さない。
  // ファイル名の案件（H1 のないファイル。p.file）の「案件の行」は 0 行目で、見出しではない（0 行目から中身）
  for (const h of doc.headings) {
    if (h.level >= 2 && (p.file ? h.line >= p.line : h.line > p.line) && h.line < p.endLine && !hidden.has(h.title)) entries.push({ line: h.line, heading: h })
  }
  for (const item of doc.items) {
    if ((p.file ? item.line < p.line : item.line <= p.line) || item.line >= p.endLine) continue
    const isTask = item.role === 'task' && !item.empty
    const isEntry = item.role === 'item' && item.isEntry
    if (isTask || isEntry || (item.role === 'item' && groups.has(item.id))) entries.push({ line: item.line, item })
  }
  entries.sort((a, b) => a.line - b.line)

  const rows: GanttRow[] = []
  const rowOfItem = new Map<number, GanttRow>()
  const rowOfHeading = new Map<number, GanttRow>()

  /** 親の行：親の項目（外側へ）→ 見出し（外側へ）→ 案件の行 */
  const parentOfItem = (item: ItemNode): GanttRow | null => {
    for (let a = item.parent; a !== null; a = doc.items[a].parent) {
      const r = rowOfItem.get(a)
      if (r) return r
    }
    return parentOfHeadingChain(item.heading)
  }
  const parentOfHeadingChain = (start: number | null): GanttRow | null => {
    for (let h = start; h !== null; h = doc.headings[h].parent) {
      const r = rowOfHeading.get(h)
      if (r) return r
    }
    return null
  }
  const place = (row: Omit<GanttRow, 'parentId' | 'depth'>, parent: GanttRow | null): GanttRow => {
    const full: GanttRow = { ...row, parentId: parent ? parent.id : baseParent, depth: parent ? parent.depth + 1 : baseDepth }
    rows.push(full)
    return full
  }

  for (const e of entries) {
    if ('heading' in e) {
      const h = e.heading
      const due = timeOf(h.props, 'due')
      const row = place(
        { id: taskKey(p.path, h.line), kind: 'group', title: h.title, shape: null, state: null, plan: null, schedule: null, due: spanOf(due) },
        parentOfHeadingChain(h.parent),
      )
      rowOfHeading.set(h.index, row)
      continue
    }
    const item = e.item
    const parent = parentOfItem(item)
    const plan = timeOf(item.props, 'plan')
    const schedule = timeOf(item.props, 'schedule')
    const due = timeOf(item.props, 'due')
    const group = groups.get(item.id)
    if (item.role === 'item' && group && !item.isEntry) {
      const row = place(
        {
          id: taskKey(p.path, item.line),
          kind: 'group',
          title: item.title,
          shape: null,
          state: null,
          plan: null,
          schedule: null,
          due: spanOf(due),
          ...(group.isMilestone ? { isMilestone: true } : {}),
        },
        parent,
      )
      rowOfItem.set(item.id, row)
      continue
    }
    const isTask = item.role === 'task'
    const people = item.props.people?.value
    const person = (item.kind === 'request' || item.kind === 'others') && Array.isArray(people) && people.length > 0 ? String(people[0]) : undefined
    const row = place(
      {
        id: taskKey(p.path, item.line),
        kind: isTask ? 'task' : 'entry',
        title: item.title,
        shape: KINDS[item.kind],
        state: isTask ? item.state : null,
        ...(person !== undefined ? { person } : {}),
        plan: spanOf(plan),
        schedule: spanOf(schedule),
        due: spanOf(due),
        // 会議は実施日時を動かさない（出席する予定のため）
        ...(item.kind === 'meeting' ? { lockSchedule: true } : {}),
      },
      parent,
    )
    rowOfItem.set(item.id, row)
  }
  return rows
}

/** 特別なファイル（_その他.md・_calendar.md）か。設定の otherFile・calendarFile と同じパスの決まり（TASK-102） */
export function isSpecialFile(index: VaultIndex, path: string): boolean {
  const c = classifyFile(path, index.settings, index.doc(path) ?? undefined)
  return c === 'other' || c === 'calendar'
}

/**
 * 見出し 1 より前の行（特別なファイルだけ。質問-408）。projectRows と groupsOf を同じように使うため、
 * 範囲だけを持つ仮の案件（line -1・endLine は最初の見出し 1 の行。なければ行の数）を作る。仮の案件は外へ出さない。
 */
function looseRows(index: VaultIndex, path: string, clock: Clock, baseDepth: number, baseParent: string | null): GanttRow[] {
  const doc = index.doc(path)
  if (!doc) return []
  const endLine = doc.firstH1Line ?? doc.lines.length
  if (endLine <= 0) return []
  const range: ProjectNode = { path, heading: null, file: false, name: '', line: -1, endLine, closed: false, goal: null, due: null, people: [], priority: null, priorityMeta: null, urgency: null, order: -1 }
  return projectRows(index, range, clock, baseDepth, baseParent)
}

/**
 * いま開いているファイル（shelf）の行（TASK-102）。特別なファイルは、見出し 1 より前の行（深さ 0）と、
 * 見出し 1 の案件を、設定にかかわらず出す。ふつうの案件ファイルは、今と同じく案件ファイルの閉じていない案件を出す。
 */
function shelfRows(index: VaultIndex, path: string, clock: Clock): GanttRow[] {
  const doc = index.doc(path)
  if (doc && isSpecialFile(index, path)) {
    const projects = listProjects(doc, index.settings, { includeSpecial: true })
    return [...looseRows(index, path, clock, 0, null), ...projectsRows(index, projects, null, clock)]
  }
  return projectsRows(index, index.projects().filter((x) => x.path === path), null, clock)
}

/**
 * ガントの行。案件モードは、その案件の「タスク」の見出しの下のまとまり（区切りは isMilestone・期限つき）とタスクを、
 * md の上からの順・depth つきで返す（どの案件にもある見出し「タスク」「メモ」の行は返さない）。
 * 案件ファイルの全案件のモード（type: 'shelf'）は、案件ファイルの閉じていない案件を、案件をまとまりの行にして並べる。
 * 特別なファイル（_その他.md・_calendar.md）は、見出し 1 より前の行（深さ 0）と、その見出し 1 の案件も出す（TASK-102）。
 */
/**
 * ガントの行（TASK-33）。行の元の md（項目・会議メモの見出し 1）が @EVENT_LOCK なら locked: true を付ける。
 * 行の作り方は buildGanttRows、ロックの判定は lockedAt（TASK-31 と同じ 1 つの関数）
 */
export function toGanttRows(index: VaultIndex, mode: GanttMode, clock: Clock, opts: GanttRowOptions = {}): GanttRow[] {
  const rows = buildGanttRows(index, mode, clock)
  const withFiles = opts.showFileRows === true ? withFileRows(rows) : rows
  return withFiles.map((row) => (rowLocked(index, row.id) ? { ...row, locked: true } : row))
}

/** ガントの行の任意の設定（TASK-103）。省いたときは、ファイルの行を出さない（今と同じ） */
export interface GanttRowOptions {
  /** ツリーのいちばん上に、案件の md ファイルの行を出す（設定 gantt.showFileRows） */
  showFileRows?: boolean
}

/** ファイルの行の id（`<パス>#file`）。parseTaskKey は読めない（ロック・期限のメニューを出さない） */
export const fileRowId = (path: string): string => `${path}#file`

/** ファイルの行の id なら、そのパス。ほかは null */
export function fileOfRowId(id: string): string | null {
  return id.endsWith('#file') ? id.slice(0, -'#file'.length) : null
}

/**
 * 行をファイルごとにまとめ、まとまりの先頭にファイルの行（isFile）を入れる。中の行は depth を 1 増やし、
 * いちばん上の行（parentId が null）の親をファイルの行にする。ファイルの順は、行に最初に出た順（TASK-103）
 */
export function withFileRows(rows: GanttRow[]): GanttRow[] {
  const byPath = new Map<string, GanttRow[]>()
  // id が <パス>#<行> の形でない行（今は作られない）は、ファイルの行の外に、最後にそのまま足す
  const other: GanttRow[] = []
  for (const r of rows) {
    // ファイル名の案件の案件の行の id（<パス>#project）も、そのファイルの行に入れる
    const path = parseTaskKey(r.id)?.path ?? (r.id.endsWith('#project') ? r.id.slice(0, -'#project'.length) : undefined)
    if (path === undefined) {
      other.push(r)
      continue
    }
    const list = byPath.get(path) ?? []
    list.push(r)
    byPath.set(path, list)
  }
  const out: GanttRow[] = []
  for (const [path, list] of byPath) {
    const id = fileRowId(path)
    out.push({ id, parentId: null, depth: 0, kind: 'group', title: path.replace(/\.md$/, ''), shape: null, state: null, plan: null, schedule: null, due: null, isFile: true })
    for (const r of list) out.push({ ...r, depth: r.depth + 1, parentId: r.parentId ?? id })
  }
  return [...out, ...other]
}

/** 行の元の md がロックか。案件の見出しのように md の行でない行は、ロックにしない */
function rowLocked(index: VaultIndex, id: string): boolean {
  const key = parseTaskKey(id)
  const doc = key ? index.doc(key.path) : null
  return key !== null && doc !== null && lockedAt(doc, key.line)
}

function buildGanttRows(index: VaultIndex, mode: GanttMode, clock: Clock): GanttRow[] {
  if (mode.type === 'project') return projectsRows(index, [mode.project], null, clock, true)
  if (mode.type === 'projects') return projectsRows(index, mode.projects, mode.keys, clock)
  return shelfRows(index, mode.path, clock)
}

/**
 * 案件の並びを、案件をまとまりの行にして、その下に案件の中の行を並べる（閉じた案件は出さない）。
 * keys が null でなければ、タスク・予定の行（kind が task・entry）のうち id が keys にないものを落とし、
 * 子が 1 つもなくなったまとまりの行も落とす（案件の行は残す）。
 */
function projectsRows(index: VaultIndex, projects: readonly ProjectNode[], keys: Set<string> | null, clock: Clock, includeClosed = false): GanttRow[] {
  const out: GanttRow[] = []
  for (const p of projects) {
    if (p.closed && !includeClosed) continue
    // ファイル名の案件（H1 のないファイル）の案件の行は 0 行目だが、0 行目がタスクだと、そのタスクの行 id（<パス>#0）と重なる。
    // 行 id が重なると、ガントの描画（キーつきの each）が止まらなくなる（実機で確かめた）ので、別の形にする
    const id = p.file ? `${p.path}#project` : taskKey(p.path, p.line)
    // 案件の @想定期間（見出し 1 のメタ行）。なければ null（ganttchart が配下の最小〜最大から作る）
    const projDoc = index.doc(p.path)
    const plan = spanOf(timeOf((projDoc ? projectHead(projDoc, p)?.props : undefined) ?? {}, 'plan'))
    out.push({ id, parentId: null, depth: 0, kind: 'group', title: p.name, shape: null, state: null, plan, schedule: null, due: spanOf(p.due), isProject: true })
    const rows = projectRows(index, p, clock, 1, id)
    out.push(...(keys ? narrowRows(rows, keys, id) : rows))
  }
  return out
}

/** 行の並びを keys に当たるものだけにする：残るタスク・予定の行の親（まとまりの行）をたどって残す。案件の行（rootId）は呼ぶ側が持つ */
function narrowRows(rows: GanttRow[], keys: Set<string>, rootId: string): GanttRow[] {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const keep = new Set<string>()
  for (const r of rows) {
    if ((r.kind === 'task' || r.kind === 'entry') && keys.has(r.id)) {
      for (let cur: GanttRow | undefined = r; cur && cur.id !== rootId; cur = cur.parentId ? byId.get(cur.parentId) : undefined) keep.add(cur.id)
    }
  }
  return rows.filter((r) => keep.has(r.id))
}

/**
 * Vault 全体・フォルダ・条件のときに足す、特別なファイルの案件（設定 gantt.showSpecialProjects が ON のときだけ呼ぶ。TASK-104）。
 * 条件のときは、当たる行（keys）を 1 つ以上持つ案件だけ（当たる行のない案件の行だけが出るのを避ける）。
 * いま開いているファイル・いまの案件では使わない（TASK-102 のとおり設定にかかわらず出すため）。
 */
export function specialProjectsFor(index: VaultIndex, scope: Scope, keys: Set<string> | null): ProjectNode[] {
  const all = index.specialProjects()
  switch (scope.type) {
    case 'vault':
      return all
    case 'folder': {
      // フォルダの前置き（'案件' が '案件部/' に当たらないよう、末尾は '/'）。'' と '/' は Vault 全体
      const prefix = scope.path === '' || scope.path === '/' ? '' : scope.path.endsWith('/') ? scope.path : `${scope.path}/`
      return all.filter((p) => p.path.startsWith(prefix))
    }
    case 'query': {
      if (keys === null) return []
      const hit = [...keys].map((k) => parseTaskKey(k)).filter((k): k is { path: string; line: number } => k !== null)
      return all.filter((p) => hit.some((k) => k.path === p.path && (p.file ? k.line >= p.line : k.line > p.line) && k.line < p.endLine))
    }
    default:
      return []
  }
}

/** 1 つの文書の中で、line の項目（案件の見出し 1 は期限だけ）の plan・schedule・due を value に書き換える変更。書けない行は null */
export function planSpan(doc: MdDocument, line: number, prop: 'plan' | 'schedule' | 'due', value: TimeValue): TextChange[] | null {
  const raw = formatTime(value)
  const item = itemAtLine(doc, line)
  if (item && (item.role === 'task' || item.isEntry)) return setProperty(doc, { item: item.id }, prop, raw)
  // まとまり（区切り）と案件の見出し 1 には、期限だけ書ける
  if (prop !== 'due') return null
  if (item && item.role === 'item') return setProperty(doc, { item: item.id }, prop, raw)
  const heading = doc.headings.find((h) => h.line === line && h.level === 1)
  return heading ? setProperty(doc, { heading: heading.index }, prop, raw) : null
}

/**
 * ガントで置いた・動かした期間を、その項目（target：plan → @想定期間、schedule → @実施日時、due → @期限）に書く変更。
 * 行が見つからない・書けない行は null。
 */
export function ganttSpanToChanges(
  index: VaultIndex,
  id: string,
  target: GanttField,
  span: GanttSpan,
): { path: string; changes: TextChange[] } | null {
  const key = parseTaskKey(id)
  const doc = key ? index.doc(key.path) : null
  if (!key || !doc) return null
  const changes = planSpan(doc, key.line, target, fromGanttSpan(span))
  return changes ? { path: key.path, changes } : null
}

/** 「ここを期限にする」：押した日（date）を `@期限: <date>`（時刻なし）に書く変更 */
export function ganttDueToChanges(index: VaultIndex, id: string, date: string): { path: string; changes: TextChange[] } | null {
  const key = parseTaskKey(id)
  const doc = key ? index.doc(key.path) : null
  if (!key || !doc) return null
  const changes = planSpan(doc, key.line, 'due', { type: 'date', date, tentative: false })
  return changes ? { path: key.path, changes } : null
}
