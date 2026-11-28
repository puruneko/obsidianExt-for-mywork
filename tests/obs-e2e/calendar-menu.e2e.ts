import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// カレンダーは Shadow DOM の中に描く（TASK-32）。探すのは window.mwq・mwqa（Shadow DOM の中を先に探す）
before(async () => {
  await installShadowQuery()
})

const SHELF = '案件/社内システム.md'
const HOUR = 48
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

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

/** 日付 + n 日（YYYY-MM-DD） */
function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

async function menuLabels(): Promise<string[]> {
  return browser.execute(() => ((window as unknown as MwWin).mwqa('[data-testid="cal-menu-item"]')).map((e) => (e.textContent ?? '').trim()))
}

async function clickMenuItem(label: string): Promise<void> {
  await browser.execute((l: string) => {
    const item = ((window as unknown as MwWin).mwqa('[data-testid="cal-menu-item"]')).find((e) => (e.textContent ?? '').trim() === l) as HTMLElement
    item.click()
    return null
  }, label)
}

/** 今日の列の、h 時（小数可）の位置を右クリックする（時間の欄を、その位置が見えるまでスクロールしてから） */
async function rightClickSlot(date: string, hour: number): Promise<void> {
  await browser.execute(
    (d: string, h: number, hourPx: number) => {
      const col = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active [data-testid="cal-day"][data-date="${d}"]`) as HTMLElement
      for (let p: HTMLElement | null = col.parentElement; p; p = p.parentElement) {
        const style = getComputedStyle(p)
        if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && p.scrollHeight > p.clientHeight) {
          p.scrollTop += col.getBoundingClientRect().top + h * hourPx - window.innerHeight * 0.6
          break
        }
      }
      const r = col.getBoundingClientRect()
      col.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + r.width / 2, clientY: r.top + h * hourPx + 4 }),
      )
      return null
    },
    date,
    hour,
    HOUR,
  )
  await browser.waitUntil(async () => (await menuLabels()).length > 0, { timeout: 3000, interval: 100, timeoutMsg: '右クリックのメニューが出ない' })
}

/** 要素を右クリックする（contextmenu の発火） */
async function rightClick(selector: string): Promise<void> {
  await browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`) as HTMLElement
    const r = el.getBoundingClientRect()
    el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 10, clientY: r.top + r.height / 2 }))
    return null
  }, selector)
  await browser.waitUntil(async () => (await menuLabels()).length > 0, { timeout: 3000, interval: 100, timeoutMsg: '右クリックのメニューが出ない' })
}

async function closeMenu(): Promise<void> {
  await browser.keys(['Escape'])
  await browser.waitUntil(async () => (await menuLabels()).length === 0, { timeout: 2000, interval: 100 })
}

async function clipboardText(): Promise<string> {
  return browser.execute(() => (window as any).require('electron').clipboard.readText() as string)
}

async function noticeShown(text: string): Promise<boolean> {
  return browser.execute((t: string) => ((window as unknown as MwWin).mwqa('.notice')).some((n) => (n.textContent ?? '').includes(t)), text)
}

async function clickTestId(id: string, nth = 0): Promise<void> {
  await browser.execute((i: string, n: number) => {
    ;((window as unknown as MwWin).mwqa(`[data-testid="${i}"]`)[n] as HTMLElement).click()
    return null
  }, id, nth)
}

