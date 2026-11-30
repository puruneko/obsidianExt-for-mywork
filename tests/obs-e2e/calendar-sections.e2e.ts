import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// カレンダーの欄（今日やる・持ち越し・全日）の表示（TASK-101）。
// 持ち越しの欄・右上の日数（cal-carry-days）・設定（showTodo・showCarry・showAllday。TASK-100）と、▾ で隠す（memory cal.hidden.carry）を、本物の Obsidian で確かめる。
// 操作は画面のポインタ（カレンダーの ▾・歯車の小窓）と、設定の窓のスイッチ（設定の窓は別の窓（popout）に出るので、その窓へ切り替えてから押す）。
// 準備（予定の書き込み・値の差し替え）だけ近道。
const FILE = '欄の確かめ.md'
const ACTIVE = '.workspace-leaf.mod-active'
const CARRY_ID = `${FILE}#0#carry`
const TODAY_ID = `${FILE}#2`

const TODO_HEAD = `${ACTIVE} [data-testid="cal-todo-header"]`
const CARRY_HEAD = `${ACTIVE} [data-testid="cal-carry-header"]`
const ALLDAY_HEAD = `${ACTIVE} [data-testid="cal-sec-head-allday"]`
const CARRY_ROW = `${ACTIVE} [data-sec="carry"] [data-testid="cal-todo"][data-id="${CARRY_ID}"]`
const TODO_CARRY_ROW = `${ACTIVE} [data-sec="todo"] [data-testid="cal-todo"][data-id="${CARRY_ID}"]`
const ANY_CARRY_ROW = `${ACTIVE} [data-id="${CARRY_ID}"]`
const TODAY_ROW = `${ACTIVE} [data-sec="todo"] [data-testid="cal-todo"][data-id="${TODAY_ID}"]`
const GEAR = `${ACTIVE} [data-testid="cal-settings-open"]`
const GEAR_WINDOW = `${ACTIVE} [data-testid="cal-settings"]`
const SHOW_TODO_SWITCH = `${ACTIVE} [data-key="showTodo"] [role="switch"]`
const CARRY_TOGGLE = `${ACTIVE} [data-testid="cal-sec-toggle-carry"]`

type CalSettings = { showWeekend: boolean; showLineTime: boolean; showTodo: boolean; showCarry: boolean; showAllday: boolean }

/** 実機の今日（プラグインの時計） */
async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

/** 日付 + n 日（YYYY-MM-DD） */
function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** カレンダーの Shadow DOM の中の要素の数（selector は「.workspace-leaf.mod-active 」で始める） */
const count = (sel: string): Promise<number> => browser.execute((s: string) => (window as unknown as MwWin).mwqa(s).length, sel)

async function waitCount(sel: string, n: number, msg: string): Promise<void> {
  await browser.waitUntil(async () => (await count(sel)) === n, { timeout: 5000, interval: 100, timeoutMsg: msg })
}

async function waitValue<T>(get: () => Promise<T>, want: T, msg: string): Promise<void> {
  await browser.waitUntil(async () => (await get()) === want, { timeout: 5000, interval: 100, timeoutMsg: msg })
}

/** 設定の値（カレンダーの分） */
const calNow = async (): Promise<CalSettings> =>
  (await browser.execute(() => JSON.parse(JSON.stringify((window as any).app.plugins.plugins['mywork'].settings.calendar)))) as CalSettings

/** 記憶の値（▾ で隠した欄など） */
const memoryGet = (key: string) => browser.execute((k: string) => (window as any).app.plugins.plugins['mywork'].memory.get(k), key)

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

/** 開いているカレンダーの表示と日を、ビューの中の値を差し替えて変える（carry-dummy と同じ） */
async function showCalendar(view: 'week' | 'month', anchor: string): Promise<void> {
  await browser.execute(
    (v: string, a: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('mywork-calendar')[0]
      leaf.view.view = v
      leaf.view.anchorDate = a
      leaf.view.refresh()
      return null
    },
    view,
    anchor,
  )
}

/** カレンダー（Shadow DOM の中）の押す場所の真ん中。見える位置までスクロールし、押す点に対象が見えているかを確かめてから返す（governance-105 8.3 U3） */
async function centerOfCal(sel: string): Promise<{ x: number; y: number }> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) throw new Error(`押す要素がない: ${s}`)
    el.scrollIntoView({ block: 'nearest' })
    const r = el.getBoundingClientRect()
    const x = Math.round(r.left + r.width / 2)
    const y = Math.round(r.top + r.height / 2)
    const hit = (el.getRootNode() as Document | ShadowRoot).elementFromPoint(x, y) as Element | null
    if (!hit || !(el === hit || el.contains(hit))) {
      throw new Error(`押す点が対象でない: ${s} の中心 (${x},${y}) に ${hit ? hit.tagName + '.' + String(hit.className) : 'なし'} が当たる`)
    }
    return { x, y }
  }, sel)
}

