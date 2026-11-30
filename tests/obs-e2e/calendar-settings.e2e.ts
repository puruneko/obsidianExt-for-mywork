import { browser, expect } from '@wdio/globals'
import { writeVaultFile } from './helpers/obsidian-helpers'

// カレンダーの「土日」「設定の小窓」「表示の見出しの深さ」と、Obsidian の設定ページとの同期（TASK-59）。
// カレンダーは Shadow DOM の中。設定ページの要素は、app.setting.activeTab.containerEl の中から探す。
const FILE = 'カレンダー設定の確かめ.md'

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

const settingsNow = () => browser.execute(() => JSON.parse(JSON.stringify((window as any).app.plugins.plugins['mywork'].settings)))

/** カレンダーの shadowRoot の中で、セレクタに当たる要素の数 */
const count = (sel: string) =>
  browser.execute((s: string) => {
    const host = document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement | null
    return host?.shadowRoot?.querySelectorAll(s).length ?? -1
  }, sel)

/** カレンダーの shadowRoot の中の要素を押す */
const press = (sel: string) =>
  browser.execute((s: string) => {
    const host = document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement
    ;(host.shadowRoot!.querySelector(s) as HTMLElement).click()
    return null
  }, sel)

const textsOf = (sel: string) =>
  browser.execute((s: string) => {
    const host = document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement
    return Array.from(host.shadowRoot!.querySelectorAll(s)).map((e) => (e.textContent ?? '').trim())
  }, sel)

async function waitFor(fn: () => Promise<boolean>, msg: string): Promise<void> {
  await browser.waitUntil(fn, { timeout: 5000, interval: 150, timeoutMsg: msg })
}

async function openSettings(): Promise<void> {
  await browser.execute(() => {
    const s = (window as any).app.setting
    s.open()
    s.openTabById('mywork')
    return null
  })
  await waitFor(
    async () => browser.execute(() => !!(window as any).app.setting.activeTab?.containerEl?.querySelector('[data-testid="mw-set-calShowWeekend"]')),
    '設定画面にカレンダーの見た目が出ない',
  )
}
const closeSettings = () => browser.execute(() => { (window as any).app.setting.close(); return null })
/** 設定の窓が開いていて、このプラグインのタブが出ているか（タブの中身が画面につながっている） */
const settingsOpen = () =>
  browser.execute(() => {
    const tab = (window as any).app.setting.activeTab
    return tab?.id === 'mywork' && !!tab.containerEl?.isConnected && !!tab.containerEl.querySelector('[data-testid="mw-set-section-place"]')
  })

/** 設定ページのスイッチ（ON／OFF の文字と、スイッチの状態） */
const switchOn = (id: string) =>
  browser.execute(
    (i: string) => (window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="${i}"]`).classList.contains('is-enabled') as boolean,
    id,
  )
const clickSwitch = (id: string) =>
  browser.execute((i: string) => {
    ;(window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="${i}"]`).click()
    return null
  }, id)
