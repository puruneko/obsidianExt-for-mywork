import { ItemView, Notice, type WorkspaceLeaf } from 'obsidian'
import { createGantt, cssText, type GanttField, type GanttMenuTarget, type GanttProps, type GanttRow, type GanttScale, type GanttSpan } from 'svelte-gantt-lib'
import { createInShadow, type ViewHandle } from '../shadow-mount'
import { DEFAULT_LAYOUT_RULES, mergeLayoutRules } from 'mywork-design-tokens'
import { japaneseHolidays, parseDateInput, type MdDocument, type ProjectNode, type TextChange } from 'mywork-md-parser'
import { MSG_NOT_FOUND } from '../../bridge/calendar'
import { parseTaskKey } from '../../bridge/dashboard'
import { MSG_LOCKED, lockedAt } from '../../bridge/lock'
import { planSpan, toGanttRows, type GanttMode } from '../../bridge/gantt'
import { fromGanttSpan, toGanttSpan } from '../../bridge/time'
import { applyToFile } from '../apply'
import { setLockAt } from '../lock-ops'
import { openMilestoneModal } from '../milestone-ops'
import { openAtLine } from '../navigate'
import { locateLine } from '../task-locate'
import type MyworkPlugin from '../../main'

export const VIEW_TYPE_GANTT = 'mywork-gantt'

/** 最後に出した案件（パスと案件名）を覚えておく鍵 */
const LAST_PROJECT_KEY = 'gantt.lastProject'

/** 案件の中にカーソルがなく、前に出した案件もないとき、ガントの中に出す文 */
const MSG_NO_PROJECT = '案件の中にカーソルを置いてから開いてください'

interface LastProject {
  path: string
  name: string
}

/**
 * ガントのビュー（Obsidian の ItemView）。svelte-gantt-lib の GanttView を mount する。
 * 案件モード：アクティブな Markdown のエディタのカーソルがある案件（なければ最後に出した案件）の行を出す。
 * 右上の「この棚の全案件」で、その案件のある案件ファイルの全部の案件を出す（M14 の TASK-52 でボタンごとなくす）。書く項目・目盛りは設定の gantt に残す（拡張全体で 1 つ）。
 * 索引が変わったら行を作り直して、部品へ update で渡す（部品は作り直さない。TASK-47）。
 */
