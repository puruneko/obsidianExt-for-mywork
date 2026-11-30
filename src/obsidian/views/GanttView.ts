import { ItemView, Notice, type WorkspaceLeaf } from 'obsidian'
import { validGanttLook } from '../../settings/settings'
import { createGantt, cssText, type GanttLook, type ExternalDrop, type GanttField, type GanttMenuTarget, type GanttProps, type GanttRow, type GanttScale, type GanttSpan } from 'svelte-gantt-lib'
import { createInShadow, type ViewHandle } from '../shadow-mount'
import { mountScopeBar, type ScopeBar } from '../scope-bar'
import { ScopeController } from '../scope-controller'
import { DEFAULT_LAYOUT_RULES, mergeLayoutRules } from 'mywork-design-tokens'
import { japaneseHolidays, parseDateInput, scopeEntries, scopeProjects, scopeTasks, type MdDocument, type ProjectNode, type Scope, type TextChange } from 'mywork-md-parser'
import { MSG_NOT_FOUND } from '../../bridge/calendar'
import { parseTaskKey, taskKey } from '../../bridge/dashboard'
import { MSG_LOCKED, lockedAt } from '../../bridge/lock'
import { fileOfRowId, isSpecialFile, planSpan, specialProjectsFor, toGanttRows, type GanttMode } from '../../bridge/gantt'
import { fromGanttSpan, toGanttSpan } from '../../bridge/time'
import { applyToFile } from '../apply'
import { setLockAt } from '../lock-ops'
import { openMilestoneModal } from '../milestone-ops'
import { openAtLine } from '../navigate'
import { handleExternalDrop } from '../external-drop'
import { locateLine } from '../task-locate'
import { startNowTick, tickKind } from '../now-tick'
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
 * 1 段上に「対象」の行（ビューの部品の外。TASK-52）。範囲は、ビューごとに plugin.memory の gantt.scope に覚える。
 *  - いまの案件（既定）：アクティブな Markdown のエディタのカーソルがある案件（なければ最後に出した案件）の行
 *  - いま開いているファイル：そのファイルの全部の案件（閉じた案件を除く）
 *  - Vault 全体・フォルダ・条件：範囲に入る案件（条件は、当たるタスク・予定の行だけ）
 * 書く項目・目盛りは設定の gantt に残す（拡張全体で 1 つ）。
 * 索引が変わったら行を作り直して、部品へ update で渡す（部品は作り直さない。TASK-47）。書き込みは、いつも全体の索引から行う。
 */