describe('空いた時間の右クリック', () => {
  before(async () => {
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
      { timeout: 5000, interval: 100 },
    )
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-day"]', 7)
  })

  it('AC1・AC2: 見出し「この時間帯の md 文字列をコピー」と 7 項目が出て、「時間」で時間の 1 行だけがコピーされ、「コピーしました」が出る。「写す」の文字は画面にない', async () => {
    const t = await today()
    await rightClickSlot(t, 17)
    const groups = await browser.execute(() => ((window as unknown as MwWin).mwqa('[data-testid="cal-menu-group"]')).map((e) => (e.textContent ?? '').trim()))
    expect(groups).toEqual(['この時間帯の md 文字列をコピー'])
    expect(await menuLabels()).toEqual(['時間', '作業', '会議', '枠', 'リマインド', '小タスク', '今日やるから選んで入れる…', '小タスク枠を追加'])
    const heading = await browser.execute(() => (window as unknown as MwWin).mwq('[data-testid="cal-menu-heading"]')?.textContent ?? '')
    // 押した時間帯の文字は、今のまま「<日付> 17:00–17:30」
    expect(heading).toContain('17:00–17:30')
    // メニューが開いている間、画面（Obsidian の画面とカレンダーの中）に「写す」「写しました」がない
    const shown = await browser.execute(() => {
      const w = window as unknown as MwWin
      const inView = w.mwqa('.mw-calendar-host *').map((e) => e.textContent ?? '').join('')
      return `${document.body.innerText}${inView}${w.mwqa('[data-testid="cal-menu-item"]').map((e) => e.textContent ?? '').join('')}`
    })
    expect(shown).not.toContain('を写す')
    expect(shown).not.toContain('写しました')

    await clickMenuItem('時間')
    await browser.waitUntil(async () => (await clipboardText()) === `${t}T17:00/17:30`, {
      timeout: 3000,
      interval: 100,
      timeoutMsg: `クリップボードが想定と違う: ${await clipboardText()}`,
    })
    await browser.waitUntil(async () => noticeShown('コピーしました。貼りたい md の場所で Ctrl+V'), { timeout: 3000, interval: 100 })
  })

  it('AC6: 「作業」でクリップボードに作業の行が入り、「コピーしました」が出る', async () => {
    const t = await today()
    await rightClickSlot(t, 17)
    await clickMenuItem('作業')
    await browser.waitUntil(async () => (await clipboardText()) === `- [ ] \n  - @実施日時: ${t}T17:00/17:30`, {
      timeout: 3000,
      interval: 100,
      timeoutMsg: `クリップボードが想定と違う: ${await clipboardText()}`,
    })
    await browser.waitUntil(async () => noticeShown('コピーしました。貼りたい md の場所で Ctrl+V'), { timeout: 3000, interval: 100 })
  })

  it('空の行に空白 2 つを打って Ctrl+V すると、2 行目にも空白 2 つが足され、カーソルが `- [ ] ` の後に来る', async () => {
    const t = await today()
    await openFile('_その他.md')
    const target = await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      const lines = (editor.getValue() as string).split('\n')
      const i = lines.findIndex((l) => l.includes('- [ ] 健康診断の予約'))
      // その下に空の行を作り、空白 2 つを打つ
      editor.setCursor({ line: i, ch: lines[i].length })
      editor.replaceSelection('\n  ')
      editor.focus()
      return i + 1
    })
    await browser.keys(['Control', 'v'])
    await browser.waitUntil(
      async () => browser.execute((n: number) => ((window as any).app.workspace.activeEditor.editor.getLine(n + 1) as string).includes('@実施日時'), target),
      { timeout: 3000, interval: 100, timeoutMsg: '貼っても何も入らない' },
    )
    const result = await browser.execute((n: number) => {
      const editor = (window as any).app.workspace.activeEditor.editor
      return { first: editor.getLine(n) as string, second: editor.getLine(n + 1) as string, cursor: editor.getCursor() as { line: number; ch: number } }
    }, target)
    expect(result.first).toBe('  - [ ] ')
    expect(result.second).toBe(`    - @実施日時: ${t}T17:00/17:30`) // 空白 2 つ＋もとの 2 つ
    expect(result.cursor).toEqual({ line: target, ch: 8 }) // 空白 2 つ＋`- [ ] `
  })

  it('AC3: 「小タスク」をコピーして、空の行に空白 2 つを打って Ctrl+V すると、`- [ ]  ##小タスク` と @実施日時 の 2 行が入り、カーソルが題の位置にある', async () => {
    const t = await today()
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-day"]', 7)
    await rightClickSlot(t, 17)
    await clickMenuItem('小タスク')
    await browser.waitUntil(async () => (await clipboardText()) === `- [ ]  ##小タスク\n  - @実施日時: ${t}T17:00/17:30`, {
      timeout: 3000,
      interval: 100,
      timeoutMsg: `クリップボードが想定と違う: ${await clipboardText()}`,
    })
    await openFile('_その他.md')
    const target = await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      const last = editor.lastLine()
      editor.setCursor({ line: last, ch: editor.getLine(last).length })
      editor.replaceSelection('\n  ')
      editor.focus()
      return editor.lastLine() as number
    })
    await browser.keys(['Control', 'v'])
    await browser.waitUntil(
      async () => browser.execute((n: number) => ((window as any).app.workspace.activeEditor.editor.getLine(n + 1) as string).includes('@実施日時'), target),
      { timeout: 3000, interval: 100, timeoutMsg: '貼っても何も入らない' },
    )
    const result = await browser.execute((n: number) => {
      const editor = (window as any).app.workspace.activeEditor.editor
      return { first: editor.getLine(n) as string, second: editor.getLine(n + 1) as string, cursor: editor.getCursor() as { line: number; ch: number } }
    }, target)
    expect(result.first).toBe('  - [ ]  ##小タスク')
    expect(result.second).toBe(`    - @実施日時: ${t}T17:00/17:30`)
    expect(result.cursor).toEqual({ line: target, ch: 8 }) // 空白 2 つ＋`- [ ] `（題の位置）
  })

  it('最後にコピーした文字と違う文字は、ふつうに貼られる（字下げを足さない）', async () => {
    const result = await browser.execute(() => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      plugin.lastClip = '別の文字\n  - 中'
      const editor = (window as any).app.workspace.activeEditor.editor
      // 末尾に、空白 2 つだけの行を作る
      const last = editor.lastLine()
      editor.setCursor({ line: last, ch: editor.getLine(last).length })
      editor.replaceSelection('\n  ')
      const line = editor.lastLine()
      const dt = new DataTransfer()
      dt.setData('text/plain', 'ほかの文字\n中')
      editor.cm.contentDOM.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
      return { first: editor.getLine(line) as string, second: editor.getLine(line + 1) as string }
    })
    // 最後に写した文字と違うので、字下げは足されず、貼った文字のまま入る
    expect(result.first).toBe('  ほかの文字')
    expect(result.second).toBe('中')
  })
})

