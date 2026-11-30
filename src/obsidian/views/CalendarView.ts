import { ItemView, Notice, TFile, type WorkspaceLeaf } from 'obsidian'
import { applyCalendarSetting, calendarSettingItems } from '../../bridge/calendar-settings'
import { addToCalendarFile, monthOf } from '../../bridge/calendar-file'
import { createCalendar, cssText, type CalendarItem, type CalendarProps, type ExternalDrop, type MenuItem, type MenuTarget, type MoveTarget } from 'svelte-calendar-lib'
import { createInShadow, type ViewHandle } from '../shadow-mount'
import { narrowCalendarItems } from '../../bridge/scope-apply'
import { mountScopeBar, type ScopeBar } from '../scope-bar'
import { ScopeController } from '../scope-controller'
import { DEFAULT_LAYOUT_RULES, mergeLayoutRules } from 'mywork-design-tokens'
import { formatTime, itemAtLine, japaneseHolidays, setProperty, setState, todayEntries, type TextChange } from 'mywork-md-parser'
import { setLockAt } from '../lock-ops'
import { startNowTick, tickKind } from '../now-tick'
import { createMeetingNote } from '../meeting'
import { clearSchedules, pickDayFor } from '../carry-ops'
import { clipText, quickSlotLines, type ClipKind } from '../../bridge/clip'
import { writeClipboard } from '../clipboard'
import { ConfirmModal } from '../modals/confirm'
import { PickTodayModal } from '../modals/pick-today'
import {
  MSG_ICS,
  MSG_NOT_FOUND,
  MSG_RECURRING,
  calendarRange,
  dropShadowedMoves,
  isMovableSuffix,
  lineIdOf,
  moveManyMessage,
  parseCalendarId,
  planMove,
  toCalendarItems,
} from '../../bridge/calendar'
import { taskKey } from '../../bridge/dashboard'
import { MSG_LOCKED, lockedAt } from '../../bridge/lock'
import { applyToFile, readCurrentText } from '../apply'
import { openAtLine } from '../navigate'
import { handleExternalDrop } from '../external-drop'
import { locateLine, locateTask } from '../task-locate'
import type MyworkPlugin from '../../main'

export const VIEW_TYPE_CALENDAR = 'mywork-calendar'

/** 取り込んだ予定の「ロックを外す」の下に添える文（灰色・押せない。TASK-30） */
const MSG_ICS_LOCK = '取り込んだ予定は外せません'

/** 見ていた表示と日を覚えておく鍵（doc-21 の 3.1） */
const VIEW_KEY = 'cal.view'
const ANCHOR_KEY = 'cal.anchor'

/**
 * カレンダーのビュー（Obsidian の ItemView）。svelte-calendar-lib の CalendarView を mount する。
 * 索引が変わったら予定を作り直して、部品を作り直して渡す。操作（ドラッグ・チェック・右クリック）は TASK-8 以降。
 * ICS の予定は TASK-22 で足す（今は空）。
 */
