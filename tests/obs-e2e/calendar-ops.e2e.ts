import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// カレンダーは Shadow DOM の中に描く（TASK-32）。探すのは window.mwq・mwqa（Shadow DOM の中を先に探す）
// TASK-83：完了で @DONE を足す設定（既定 OFF）を、この spec の間だけ ON にする（チェックで @DONE が付く期待はそのまま。M31 の対応 A）。終わったら元に戻す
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

const SHELF = '案件/社内システム.md'
const LINE = 26 // Aさんにお礼を言う
const HOUR = 48 // 時間の欄の 1 時間の高さ（px。calendar の既定）

const ACTIVE = '.workspace-leaf.mod-active'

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

async function shelfLine(): Promise<string> {
  return ((await readVaultFile(SHELF)) as string).split('\n').slice(LINE, LINE + 4).join('\n')
}

/** 要素の真ん中の座標。scroll なら、見える位置までスクロールしてから測る（測ったあとにほかをスクロールしない） */
async function centerOf(selector: string, scroll = true): Promise<{ x: number; y: number }> {
  return browser.execute((s: string, doScroll: boolean) => {
    const el = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`) as HTMLElement
    if (doScroll) el.scrollIntoView({ block: 'nearest' })
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, selector, scroll)
}

/** 今日の列の、時刻 h の位置の座標。時間の欄が隠れていれば、その位置が見えるまでスクロールする */
async function slotPoint(date: string, hour: number): Promise<{ x: number; y: number }> {
  return browser.execute(
    (d: string, h: number, hourPx: number) => {
      const col = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active [data-testid="cal-day"][data-date="${d}"]`) as HTMLElement
      // 列の中の h 時の位置が、画面の真ん中あたりに来るように、スクロールできる親をスクロールする
      let y = col.getBoundingClientRect().top + h * hourPx
      const target = window.innerHeight * 0.6
      for (let p: HTMLElement | null = col.parentElement; p; p = p.parentElement) {
        const style = getComputedStyle(p)
        if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && p.scrollHeight > p.clientHeight) {
          p.scrollTop += y - target
          y = col.getBoundingClientRect().top + h * hourPx
          break
        }
      }
      const r = col.getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(y) }
    },
    date,
    hour,
    HOUR,
  )
}

async function drag(from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  await browser
    .action('pointer', { parameters: { pointerType: 'mouse' } })
    .move({ x: from.x, y: from.y })
    .down()
    .move({ x: Math.round((from.x + to.x) / 2), y: Math.round((from.y + to.y) / 2) })
    .move({ x: to.x, y: to.y })
    .up()
    .perform()
}