describe('小タスク枠を追加（TASK-54。_calendar.md）', () => {
  const readCal = async (): Promise<string | null> =>
    (await browser.execute(async () => {
      const f = (window as any).app.vault.getAbstractFileByPath('_calendar.md')
      return f ? ((await (window as any).app.vault.read(f)) as string) : null
    })) as unknown as string | null

  it('AC1〜5: 押すと Vault 直下に _calendar.md ができ、## <月>・小タスク枠の 2 行が入り、通知が出て、カレンダーに「小タスク枠」が出る。別の時間帯でもう 1 つ足すと、同じ月の見出しの下に入る', async () => {
    expect(await readCal()).toBeNull()
    // 前の確かめで md が前に出たままなので、カレンダーを前に出す（隠れたカレンダーは、列の幅が 0 で、四角を並べない）
    await runCommand('mywork:open-calendar')
    await browser.waitUntil(
      async () => browser.execute(() => (((window as unknown as MwWin).mwq('.mw-calendar-host') as HTMLElement | null)?.getBoundingClientRect().width ?? 0) > 0),
      { timeout: 5000, interval: 100, timeoutMsg: 'カレンダーが前に出ない' },
    )
    const t = await today()
    await rightClickSlot(t, 8)
    await clickMenuItem('小タスク枠を追加')
    await browser.waitUntil(async () => (await readCal()) !== null, { timeout: 4000, interval: 100, timeoutMsg: '_calendar.md ができない' })
    expect(await readCal()).toBe(`## ${t.slice(0, 7)}\n- 小タスク枠 ##小タスク枠\n  - @実施日時: ${t}T08:00/08:30\n`)
    await browser.waitUntil(async () => noticeShown('_calendar.md に小タスク枠を追加しました'), { timeout: 3000, interval: 100 })
    // 開いたままのカレンダーに、5 秒以内に、押した時間帯の小タスク枠の四角（data-role が quickSlot）が出る
    // （30 分の枠は高さが小さく、題が省かれることがあるので、_calendar.md の行の四角があることを見る）
    await browser.waitUntil(
      async () => browser.execute(() => ((window as unknown as MwWin).mwqa('[data-testid="cal-block"]')).some((e) => (e.getAttribute('data-id') ?? '').startsWith('_calendar.md#') && e.getAttribute('data-role') === 'quickSlot')),
      { timeout: 5000, interval: 100, timeoutMsg: 'カレンダーに小タスク枠が出ない' },
    )
    await rightClickSlot(t, 6)
    await clickMenuItem('小タスク枠を追加')
    await browser.waitUntil(async () => ((await readCal()) ?? '').includes('T06:00/06:30'), { timeout: 4000, interval: 100 })
    expect(await readCal()).toBe(
      `## ${t.slice(0, 7)}\n- 小タスク枠 ##小タスク枠\n  - @実施日時: ${t}T08:00/08:30\n- 小タスク枠 ##小タスク枠\n  - @実施日時: ${t}T06:00/06:30\n`,
    )
  })

  it('AC6: _calendar.md は、案件の一覧と「入れる案件ファイル」の候補に出ない', async () => {
    const paths = await browser.execute(() =>
      Array.from(new Set(((window as any).app.plugins.plugins['mywork'].index.index.projects() as { path: string }[]).map((p) => p.path))),
    )
    expect(paths).not.toContain('_calendar.md')
  })
})

