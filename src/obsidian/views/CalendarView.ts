import { ItemView, type WorkspaceLeaf } from 'obsidian'
import { mount, unmount } from 'svelte'
import { CalendarView, type CalendarProps } from 'svelte-calendar-lib'
import { DEFAULT_LAYOUT_RULES, mergeLayoutRules } from 'mywork-design-tokens'
import { japaneseHolidays } from 'mywork-md-parser'
import { calendarRange, toCalendarItems } from '../../bridge/calendar'
import type MyworkPlugin from '../../main'

export const VIEW_TYPE_CALENDAR = 'mywork-calendar'

/**
 * カレンダーのビュー（Obsidian の ItemView）。svelte-calendar-lib の CalendarView を mount する。
 * 索引が変わったら予定を作り直して、部品を作り直して渡す。操作（ドラッグ・チェック・右クリック）は TASK-8 以降。
 * ICS の予定は TASK-22 で足す（今は空）。
 */
export class MyworkCalendarView extends ItemView {
  private instance: Record<string, unknown> | null = null
  private stopWatching: (() => void) | null = null
  private view: CalendarProps['view'] = 'week'
  private anchorDate: string

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: MyworkPlugin,
  ) {
    super(leaf)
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
      onNavigate: (view: CalendarProps['view'], anchorDate: string) => {
        this.view = view
        this.anchorDate = anchorDate
        this.render()
      },
    } satisfies CalendarProps
    this.instance = mount(CalendarView as never, { target: this.contentEl, props }) as Record<string, unknown>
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