/** カレンダーの要素を、ポインタで押して離す */
async function clickCal(sel: string): Promise<void> {
  const p = await centerOfCal(sel)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/**
 * 設定の窓のスイッチを、ポインタで押す。設定の窓は別の窓（popout）に出ていて、本体の窓の座標では届かないので、
 * その窓（その文書に testid のスイッチがある窓）へ切り替えて押し、最後に本体の窓へ戻す
 */
async function clickSettingsSwitch(testid: string): Promise<void> {
  const main = await browser.getWindowHandle()
  try {
    for (const h of await browser.getWindowHandles()) {
      await browser.switchToWindow(h)
      const p = await browser.execute((sel: string) => {
        const el = document.querySelector(sel) as HTMLElement | null
        if (!el) return null
        el.scrollIntoView({ block: 'nearest' })
        const r = el.getBoundingClientRect()
        const x = Math.round(r.left + r.width / 2)
        const y = Math.round(r.top + r.height / 2)
        const hit = document.elementFromPoint(x, y) as Element | null
        if (!hit || !(el === hit || el.contains(hit))) throw new Error(`押す点が対象でない: ${sel} の中心 (${x},${y})`)
        return { x, y }
      }, `[data-testid="${testid}"]`)
      if (p) {
        await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
        return
      }
    }
    throw new Error(`設定の窓にスイッチが見つからない: ${testid}`)
  } finally {
    await browser.switchToWindow(main)
  }
}

/** 設定画面を、このプラグインのタブで開く（settings.e2e と同じ入口） */
async function openSettings(): Promise<void> {
  await browser.execute(() => {
    const s = (window as any).app.setting
    s.open()
    s.openTabById('mywork')
    return null
  })
  await browser.waitUntil(
    async () => browser.execute(() => !!(window as any).app.setting.activeTab?.containerEl?.querySelector('[data-testid="mw-set-calShowWeekend"]')),
    { timeout: 5000, interval: 150, timeoutMsg: '設定画面にカレンダーの見た目が出ない' },
  )
}

async function closeSettings(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.setting.close()
    return null
  })
}

