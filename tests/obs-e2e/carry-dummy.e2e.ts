import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 持ち越しの真と写し（TASK-89・90・91）。前の日の予定は、元の日に真（元の id・ふつうの見た目）で出て、
// 今日の列に写し（ダミー。id は <パス>#<行>#carry・data-dummy="true"）が出る。写しのチェックは元の予定に書く。
// 写しの吹き出しに「元の予定：」の時間を出す。カレンダーは Shadow DOM の中に描く（window.mwq・mwqa で探す）。
// 設定 addDoneOnCheck は、この spec の間だけ ON にする（チェックで @DONE が付く期待のため。calendar-ops と同じ）。終わったら元に戻す。
let addDoneWas = false
before(async () => {
  await installShadowQuery()
  addDoneWas = await browser.execute(() => {
    const p = (window as any).app.plugins.plugins['mywork']
    const was = p.settings.parser.addDoneOnCheck as boolean
    p.settings.parser.addDoneOnCheck = true
    return was
  })
})
after(async () => {
  await browser.execute((was: boolean) => {
    ;(window as any).app.plugins.plugins['mywork'].settings.parser.addDoneOnCheck = was
    return null
  }, addDoneWas)
})

const ACTIVE = '.workspace-leaf.mod-active'
const FILE_SHOW = '持ち越し写し-表示.md'
const FILE_CHECK = '持ち越し写し-チェック.md'
const FILE_TIP = '持ち越し写し-吹き出し.md'
const FILE_MENU = '持ち越し写し-右クリック.md'

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

async function waitFor(selector: string, count = 1): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute((s: string, n: number) => (window as unknown as MwWin).mwqa(s).length >= n, `${ACTIVE} ${selector}`, count),
    { timeout: 5000, interval: 100, timeoutMsg: `${selector} が ${count} 個以上出ない` },
  )
}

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

/** 吹き出しと同じ書き方の日（M/D。先頭の 0 なし） */
function md(ymd: string): string {
  const [, m, d] = ymd.split('-')
  return `${Number(m)}/${Number(d)}`
}

/** 開いているカレンダーの表示と日を、ビューの中の値を差し替えて変える（calendar-ops と同じ） */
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

async function menuLabels(): Promise<string[]> {
  return browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="cal-menu-item"]').map((e) => (e.textContent ?? '').trim()))
}

/** 要素を右クリックする（contextmenu の発火。calendar-menu と同じ） */
async function rightClick(selector: string): Promise<void> {
  await browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`) as HTMLElement
    const r = el.getBoundingClientRect()
    el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 10, clientY: r.top + r.height / 2 }))
    return null
  }, selector)
  await browser.waitUntil(async () => (await menuLabels()).length > 0, { timeout: 3000, interval: 100, timeoutMsg: '右クリックのメニューが出ない' })
}

/** 要素の真ん中の座標（見える位置までスクロールしてから測る） */
async function centerOf(selector: string): Promise<{ x: number; y: number }> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`) as HTMLElement
    el.scrollIntoView({ block: 'nearest' })
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, selector)
}

/** 要素の真ん中へマウスを動かして、ボタンを押して離す（ポインタの操作。calendar の drag と同じ道具） */
async function clickAt(selector: string): Promise<void> {
  const p = await centerOf(selector)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** 要素の上にマウスを置き、吹き出しが出るまで待つ */
async function hoverOn(selector: string): Promise<void> {
  const p = await centerOf(selector)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).pause(600).perform()
}

async function tooltipText(): Promise<string> {
  return browser.execute(() => {
    const tip = (window as unknown as MwWin).mwq('[data-testid="cal-tooltip"]') as HTMLElement | null
    return tip ? (tip.textContent ?? '') : ''
  })
}