describe('今日やるから選んで入れる', () => {
  it('今日の今日やるの一覧が出て、選んだタスクの @実施日時 がその時間に書き換わる', async () => {
    const t = await today()
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-day"]', 7)
    await rightClickSlot(t, 17)
    await clickMenuItem('今日やるから選んで入れる…')
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-pick-today-item"]').length > 0), { timeout: 3000, interval: 100 })
    const id = `${SHELF}#26` // Aさんにお礼を言う
    const ids = await browser.execute(() => ((window as unknown as MwWin).mwqa('[data-testid="mw-pick-today-item"]')).map((e) => e.getAttribute('data-id')))
    expect(ids).toContain(id)
    await browser.execute((i: string) => {
      ;((window as unknown as MwWin).mwq(`[data-testid="mw-pick-today-item"][data-id="${i}"]`) as HTMLElement).click()
      return null
    }, id)
    await browser.waitUntil(async () => (((await readVaultFile(SHELF)) as string).includes(`@実施日時: ${t}T17:00/17:30`)), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '@実施日時 が書き換わらない',
    })
  })
})

describe('持ち越しの操作', () => {
  const FILE = '持ち越し.md'
  const mk = (title: string, date: string) => `- [ ] ${title}\n  - @実施日時: ${date}\n`

  it('持ち越しの行の右クリックに「日を選ぶ…」「予定から外す」が出て、「予定から外す」で @実施日時 の行だけ消える', async () => {
    const t = await today()
    const y = addDays(t, -1)
    await writeVaultFile(FILE, mk('昨日の作業A', y) + mk('昨日の作業D', y) + mk('昨日の作業B', y) + mk('昨日の作業C', y))
    await runCommand('mywork:open-calendar')
    // 持ち越しの写し（今日の列。id は #0#carry。TASK-89）。元の予定（真）は昨日の列に出て、この右クリックには出ない
    await waitFor(`[data-testid="cal-todo"][data-id="${FILE}#0#carry"]`)
    await rightClick(`[data-testid="cal-todo"][data-id="${FILE}#0#carry"]`)
    expect(await menuLabels()).toEqual(['md の行を開く', '日を選ぶ…', '予定から外す', 'ロックする']) // TASK-30：md の行を開く・ロックを足した並び
    await clickMenuItem('予定から外す')
    await browser.waitUntil(async () => !(((await readVaultFile(FILE)) as string).split('\n').slice(0, 2).join('\n').includes('@実施日時')), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '@実施日時 の行が消えない',
    })
    const text = (await readVaultFile(FILE)) as string
    expect(text.startsWith('- [ ] 昨日の作業A\n- [ ] 昨日の作業D\n')).toBe(true) // タスクは残る
    expect(text).toContain(`@実施日時: ${y}`) // ほかのタスクの実施日時は残る
  })

  it('「日を選ぶ…」で、選んだ日（日付だけ）に書き換わる', async () => {
    const t = await today()
    const y = addDays(t, -1)
    // 行の番号：A はもう 1 行、D は 2 行目から
    await waitFor(`[data-testid="cal-todo"][data-id="${FILE}#1#carry"]`)
    await rightClick(`[data-testid="cal-todo"][data-id="${FILE}#1#carry"]`)
    await clickMenuItem('日を選ぶ…')
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-pick-day-input"]')), { timeout: 3000, interval: 100 })
    await browser.execute((d: string) => {
      const input = (window as unknown as MwWin).mwq('[data-testid="mw-pick-day-input"]') as HTMLInputElement
      input.value = d
      return null
    }, t)
    await clickTestId('mw-pick-day-ok')
    await browser.waitUntil(async () => (((await readVaultFile(FILE)) as string).includes(`- [ ] 昨日の作業D\n  - @実施日時: ${t}\n`)), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `日が書き換わらない: ${await readVaultFile(FILE)}`,
    })
    expect(((await readVaultFile(FILE)) as string)).toContain(`@実施日時: ${y}`) // B・C は残る
  })

  it('今日やるの見出しの「持ち越しをまとめて外す」は、確かめの画面で「消す」を押したときだけ全部消え、ファイルごとに 1 回の変更（取り消し 1 回で戻る）', async () => {
    const t = await today()
    const y = addDays(t, -1)
    await openFile(FILE) // エディタで開いておく（取り消しの確かめ）
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-todo-header"]')
    const before = (await readVaultFile(FILE)) as string
    const shelfBefore = (await readVaultFile(SHELF)) as string

    await rightClick('[data-testid="cal-todo-header"]')
    expect(await menuLabels()).toEqual(['持ち越しをまとめて外す'])
    await clickMenuItem('持ち越しをまとめて外す')
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-confirm-message"]')), { timeout: 3000, interval: 100 })
    const message = await browser.execute(() => (window as unknown as MwWin).mwq('[data-testid="mw-confirm-message"]')?.textContent ?? '')
    expect(message).toMatch(/^持ち越し \d+ 件の実施日時を消します（タスクは残ります）$/)

    // やめる：何も変わらない
    await clickTestId('mw-confirm-cancel')
    await browser.pause(500)
    expect(await readVaultFile(FILE)).toBe(before)
    expect(await readVaultFile(SHELF)).toBe(shelfBefore)

    // もう一度：消す
    await rightClick('[data-testid="cal-todo-header"]')
    await clickMenuItem('持ち越しをまとめて外す')
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-confirm-ok"]')), { timeout: 3000, interval: 100 })
    await clickTestId('mw-confirm-ok')
    await browser.waitUntil(async () => !(((await readVaultFile(FILE)) as string).includes(`@実施日時: ${y}`)), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '持ち越しの @実施日時 が消えない',
    })
    const after = (await readVaultFile(FILE)) as string
    expect(after).toContain('- [ ] 昨日の作業B')
    expect(after).toContain('- [ ] 昨日の作業C') // タスクは残る

    // 開いているファイルは、取り消し 1 回で B・C の両方が戻る
    const restored = await browser.execute((path: string) => {
      const app = (window as any).app
      const leaf = app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === path)
      leaf.view.editor.undo()
      return leaf.view.editor.getValue() as string
    }, FILE)
    expect((restored.match(new RegExp(`@実施日時: ${y}`, 'g')) ?? []).length).toBe(2)
  })
})

