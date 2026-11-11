import { ItemView, Notice, type WorkspaceLeaf } from 'obsidian'
import { mount, unmount } from 'svelte'
import { CalendarView, type CalendarProps, type MoveTarget } from 'svelte-calendar-lib'
import { DEFAULT_LAYOUT_RULES, mergeLayoutRules } from 'mywork-design-tokens'
import { japaneseHolidays, setState } from 'mywork-md-parser'
import {
  MSG_ICS,
  MSG_NOT_FOUND,
  MSG_RECURRING,
  calendarRange,
  parseCalendarId,
  planMove,
  toCalendarItems,
} from '../../bridge/calendar'
import { taskKey } from '../../bridge/dashboard'
import { applyToFile } from '../apply'
import { openAtLine } from '../navigate'
import { locateLine, locateTask } from '../task-locate'
import type MyworkPlugin from '../../main'

export const VIEW_TYPE_CALENDAR = 'mywork-calendar'

/** 見ていた表示と日を覚えておく鍵（doc-21 の 3.1） */
const VIEW_KEY = 'cal.view'
const ANCHOR_KEY = 'cal.anchor'

/**
 * カレンダーのビュー（Obsidian の ItemView）。svelte-calendar-lib の CalendarView を mount する。
 * 索引が変わったら予定を作り直して、部品を作り直して渡す。操作（ドラッグ・チェック・右クリック）は TASK-8 以降。
 * ICS の予定は TASK-22 で足す（今は空）。
 */
export class MyworkCalendarView extends ItemView {
  private instance: Record<string, unknown> | null = null
  private stopWatching: (() => void) | null = null
  private view: CalendarProps['view']
  private anchorDate: string

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: MyworkPlugin,
  ) {
    super(leaf)
    // 前に見ていた表示（週・日・月）で開く。表示する日は、開いた日（今日）から
    const saved = plugin.memory.get<string>(VIEW_KEY)
    this.view = saved === 'day' || saved === 'month' || saved === 'week' ? saved : 'week'
    this.anchorDate = plugin.host.getClock().today
  }

  getViewType(): string {
    return VIEW_TYPE_CALENDAR
  }

  getDisplayText(): string {
    return 'カレンダー'
  }

  getIcon(): string {
    return 'calendar'
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('mw-calendar-host')
    this.stopWatching = this.plugin.index.onChange(() => this.render())
    this.render()
  }

  async onClose(): Promise<void> {
    this.stopWatching?.()
    this.stopWatching = null
    if (this.instance) void unmount(this.instance)
    this.instance = null
  }

  /** 予定を作り直して、部品を mount し直す */
  render(): void {
    if (this.instance) void unmount(this.instance)
    const plugin = this.plugin
    const clock = plugin.host.getClock()
    const range = calendarRange(this.view, this.anchorDate)
    const settings = plugin.settings
    const props = {
      items: toCalendarItems(plugin.index.index, range, clock, [], settings),
      view: this.view,
      anchorDate: this.anchorDate,
      today: clock.today,
      now: clock.now.slice(11, 16),
      rules: mergeLayoutRules(DEFAULT_LAYOUT_RULES, settings.layoutRules).rules,
      businessHours: { start: settings.parser.workdayStart, end: settings.parser.workdayEnd },
      holidays: this.holidays(range),
      memory: plugin.memory,
      onMove: (id: string, to: MoveTarget) => void this.move(id, to),
      onToggleDone: (id: string) => void this.toggleDone(id),
      onOpen: (id: string) => {
        const key = parseCalendarId(id)
        if (key) void openAtLine(this.app, key.path, key.line)
      },
      onNavigate: (view: CalendarProps['view'], anchorDate: string) => {
        this.view = view
        this.anchorDate = anchorDate
        // 表示を覚えておく（開き直したとき、同じ表示で開く）
        plugin.memory.set(VIEW_KEY, view)
        plugin.memory.set(ANCHOR_KEY, anchorDate)
        this.render()
      },
    } satisfies CalendarProps
    this.instance = mount(CalendarView as never, { target: this.contentEl, props }) as Record<string, unknown>
  }

  /**
   * ドラッグで動かしたとき：その項目の @実施日時（期限の予定は @期限）を書き換える。
   * 位置は、いまの文字（開いていればエディタの文字）から作る。動かせないときは Notice を出して何もしない。
   */
  private async move(id: string, to: MoveTarget): Promise<void> {
    const key = parseCalendarId(id)
    if (id.startsWith('ics:')) return void new Notice(MSG_ICS)
    if (!key) return void new Notice(MSG_NOT_FOUND)
    if (key.suffix !== null && key.suffix !== 'due') {
      return void new Notice(/^\d{4}-\d{2}-\d{2}$/.test(key.suffix) ? MSG_RECURRING : MSG_NOT_FOUND)
    }
    const found = await locateLine(this.app, this.plugin.index.index, key.path, key.line)
    const changes = found ? planMove(found.doc, found.line, key.suffix as 'due' | null, to) : null
    if (!changes) return void new Notice(MSG_NOT_FOUND)
    await applyToFile(this.app, key.path, changes)
  }

  /** チェック：完了なら「まだ」に、ほかは「完了」にする（完了で @DONE が付き、戻すと消える） */
  private async toggleDone(id: string): Promise<void> {
    const key = parseCalendarId(id)
    if (!key) return void new Notice(MSG_NOT_FOUND)
    if (key.suffix !== null && key.suffix !== 'due') return void new Notice(MSG_RECURRING)
    const found = await locateTask(this.app, this.plugin.index.index, taskKey(key.path, key.line))
    if (!found) return
    const next = found.item.state === 'done' ? 'todo' : 'done'
    await applyToFile(this.app, found.path, setState(found.doc, found.item.id, next, this.plugin.host.getClock()))
  }

  /** 休日（日本の祝日と、設定の会社の休み）。表示の範囲の年ぶん */
  private holidays(range: { from: string; to: string }): string[] {
    const days = new Set(this.plugin.settings.parser.extraHolidays)
    for (let y = Number(range.from.slice(0, 4)); y <= Number(range.to.slice(0, 4)); y += 1) {
      for (const d of japaneseHolidays(y).keys()) days.add(d)
    }
    return [...days].sort()
  }
}