const layoutField = (id: string) =>
  browser.execute((i: string) => ((window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="${i}"]`) as HTMLInputElement).value, id)

describe('カレンダーの設定（TASK-59）', () => {
  before(async () => {
    const t = await today()
    await writeVaultFile(
      FILE,
      `# 設定の確かめ\n## タスク\n- [ ] 二の見出しの予定\n  - @実施日時: ${t}\n### 幹事\n- [ ] 三の見出しの予定\n  - @実施日時: ${t}\n`,
    )
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.calendar = { showWeekend: true, showLineTime: false }
      p.settings.layoutRules = {}
      await p.applySettings()
      return null
    })
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:open-calendar')
      return null
    })
    await waitFor(async () => (await count('.cal-root')) === 1, 'カレンダーが出ない')
  })

  it('1: 上の行に「表示」「土日」「歯車」がある', async () => {
    expect(await count('[data-testid="cal-filter-open"]')).toBe(1)
    expect(await count('[data-testid="cal-weekend"]')).toBe(1)
    expect(await count('[data-testid="cal-settings-open"]')).toBe(1)
  })

  it('2（AC4）: 「土日」を押す → 日の列が 5 つ。設定ページの「土日を出す」が OFF。設定ページで ON に戻すと 7 列', async () => {
    expect(await count('.cal-day-head')).toBe(7)
    await press('[data-testid="cal-weekend"]')
    await waitFor(async () => (await count('.cal-day-head')) === 5, '5 列にならない')
    expect((await settingsNow()).calendar.showWeekend).toBe(false)
    await openSettings()
    expect(await switchOn('mw-set-calShowWeekend')).toBe(false)
    await clickSwitch('mw-set-calShowWeekend')
    await closeSettings()
    await waitFor(async () => (await count('.cal-day-head')) === 7, '7 列に戻らない')
    expect((await settingsNow()).calendar.showWeekend).toBe(true)
  })

  it('3: 歯車 → 小窓に 9 行が、営業時間・昼休み・線の予定に時刻を出す・今日やるに出す行の数・月の表示の 1 日に出す行の数・今日やるを出す・持ち越しを出す・全日を出す・重なりを＋nにまとめる の順で出る', async () => {
    await press('[data-testid="cal-settings-open"]')
    await waitFor(async () => (await count('[data-testid="cal-settings"]')) === 1, '設定の小窓が出ない')
    expect(await textsOf('[data-testid="cal-set-row"] .cal-set-label')).toEqual([
      '営業時間',
      '昼休み',
      '線の予定に時刻を出す',
      '今日やるに出す行の数',
      '月の表示の 1 日に出す行の数',
      '今日やるを出す',
      '持ち越しを出す',
      '全日を出す',
      '重なりを＋nにまとめる',
    ])
    expect(await count('[data-testid="cal-set-row"]')).toBe(9)
    expect(
      await browser.execute(() => {
        const host = document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement
        return Array.from(host.shadowRoot!.querySelectorAll('[data-testid="cal-set-row"]')).pop()?.getAttribute('data-key')
      }),
    ).toBe('overlapMore')
  })

  it('4（AC5）: 「今日やるに出す行の数」の ＋ → 5 から 6 になり、設定ページの同じ項目も 6', async () => {
    await press('[data-key="todoRows"] .cal-set-step button:last-child')
    await waitFor(async () => (await settingsNow()).layoutRules?.allday?.todoRows === 6, '設定に 6 が入らない')
    await waitFor(async () => (await textsOf('[data-key="todoRows"] .cal-set-value'))[0] === '6', '小窓の数が 6 にならない')
    await openSettings()
    expect(await layoutField('mw-layout-allday.todoRows')).toBe('6')
    await closeSettings()
  })

  it('5（AC5）: 小窓で「線の予定に時刻を出す」を ON → 設定の calendar.showLineTime が true。設定ページのスイッチも ON', async () => {
    // 設定ページを閉じたあとも、小窓は開いたまま（開いていなければ開く）
    if ((await count('[data-testid="cal-settings"]')) === 0) await press('[data-testid="cal-settings-open"]')
    await waitFor(async () => (await count('[data-testid="cal-settings"]')) === 1, '設定の小窓が出ない')
    await press('[data-key="showLineTime"] [role="switch"]')
    await waitFor(async () => (await settingsNow()).calendar.showLineTime === true, 'showLineTime が true にならない')
    await openSettings()
    expect(await switchOn('mw-set-calShowLineTime')).toBe(true)
    await closeSettings()
  })

  it('5b（AC5）: 設定ページで線の時刻を OFF に戻す → 小窓のスイッチも OFF（その逆）', async () => {
    await openSettings()
    await clickSwitch('mw-set-calShowLineTime')
    await closeSettings()
    await waitFor(async () => (await settingsNow()).calendar.showLineTime === false, 'OFF にならない')
    if ((await count('[data-testid="cal-settings"]')) === 0) await press('[data-testid="cal-settings-open"]')
    await waitFor(async () => (await count('[data-testid="cal-settings"]')) === 1, '設定の小窓が出ない')
    expect(await browser.execute(() => {
      const host = document.querySelector('.workspace-leaf.mod-active .mw-shadow-host') as HTMLElement
      return host.shadowRoot!.querySelector('[data-key="showLineTime"] [role="switch"]')!.getAttribute('aria-checked')
    })).toBe('false')
  })

  it('6（AC6）: 「表示」→「見出しの深さ」→ H2 まで → レベル 3 の見出しの下の予定が消える', async () => {
    await waitFor(async () => (await textsOf('[data-testid="cal-todo-title"]')).some((x) => x.includes('三の見出しの予定')), '三の見出しの予定が出ない')
    await press('[data-testid="cal-filter-open"]')
    await waitFor(async () => (await count('[data-testid="cal-filter"]')) === 1, '表示の小窓が出ない')
    await press('[data-testid="cal-filter-depth"][data-value="2"]')
    await waitFor(async () => !(await textsOf('[data-testid="cal-todo-title"]')).some((x) => x.includes('三の見出しの予定')), '深い見出しの予定が消えない')
    expect((await textsOf('[data-testid="cal-todo-title"]')).some((x) => x.includes('二の見出しの予定'))).toBe(true)
    await press('[data-testid="cal-filter-depth"][data-value="all"]')
  })

  it('7（AC7）: 「すべての設定を開く」→ Obsidian の設定の窓が開く', async () => {
    if ((await count('[data-testid="cal-settings"]')) === 0) await press('[data-testid="cal-settings-open"]')
    await waitFor(async () => (await count('[data-testid="cal-settings"]')) === 1, '設定の小窓が出ない')
    await press('[data-testid="cal-settings-all"]')
    await waitFor(async () => (await settingsOpen()) === true, '設定の窓が開かない')
    await closeSettings()
  })
})