describe('予定のロック（TASK-30）', () => {
  const FILE = 'ロック確かめ.md'

  it('AC3: 右クリックの「ロックする」で @EVENT_LOCK: の行が足され、「ロックを外す」で消える', async () => {
    const t = await today()
    await writeVaultFile(FILE, `- [ ] 日付だけの作業\n  - @実施日時: ${t}\n`)
    await runCommand('mywork:open-calendar')
    await waitFor(`[data-testid="cal-todo"][data-id="${FILE}#0"]`)
    await rightClick(`[data-testid="cal-todo"][data-id="${FILE}#0"]`)
    expect(await menuLabels()).toEqual(['md の行を開く', 'ロックする'])
    await clickMenuItem('ロックする')
    await browser.waitUntil(async () => ((await readVaultFile(FILE)) as string).includes('  - @EVENT_LOCK:'), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `@EVENT_LOCK: が足されない: ${await readVaultFile(FILE)}`,
    })
    // 索引（予定の元）に、ロックが反映されるまで待つ（ファイルの書き込みと索引の更新は別）
    await browser.waitUntil(
      async () =>
        browser.execute(
          (f: string) => {
            const ref = (window as any).app.plugins.plugins['mywork'].index.index.entries().find((r: any) => r.path === f && r.item.props.eventLock !== undefined)
            return !!ref
          },
          FILE,
        ),
      { timeout: 5000, interval: 200, timeoutMsg: '索引にロックが反映されない' },
    )
    await rightClick(`[data-testid="cal-todo"][data-id="${FILE}#0"]`)
    expect(await menuLabels()).toEqual(['md の行を開く', 'ロックを外す'])
    await clickMenuItem('ロックを外す')
    await browser.waitUntil(async () => !((await readVaultFile(FILE)) as string).includes('@EVENT_LOCK'), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `@EVENT_LOCK: が消えない: ${await readVaultFile(FILE)}`,
    })
  })

  it('AC5: 右クリックの最初の項目「md の行を開く」を押すと、その行が開く', async () => {
    await rightClick(`[data-testid="cal-todo"][data-id="${FILE}#0"]`)
    expect((await menuLabels())[0]).toBe('md の行を開く')
    await clickMenuItem('md の行を開く')
    await browser.waitUntil(async () => browser.execute((f: string) => (window as any).app.workspace.getActiveFile()?.path === f, FILE), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '行の開いたファイルが違う',
    })
    const line = await browser.execute(() => (window as any).app.workspace.activeEditor?.editor?.getCursor().line as number)
    expect(line).toBe(0)
  })
})