export class MyworkGanttView extends ItemView {
  private handle: ViewHandle<GanttProps> | null = null
  /** ビューが最後に描いた今日（1 分ごとの処理で、日付が変わったかを見る。TASK-98） */
  private shownToday: string | null = null
  private stopIndex: (() => void) | null = null
  private stopCursor: (() => void) | null = null
  private bar: ScopeBar | null = null
  /** 「対象」の動き（ItemView の scope は Obsidian のキーの範囲なので、別の名前） */
  private scopeCtl: ScopeController | null = null
  /** いま出している案件（カーソルが案件の外に出ても、これを出し続ける） */
  private project: LastProject | null = null
  /** いま出している「いま開いているファイル」（変わったら描き直す） */
  private shownFile: string | null = null
  /** いま出している「特別なファイルの見出し 1 より前」（カーソルの置き場所の変わりを見る。TASK-102） */
  private shownLoose: string | null = null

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
    // 1 段上の「対象」の行（ビューの部品の外）。部品の入れ物は、その下の bar.body に作る
    this.bar = mountScopeBar(this.contentEl)
    this.scopeCtl = new ScopeController(this.plugin, 'gantt', this.bar, () => this.refresh(), () => this.currentProject())
    this.stopIndex = this.plugin.index.onChange(() => this.refresh())
    this.stopCursor = this.plugin.onCursor(() => {
      const saved = this.scopeCtl?.saved().type
      if (saved === 'project') {
        // カーソルが別の案件へ移ったら、その案件の行にする（同じ案件の中の移動では作り直さない）
        const next = this.cursorProject()
        if (next && (next.path !== this.project?.path || next.name !== this.project?.name)) this.refresh()
        // 特別なファイルの見出し 1 より前へ出た・そこから出たときも描き直す（TASK-102）
        else if (this.cursorLooseFile() !== this.shownLoose) this.refresh()
      } else if (saved === 'file') {
        // 最後に触った md が変わったら、そのファイルの案件にする
        if (this.scopeCtl?.activeFile() !== this.shownFile) this.refresh()
      }
    })
    // 現在時刻の線を、分の境目にそろえて 1 分ごとに動かす（TASK-98）。ビューを閉じると止まる
    startNowTick(this, () => this.onMinute())
    this.refresh()
  }

  /** 1 分ごと（TASK-98）。同じ日なら時刻の線だけ動かし（索引を読み直さない）、日付が変わったら描き直す */
  private onMinute(): void {
    const clock = this.plugin.host.getClock()
    if (tickKind(this.shownToday, clock.today) === 'refresh') {
      this.refresh()
      return
    }
    this.handle?.update({ now: clock.now.slice(11, 16) })
  }

  async onClose(): Promise<void> {
    this.stopIndex?.()
    this.stopCursor?.()
    this.stopIndex = null
    this.stopCursor = null
    this.unmountChart()
    this.bar?.destroy()
    this.bar = null
    this.scopeCtl = null
  }

  /** いまの案件（範囲が「いまの案件」のとき、カーソルに付いていく） */
  private currentProject(): LastProject | null {
    const p = this.resolveProject()
    return p ? { path: p.path, name: p.name } : null
  }

  /** カーソルのある案件（特別なファイルの案件も含む。TASK-102）。なければ null */
  private cursorProject(): LastProject | null {
    const c = this.plugin.cursor
    if (!c) return null
    const index = this.plugin.index.index
    const p = [...index.projects(), ...index.specialProjects()].find((x) => x.path === c.path && x.line <= c.line && c.line < x.endLine)
    return p ? { path: p.path, name: p.name } : null
  }

  /**
   * カーソルが特別なファイル（_その他.md・_calendar.md）の見出し 1 より前にあるとき、そのファイルのパス（TASK-102）。
   * ほかは null。この場合は、いまの案件のかわりに、そのファイル全部を出す。
   */
  private cursorLooseFile(): string | null {
    const c = this.plugin.cursor
    if (!c || this.cursorProject() !== null) return null
    return isSpecialFile(this.plugin.index.index, c.path) ? c.path : null
  }

  /** 出す案件：カーソルのある案件 → なければ、最後に出した案件（memory の gantt.lastProject）。どちらもなければ null */
  private resolveProject(): ProjectNode | null {
    const index = this.plugin.index.index
    const projects = [...index.projects(), ...index.specialProjects()]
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
   * 範囲に当たるものがないときだけ、部品を外して空の文（.mw-view-empty）を出す。当たるものができたら、また作る。
   * 「対象」のボタンは、いつも今の範囲で描き直す（行は部品の外）。
   */
  refresh(): void {
    const bar = this.bar
    if (!bar || !this.scopeCtl) return
    // 描いた今日を覚える（空の文のときも。1 分ごとの処理が日付の変わりを見る。TASK-98）
    this.shownToday = this.plugin.host.getClock().today
    this.shownFile = this.scopeCtl.activeFile()
    this.scopeCtl.render()
    const built = this.buildProps()
    if ('empty' in built) {
      if (this.handle) this.unmountChart()
      bar.showEmpty(built.empty, built.resettable ? () => this.scopeCtl?.resetToVault() : null)
      return
    }
    bar.clearEmpty()
    if (this.handle) this.handle.update(built.props)
    // Shadow DOM の中に描く。Obsidian・テーマの CSS は入らない（TASK-33）
    else this.handle = createInShadow<GanttProps>(bar.body, createGantt, built.props, cssText)
  }


  /**
   * 今の範囲から、ガントに出すモードを決める：
   * いまの案件 → project／いま開いているファイル → shelf／Vault 全体・フォルダ → projects／条件 → projects ＋ keys（当たるタスク・予定の行だけ）。
   */
  private modeFor(scope: Scope | null, project: ProjectNode | null): { mode: GanttMode } | { empty: string; resettable: boolean } {
    const index = this.plugin.index.index
    const clock = this.plugin.host.getClock()
    const saved = this.scopeCtl!.saved()
    if (saved.type === 'project') {
      // 特別なファイルの見出し 1 より前にカーソルがあれば、いまの案件のかわりに、そのファイル全部（TASK-102）
      const loose = this.cursorLooseFile()
      if (loose) return { mode: { type: 'shelf', path: loose } }
      return project ? { mode: { type: 'project', project } } : { empty: MSG_NO_PROJECT, resettable: false }
    }
    if (!scope) return { empty: this.scopeCtl!.emptyText(null), resettable: true }
    if (scope.type === 'file') return { mode: { type: 'shelf', path: scope.path } }
    const projects = scopeProjects(index, scope, clock)
    // 設定 gantt.showSpecialProjects が ON のときだけ、特別なファイルの案件を後ろに足す（TASK-104）
    const withSpecial = (keys: Set<string> | null): ProjectNode[] =>
      this.plugin.settings.gantt.showSpecialProjects ? [...projects, ...specialProjectsFor(index, scope, keys)] : projects
    if (scope.type === 'query') {
      const keys = new Set<string>()
      for (const r of [...scopeTasks(index, scope, clock, { includeClosed: true }), ...scopeEntries(index, scope, clock)]) keys.add(taskKey(r.path, r.item.line))
      return { mode: { type: 'projects', projects: withSpecial(keys), keys } }
    }
    return { mode: { type: 'projects', projects: withSpecial(null), keys: null } }
  }

  /** 部品に渡す props を作る。出す行がなければ、空の文（empty）とその理由を返す */
  private buildProps(): { props: GanttProps } | { empty: string; resettable: boolean } {
    const plugin = this.plugin
    const scope = this.scopeCtl!.resolved()
    const project = this.resolveProject()
    const decided = this.modeFor(scope, project)
    if ('empty' in decided) return decided
    const mode = decided.mode
    this.shownLoose = mode.type === 'shelf' && this.scopeCtl!.saved().type === 'project' ? mode.path : null
    // 「いまの案件」のときだけ、最後に出した案件として覚える（変わったときだけ）
    if (mode.type === 'project') {
      const last = plugin.memory.get<LastProject>(LAST_PROJECT_KEY)
      this.project = { path: mode.project.path, name: mode.project.name }
      if (last?.path !== mode.project.path || last?.name !== mode.project.name) plugin.memory.set(LAST_PROJECT_KEY, this.project)
    }

    const clock = plugin.host.getClock()
    const settings = plugin.settings
    const rows: GanttRow[] = toGanttRows(plugin.index.index, mode, clock, { showFileRows: settings.gantt.showFileRows })
    if (rows.length === 0) return { empty: this.scopeCtl!.emptyText(scope), resettable: true }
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
        // ファイルの行は、期限・ロックのメニューを出さない（TASK-103）
        if (t.type !== 'row' || fileOfRowId(t.id) !== null) return []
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
      // 見た目（行の高さ・文字の大きさ・字下げの幅）は設定の gantt.look の 1 か所だけ。設定ページと同じ値
      look: settings.gantt.look,
      onLookChange: (look: GanttLook) => {
        settings.gantt.look = validGanttLook(look)
        void plugin.saveAll()
        this.refresh()
      },
      // エディタで選んだ文字が落とされた：その行へ実施日時を書き、日時ヘルパーを開く（TASK-78）
      onExternalDrop: (drop: ExternalDrop) => void handleExternalDrop(plugin, drop),
      onOpen: (id: string) => {
        // ファイルの行は、そのファイルの先頭を開く（TASK-103）
        const file = fileOfRowId(id)
        if (file !== null) {
          void openAtLine(this.app, file, 0)
          return
        }
        const key = parseTaskKey(id)
        if (key) void openAtLine(this.app, key.path, key.line)
      },
      // 区切りを足す先の案件がはっきりしているとき（いまの案件・1 つのファイル）だけ出す
      ...(project && mode.type !== 'projects' ? { onAddMilestone: () => openMilestoneModal(plugin, project) } : {}),
    } satisfies GanttProps
    return { props }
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
