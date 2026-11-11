import { ItemView, Notice, type WorkspaceLeaf } from 'obsidian'
import { mount, unmount } from 'svelte'
import { CalendarView, type CalendarItem, type CalendarProps, type MenuItem, type MenuTarget, type MoveTarget } from 'svelte-calendar-lib'
import { DEFAULT_LAYOUT_RULES, mergeLayoutRules } from 'mywork-design-tokens'
import { formatTime, itemAtLine, japaneseHolidays, setProperty, setState, todayEntries, type TextChange } from 'mywork-md-parser'
import { createMeetingNote } from '../meeting'
import { clipText, type ClipKind } from '../../bridge/clip'
import { writeClipboard } from '../clipboard'
import { ConfirmModal } from '../modals/confirm'
import { PickDayModal } from '../modals/pick-day'
import { PickTodayModal } from '../modals/pick-today'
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
  /** いま出している予定（右クリックで、id から予定を引く） */
  private items: CalendarItem[] = []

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
    this.items = toCalendarItems(plugin.index.index, range, clock, [], settings)
    const props = {
      items: this.items,
      contextMenu: (t: MenuTarget) => this.menuItems(t),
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

  // ---- 右クリックのメニュー（doc-20 の 1.6）----

  /** 右クリックの項目：空いた時間（写す 5 つ＋今日やるから選ぶ）・予定・今日やるの見出し */
  private menuItems(target: MenuTarget): MenuItem[] {
    switch (target.type) {
      case 'slot': {
        const slot = { date: target.date, start: target.start, end: target.end }
        const copy = (label: string, kind: ClipKind): MenuItem => ({ label, run: () => void this.copyClip(kind, slot) })
        return [
          copy('作業の行を写す', 'work'),
          copy('会議の行を写す', 'meeting'),
          copy('枠の行を写す', 'block'),
          copy('リマインドの行を写す', 'remind'),
          copy('小タスク枠の行を写す', 'quickSlot'),
          { label: '今日やるから選んで入れる…', run: () => this.pickToday(slot), separatorBefore: true },
        ]
      }
      case 'item': {
        const item = this.items.find((i) => i.id === target.id)
        if (!item) return []
        const out: MenuItem[] = []
        if (item.source === 'ics') {
          out.push({ label: '会議メモを作る', run: () => void new Notice('準備中です') }) // ICS の予定から作るのは TASK-22
        } else if (item.shape.kind === 'meeting') {
          // md の会議の行（##会議 のタスク）だけ。会議メモ自身（見出し 1）・繰り返しの回・期限の予定には出さない
          const key = parseCalendarId(item.id)
          const doc = key ? this.plugin.index.index.doc(key.path) : null
          if (key && key.suffix === null && doc && itemAtLine(doc, key.line)?.role === 'task') {
            out.push({ label: '会議メモを作る', run: () => void createMeetingNote(this.plugin, key.path, key.line) })
          }
        }
        if (item.role === 'todo' && (item.carriedDays ?? 0) >= 1) {
          out.push({ label: '日を選ぶ…', run: () => this.pickDay(item.id) })
          out.push({ label: '予定から外す', run: () => void this.clearSchedules([item.id]) })
        }
        return out
      }
      case 'todoHeader':
        return [{ label: '持ち越しをまとめて外す', run: () => this.askClearCarried(), disabled: this.carriedEntries().length === 0 }]
      default:
        return []
    }
  }

  /** 選んだ時間を @実施日時 にした md の文字を写す。貼ったときの字下げ合わせのために覚えておく */
  private async copyClip(kind: ClipKind, slot: { date: string; start: string; end: string }): Promise<void> {
    const text = clipText(kind, slot)
    this.plugin.lastClip = text
    await writeClipboard(text)
    new Notice('写しました。貼りたい md の場所で Ctrl+V', 3000)
  }

  /** 今日の持ち越し（carriedDays が 1 以上の今日やる）。タスクの id（パス＋行）の一覧 */
  private carriedEntries(): string[] {
    const clock = this.plugin.host.getClock()
    return todayEntries(this.plugin.index.index, clock.today, clock)
      .filter((e) => e.carriedDays >= 1)
      .map((e) => taskKey(e.ref.path, e.ref.item.line))
  }

  /** 今日やるから選んで入れる：選んだタスクの @実施日時 を、その時間に書き換える */
  private pickToday(slot: { date: string; start: string; end: string }): void {
    const clock = this.plugin.host.getClock()
    const entries = todayEntries(this.plugin.index.index, clock.today, clock)
    const choices = entries.map((e) => ({ id: taskKey(e.ref.path, e.ref.item.line), title: e.ref.item.title, carriedDays: e.carriedDays }))
    new PickTodayModal(this.app, choices, async (id) => {
      const found = await locateTask(this.app, this.plugin.index.index, id)
      if (!found) return
      const value = formatTime({ type: 'timeRange', date: slot.date, start: slot.start, end: slot.end, tentative: false })
      await applyToFile(this.app, found.path, setProperty(found.doc, { item: found.item.id }, 'schedule', value))
    }).open()
  }

  /** 日を選ぶ：持ち越しのタスクの @実施日時 を、選んだ日（日付だけ）に書き換える */
  private pickDay(id: string): void {
    new PickDayModal(this.app, '日を選ぶ', this.plugin.host.getClock().today, async (date) => {
      const found = await locateTask(this.app, this.plugin.index.index, id)
      if (!found) return
      const value = formatTime({ type: 'date', date, tentative: false })
      await applyToFile(this.app, found.path, setProperty(found.doc, { item: found.item.id }, 'schedule', value))
    }).open()
  }

  /** 持ち越しをまとめて外す：確かめの画面で「消す」を押したときだけ */
  private askClearCarried(): void {
    const ids = this.carriedEntries()
    if (ids.length === 0) return
    new ConfirmModal(this.app, `持ち越し ${ids.length} 件の実施日時を消します（タスクは残ります）`, '消す', () => this.clearSchedules(ids)).open()
  }

  /** タスクの @実施日時 の行を消す（タスクは残る）。ファイルごとに 1 回の変更にまとめる */
  private async clearSchedules(ids: string[]): Promise<void> {
    const byPath = new Map<string, TextChange[]>()
    for (const id of ids) {
      const found = await locateTask(this.app, this.plugin.index.index, id)
      if (!found) continue
      const list = byPath.get(found.path) ?? []
      list.push(...setProperty(found.doc, { item: found.item.id }, 'schedule', null))
      byPath.set(found.path, list)
    }
    for (const [path, changes] of byPath) await applyToFile(this.app, path, changes)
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