describe('持ち越しの真と写し（TASK-91）', () => {
  before(async () => {
    // 前の場面の選択・表示を持ち越さないよう、カレンダーを閉じて開き直す（calendar-ops と同じ）
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-calendar')
      return null
    })
    await browser.pause(300)
  })

  after(async () => {
    await deleteVaultFile(FILE_SHOW)
    await deleteVaultFile(FILE_CHECK)
    await deleteVaultFile(FILE_TIP)
    await deleteVaultFile(FILE_MENU)
    await showCalendar('week', await today())
  })

  it('AC4a: 2 日前 10:00〜11:00 の予定は、その日に真（不透明・data-dummy なし）で出て、今日の列に写し（data-dummy="true"）が出る', async () => {
    const t = await today()
    const src = addDays(t, -2)
    await writeVaultFile(FILE_SHOW, `- [ ] 持ち越しの作業\n  - @実施日時: ${src}T10:00/11:00\n`)
    await runCommand('mywork:open-calendar')
    // 元の日と今日が両方見える月の表示（月の表示は cal-day がない）
    await showCalendar('month', src)
    const realSel = `[data-testid="cal-month-cell"][data-date="${src}"] [data-testid="cal-month-item"][data-id="${FILE_SHOW}#0"]`
    const dummySel = `[data-testid="cal-month-cell"][data-date="${t}"] [data-testid="cal-month-item"][data-id="${FILE_SHOW}#0#carry"]`
    await waitFor(realSel)
    await waitFor(dummySel)
    const info = await browser.execute(
      (r: string, d: string) => {
        const w = window as unknown as MwWin
        const real = w.mwq(`.workspace-leaf.mod-active ${r}`) as HTMLElement
        const dummy = w.mwq(`.workspace-leaf.mod-active ${d}`) as HTMLElement
        return {
          opacity: getComputedStyle(real).opacity,
          realDummy: real.getAttribute('data-dummy'),
          dummy: dummy.getAttribute('data-dummy'),
        }
      },
      realSel,
      dummySel,
    )
    expect(info.opacity).toBe('1') // 真は薄くしない（質問-306 A）
    expect(info.realDummy).toBeNull() // 真には写しの印がない
    expect(info.dummy).toBe('true') // 写しには印がある
  })

  it('AC4b: 写しのチェックを押すと、元のタスクが [x] になり（@DONE は設定どおり）、写しが消える', async () => {
    const t = await today()
    const src = addDays(t, -2)
    await writeVaultFile(FILE_CHECK, `- [ ] 持ち越しのチェック\n  - @実施日時: ${src}T10:00/11:00\n`)
    await runCommand('mywork:open-calendar')
    await showCalendar('week', t)
    const carry = `[data-testid="cal-todo"][data-id="${FILE_CHECK}#0#carry"]`
    await waitFor(carry)
    await clickAt(`${carry} [data-testid="cal-check"]`)
    await browser.waitUntil(async () => ((await readVaultFile(FILE_CHECK)) as string).includes('- [x] 持ち越しのチェック'), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `元のタスクが [x] にならない: ${await readVaultFile(FILE_CHECK)}`,
    })
    expect(((await readVaultFile(FILE_CHECK)) as string)).toContain(`@DONE: ${t}`)
    // 完了の予定は持ち越さないので、写しは消える（真は元の日に残る）
    await browser.waitUntil(async () => browser.execute((s: string) => (window as unknown as MwWin).mwqa(`.workspace-leaf.mod-active ${s}`).length === 0, carry), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '完了の後も写しが消えない',
    })
  })

  it('AC4c: 写しにマウスを乗せると、吹き出しに「元の予定：」と元の時間が出る', async () => {
    const t = await today()
    const src = addDays(t, -2)
    await writeVaultFile(FILE_TIP, `- [ ] 吹き出しの作業\n  - @実施日時: ${src}T10:00/11:00\n`)
    await runCommand('mywork:open-calendar')
    await showCalendar('week', t)
    const carry = `[data-testid="cal-todo"][data-id="${FILE_TIP}#0#carry"]`
    await waitFor(carry)
    await hoverOn(carry)
    await browser.waitUntil(async () => (await tooltipText()).includes(`元の予定：${md(src)} 10:00〜11:00`), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: `吹き出しに元の予定が出ない: ${await tooltipText()}`,
    })
    await browser.action('pointer').move({ x: 0, y: 0, origin: 'viewport' }).perform()
  })

  it('AC2 真の右クリック: 元の予定（真）のメニューは「md の行を開く」「ロックする」だけ（日を選ぶ・予定から外すは出ない）', async () => {
    const t = await today()
    const src = addDays(t, -2)
    await writeVaultFile(FILE_MENU, `- [ ] 右クリックの真\n  - @実施日時: ${src}T10:00/11:00\n`)
    await runCommand('mywork:open-calendar')
    // 真の日（2 日前）が見える週の表示
    await showCalendar('week', src)
    const real = `[data-testid="cal-block"][data-id="${FILE_MENU}#0"]`
    await waitFor(real)
    await rightClick(real)
    expect(await menuLabels()).toEqual(['md の行を開く', 'ロックする'])
    await browser.keys(['Escape'])
  })
})