describe('カレンダーの操作', () => {
  before(async () => {
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
      { timeout: 5000, interval: 100 },
    )
    // md をエディタで開いておく（開いているファイルへの書き換えは、そのエディタに当たる）
    await openFile(SHELF)
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-todo"]')
  })

  it('今日やるの Aさんにお礼を言うを今日の 15:00 へドラッグすると @実施日時 が <今日>T15:00/15:15 になり、エディタの取り消しで戻る', async () => {
    const t = await today()
    const before = await shelfLine()
    expect(before).toContain('- [ ] Aさんにお礼を言う')

    // 今日やる（持ち越し）の行は、今日の列の写し（#carry）。書き込みは元の行（TASK-90）
    const from = await centerOf(`[data-testid="cal-todo"][data-id="${SHELF}#${LINE}#carry"]`)
    const to = await slotPoint(t, 15)
    await drag(from, to)
    await browser.waitUntil(async () => (await shelfLine()).includes(`@実施日時: ${t}T15:00/15:15`), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `@実施日時 が ${t}T15:00/15:15 にならない: ${await shelfLine()}`,
    })

    // 開いているエディタの取り消しで戻る（エディタに当たっている）
    const undone = await browser.execute((path: string) => {
      const app = (window as any).app
      const leaf = app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === path)
      const editor = leaf.view.editor
      const edited = (editor.getValue() as string).includes('T15:00/15:15')
      editor.undo()
      return { edited, restored: (editor.getValue() as string).includes('@実施日時: 2026-11-10\n') }
    }, SHELF)
    expect(undone.edited).toBe(true)
    expect(undone.restored).toBe(true)
  })

  it('もう一度ドラッグ（時間の欄の予定を終日欄へ）で、日付だけに戻せる', async () => {
    const t = await today()
    const from = await centerOf(`[data-testid="cal-todo"][data-id="${SHELF}#${LINE}#carry"]`)
    await drag(from, await slotPoint(t, 15))
    await waitFor(`[data-testid="cal-block"][data-id="${SHELF}#${LINE}"]`)

    // 終日欄（上に固定）と時間の欄の予定が、同時に見える状態で測る（測ったあとにスクロールしない）
    await slotPoint(t, 15)
    const block = await centerOf(`[data-testid="cal-block"][data-id="${SHELF}#${LINE}"]`, false)
    const cell = await centerOf(`[data-testid="cal-allday-cell"][data-date="${t}"]`, false)
    await drag(block, cell)
    await browser.waitUntil(async () => (await shelfLine()).includes(`@実施日時: ${t}\n`) || (await shelfLine()).endsWith(`@実施日時: ${t}`), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `日付だけに戻らない: ${await shelfLine()}`,
    })
  })

  it('今日やるのチェックで [x] と @DONE: <今日> になり、もう一度押すと [ ] に戻って @DONE が消える', async () => {
    const t = await today()
    // 前の場面で日付だけに戻したので、今日の予定は真（#carry なし）になっている
    await waitFor(`[data-testid="cal-todo"][data-id="${SHELF}#${LINE}"]`)
    const check = `[data-testid="cal-todo"][data-id="${SHELF}#${LINE}"] [data-testid="cal-check"]`
    await browser.execute((s: string) => {
      ;((window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`) as HTMLElement).click()
      return null
    }, check)
    await browser.waitUntil(async () => (await shelfLine()).includes('- [x] Aさんにお礼を言う') && (await shelfLine()).includes(`@DONE: ${t}`), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `完了にならない: ${await shelfLine()}`,
    })
    // 完了のものも今日やるに出る（薄く）。もう一度押す
    await waitFor(check)
    await browser.execute((s: string) => {
      ;((window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`) as HTMLElement).click()
      return null
    }, check)
    await browser.waitUntil(async () => (await shelfLine()).includes('- [ ] Aさんにお礼を言う') && !(await shelfLine()).includes('@DONE'), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `[ ] に戻らない: ${await shelfLine()}`,
    })
  })

  it('題を押すと、そのファイルが開いてカーソルがその行に来る', async () => {
    await waitFor(`[data-testid="cal-todo"][data-id="${SHELF}#${LINE}"] [data-testid="cal-todo-title"]`)
    // 本物のマウスで押す（pointerdown → click）。部品は作り直さず使い続けるので、前のドラッグの押した位置が残っている。
    // 合成の click() は座標が 0 で、「動いたあと」と見なされて押したことにならない（利用者の操作は、いつも pointerdown から始まる。TASK-47）
    const title = await centerOf(`[data-testid="cal-todo"][data-id="${SHELF}#${LINE}"] [data-testid="cal-todo-title"]`)
    await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: title.x, y: title.y }).down().up().perform()
    await browser.waitUntil(
      async () =>
        browser.execute(() => {
          const app = (window as any).app
          return app.workspace.getActiveFile()?.path === '案件/社内システム.md' && !!app.workspace.activeEditor?.editor
        }),
      { timeout: 5000, interval: 100 },
    )
    const line = await browser.execute(() => (window as any).app.workspace.activeEditor.editor.getCursor().line as number)
    expect(line).toBe(LINE)
  })
})