export class MyworkCalendarView extends ItemView {
  private handle: ViewHandle<CalendarProps> | null = null
  private stopWatching: (() => void) | null = null
  private stopFile: (() => void) | null = null
  private bar: ScopeBar | null = null
  /** 「対象」の動き（ItemView の scope は Obsidian のキーの範囲なので、別の名前） */
  private scopeCtl: ScopeController | null = null
  private view: CalendarProps['view']
  private anchorDate: string
  /** ビューが最後に描いた今日（1 分ごとの処理で、日付が変わったかを見る。TASK-98） */
  private shownToday: string | null = null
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
    // 1 段上の「対象」の行（ビューの部品の外）。部品の入れ物は、その下の bar.body に作る（TASK-52）
    this.bar = mountScopeBar(this.contentEl)
    this.scopeCtl = new ScopeController(this.plugin, 'calendar', this.bar, () => this.refresh())
    this.stopWatching = this.plugin.index.onChange(() => this.refresh())
    this.stopFile = this.scopeCtl.watchFile(() => this.refresh())
    // 現在時刻の線を、分の境目にそろえて 1 分ごとに動かす（TASK-98）。ビューを閉じると止まる
    startNowTick(this, () => this.onMinute())
    this.refresh()
  }

  /** 1 分ごと（TASK-98）。同じ日なら時刻の線だけ動かし（索引を読み直さない）、日付が変わったら描き直す */
  private onMinute(): void {
    const clock = this.plugin.host.getClock()
    if (tickKind(this.shownToday, clock.today) === 'refresh') {
      // 表示の日が古い今日だったときだけ、新しい今日へ動かす（ほかの日を見ているときは動かさない）
      if (this.anchorDate === this.shownToday) this.anchorDate = clock.today
      this.refresh()
      return
    }
    this.handle?.update({ now: clock.now.slice(11, 16) })
  }

  async onClose(): Promise<void> {
    this.stopWatching?.()
    this.stopWatching = null
    this.stopFile?.()
    this.stopFile = null
    this.handle?.destroy()
    this.handle = null
    this.bar?.destroy()
    this.bar = null
    this.scopeCtl = null
  }

  /** 部品は 1 回だけ作り、以後は update で予定だけを差し替える（TASK-47。縦のスクロールを動かさない） */
  refresh(): void {
    if (!this.bar || !this.scopeCtl) return
    this.scopeCtl.render()
    const built = this.buildProps()
    // 範囲に当たるものがないときだけ、部品を外して空の文を出す（当たるものができたら、また作る）
    if ('empty' in built) {
      this.handle?.destroy()
      this.handle = null
      this.items = []
      this.bar.showEmpty(built.empty, () => this.scopeCtl?.resetToVault())
      return
    }
    this.bar.clearEmpty()
    const props = built.props
    if (this.handle) this.handle.update(props)
    // Shadow DOM の中に描く。Obsidian・テーマの CSS は入らない（TASK-32）
    else this.handle = createInShadow<CalendarProps>(this.bar.body, createCalendar, props, cssText)
  }

  /** 部品に渡す props（予定・表示・日）を作る。範囲に当たるものがなければ、空の文（empty） */
  private buildProps(): { props: CalendarProps } | { empty: string } {
    const plugin = this.plugin
    const clock = plugin.host.getClock()
    this.shownToday = clock.today
    const range = calendarRange(this.view, this.anchorDate)
    const settings = plugin.settings
    // 「対象」で絞る（見せるものだけ。書き込みは、いつも全体の索引から）。`_calendar.md`・`_その他.md` の予定と、取り込んだ予定は、いつも出す
    const always = [settings.parser.otherFile, settings.parser.calendarFile]
    const plan = this.scopeCtl!.narrowPlan(always)
    if (plan.type === 'empty') return { empty: plan.text }
    const all = toCalendarItems(plugin.index.index, range, clock, [], settings)
    this.items = plan.type === 'scope' ? narrowCalendarItems(all, plugin.index.index, plan.scope, clock, always) : all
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
      // 土日・線の時刻・設定の小窓の値は、すべて plugin.settings の 1 か所（Obsidian の設定ページと同じデータ）
      showWeekend: settings.calendar.showWeekend,
      onShowWeekendChange: (show: boolean) => {
        settings.calendar.showWeekend = show
        void plugin.saveAll()
        this.refresh()
      },
      showLineTime: settings.calendar.showLineTime,
      showTodo: settings.calendar.showTodo,
      showCarry: settings.calendar.showCarry,
      showAllday: settings.calendar.showAllday,
      overlapMore: settings.calendar.overlapMore,
      settingItems: calendarSettingItems(settings),
      onSettingChange: (key: string, value: unknown) => {
        applyCalendarSetting(settings, key, value)
        void plugin.applySettings() // 営業時間などは、ほかのビュー（ガント）にも出す
      },
      // 公開の型にない関数：Obsidian の設定の窓（app.setting）を開き、このプラグインのタブを出す
      onOpenAllSettings: () => {
        const setting = (this.app as unknown as { setting?: { open(): void; openTabById(id: string): void } }).setting
        setting?.open()
        setting?.openTabById(plugin.manifest.id)
      },
      // エディタで選んだ文字が落とされた：その行へ実施日時を書き、日時ヘルパーを開く（TASK-78）
      onExternalDrop: (drop: ExternalDrop) => void handleExternalDrop(plugin, drop),
      onMove: (id: string, to: MoveTarget) => void this.move(id, to),
      // まとめて動かす（Ctrl＋ドラッグで複数選択）。ファイルごとに 1 回で書く（TASK-34）
      onMoveMany: (moves: { id: string; to: MoveTarget }[]) => void this.moveMany(moves),
      onToggleDone: (id: string) => void this.toggleDone(id),
      onOpen: (id: string) => {
        const key = parseCalendarId(id)
        if (key) void openAtLine(this.app, key.path, key.line)
      },
      // 小タスク枠を押したら、ダッシュボードのマイビューの「小タスク」を開く
      onOpenQuickSlot: () => void plugin.openMyView('小タスク'),
      onNavigate: (view: CalendarProps['view'], anchorDate: string) => {
        this.view = view
        this.anchorDate = anchorDate
        // 表示を覚えておく（開き直したとき、同じ表示で開く）
        plugin.memory.set(VIEW_KEY, view)
        plugin.memory.set(ANCHOR_KEY, anchorDate)
        this.refresh()
      },
    } satisfies CalendarProps
    return { props }
  }

  /**
   * ドラッグで動かしたとき：その項目の @実施日時（期限の予定は @期限）を書き換える。
   * 位置は、いまの文字（開いていればエディタの文字）から作る。動かせないときは Notice を出して何もしない。
   */
  private async move(id: string, to: MoveTarget): Promise<void> {
    const key = parseCalendarId(id)
    if (id.startsWith('ics:')) return void new Notice(MSG_ICS)
    if (!key) return void new Notice(MSG_NOT_FOUND)
    if (!isMovableSuffix(key.suffix)) {
      return void new Notice(/^\d{4}-\d{2}-\d{2}$/.test(key.suffix ?? '') ? MSG_RECURRING : MSG_NOT_FOUND)
    }
    const found = await locateLine(this.app, this.plugin.index.index, key.path, key.line)
    if (found && lockedAt(found.doc, found.line)) return void new Notice(MSG_LOCKED) // ロックの予定は動かさない（TASK-31）
    const changes = found ? planMove(found.doc, found.line, key.suffix, to) : null
    if (!changes) return void new Notice(MSG_NOT_FOUND)
    await applyToFile(this.app, key.path, changes)
  }

  /**
   * まとめて動かす（TASK-34）：1 件ずつ move と同じ判定（ICS・繰り返しの回・形の違う id・見つからない・
   * ロック・動かせない）をして、書けるものだけをファイルごとに集める。ファイルごとに 1 回の変更にするので、取り消しも 1 回で戻る。
   * 動かせなかったものは数えて、知らせる（0 件なら知らせない）
   */
  private async moveMany(moves: { id: string; to: MoveTarget }[]): Promise<void> {
    // calendar は onMoveMany があれば 1 件のドラッグもこれで渡す（calendar の emitMoves）。
    // 1 件のときは、今までの move（動かせない理由ごとの知らせ）のままにする（task の「守ること」）
    // 真と写し（#carry）が同じ行を指すときは、写しを落とす（TASK-90）。同じ行に 2 回書かない
    moves = dropShadowedMoves(moves)
    if (moves.length === 1) return this.move(moves[0].id, moves[0].to)
    const byPath = new Map<string, TextChange[]>()
    let moved = 0
    let failed = 0
    for (const { id, to } of moves) {
      const key = parseCalendarId(id)
      const suffix = key?.suffix ?? null
      const movable = !id.startsWith('ics:') && key !== null && isMovableSuffix(suffix)
      const found = movable && key ? await locateLine(this.app, this.plugin.index.index, key.path, key.line) : null
      const changes = found && isMovableSuffix(suffix) && !lockedAt(found.doc, found.line) ? planMove(found.doc, found.line, suffix, to) : null
      if (!key || !changes) {
        failed += 1
        continue
      }
      byPath.set(key.path, [...(byPath.get(key.path) ?? []), ...changes])
      moved += 1
    }
    for (const [path, changes] of byPath) await applyToFile(this.app, path, changes)
    const message = moveManyMessage(moved, failed)
    if (message) new Notice(message)
  }

  /** チェック：完了なら「まだ」に、ほかは「完了」にする（完了で @DONE が付き、戻すと消える） */
  private async toggleDone(id: string): Promise<void> {
    const key = parseCalendarId(id)
    if (!key) return void new Notice(MSG_NOT_FOUND)
    // 想定期間の帯（#plan）も、元の行のタスクをチェックする（TASK-35 で id に #plan が付いた）
    if (!isMovableSuffix(key.suffix)) return void new Notice(MSG_RECURRING)
    const found = await locateTask(this.app, this.plugin.index.index, taskKey(key.path, key.line))
    if (!found) return
    const next = found.item.state === 'done' ? 'todo' : 'done'
    // TASK-83：完了に入るときの @DONE は設定（既定 OFF）で決まる
    await applyToFile(this.app, found.path, setState(found.doc, found.item.id, next, this.plugin.host.getClock(), { addDone: this.plugin.settings.parser.addDoneOnCheck }))
  }

  /**
   * ロックの付け外し（TASK-30）：予定の元の行の @EVENT_LOCK を、markdownParser の setEventLock で書く。
   * 期限・影・繰り返しの回も元の行に付け外しする。会議メモ（見出し 1）は見出しに付ける。
   */
  private async toggleLock(id: string, locked: boolean): Promise<void> {
    const key = parseCalendarId(id)
    if (!key) return void new Notice(MSG_NOT_FOUND)
    await setLockAt(this.app, this.plugin.index.index, key.path, key.line, locked)
  }

  // ---- 右クリックのメニュー（doc-20 の 1.6）----

  /** 右クリックの項目：空いた時間（「この時間帯の md 文字列をコピー」の 6 つ＋今日やるから選ぶ）・予定・今日やるの見出し */
  private menuItems(target: MenuTarget): MenuItem[] {
    switch (target.type) {
      case 'slot': {
        const slot = { date: target.date, start: target.start, end: target.end }
        const copy = (label: string, icon: NonNullable<MenuItem['icon']>, kind: ClipKind): MenuItem => ({ label, icon, run: () => void this.copyClip(kind, slot) })
        return [
          // 押せない見出しの行（calendar の MenuItem.header）
          { label: 'この時間帯の md 文字列をコピー', header: true, run: () => {} },
          copy('時間', 'cal', 'time'),
          copy('作業', 'work', 'work'),
          copy('会議', 'meet', 'meeting'),
          copy('枠', 'block', 'block'),
          copy('リマインド', 'bell', 'remind'),
          copy('小タスク', 'quick', 'quick'),
          { label: '今日やるから選んで入れる…', run: () => this.pickToday(slot), separatorBefore: true },
          // 案件に属さない小タスク枠を、_calendar.md の月の見出しの下に足す（TASK-54）
          { label: '小タスク枠を追加', run: () => void this.addQuickSlot(slot) },
        ]
      }
      case 'item': {
        const item = this.items.find((i) => i.id === target.id)
        if (!item) return []
        const out: MenuItem[] = []
        const key = parseCalendarId(item.id)
        // md の予定は、いちばん上に「md の行を開く」（期限・影・繰り返しの回も、元の行へ）
        if (item.source !== 'ics' && key) {
          out.push({ label: 'md の行を開く', run: () => void openAtLine(this.app, key.path, key.line) })
        }
        if (item.source === 'ics') {
          out.push({ label: '会議メモを作る', run: () => void new Notice('準備中です') }) // ICS の予定から作るのは TASK-22
        } else if (item.shape.kind === 'meeting') {
          // md の会議の行（##会議 のタスク）だけ。会議メモ自身（見出し 1）・繰り返しの回・期限の予定には出さない
          const key = parseCalendarId(item.id)
          const doc = key ? this.plugin.index.index.doc(key.path) : null
          // 想定期間の帯（#plan）も、元の会議の行（TASK-35）
          if (key && (key.suffix === null || key.suffix === 'plan') && doc && itemAtLine(doc, key.line)?.role === 'task') {
            out.push({ label: '会議メモを作る', run: () => void createMeetingNote(this.plugin, key.path, key.line) })
          }
        }
        // 持ち越しの写し（ダミー）だけ、「日を選ぶ」「予定から外す」を出す。書き込みは元の行（TASK-90。真には出さない）
        const line = item.dummyOf !== undefined ? lineIdOf(item.id) : null
        if (line !== null) {
          out.push({ label: '日を選ぶ…', run: () => this.pickDay(line) })
          out.push({ label: '予定から外す', run: () => void this.clearSchedules([line]) })
        }
        // ロック（TASK-30）：取り込んだ予定は外せない（灰色）。md の予定は、ロック中なら「ロックを外す」、なければ「ロックする」
        if (item.source === 'ics') {
          out.push({ label: 'ロックを外す', icon: 'lock', disabled: true, note: MSG_ICS_LOCK, separatorBefore: true, run: () => {} })
        } else if (key) {
          out.push(
            item.lock === 'user'
              ? { label: 'ロックを外す', icon: 'lock', separatorBefore: true, run: () => void this.toggleLock(item.id, false) }
              : { label: 'ロックする', icon: 'lock', separatorBefore: true, run: () => void this.toggleLock(item.id, true) },
          )
        }
        return out
      }
      case 'todoHeader':
        return [{ label: '持ち越しをまとめて外す', run: () => this.askClearCarried(), disabled: this.carriedEntries().length === 0 }]
      default:
        return []
    }
  }

  /**
   * 選んだ時間の md の文字をクリップボードにコピーする。貼ったときの字下げ合わせのために覚えておく
   * （時間だけの 1 行は、字下げ合わせがないので覚えない）
   */
  private async copyClip(kind: ClipKind, slot: { date: string; start: string; end: string }): Promise<void> {
    const text = clipText(kind, slot)
    if (kind !== 'time') this.plugin.lastClip = text
    await writeClipboard(text)
    new Notice('コピーしました。貼りたい md の場所で Ctrl+V', 3000)
  }

  /** 今日の持ち越し（carriedDays が 1 以上の今日やる）。タスクの id（パス＋行）の一覧 */
  private carriedEntries(): string[] {
    const clock = this.plugin.host.getClock()
    return todayEntries(this.plugin.index.index, clock.today, clock)
      .filter((e) => e.carriedDays >= 1)
      .map((e) => taskKey(e.ref.path, e.ref.item.line))
  }

  /**
   * 小タスク枠を追加：`_calendar.md`（設定 parser.calendarFile。Vault の直下）の、押した日の月の見出し `## YYYY-MM` の下に、小タスク枠の 2 行を足す。
   * ファイルがなければ作る。あれば、今の文字（開いていればエディタの文字）との差を 1 回の変更で入れる（取り消しが効く）。案件ファイルには書かない。
   */
  private async addQuickSlot(slot: { date: string; start: string; end: string }): Promise<void> {
    const path = this.plugin.settings.parser.calendarFile
    const lines = quickSlotLines(slot)
    const file = this.app.vault.getAbstractFileByPath(path)
    if (file instanceof TFile) {
      const now = await readCurrentText(this.app, path)
      if (now === null) return
      const next = addToCalendarFile(now, monthOf(slot.date), lines)
      // 前と後ろの同じ部分を除いた、1 か所の変更にする
      let a = 0
      while (a < now.length && a < next.length && now[a] === next[a]) a += 1
      let b = 0
      while (b < now.length - a && b < next.length - a && now[now.length - 1 - b] === next[next.length - 1 - b]) b += 1
      const ok = await applyToFile(this.app, path, [{ from: a, to: now.length - b, insert: next.slice(a, next.length - b) }])
      if (!ok) return void new Notice(`${path} を書き換えられませんでした`)
    } else {
      await this.app.vault.create(path, addToCalendarFile(null, monthOf(slot.date), lines))
    }
    new Notice(`${path} に小タスク枠を追加しました`, 2000)
    this.refresh()
  }

  /** 今日やるから選んで入れる：選んだタスクの @実施日時 を、その時間に書き換える */
  private pickToday(slot: { date: string; start: string; end: string }): void {
    const clock = this.plugin.host.getClock()
    const entries = todayEntries(this.plugin.index.index, clock.today, clock)
    const choices = entries.map((e) => ({ id: taskKey(e.ref.path, e.ref.item.line), title: e.ref.item.title, carriedDays: e.carriedDays }))
    new PickTodayModal(this.app, choices, async (id) => {
      const found = await locateTask(this.app, this.plugin.index.index, id)
      if (!found) return
      if (lockedAt(found.doc, found.item.line)) return void new Notice(MSG_LOCKED) // ロックの予定は選んでも入れない（TASK-31）
      const value = formatTime({ type: 'timeRange', date: slot.date, start: slot.start, end: slot.end, tentative: false })
      await applyToFile(this.app, found.path, setProperty(found.doc, { item: found.item.id }, 'schedule', value))
    }).open()
  }

  /** 日を選ぶ：持ち越しのタスクの @実施日時 を、選んだ日（日付だけ）に書き換える（中身は週次タブと同じ carry-ops.ts） */
  private pickDay(id: string): void {
    pickDayFor(this.plugin, id)
  }

  /** 持ち越しをまとめて外す：確かめの画面で「消す」を押したときだけ */
  private askClearCarried(): void {
    const ids = this.carriedEntries()
    if (ids.length === 0) return
    new ConfirmModal(this.app, `持ち越し ${ids.length} 件の実施日時を消します（タスクは残ります）`, '消す', () => this.clearSchedules(ids)).open()
  }

  /** タスクの @実施日時 の行を消す（タスクは残る）。ファイルごとに 1 回の変更にまとめる */
  private clearSchedules(ids: string[]): Promise<void> {
    return clearSchedules(this.plugin, ids)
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