/** 設定ページの ON／OFF の文字 */
const onoffText = (id: string) =>
  browser.execute((i: string) => (window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="mw-onoff-${i}"]`)?.textContent?.trim() ?? '', id)

describe('カレンダーの欄（今日やる・持ち越し・全日）（TASK-101）', () => {
  before(async () => {
    await installShadowQuery()
    // 前の場面の選択・表示を持ち越さないよう、カレンダーを閉じて開き直す（carry-dummy と同じ）
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-calendar')
      return null
    })
    const t = await today()
    // 2 日前の予定（持ち越しの写しになる）と、今日の予定（今日やるに出る）
    await writeVaultFile(FILE, `- [ ] 欄の持ち越し\n  - @実施日時: ${addDays(t, -2)}\n- [ ] 欄の今日やる\n  - @実施日時: ${t}\n`)
    await runCommand('mywork:open-calendar')
    await showCalendar('week', t)
    await browser.waitUntil(async () => (await count(TODAY_ROW)) === 1, { timeout: 5000, interval: 100, timeoutMsg: '今日の予定が今日やるに出ない' })
  })

  after(async () => {
    // 設定と記憶を、この spec の前の値に戻す（保存も戻す）
    await browser.executeAsync((done: (v: unknown) => void) => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.calendar.showTodo = true
      p.settings.calendar.showCarry = true
      p.settings.calendar.showAllday = true
      p.memory.set('cal.hidden.carry', false)
      Promise.resolve(p.applySettings())
        .then(() => p.saveAll())
        .then(() => done(null), () => done(null))
    })
    await deleteVaultFile(FILE)
  })

  it('場面 1（AC1）: 2 日前の予定は持ち越しの欄（data-sec="carry"）に写しで出て、今日やるの欄には出ない。今日の予定は今日やるの欄に出る', async () => {
    expect(await count(CARRY_ROW)).toBe(1)
    expect(await count(TODO_CARRY_ROW)).toBe(0)
    expect(await count(TODAY_ROW)).toBe(1)
  })

  it('場面 2（AC2）: 写しの行の右上に日数（cal-carry-days）が 1 個あり「<数>日」（数は 1 以上）。行の文字に「持ち越し <数> 日」の形は出ない', async () => {
    const info = await browser.execute((row: string) => {
      const el = (window as unknown as MwWin).mwq(row) as HTMLElement | null
      if (!el) return null
      const days = Array.from(el.querySelectorAll('[data-testid="cal-carry-days"]')).map((e) => (e.textContent ?? '').trim())
      const oldLabels = el.querySelectorAll('[data-testid="cal-carried"]').length
      return { days, oldLabels, text: el.innerText ?? '' }
    }, CARRY_ROW)
    expect(info).not.toBeNull()
    expect(info!.days).toHaveLength(1)
    expect(info!.days[0]).toMatch(/^\d+日$/)
    expect(Number(info!.days[0].replace('日', ''))).toBeGreaterThanOrEqual(1)
    // 旧い「持ち越し n 日」の印（cal-carried）はない。行の題「欄の持ち越し」の後ろに改行で日数が続くので、同じ行の「持ち越し <n> 日」だけを見る
    expect(info!.oldLabels).toBe(0)
    expect(info!.text).not.toMatch(/持ち越し[ \t]*\d+[ \t]*日/)
  })

  it('場面 3（AC3）: 見出しの上から並ぶ順は 今日やる → 持ち越し → 全日', async () => {
    const tops = await browser.execute(
      (a: string, b: string, c: string) => {
        const top = (sel: string) => {
          const e = (window as unknown as MwWin).mwqa(sel)[0] as HTMLElement | undefined
          return e ? e.getBoundingClientRect().top : null
        }
        return [top(a), top(b), top(c)]
      },
      TODO_HEAD,
      CARRY_HEAD,
      ALLDAY_HEAD,
    )
    expect(tops.every((v) => v !== null)).toBe(true)
    const [todo, carry, allday] = tops as number[]
    expect(todo).toBeLessThan(carry)
    expect(carry).toBeLessThan(allday)
  })

  it('場面 4（AC4）: 設定タブの「持ち越しを出す」を押すと持ち越しの見出しと写しが消え、もう一度押すと戻る', async () => {
    await openSettings()
    await clickSettingsSwitch('mw-set-calShowCarry')
    await waitValue(async () => (await calNow()).showCarry, false, '設定の showCarry が false にならない')
    expect(await onoffText('calShowCarry')).toBe('OFF')
    await closeSettings()
    await waitCount(CARRY_HEAD, 0, '持ち越しの見出しが消えない')
    expect(await count(TODO_HEAD)).toBe(1)
    expect(await count(ALLDAY_HEAD)).toBe(1)
    expect(await count(ANY_CARRY_ROW)).toBe(0)

    await openSettings()
    await clickSettingsSwitch('mw-set-calShowCarry')
    await waitValue(async () => (await calNow()).showCarry, true, '設定の showCarry が true に戻らない')
    expect(await onoffText('calShowCarry')).toBe('ON')
    await closeSettings()
    await waitCount(CARRY_HEAD, 1, '持ち越しの見出しが戻らない')
  })

  it('場面 5（AC5）: 歯車の小窓の「今日やるを出す」を押すと今日やるの見出しが消え（持ち越しは残る）、設定タブの表示も OFF。戻すと出る', async () => {
    if ((await count(GEAR_WINDOW)) === 0) await clickCal(GEAR)
    await waitCount(GEAR_WINDOW, 1, '設定の小窓が出ない')
    await clickCal(SHOW_TODO_SWITCH)
    await waitValue(async () => (await calNow()).showTodo, false, '設定の showTodo が false にならない')
    await waitCount(TODO_HEAD, 0, '今日やるの見出しが消えない')
    expect(await count(CARRY_HEAD)).toBe(1)

    await openSettings()
    expect(await onoffText('calShowTodo')).toBe('OFF')
    await closeSettings()

    await clickCal(SHOW_TODO_SWITCH)
    await waitValue(async () => (await calNow()).showTodo, true, '設定の showTodo が true に戻らない')
    await waitCount(TODO_HEAD, 1, '今日やるの見出しが戻らない')
  })

  it('場面 6（AC6）: 全日を出さない（showAllday false）と全日の見出しが消え、出すと戻る', async () => {
    await browser.execute(() => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.calendar.showAllday = false
      void p.applySettings()
      return null
    })
    await waitCount(ALLDAY_HEAD, 0, '全日の見出しが消えない')
    await browser.execute(() => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.calendar.showAllday = true
      void p.applySettings()
      return null
    })
    await waitCount(ALLDAY_HEAD, 1, '全日の見出しが戻らない')
  })

  it('場面 7（AC7）: ▾ で隠した持ち越しの欄は、出さない → 出すに戻しても隠れたまま（memory cal.hidden.carry が true）', async () => {
    await clickCal(CARRY_TOGGLE)
    await waitValue(() => memoryGet('cal.hidden.carry'), true, '▾ で隠した記憶が true にならない')
    await waitCount(ANY_CARRY_ROW, 0, '隠した欄に写しが残る')

    await openSettings()
    await clickSettingsSwitch('mw-set-calShowCarry')
    await waitValue(async () => (await calNow()).showCarry, false, '設定の showCarry が false にならない')
    await clickSettingsSwitch('mw-set-calShowCarry')
    await waitValue(async () => (await calNow()).showCarry, true, '設定の showCarry が true に戻らない')
    await closeSettings()

    await waitCount(CARRY_HEAD, 1, '持ち越しの見出しが戻らない')
    expect(await memoryGet('cal.hidden.carry')).toBe(true)
    expect(await count(ANY_CARRY_ROW)).toBe(0)

    // 最後に、▾ でもとに戻す
    await clickCal(CARRY_TOGGLE)
    await waitValue(() => memoryGet('cal.hidden.carry'), false, '▾ の記憶が false に戻らない')
    await waitCount(CARRY_ROW, 1, '持ち越しの写しが戻らない')
  })
})
