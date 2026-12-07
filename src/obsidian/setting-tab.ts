import { PluginSettingTab, Setting, ToggleComponent, Notice, type App } from 'obsidian'
import { DEFAULT_LAYOUT_RULES, KINDS, mergeLayoutRules, type StateId } from 'mywork-design-tokens'
import { TIME_STEP_CHOICES } from 'mywork-md-editor'
import type { TagColor } from 'mywork-md-editor'
import { writeClipboard } from './clipboard'
import { removeView, viewsOf } from '../features/myview'
import {
  addTagStyle,
  applyLayoutField,
  checkTimeRange,
  CSS_ATTRIBUTES,
  cssSample,
  layoutFields,
  layoutText,
  moveState,
  normalizeFolder,
  parseHolidays,
  parseList,
  parsePositiveInt,
  POSITIVE_INT_ERROR,
  quickDayRows,
  removeTagStyle,
  setStateOn,
  snippetsFolder,
  stateRows,
  TAG_COLORS,
  toggleQuickDay,
  updateTagStyle,
} from '../features/settings-input'
import { GANTT_LOOK_SPEC, REFRESH_DELAY_CHOICES } from '../settings/settings'
import type MyworkPlugin from '../main'

/** 種類の色の CSS 変数（線の色の見本に使う） */
const COLOR_VAR: Record<TagColor, string> = {
  work: '--mw-work',
  quick: '--mw-quick',
  meeting: '--mw-meet',
  block: '--mw-block',
  request: '--mw-req',
  remind: '--mw-remind',
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }

/** Obsidian の設定のこのプラグインの画面（doc-20 の 1.2 の表のまとまりの順） */
export class MyworkSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: MyworkPlugin,
  ) {
    super(app, plugin)
  }

  display(): void {
    const el = this.containerEl
    el.empty()
    el.addClass('mw-settings')
    this.placeSection(el)
    this.timeSection(el)
    this.inputSection(el)
    this.stateSection(el)
    this.shelfSection(el)
    this.templateSection(el)
    this.lookSection(el)
    this.notifySection(el)
    this.externalSection(el)
    this.viewsSection(el)
  }

  // ---- 部品 ----

  private get s() {
    return this.plugin.settings
  }

  /** 保存して、設定を読む画面・部品に知らせる */
  private async commit(opts: { editor?: boolean } = {}): Promise<void> {
    await this.plugin.applySettings(opts)
  }

  private heading(el: HTMLElement, text: string, id: string): void {
    const h = new Setting(el).setName(text).setHeading()
    h.settingEl.setAttr('data-testid', `mw-set-section-${id}`)
  }

  /** 欄の下の、正しくない値の文（空なら消す） */
  private errorOf(setting: Setting, id: string): (text: string | null) => void {
    const div = setting.settingEl.createDiv({ cls: 'mw-setting-error' })
    div.setAttr('data-testid', `mw-err-${id}`)
    return (text) => {
      div.setText(text ?? '')
      div.toggleClass('is-shown', text !== null)
    }
  }

  /** 1 行の文字の欄。入力が終わったとき（Enter・欄を出たとき）に確かめ、正しいときだけ保存する */
  private textRow(
    el: HTMLElement,
    o: { id: string; name: string; desc?: string; value: string; parse: (text: string) => Parsed<string>; apply: (value: string) => void; editor?: boolean },
  ): void {
    const setting = new Setting(el).setName(o.name)
    if (o.desc) setting.setDesc(o.desc)
    const show = this.errorOf(setting, o.id)
    setting.addText((t) => {
      t.setValue(o.value)
      t.inputEl.setAttr('data-testid', `mw-set-${o.id}`)
      t.inputEl.addEventListener('change', () => {
        const r = o.parse(t.inputEl.value)
        if (!r.ok) return show(r.error)
        show(null)
        t.inputEl.value = r.value
        o.apply(r.value)
        void this.commit({ editor: o.editor })
      })
    })
  }

  /** 言葉 → スイッチ → ON／OFF の文字（元の spec の 2 章） */
  private switchRow(el: HTMLElement, o: { id: string; name: string; desc?: string; value: boolean; apply: (on: boolean) => void }): Setting {
    const setting = new Setting(el).setName(o.name)
    if (o.desc) setting.setDesc(o.desc)
    let toggle!: ToggleComponent
    setting.addToggle((t) => {
      toggle = t
      t.setValue(o.value)
      t.toggleEl.setAttr('data-testid', `mw-set-${o.id}`)
    })
    const label = setting.controlEl.createSpan({ cls: 'mw-onoff', text: o.value ? 'ON' : 'OFF' })
    label.setAttr('data-testid', `mw-onoff-${o.id}`)
    toggle.onChange((on) => {
      label.setText(on ? 'ON' : 'OFF')
      o.apply(on)
      void this.commit()
    })
    return setting
  }

  /** 表の中などに置く、言葉のないスイッチ（スイッチ → ON／OFF の文字） */
  private cellSwitch(cell: HTMLElement, id: string, value: boolean, onChange: (on: boolean) => void): void {
    const wrap = cell.createDiv({ cls: 'mw-cell-switch' })
    const t = new ToggleComponent(wrap)
    t.setValue(value)
    t.toggleEl.setAttr('data-testid', id)
    const label = wrap.createSpan({ cls: 'mw-onoff', text: value ? 'ON' : 'OFF' })
    t.onChange((on) => {
      label.setText(on ? 'ON' : 'OFF')
      onChange(on)
    })
  }

  // ---- 置き場所 ----

  private folderParse = (required: boolean) => (text: string): Parsed<string> => {
    const v = normalizeFolder(text)
    return v === '' && required ? { ok: false, error: 'フォルダを入れてください' } : { ok: true, value: v }
  }

  private placeSection(el: HTMLElement): void {
    this.heading(el, '置き場所', 'place')
    const p = this.s.parser
    this.textRow(el, {
      id: 'otherFile',
      name: '案件でないもののファイル',
      value: p.otherFile,
      parse: (t) => (t.trim() === '' ? { ok: false, error: 'ファイルの名前を入れてください' } : { ok: true, value: t.trim() }),
      apply: (v) => (p.otherFile = v),
    })
  }

  // ---- 時間 ----

  /** 始まり・終わりの 2 つの欄。どちらかが変わったら 2 つを合わせて確かめる */
  private rangeRow(el: HTMLElement, o: { id: string; name: string; start: string; end: string; apply: (start: string, end: string) => void }): { setDisabled: (d: boolean) => void } {
    const setting = new Setting(el).setName(o.name)
    const show = this.errorOf(setting, o.id)
    const inputs: HTMLInputElement[] = []
    const make = (value: string, part: 'start' | 'end') =>
      setting.addText((t) => {
        t.setValue(value)
        t.inputEl.setAttr('data-testid', `mw-set-${o.id}-${part}`)
        t.inputEl.addClass('mw-time-input')
        inputs.push(t.inputEl)
        t.inputEl.addEventListener('change', () => {
          const r = checkTimeRange(inputs[0].value, inputs[1].value)
          if (!r.ok) return show(r.error)
          show(null)
          inputs[0].value = r.start
          inputs[1].value = r.end
          o.apply(r.start, r.end)
          void this.commit()
        })
      })
    make(o.start, 'start')
    setting.controlEl.createSpan({ text: '〜', cls: 'mw-range-sep' })
    make(o.end, 'end')
    return { setDisabled: (d) => inputs.forEach((i) => (i.disabled = d)) }
  }

  private timeSection(el: HTMLElement): void {
    this.heading(el, '時間', 'time')
    const p = this.s.parser
    this.rangeRow(el, {
      id: 'workday',
      name: '営業時間',
      start: p.workdayStart,
      end: p.workdayEnd,
      apply: (a, b) => {
        p.workdayStart = a
        p.workdayEnd = b
      },
    })
    let lunch!: { setDisabled: (d: boolean) => void }
    this.switchRow(el, {
      id: 'lunchOn',
      name: '昼休みを使う',
      value: p.lunch !== null,
      apply: (on) => {
        p.lunch = on ? { start: this.lastLunch.start, end: this.lastLunch.end } : null
        lunch.setDisabled(!on)
      },
    })
    if (p.lunch) this.lastLunch = { ...p.lunch }
    lunch = this.rangeRow(el, {
      id: 'lunch',
      name: '昼休み',
      start: this.lastLunch.start,
      end: this.lastLunch.end,
      apply: (a, b) => {
        this.lastLunch = { start: a, end: b }
        if (p.lunch) p.lunch = { start: a, end: b }
      },
    })
    lunch.setDisabled(p.lunch === null)

    const hol = new Setting(el).setName('会社の休み').setDesc('1 行に 1 日（2026-12-29 の形）')
    const showHol = this.errorOf(hol, 'extraHolidays')
    hol.addTextArea((t) => {
      t.setValue(p.extraHolidays.join('\n'))
      t.inputEl.setAttr('data-testid', 'mw-set-extraHolidays')
      t.inputEl.addEventListener('change', () => {
        const r = parseHolidays(t.inputEl.value)
        if (r.error) return showHol(r.error)
        showHol(null)
        t.inputEl.value = r.dates.join('\n')
        p.extraHolidays = r.dates
        void this.commit()
      })
    })

    this.textRow(el, {
      id: 'defaultDurationMin',
      name: '作業の長さの初期値（分）',
      value: String(p.defaultDurationMin),
      parse: (t) => {
        const n = parsePositiveInt(t)
        return n === null ? { ok: false, error: POSITIVE_INT_ERROR } : { ok: true, value: String(n) }
      },
      apply: (v) => (p.defaultDurationMin = Number(v)),
    })
  }

  /** 昼休みを OFF にしても、前の時刻を欄に残しておく */
  private lastLunch = { start: '12:00', end: '13:00' }

  // ---- 入力 ----

  private inputSection(el: HTMLElement): void {
    this.heading(el, '入力', 'input')
    const days = new Setting(el).setName('すぐ選べる日').setDesc('6 つまで')
    const show = this.errorOf(days, 'quickDays')
    const box = days.controlEl.createDiv({ cls: 'mw-quick-days' })
    const draw = () => {
      box.empty()
      for (const r of quickDayRows(this.s.quickDays)) {
        const label = box.createEl('label', { cls: 'mw-quick-day' })
        const cb = label.createEl('input', { type: 'checkbox' })
        cb.checked = r.on
        cb.setAttr('data-testid', `mw-set-quickDay-${r.id}`)
        label.createSpan({ text: r.label })
        cb.addEventListener('change', () => {
          const res = toggleQuickDay(this.s.quickDays, r.id, cb.checked)
          show(res.error)
          if (res.error) {
            cb.checked = !cb.checked
            return
          }
          this.s.quickDays = res.presets
          void this.commit()
        })
      }
    }
    draw()
    // TASK-84：日時ヘルパーの時刻の刻み（5・10・15・30・60 分。既定 15）。開いているエディタにも効かせる
    const step = new Setting(el).setName('日時ヘルパーの時刻の刻み').setDesc('時刻の欄の ↑↓ と、長さの丸めの単位です')
    step.addDropdown((d) => {
      for (const n of TIME_STEP_CHOICES) d.addOption(String(n), `${n} 分`)
      d.setValue(String(this.s.timeStepMinutes))
      d.selectEl.setAttr('data-testid', 'mw-set-timeStepMinutes')
      d.onChange((v) => {
        this.s.timeStepMinutes = Number(v)
        void this.commit({ editor: true })
      })
    })
    this.switchRow(el, { id: 'askGoalOnStart', name: '作業中にしたらゴールを聞く', value: this.s.askGoalOnStart, apply: (on) => (this.s.askGoalOnStart = on) })
  }

  // ---- 状態 ----

  private stateSection(el: HTMLElement): void {
    this.heading(el, '状態', 'state')
    const wrap = el.createDiv({ cls: 'mw-state-list' })
    wrap.setAttr('data-testid', 'mw-state-list')
    const draw = () => {
      wrap.empty()
      const rows = stateRows(this.s.parser.stateCycle)
      const cycleLen = rows.filter((r) => r.on).length
      rows.forEach((r, i) => {
        const row = new Setting(wrap).setName(r.label)
        row.settingEl.setAttr('data-testid', `mw-state-${r.id}`)
        const show = this.errorOf(row, `state-${r.id}`)
        if (r.on) {
          row.addExtraButton((b) =>
            b
              .setIcon('chevron-up')
              .setTooltip('前へ')
              .setDisabled(i === 0)
              .onClick(() => change(moveState(this.s.parser.stateCycle, r.id, -1))),
          )
          row.addExtraButton((b) =>
            b
              .setIcon('chevron-down')
              .setTooltip('後ろへ')
              .setDisabled(i === cycleLen - 1)
              .onClick(() => change(moveState(this.s.parser.stateCycle, r.id, 1))),
          )
        }
        let toggle!: ToggleComponent
        row.addToggle((t) => {
          toggle = t
          t.setValue(r.on)
          t.toggleEl.setAttr('data-testid', `mw-set-state-${r.id}`)
        })
        const label = row.controlEl.createSpan({ cls: 'mw-onoff', text: r.on ? 'ON' : 'OFF' })
        toggle.onChange((on) => {
          const res = setStateOn(this.s.parser.stateCycle, r.id, on)
          show(res.error)
          if (res.error) {
            toggle.setValue(!on)
            return
          }
          label.setText(on ? 'ON' : 'OFF')
          change(res.cycle)
        })
      })
    }
    const change = (next: StateId[]) => {
      this.s.parser.stateCycle = next
      void this.commit()
      draw()
    }
    draw()
    // TASK-83：完了（チェック）にしたとき @DONE を足すか（既定 OFF）。エディタ・カレンダー・ダッシュボード・かんばんに効く
    this.switchRow(el, {
      id: 'addDoneOnCheck',
      name: '完了にしたとき @DONE を足す',
      desc: '完了（チェック）にしたタスクに「@DONE: 今日の日付」を書きます。OFF のあいだに完了したタスクは、週報と「今日の完了」に出ません。完了から戻したときは、OFF でも @DONE を消します。',
      value: this.s.parser.addDoneOnCheck,
      apply: (on) => (this.s.parser.addDoneOnCheck = on),
    })
  }

  // ---- 案件 ----

  private shelfSection(el: HTMLElement): void {
    this.heading(el, '案件', 'shelf')
    this.textRow(el, {
      id: 'shelfOpenLimit',
      name: '1 つのファイルに置く案件の目安（件）',
      value: String(this.s.shelfOpenLimit),
      parse: (t) => {
        const n = parsePositiveInt(t)
        return n === null ? { ok: false, error: POSITIVE_INT_ERROR } : { ok: true, value: String(n) }
      },
      apply: (v) => (this.s.shelfOpenLimit = Number(v)),
    })
    this.textRow(el, {
      id: 'hiddenHeadings',
      name: '所属の行に出さない見出し',
      desc: 'カンマで区切る',
      value: this.s.parser.hiddenHeadings.join(', '),
      parse: (t) => ({ ok: true, value: parseList(t).join(', ') }),
      apply: (v) => (this.s.parser.hiddenHeadings = parseList(v)),
    })
  }

  // ---- テンプレート ----

  private templateSection(el: HTMLElement): void {
    this.heading(el, 'テンプレート', 'template')
    this.textRow(el, {
      id: 'templateFolder',
      name: 'テンプレートのフォルダ',
      desc: '空ならなし',
      value: this.s.templateFolder,
      parse: this.folderParse(false),
      apply: (v) => (this.s.templateFolder = v),
    })
    this.textRow(el, {
      id: 'projectTemplateFile',
      name: '案件のテンプレートのファイル',
      desc: '空ならなし',
      value: this.s.projectTemplateFile,
      parse: (t) => ({ ok: true, value: t.trim() }),
      apply: (v) => (this.s.projectTemplateFile = v),
    })
  }

  // ---- 見た目 ----

  private lookSection(el: HTMLElement): void {
    this.heading(el, '見た目', 'look')
    el.createEl('div', { text: 'タグの見た目', cls: 'mw-subheading' })
    const table = el.createDiv({ cls: 'mw-tag-table-wrap' })
    this.drawTags(table)

    const add = new Setting(el).setName('タグを足す')
    const show = this.errorOf(add, 'tagAdd')
    let input!: HTMLInputElement
    add.addText((t) => {
      input = t.inputEl
      t.setPlaceholder('#タグの名前')
      t.inputEl.setAttr('data-testid', 'mw-tag-add-name')
    })
    add.addButton((b) => {
      b.setButtonText('＋ タグを足す').onClick(() => {
        const r = addTagStyle(this.s.tagStyles, input.value)
        show(r.error)
        if (r.error) return
        this.s.tagStyles = r.styles
        input.value = ''
        void this.commit({ editor: true })
        this.drawTags(table)
      })
      b.buttonEl.setAttr('data-testid', 'mw-tag-add')
    })

    this.ganttLook(el)
    this.calendarLook(el)
    this.refreshSection(el)
    this.cssHelp(el)
    this.advanced(el)
  }

  /** ビューの更新（TASK-96）。md の変更をビューに出すまでの待ち。値は plugin.settings の refreshDelayMs の 1 か所だけ */
  private refreshSection(el: HTMLElement): void {
    el.createEl('div', { text: 'ビューの更新', cls: 'mw-subheading' })
    const row = new Setting(el)
      .setName('md の変更をビューに出すまでの待ち（ミリ秒）')
      .setDesc('エディタで書き換えてから、カレンダー・ガント・かんばん・ダッシュボードに出るまでの待ちです。小さいほど早く出ます（既定 150）')
    row.addDropdown((d) => {
      for (const n of REFRESH_DELAY_CHOICES) d.addOption(String(n), `${n} ミリ秒`)
      d.setValue(String(this.s.refreshDelayMs))
      d.selectEl.setAttr('data-testid', 'mw-set-refreshDelay')
      d.onChange((v) => {
        this.s.refreshDelayMs = Number(v)
        void this.commit()
      })
    })
  }

  /**
   * カレンダーの見た目の 2 つ。値は plugin.settings.calendar の 1 か所だけ（カレンダーの「土日」ボタン・設定の小窓と同じデータ）。
   * 営業時間・昼休み・行の数は、ほかの入力（時間・詳細）が同じデータを読み書きしている
   */
  private calendarLook(el: HTMLElement): void {
    el.createEl('div', { text: 'カレンダーの見た目', cls: 'mw-subheading' })
    this.switchRow(el, { id: 'calShowWeekend', name: '土日を出す', value: this.s.calendar.showWeekend, apply: (on) => (this.s.calendar.showWeekend = on) })
    this.switchRow(el, { id: 'calShowLineTime', name: '線の予定に時刻を出す', value: this.s.calendar.showLineTime, apply: (on) => (this.s.calendar.showLineTime = on) })
    this.switchRow(el, {
      id: 'calShowTodo',
      name: '今日やるを出す',
      desc: '終日欄の「今日やる」を出します。OFF にすると見出しごと出しません（▾ で隠すのとは別）',
      value: this.s.calendar.showTodo,
      apply: (on) => (this.s.calendar.showTodo = on),
    })
    this.switchRow(el, {
      id: 'calShowCarry',
      name: '持ち越しを出す',
      desc: '終日欄の「持ち越し」（前の日にできなかった予定の写し）を出します。OFF にすると見出しごと出しません',
      value: this.s.calendar.showCarry,
      apply: (on) => (this.s.calendar.showCarry = on),
    })
    this.switchRow(el, {
      id: 'calShowAllday',
      name: '全日を出す',
      desc: '終日欄の「全日」を出します。OFF にすると見出しごと出しません',
      value: this.s.calendar.showAllday,
      apply: (on) => (this.s.calendar.showAllday = on),
    })
    this.switchRow(el, {
      id: 'calOverlapMore',
      name: '重なった予定を「＋n」にまとめる',
      desc: 'OFF（既定）は、時間の欄で重なった予定を全部並べます。ON にすると、並べきれない予定を右上の「＋n」にまとめます。重なりが少ないうちは「＋n」は出ません（日の幅 96px 以上は 2 件まで、96px 未満は 1 件まで）',
      value: this.s.calendar.overlapMore,
      apply: (on) => (this.s.calendar.overlapMore = on),
    })
  }

  /** ガントの見た目の 3 つ。値は plugin.settings.gantt.look の 1 か所だけ（ガントの「表示」の小窓と同じデータ）。空なら既定 */
  private ganttLook(el: HTMLElement): void {
    el.createEl('div', { text: 'ガントの見た目', cls: 'mw-subheading' })
    for (const key of ['rowPx', 'fontPx', 'indentPx'] as const) {
      const spec = GANTT_LOOK_SPEC[key]
      const setting = new Setting(el).setName(spec.label).setDesc(`${spec.min}〜${spec.max}。空なら既定（${spec.def}）`)
      const show = this.errorOf(setting, `gantt-${key}`)
      setting.addText((t) => {
        const current = () => this.s.gantt.look[key]
        t.setValue(current() === undefined ? '' : String(current()))
        t.inputEl.setAttr('data-testid', `mw-set-gantt-${key}`)
        t.inputEl.setAttr('inputmode', 'numeric')
        t.inputEl.addEventListener('change', () => {
          const text = t.inputEl.value.trim()
          if (text === '') {
            delete this.s.gantt.look[key]
          } else {
            const n = /^\d+$/.test(text) ? Number(text) : NaN
            if (!(n >= spec.min && n <= spec.max)) {
              show(`${spec.min}〜${spec.max} の整数にしてください`)
              t.setValue(current() === undefined ? '' : String(current())) // 前の値に戻す
              return
            }
            this.s.gantt.look[key] = n
          }
          show(null)
          void this.commit()
        })
      })
    }
    // ツリーのいちばん上に、案件の md ファイルの行を出す（既定 ON。TASK-103）
    this.switchRow(el, {
      id: 'ganttShowFileRows',
      name: 'ファイルの行を出す',
      desc: 'ガントのツリーのいちばん上に、案件の md ファイルの行を出します',
      value: this.s.gantt.showFileRows,
      apply: (on) => (this.s.gantt.showFileRows = on),
    })
    // Vault 全体・フォルダ・条件のとき、特別なファイル（_その他・_calendar）の案件も出す（既定 OFF。TASK-104）
    this.switchRow(el, {
      id: 'ganttShowSpecialProjects',
      name: '特別なファイル（_その他・_calendar）の案件を出す',
      desc: 'Vault 全体・フォルダ・条件で見るときに、_その他.md・_calendar.md の見出し 1 も案件として出します。そのファイルを開いて見るときは、OFF でも出ます',
      value: this.s.gantt.showSpecialProjects,
      apply: (on) => (this.s.gantt.showSpecialProjects = on),
    })
  }

  private drawTags(wrap: HTMLElement): void {
    wrap.empty()
    const table = wrap.createEl('table', { cls: 'mw-tag-table' })
    table.setAttr('data-testid', 'mw-tag-table')
    const head = table.createEl('thead').createEl('tr')
    for (const h of ['タグ', '配下にも', '線', '背景', 'たたむ', '']) head.createEl('th', { text: h })
    const body = table.createEl('tbody')
    const patch = (tag: string, p: Parameters<typeof updateTagStyle>[2]) => {
      this.s.tagStyles = updateTagStyle(this.s.tagStyles, tag, p)
      void this.commit({ editor: true })
    }
    for (const st of this.s.tagStyles) {
      const tr = body.createEl('tr')
      tr.setAttr('data-testid', 'mw-tag-row')
      tr.setAttr('data-tag', st.tag)
      tr.createEl('td', { text: `#${st.tag}`, cls: 'mw-tag-name' })
      this.cellSwitch(tr.createEl('td'), `mw-tag-inherit-${st.tag}`, st.inherit, (on) => patch(st.tag, { inherit: on }))
      const color = tr.createEl('td', { cls: 'mw-tag-color' })
      const swatch = color.createSpan({ cls: 'mw-tag-swatch' })
      swatch.setCssProps({ background: `var(${COLOR_VAR[st.color]})` })
      const sel = color.createEl('select')
      sel.setAttr('data-testid', `mw-tag-color-${st.tag}`)
      for (const c of TAG_COLORS) sel.createEl('option', { value: c, text: KINDS[c].label })
      sel.value = st.color
      sel.addEventListener('change', () => {
        const c = sel.value as TagColor
        swatch.setCssProps({ background: `var(${COLOR_VAR[c]})` })
        patch(st.tag, { color: c })
      })
      this.cellSwitch(tr.createEl('td'), `mw-tag-background-${st.tag}`, st.background, (on) => patch(st.tag, { background: on }))
      this.cellSwitch(tr.createEl('td'), `mw-tag-collapsed-${st.tag}`, st.collapsed, (on) => patch(st.tag, { collapsed: on }))
      const del = tr.createEl('td').createEl('button', { text: '消す', cls: 'mw-tag-remove' })
      del.setAttr('data-testid', `mw-tag-remove-${st.tag}`)
      del.addEventListener('click', () => {
        this.s.tagStyles = removeTagStyle(this.s.tagStyles, st.tag)
        void this.commit({ editor: true })
        this.drawTags(wrap)
      })
    }
  }

  /** 「CSS で細かく決める」のリンクと、使える属性・見本の 1 行 */
  private cssHelp(el: HTMLElement): void {
    const box = el.createDiv({ cls: 'mw-css-help' })
    const link = box.createEl('a', { text: 'CSS で細かく決める（スニペットのフォルダを開く）', href: '#', cls: 'mw-css-link' })
    link.setAttr('data-testid', 'mw-css-link')
    link.addEventListener('click', (e) => {
      e.preventDefault()
      void this.openSnippets()
    })
    const attrs = box.createDiv({ cls: 'mw-css-attrs' })
    attrs.createSpan({ text: '使える属性：' })
    for (const a of CSS_ATTRIBUTES) attrs.createEl('code', { text: a, cls: 'mw-css-attr' })
    const sample = box.createDiv({ cls: 'mw-css-sample-row' })
    sample.createSpan({ text: '見本：' })
    const code = sample.createEl('code', { text: cssSample(this.s.tagStyles), cls: 'mw-css-sample' })
    code.setAttr('data-testid', 'mw-css-sample')
    const copy = sample.createEl('button', { text: 'コピー', cls: 'mw-css-copy' })
    copy.setAttr('data-testid', 'mw-css-copy')
    copy.addEventListener('click', () => {
      void writeClipboard(code.textContent ?? '').then(() => new Notice('コピーしました', 2000))
    })
  }

  /** スニペットのフォルダ（なければ作る）を OS のファイルの画面で開く */
  private async openSnippets(): Promise<void> {
    const dir = snippetsFolder(this.app.vault.configDir)
    const adapter = this.app.vault.adapter
    if (!(await adapter.exists(dir))) await adapter.mkdir(dir)
    try {
      await (this.app as unknown as { openWithDefaultApp(path: string): Promise<void> }).openWithDefaultApp(dir)
    } catch {
      new Notice(`フォルダを開けませんでした（${dir}）`)
    }
  }

  /** 上級：表示の決まり（LayoutRules の上書き）。たたんである */
  private advanced(el: HTMLElement): void {
    const details = el.createEl('details', { cls: 'mw-advanced' })
    details.setAttr('data-testid', 'mw-advanced')
    details.createEl('summary', { text: '上級：表示の決まり' })
    const body = details.createDiv({ cls: 'mw-advanced-body' })
    const draw = () => {
      body.empty()
      const reset = new Setting(body).setName('表示の決まりを、すべて既定に戻す')
      reset.addButton((b) => {
        b.setButtonText('既定に戻す').onClick(() => {
          this.s.layoutRules = {}
          void this.commit()
          draw()
        })
        b.buttonEl.setAttr('data-testid', 'mw-layout-reset')
      })
      const rules = mergeLayoutRules(DEFAULT_LAYOUT_RULES, this.s.layoutRules).rules
      for (const f of layoutFields()) {
        const row = new Setting(body).setName(f.path)
        const show = this.errorOf(row, `layout-${f.path}`)
        row.addText((t) => {
          t.setValue(layoutText(rules, f))
          t.inputEl.setAttr('data-testid', `mw-layout-${f.path}`)
          t.inputEl.addEventListener('change', () => {
            const r = applyLayoutField(this.s.layoutRules, f, t.inputEl.value)
            show(r.error)
            if (r.error) return
            this.s.layoutRules = r.patch
            void this.commit()
          })
        })
      }
    }
    draw()
  }

  // ---- 通知 ----

  private notifySection(el: HTMLElement): void {
    this.heading(el, '通知', 'notify')
    this.switchRow(el, { id: 'notifications', name: '通知（リマインド以外）', value: this.s.notifications, apply: (on) => (this.s.notifications = on) })
    const os = new Setting(el).setName('OS の通知を許可する').setDesc('リマインドを OS の通知でも知らせます')
    const status = os.controlEl.createSpan({ cls: 'mw-os-permission' })
    status.setAttr('data-testid', 'mw-os-permission')
    const show = () => {
      const granted = typeof Notification !== 'undefined' && Notification.permission === 'granted'
      status.setText(granted ? '許可されています' : '許可されていません')
    }
    show()
    os.addButton((b) => {
      b.setButtonText('許可する').onClick(() => {
        if (typeof Notification === 'undefined') return show()
        void Notification.requestPermission().then(show)
      })
      b.buttonEl.setAttr('data-testid', 'mw-os-permission-button')
    })
  }

  // ---- 外部予定 ----

  private externalSection(el: HTMLElement): void {
    this.heading(el, '外部予定（読むだけ）', 'external')
    const ics = this.s.ics
    const mode = new Setting(el).setName('取り込み方')
    const note = this.errorOf(mode, 'icsMode')
    const refresh = () => note(ics.mode === 'url' ? 'URL からの取り込みは未実装です。手動に戻してください' : null)
    mode.addDropdown((d) => {
      d.addOption('manual', '手動（フォルダ）')
      d.addOption('url', 'URL（未実装）')
      d.setValue(ics.mode)
      d.selectEl.setAttr('data-testid', 'mw-set-icsMode')
      d.onChange((v) => {
        ics.mode = v === 'url' ? 'url' : 'manual'
        refresh()
        void this.commit()
      })
    })
    refresh()
    this.textRow(el, {
      id: 'icsFolder',
      name: 'フォルダ',
      value: ics.folder,
      parse: (t) => {
        const v = normalizeFolder(t)
        return v === '' ? { ok: false, error: 'フォルダを入れてください' } : { ok: true, value: v }
      },
      apply: (v) => (ics.folder = v),
    })
    this.textRow(el, {
      id: 'icsUrl',
      name: 'URL',
      desc: '未実装（URL に切り替えたときに使う）',
      value: ics.url,
      parse: (t) => ({ ok: true, value: t.trim() }),
      apply: (v) => (ics.url = v),
    })
  }

  // ---- マイビュー ----

  private viewsSection(el: HTMLElement): void {
    this.heading(el, 'マイビュー', 'views')
    const wrap = el.createDiv({ cls: 'mw-saved-views' })
    wrap.setAttr('data-testid', 'mw-saved-views')
    const draw = () => {
      wrap.empty()
      const mine = viewsOf(this.s.dashboard.views).filter((v) => !v.builtin)
      new Setting(wrap).setName('保存したビュー').setDesc(mine.length === 0 ? 'まだありません（マイビューのタブで条件を決めて保存します）' : '')
      for (const v of mine) {
        const row = new Setting(wrap).setName(v.name)
        row.settingEl.setAttr('data-testid', 'mw-saved-view')
        row.settingEl.setAttr('data-name', v.name)
        row.addButton((b) => {
          b.setButtonText('消す').onClick(() => {
            this.s.dashboard.views = removeView(this.s.dashboard.views, v.name)
            if (this.s.dashboard.currentView === v.name) this.s.dashboard.currentView = ''
            void this.commit()
            draw()
          })
          b.buttonEl.setAttr('data-testid', 'mw-saved-view-remove')
        })
      }
    }
    draw()
  }
}