describe('まとめて動かす（TASK-34）', () => {
  const MULTI = '一括移動.md'
  const CTRL = '' // WebDriver の Control キー（Ctrl＋クリックの複数選択）

  it('AC1・AC2: 同じファイルの 2 つの予定を Ctrl＋クリックで選び、1 日右へドラッグすると 2 つの @実施日時 が 1 日後になり、エディタの取り消し 1 回で両方戻る', async () => {
    const t = await today()
    const next = new Date(`${t}T00:00:00Z`)
    next.setUTCDate(next.getUTCDate() + 1)
    const nextDate = next.toISOString().slice(0, 10)
    await writeVaultFile(MULTI, `- [ ] 一括A\n  - @実施日時: ${t}T10:00/11:00\n- [ ] 一括B\n  - @実施日時: ${t}T13:00/14:00\n`)
    await openFile(MULTI) // エディタで開いておく（取り消しの確かめ）
    await runCommand('mywork:open-calendar')
    const a = `[data-testid="cal-block"][data-id="${MULTI}#0"]`
    const b = `[data-testid="cal-block"][data-id="${MULTI}#2"]`
    await waitFor(a)
    await waitFor(b)

    // Ctrl を押しながら A と B を押して、2 つを選ぶ（Ctrl なしで押すと、予定の md が開いてカレンダーが隠れる）
    // 移動先（次の日の 10:30）で列を見せてから、始点を取る（後のスクロールで始点がずれないように）
    const to = await slotPoint(nextDate, 10.5)
    const pa = await centerOf(a, false)
    const pb = await centerOf(b, false)
    // キーとポインターを 1 回の操作にまとめる（別々に perform すると、Ctrl がクリックに乗らない）。1 列目の Ctrl を押したまま、2 回押す
    await browser.actions([
      browser.action('key').down(CTRL).pause(50).pause(50).pause(50).pause(50).pause(50).pause(50).up(CTRL),
      browser
        .action('pointer', { parameters: { pointerType: 'mouse' } })
        .pause(50)
        .move(pa)
        .down()
        .up()
        .move(pb)
        .down()
        .up(),
    ])
    // 2 つとも選ばれ、カレンダーが前に出たまま
    await browser.waitUntil(
      async () =>
        browser.execute(
          (sa: string, sb: string) =>
            [sa, sb].every((s) => (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`)?.getAttribute('data-selected') === 'true'),
          a,
          b,
        ),
      { timeout: 3000, interval: 100, timeoutMsg: '2 つの予定が選ばれない' },
    )

    // A をつかんで、1 日右（同じ時刻の位置）へドラッグする
    await drag(pa, to)
    await browser.waitUntil(
      async () => {
        const text = (await readVaultFile(MULTI)) as string
        return text.includes(`@実施日時: ${nextDate}T10:00/11:00`) && text.includes(`@実施日時: ${nextDate}T13:00/14:00`)
      },
      { timeout: 5000, interval: 200, timeoutMsg: `2 つの @実施日時 が 1 日後にならない: ${await readVaultFile(MULTI)}` },
    )

    // エディタの取り消し 1 回で、両方が元に戻る
    const undone = await browser.execute((path: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === path)
      const editor = leaf.view.editor
      editor.undo()
      return editor.getValue() as string
    }, MULTI)
    expect(undone).toContain(`@実施日時: ${t}T10:00/11:00`)
    expect(undone).toContain(`@実施日時: ${t}T13:00/14:00`)
  })
})

describe('カレンダーの表示の切り替え', () => {
  const visibleDates = async (): Promise<string[]> =>
    browser.execute((a: string) => ((window as unknown as MwWin).mwqa(`${a} [data-testid="cal-day"]`)).map((e) => e.getAttribute('data-date') ?? ''), ACTIVE)

  it('前・次・週・日・月で表示が変わる', async () => {
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-day"]', 7)
    const week = await visibleDates()
    expect(week).toHaveLength(7)

    await browser.execute((a: string) => {
      ;((window as unknown as MwWin).mwq(`${a} [data-testid="cal-next"]`) as HTMLElement).click()
      return null
    }, ACTIVE)
    await browser.waitUntil(async () => (await visibleDates())[0] !== week[0], { timeout: 3000, interval: 100 })
    const next = await visibleDates()
    expect(next).toHaveLength(7)

    await browser.execute((a: string) => {
      ;((window as unknown as MwWin).mwq(`${a} [data-testid="cal-prev"]`) as HTMLElement).click()
      return null
    }, ACTIVE)
    await browser.waitUntil(async () => (await visibleDates())[0] === week[0], { timeout: 3000, interval: 100 })

    await browser.execute((a: string) => {
      ;((window as unknown as MwWin).mwq(`${a} [data-testid="cal-view-day"]`) as HTMLElement).click()
      return null
    }, ACTIVE)
    await browser.waitUntil(async () => (await visibleDates()).length === 1, { timeout: 3000, interval: 100 })

    await browser.execute((a: string) => {
      ;((window as unknown as MwWin).mwq(`${a} [data-testid="cal-view-month"]`) as HTMLElement).click()
      return null
    }, ACTIVE)
    await waitFor('[data-testid="cal-month"]')
  })

  it('閉じて開き直すと、同じ表示（月）で開く（memory の cal.view）', async () => {
    const saved = await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.get('cal.view') as string)
    expect(saved).toBe('month')
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-calendar')
      return null
    })
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-month"]')
  })
})

describe('過去の予定を動かす（TASK-70）', () => {
  const PAST = '過去の完了.md'
  const CARRY_SRC = '持ち越しの元.md'

  /** 開いているカレンダーの表示と日を、ビューの中の値を差し替えて変える（遠い過去へ、前へを何十回も押さない） */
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

  before(async () => {
    // 前の場面の選択・表示を持ち越さないよう、カレンダーを閉じて開き直す
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-calendar')
      return null
    })
    await browser.pause(300)
  })

  after(async () => {
    await deleteVaultFile(PAST)
    await deleteVaultFile(CARRY_SRC)
    await showCalendar('week', await today())
  })

  it('AC6a: 遠い過去の完了したタスクのブロックを 2020-01-07 の 14:00 へドラッグすると、@実施日時 が 2020-01-07T14:00/15:00 になる', async () => {
    await writeVaultFile(PAST, '- [x] 過去の完了\n  - @実施日時: 2020-01-06T10:00/11:00\n')
    await runCommand('mywork:open-calendar')
    // 前の場面が月の表示で終わっていることがあるので、先に週の表示にする（月の表示には cal-day がない）
    await showCalendar('week', '2020-01-06')
    await waitFor('[data-testid="cal-day"]', 7)
    const block = `[data-testid="cal-block"][data-id="${PAST}#0"]`
    await waitFor(block)
    // つかむ点はブロックの真ん中（10:30）。同じ幅だけ下げた 14:30 に落とすと、始まりが 14:00 になる
    // 10:30 が画面の中ほどに来るようにスクロールし、そこから見て 4 時間下（14:30）の隣の日へ落とす
    // （14:30 のほうを中ほどに寄せると、ブロックが画面の上の固定の欄の下に隠れて、つかめない）
    await slotPoint('2020-01-06', 10.5)
    const from = await centerOf(block, false)
    const col = await slotPoint('2020-01-07', 10.5)
    const to = { x: col.x, y: from.y + 4 * HOUR }
    await drag(from, to)
    await browser.waitUntil(async () => ((await readVaultFile(PAST)) as string).includes('@実施日時: 2020-01-07T14:00/15:00'), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `@実施日時 が 2020-01-07T14:00/15:00 にならない: ${JSON.stringify(await readVaultFile(PAST))} from=${JSON.stringify(from)} to=${JSON.stringify(to)}`,
    })
  })

  it('AC6b: 持ち越しの元の予定（真）を月の表示で別の日へドラッグすると、@実施日時 がその日付に変わる（時刻は同じ）', async function () {
    const t = await today()
    const day = (base: string, n: number): string => {
      const d = new Date(`${base}T00:00:00Z`)
      d.setUTCDate(d.getUTCDate() + n)
      return d.toISOString().slice(0, 10)
    }
    const source = day(t, -2)
    const target = day(t, -1)
    await runCommand('mywork:open-calendar')
    await showCalendar('month', t)
    await waitFor('[data-testid="cal-month-cell"]', 28)
    const cells = await browser.execute((a: string) => (window as unknown as MwWin).mwqa(`${a} [data-testid="cal-month-cell"]`).map((e) => e.getAttribute('data-date') ?? ''), ACTIVE)
    if (!cells.includes(source) || !cells.includes(target)) return this.skip() // 今日が表示の最初の日に近いときは確かめない
    await writeVaultFile(CARRY_SRC, `- [ ] 持ち越しの元\n  - @実施日時: ${source}T10:00/11:00\n`)
    // 持ち越しの元の予定は、真として元の id（#0）で出る（TASK-89。写し #carry は今日の列に出る）
    const srcItem = `[data-testid="cal-month-item"][data-id="${CARRY_SRC}#0"]`
    await waitFor(srcItem)
    // 先に落とす日をスクロールして測り、そのあとスクロールしないでつかむ予定を測る（あとから測るスクロールで、先の座標がずれない）
    const to = await centerOf(`[data-testid="cal-month-cell"][data-date="${target}"]`)
    const from = await centerOf(srcItem, false)
    await drag(from, to)
    await browser.waitUntil(async () => ((await readVaultFile(CARRY_SRC)) as string).includes(`@実施日時: ${target}T10:00/11:00`), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `@実施日時 が ${target}T10:00/11:00 にならない（ファイル: ${JSON.stringify(await readVaultFile(CARRY_SRC))} 通知: ${(await browser.execute(() => Array.from(document.querySelectorAll('.notice')).map((n) => n.textContent).join(' / ')))}）`,
    })
  })
})