export class MyworkGanttView extends ItemView {
  private handle: ViewHandle<GanttProps> | null = null
  /** 出す案件がないときの空の文 */
  private emptyEl: HTMLElement | null = null
  private stopIndex: (() => void) | null = null
  private stopCursor: (() => void) | null = null
  private shelfMode = false
  private shelfButton: HTMLElement | null = null
  /** いま出している案件（カーソルが案件の外に出ても、これを出し続ける） */
  private project: LastProject | null = null

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: MyworkPlugin,
  ) {
    super(leaf)
  }

  getViewType(): string {
    return VIEW_TYPE_GANTT
  }

  getDisplayText(): string {
    return 'ガント'
  }

  getIcon(): string {
    return 'gantt-chart'
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('mw-gantt-host')
    // 右上の「この棚の全案件」（押すたびに、案件モード ⇄ 案件ファイルの全案件）
    this.shelfButton = this.addAction('layers', 'この棚の全案件', () => {
      this.shelfMode = !this.shelfMode
      this.shelfButton?.toggleClass('is-active', this.shelfMode)
      this.refresh()
    })
    this.stopIndex = this.plugin.index.onChange(() => this.refresh())
    // カーソルが別の案件へ移ったら、その案件の行にする（同じ案件の中の移動では作り直さない）
    this.stopCursor = this.plugin.onCursor(() => {
      const next = this.cursorProject()
      if (next && (next.path !== this.project?.path || next.name !== this.project?.name)) this.refresh()
    })
    this.refresh()
  }

  async onClose(): Promise<void> {
    this.stopIndex?.()
    this.stopCursor?.()
    this.stopIndex = null
    this.stopCursor = null
    this.unmountChart()
  }

  /** カーソルのある案件。なければ null */
  private cursorProject(): LastProject | null {
    const c = this.plugin.cursor
    if (!c) return null
    const p = this.plugin.index.index.projects().find((x) => x.path === c.path && x.line <= c.line && c.line < x.endLine)
    return p ? { path: p.path, name: p.name } : null
  }

  /** 出す案件：カーソルのある案件 → なければ、最後に出した案件（memory の gantt.lastProject）。どちらもなければ null */
  private resolveProject(): ProjectNode | null {
    const projects = this.plugin.index.index.projects()
    const at = this.cursorProject() ?? this.project ?? this.plugin.memory.get<LastProject>(LAST_PROJECT_KEY) ?? null
    if (!at) return null
    return projects.find((p) => p.path === at.path && p.name === at.name) ?? null
  }

  /** 部品を外す（入れ物の要素も消える） */
  private unmountChart(): void {
    this.handle?.destroy()
    this.handle = null
  }

  /**
   * 部品は 1 回だけ作り、以後は update で中身だけを差し替える（TASK-47）。スクロール・ズーム・開いた小窓を動かさない。
   * 出す案件がないときだけ、部品を外して空の文を出す。案件ができたら、また作る。
   */
  refresh(): void {
    const props = this.buildProps()
    if (!props) {
      if (this.handle) this.unmountChart()
      if (!this.emptyEl) {
        this.emptyEl = this.contentEl.createDiv({ text: MSG_NO_PROJECT, cls: 'mw-gantt-empty' })
        this.emptyEl.setAttr('data-testid', 'mw-gantt-empty')
      }
      return
    }
    if (this.emptyEl) {
      this.emptyEl.remove()
      this.emptyEl = null
    }
    if (this.handle) this.handle.update(props)
    // Shadow DOM の中に描く。Obsidian・テーマの CSS は入らない（TASK-33）
    else this.handle = createInShadow<GanttProps>(this.contentEl, createGantt, props, cssText)
  }

  /** 部品に渡す props を作る。出す案件がなければ null */
  private buildProps(): GanttProps | null {
    const plugin = this.plugin
    const project = this.resolveProject()
    if (!project) return null
    // 最後に出した案件として覚える（変わったときだけ）
    const last = plugin.memory.get<LastProject>(LAST_PROJECT_KEY)
    this.project = { path: project.path, name: project.name }
    if (last?.path !== project.path || last?.name !== project.name) plugin.memory.set(LAST_PROJECT_KEY, this.project)

    const clock = plugin.host.getClock()
    const settings = plugin.settings
    const mode: GanttMode = this.shelfMode ? { type: 'shelf', path: project.path } : { type: 'project', project }
    const rows: GanttRow[] = toGanttRows(plugin.index.index, mode, clock)
    const props = {
      rows,
      scale: settings.gantt.scale,
      today: clock.today,
      now: clock.now.slice(11, 16),
      rules: mergeLayoutRules(DEFAULT_LAYOUT_RULES, settings.layoutRules).rules,
      businessHours: { start: settings.parser.workdayStart, end: settings.parser.workdayEnd },
      lunch: settings.parser.lunch,
      holidays: this.holidays(clock.today),
      memory: plugin.memory,
      parseInput: (text: string, base: GanttSpan | null) => {
        const v = parseDateInput(text, { clock, base: base ? fromGanttSpan(base) : null, settings: settings.parser })
        return v ? toGanttSpan(v) : null
      },
      contextMenu: (t: GanttMenuTarget) => {
        if (t.type !== 'row') return []
        const items: { label: string; run: () => void }[] = [{ label: 'ここを期限にする', run: () => void this.setDue(t.id, t.date) }]
        // md の行だけ、ロックを付け外せる（案件の見出しは対象外）（TASK-33）
        const key = parseTaskKey(t.id)
        const locked = rows.find((r) => r.id === t.id)?.locked === true
        if (key) {
          items.push({
            label: locked ? 'ロックを外す' : 'ロックする',
            run: () => void setLockAt(this.app, plugin.index.index, key.path, key.line, !locked),
          })
        }
        return items
      },
      // 書く項目は、つかんだ形（想定期間の枠・実施日時のバー・期限の ◆）で決まる（ganttchart の TASK-14・15 で書く項目の切り替えはなくなった）
      onSetSpan: (id: string, field: GanttField, span: GanttSpan) => void this.setSpan(id, field, span),
      // 目盛りは拡張全体で 1 つ（設定の gantt）。部品は props で受けるので、変えたら作り直して反映する
      onScaleChange: (s: GanttScale) => {
        settings.gantt.scale = s
        void plugin.saveAll()
        this.refresh()
      },
      onOpen: (id: string) => {
        const key = parseTaskKey(id)
        if (key) void openAtLine(this.app, key.path, key.line)
      },
      onAddMilestone: () => openMilestoneModal(plugin, project),
    } satisfies GanttProps
    return props
  }

  /** 祝日（今年の前後）。設定の追加の休日も入れる */
  private holidays(today: string): string[] {
    const days = new Set(this.plugin.settings.parser.extraHolidays)
    const year = Number(today.slice(0, 4))
    for (let y = year - 1; y <= year + 1; y += 1) for (const d of japaneseHolidays(y).keys()) days.add(d)
    return [...days].sort()
  }

  /**
   * 置いた・動かした期間を、その項目（plan → @想定期間、schedule → @実施日時、due → @期限）に書く。
   * 位置は、いまの文字（開いていればエディタの文字）から作る。行が見つからないときは Notice を出して何もしない。
   */
  private async setSpan(id: string, field: GanttField, span: GanttSpan): Promise<void> {
    await this.write(id, (doc, line) => planSpan(doc, line, field, fromGanttSpan(span)))
  }

  /** 「ここを期限にする」：押した日を @期限（時刻なし）にする */
  private async setDue(id: string, date: string): Promise<void> {
    await this.write(id, (doc, line) => planSpan(doc, line, 'due', { type: 'date', date, tentative: false }))
  }

  private async write(id: string, plan: (doc: MdDocument, line: number) => TextChange[] | null): Promise<void> {
    const key = parseTaskKey(id)
    const found = key ? await locateLine(this.app, this.plugin.index.index, key.path, key.line) : null
    if (found && lockedAt(found.doc, found.line)) return void new Notice(MSG_LOCKED) // ロックの予定は書き換えない（TASK-31）
    const changes = found ? plan(found.doc, found.line) : null
    if (!key || !changes) return void new Notice(MSG_NOT_FOUND)
    await applyToFile(this.app, key.path, changes)
  }
}