describe('ロックの予定は、機能から書き換えない（TASK-31）', () => {
  const FILE = 'ロック書換.md'
  const LOCKED = '- [ ] 持ち越しロック\n  - @実施日時: __Y__\n  - @EVENT_LOCK:\n'
  const FREE = '- [ ] 持ち越し自由\n  - @実施日時: __Y__\n'

  it('AC2: ロックの持ち越しを「日を選ぶ…」で別の日にしようとすると、Notice が出て md が変わらない', async () => {
    const t = await today()
    const y = addDays(t, -1)
    await writeVaultFile(FILE, (LOCKED + FREE).replaceAll('__Y__', y))
    await runCommand('mywork:open-calendar')
    await waitFor(`[data-testid="cal-todo"][data-id="${FILE}#0#carry"]`)
    const before = (await readVaultFile(FILE)) as string
    await rightClick(`[data-testid="cal-todo"][data-id="${FILE}#0#carry"]`)
    await clickMenuItem('日を選ぶ…')
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-pick-day-input"]')), { timeout: 3000, interval: 100 })
    await browser.execute((d: string) => {
      ;((window as unknown as MwWin).mwq('[data-testid="mw-pick-day-input"]') as HTMLInputElement).value = d
      return null
    }, t)
    await clickTestId('mw-pick-day-ok')
    await browser.waitUntil(async () => noticeShown('ロックされている予定です'), { timeout: 5000, interval: 200, timeoutMsg: 'Notice が出ない' })
    expect(await readVaultFile(FILE)).toBe(before)
  })

  it('AC3: 「持ち越しをまとめて外す」は、ロックの持ち越しを残し、ほかは外し、「ロックされている 1 件は外しませんでした」が出る', async () => {
    const t = await today()
    const y = addDays(t, -1)
    await writeVaultFile(FILE, (LOCKED + FREE).replaceAll('__Y__', y))
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-todo-header"]')
    await rightClick('[data-testid="cal-todo-header"]')
    await clickMenuItem('持ち越しをまとめて外す')
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-confirm-ok"]')), { timeout: 3000, interval: 100 })
    await clickTestId('mw-confirm-ok')
    await browser.waitUntil(async () => !((await readVaultFile(FILE)) as string).includes('持ち越し自由\n  - @実施日時'), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `ほかの持ち越しが外れない: ${await readVaultFile(FILE)}`,
    })
    expect(await readVaultFile(FILE)).toBe(LOCKED.replaceAll('__Y__', y) + '- [ ] 持ち越し自由\n')
    await browser.waitUntil(async () => noticeShown('ロックされている 1 件は外しませんでした'), { timeout: 5000, interval: 200, timeoutMsg: 'Notice が出ない' })
  })

  it('AC4: ロックの予定の完了のチェックは、今のまま [x] になる', async () => {
    const t = await today()
    const DONE_FILE = 'ロック完了.md'
    await writeVaultFile(DONE_FILE, `- [ ] ロックの完了\n  - @実施日時: ${t}\n  - @EVENT_LOCK:\n`)
    await runCommand('mywork:open-calendar')
    await waitFor(`[data-testid="cal-todo"][data-id="${DONE_FILE}#0"]`)
    await browser.execute((s: string) => {
      ;((window as unknown as MwWin).mwq(`.workspace-leaf.mod-active ${s}`) as HTMLElement).click()
      return null
    }, `[data-testid="cal-todo"][data-id="${DONE_FILE}#0"] [data-testid="cal-check"]`)
    await browser.waitUntil(async () => ((await readVaultFile(DONE_FILE)) as string).includes(`- [x] ロックの完了`), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `[x] にならない: ${await readVaultFile(DONE_FILE)}`,
    })
    expect(await readVaultFile(DONE_FILE)).toContain('@EVENT_LOCK:') // ロックは残る
  })
})

describe('今日やるが 0 件のとき', () => {
  it('一覧に「今日やるはありません」だけが出る', async () => {
    const t = await today()
    // すべての md から予定を消して、今日やるを空にする
    await browser.execute(async () => {
      const app = (window as any).app
      for (const f of app.vault.getMarkdownFiles()) await app.vault.modify(f, '# なし\n')
      return null
    })
    await browser.waitUntil(
      async () =>
        browser.execute((d: string) => {
          const p = (window as any).app.plugins.plugins['mywork']
          return p.index.index.tasks().length === 0
        }, t),
      { timeout: 5000, interval: 100 },
    )
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-day"]', 7)
    await rightClickSlot(t, 17)
    await clickMenuItem('今日やるから選んで入れる…')
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-pick-today-empty"]')), { timeout: 3000, interval: 100 })
    const text = await browser.execute(() => (window as unknown as MwWin).mwq('.mw-pick-today')?.textContent ?? '')
    expect(text).toContain('今日やるはありません')
    expect(await browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-pick-today-item"]').length)).toBe(0)
  })
})
