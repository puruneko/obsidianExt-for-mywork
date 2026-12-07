import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// エディタで選んだ文字をカレンダー・ガントへ落とす（TASK-78。M83・TASK-131 で、落としのあとの日時ヘルパーの自動表示・Esc の取消・「戻せません」の知らせを廃止した）。
// テスト用の md は、テストの中で作って消す（Vault の md を書き換えない）。
// エディタの選択は editor.setSelection、dragstart は .cm-content に DragEvent、落とすのはカレンダー・ガントの Shadow DOM の中へ
// dragover・drop（text/plain を入れた DataTransfer と座標）を送る。落としたあとの取り消しは、エディタで Ctrl+Z を 1 回押す（通常の履歴）。
const FILE = '落とし先の確かめ.md'
const HOUR = 48 // 時間の欄の 1 時間の高さ（px。calendar の既定）
const ACTIVE = '.workspace-leaf.mod-active'
const BASE = ['# 落とし先の確かめ', '- [ ] 見積もりを出す', '- [ ] 資料を作る', '  - @実施日時: 2026-11-20', ''].join('\n')
const MSG_NO_DRAG = 'エディタで文字を選んで、そのままドラッグしてください'
const MSG_NOT_TASK = 'タスクの行を選んでください'
const MSG_LOCKED = 'ロックされているので書けません'

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

/** FILE のエディタの文字（保存前でも、開いているエディタの中身） */
async function fileText(): Promise<string> {
  return browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    return leaf ? (leaf.view.editor.getValue() as string) : ''
  }, FILE)
}

async function setSource(source: boolean): Promise<void> {
  await browser.execute(async (s: boolean, p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    await leaf.setViewState({ type: 'markdown', state: { ...leaf.view.getState(), mode: 'source', source: s } })
    return null
  }, source, FILE)
  await browser.waitUntil(
    async () =>
      browser.execute(
        (s: boolean, p: string) => (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)?.view.getState().source === s,
        source,
        FILE,
      ),
    { timeout: 3000, interval: 100, timeoutMsg: 'ソースモードの切り替えが終わらない' },
  )
}

/** FILE を開き直して中身を text にし、エディタを前に出す */
async function reset(text: string): Promise<void> {
  await browser.execute(async (p: string, t: string) => {
    const app = (window as any).app
    const file = app.vault.getAbstractFileByPath(p)
    await app.vault.modify(file, t)
    return null
  }, FILE, text)
  await openFile(FILE)
  // 前の場面で編集が残っていると、modify がエディタに反映されないことがあるので、エディタの中身も入れ替える
  await browser.execute((p: string, t: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    if (leaf && leaf.view.editor.getValue() !== t) leaf.view.editor.setValue(t)
    return null
  }, FILE, text)
  await browser.waitUntil(async () => (await fileText()) === text, { timeout: 4000, interval: 100, timeoutMsg: '中身が入れ替わらない' })
}

/** 文字 text（1 つの行の中）を選んで dragstart を送る。記憶に入ったことを確かめる */
async function pick(text: string): Promise<void> {
  await browser.execute((t: string, p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
    const editor = leaf.view.editor
    const lines = editor.getValue().split('\n') as string[]
    const line = lines.findIndex((l) => l.includes(t))
    const ch = lines[line].indexOf(t)
    editor.setSelection({ line, ch }, { line, ch: ch + t.length })
    editor.cm.contentDOM.dispatchEvent(new DragEvent('dragstart', { bubbles: true }))
    return null
  }, text, FILE)
  await browser.waitUntil(async () => (await memory()) !== null, { timeout: 2000, interval: 100, timeoutMsg: 'ドラッグの記憶に入らない' })
}

async function memory(): Promise<unknown> {
  return browser.execute(() => {
    const m = (window as any).app.plugins.plugins['mywork'].dragMemory.get()
    return m ? { ...m } : null
  })
}

async function dragEnd(): Promise<void> {
  await browser.execute(() => {
    document.body.dispatchEvent(new DragEvent('dragend', { bubbles: true }))
    return null
  })
}

/** Shadow DOM の中の要素 el に、dragover → drop を座標つきで送る（text/plain の DataTransfer つき） */
async function dropOn(target: string, x: number, y: number): Promise<void> {
  await browser.execute(
    (sel: string, px: number, py: number) => {
      const el = (window as unknown as MwWin).mwq(sel) as HTMLElement
      const make = (type: string): DragEvent => {
        const dt = new DataTransfer()
        dt.setData('text/plain', '選んだ文字')
        return new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt, clientX: px, clientY: py })
      }
      el.dispatchEvent(make('dragover'))
      el.dispatchEvent(make('drop'))
      return null
    },
    target,
    x,
    y,
  )
}

async function waitFor(selector: string): Promise<void> {
  await browser.waitUntil(async () => browser.execute((s: string) => (window as unknown as MwWin).mwqa(s).length >= 1, selector), {
    timeout: 5000,
    interval: 100,
    timeoutMsg: `${selector} が出ない`,
  })
}

/** カレンダーの今日の列の、時刻 hour の位置へ落とす（その位置が見える所までスクロールする） */
async function dropOnCalendarTime(date: string, hour: number): Promise<void> {
  const col = `${ACTIVE} [data-testid="cal-day"][data-date="${date}"]`
  const pt = await browser.execute(
    (sel: string, h: number, hourPx: number) => {
      const c = (window as unknown as MwWin).mwq(sel) as HTMLElement
      let y = c.getBoundingClientRect().top + h * hourPx
      const target = window.innerHeight * 0.6
      for (let p: HTMLElement | null = c.parentElement; p; p = p.parentElement) {
        const style = getComputedStyle(p)
        if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && p.scrollHeight > p.clientHeight) {
          p.scrollTop += y - target
          y = c.getBoundingClientRect().top + h * hourPx
          break
        }
      }
      const r = c.getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(y) }
    },
    col,
    hour,
    HOUR,
  )
  await dropOn(col, pt.x, pt.y)
}

/** 日時ヘルパーの欄の値（開いているときだけ。確かめは count が 0 のままかどうか） */
async function pickerState(): Promise<{ count: number; startDate: string; startTime: string; endTime: string }> {
  return browser.execute(() => {
    const w = window as unknown as MwWin
    const sd = w.mwq('[data-testid="mw-picker-date"][data-row="start"]') as HTMLInputElement | null
    const st = w.mwq('[data-testid="mw-picker-time"][data-row="start"]') as HTMLInputElement | null
    const et = w.mwq('[data-testid="mw-picker-time"][data-row="end"]') as HTMLInputElement | null
    return {
      count: w.mwqa('[data-testid="mw-picker"]').length,
      startDate: sd?.value ?? '',
      startTime: st?.value ?? '',
      endTime: et?.value ?? '',
    }
  })
}

/** 日時ヘルパーが 1.5 秒のあいだ一度も開かない（落としのあとに自動で開かないことを、待ちつきで確かめる） */
async function pickerStaysClosed(): Promise<void> {
  const started = Date.now()
  while (Date.now() - started < 1500) {
    const n = (await pickerState()).count
    if (n !== 0) throw new Error(`日時ヘルパーが開いた（${n} 個）`)
    await browser.pause(200)
  }
}

async function noticeTexts(): Promise<string[]> {
  return browser.execute(() => Array.from(document.querySelectorAll('.notice')).map((e) => e.textContent ?? ''))
}

/** エディタにフォーカスを置いてから、Ctrl+Z を 1 回押す（落としの 1 回の変更を戻す） */
async function undoOnce(): Promise<void> {
  await browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
    leaf.view.editor.cm.focus()
    return null
  }, FILE)
  await browser.keys(['Control', 'z'])
}

/** 行 line の末尾にカーソルを置いてエディタにフォーカスし、Ctrl+Shift+Space（カーソルの場所の補助。@実施日時 の行で日付の欄）を押す */
async function openPickerByKey(line: number): Promise<void> {
  await browser.execute((p: string, l: number) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l2: any) => l2.view.file?.path === p)
    ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
    const ed = leaf.view.editor
    ed.setCursor({ line: l, ch: ed.getLine(l).length })
    ed.cm.focus()
    return null
  }, FILE, line)
  await browser.keys(['Control', 'Shift', ' '])
  await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 5000, interval: 100 }).catch(() => undefined)
  expect((await pickerState()).count).toBe(1)
}

describe('エディタの文字をカレンダー・ガントへ落とす（TASK-78）', () => {
  let day = ''
  before(async () => {
    await installShadowQuery()
    await writeVaultFile(FILE, BASE)
    await openFile(FILE)
    day = await today()
  })

  after(async () => {
    await dragEnd()
    await deleteVaultFile(FILE)
  })

  it('AC1：覚えたドラッグがないとき、知らせを出して何も書かない', async () => {
    await reset(BASE)
    await dragEnd()
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 11)
    await browser.waitUntil(async () => (await noticeTexts()).some((t) => t.includes(MSG_NO_DRAG)), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '知らせが出ない',
    })
    expect(await fileText()).toBe(BASE)
  })

  for (const [name, source] of [['ライブプレビュー', false], ['ソースモード', true]] as const) {
    it(`AC2〜3：${name}。時間の欄に落とすと 30 分の @実施日時 が 1 行足され、エディタが前に出て、日時ヘルパーは開かず、文字は消えず、Ctrl+Z 1 回で元に戻る`, async () => {
      await reset(BASE)
      await setSource(source)
      await pick('見積もりを出す')
      await runCommand('mywork:open-calendar')
      await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
      await dropOnCalendarTime(day, 11)
      const expected = ['# 落とし先の確かめ', '- [ ] 見積もりを出す', `  - @実施日時: ${day}T11:00/11:30`, '- [ ] 資料を作る', '  - @実施日時: 2026-11-20', ''].join('\n')
      await browser.waitUntil(async () => (await fileText()) === expected, { timeout: 5000, interval: 100, timeoutMsg: `@実施日時 が書かれない（今の中身: ${await fileText()}）` })
      // エディタのタブが前に出ている
      expect(await browser.execute(() => (window as any).app.workspace.activeEditor?.file?.path)).toBe(FILE)
      // 1.5 秒のあいだ、日時ヘルパーは開かない
      await pickerStaysClosed()
      // 選んだ文字は消えていない（足した行の差だけ違う）
      expect(await fileText()).toContain('- [ ] 見積もりを出す')
      // Ctrl+Z 1 回で、落とす前に戻る
      await undoOnce()
      await browser.waitUntil(async () => (await fileText()) === BASE, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で元に戻らない' })
      await dragEnd()
    })
  }

  it('AC5：落としたあと、Ctrl+Shift+Space で日時ヘルパーが開き、Enter で決めると @実施日時 が 1 行のまま T14:00/14:30 になる', async () => {
    await reset(BASE)
    await setSource(false)
    await pick('見積もりを出す')
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 14)
    await browser.waitUntil(async () => (await fileText()).includes(`  - @実施日時: ${day}T14:00/14:30`), { timeout: 5000, interval: 100, timeoutMsg: '14 時の @実施日時 が書かれない' })
    await pickerStaysClosed()
    // 落としで足した @実施日時 の行（2 行目）の末尾にカーソルを置いてから、Ctrl+Shift+Space（補助は日付の行で開く）
    await openPickerByKey(2)
    await browser.keys(['Enter'])
    await browser.waitUntil(async () => (await pickerState()).count === 0, { timeout: 3000, interval: 100, timeoutMsg: 'Enter のあと、ヘルパーが閉じない' })
    const text = await fileText()
    expect(text.split('\n').filter((l) => l.includes('@実施日時')).length).toBe(2) // 見積もり 1 つ・資料 1 つ
    expect(text).toContain(`  - @実施日時: ${day}T14:00/14:30`)
    await dragEnd()
  })

  it('AC4：すでに @実施日時 があるタスクは、その行が置き換わり（メタ行が増えず）、Ctrl+Z 1 回で元の値に戻る', async () => {
    await reset(BASE)
    await setSource(false)
    await pick('資料を作る')
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 9)
    const replaced = BASE.replace('2026-11-20', `${day}T09:00/09:30`)
    await browser.waitUntil(async () => (await fileText()) === replaced, { timeout: 5000, interval: 100, timeoutMsg: `置き換わらない（今の中身: ${await fileText()}）` })
    await pickerStaysClosed()
    await undoOnce()
    await browser.waitUntil(async () => (await fileText()) === BASE, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で元の値に戻らない' })
    await dragEnd()
  })

  it('AC4：終日欄に落とすと、日付だけの @実施日時 が足され、Ctrl+Z 1 回で元に戻る', async () => {
    await reset(BASE)
    await setSource(false)
    await pick('見積もりを出す')
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    const pt = await browser.execute((sel: string, secSel: string) => {
      const c = (window as unknown as MwWin).mwq(sel) as HTMLElement
      const sec = (window as unknown as MwWin).mwq(secSel) as HTMLElement
      const cr = c.getBoundingClientRect()
      const sr = sec.getBoundingClientRect()
      return { x: Math.round(cr.left + cr.width / 2), y: Math.round(sr.top + sr.height / 2) }
    }, `${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`, `${ACTIVE} [data-sec="allday"]`)
    await dropOn(`${ACTIVE} [data-sec="allday"]`, pt.x, pt.y)
    await browser.waitUntil(async () => (await fileText()).includes(`  - @実施日時: ${day}\n`), { timeout: 5000, interval: 100, timeoutMsg: `日付だけの @実施日時 が書かれない（今の中身: ${await fileText()}）` })
    await pickerStaysClosed()
    await undoOnce()
    await browser.waitUntil(async () => (await fileText()) === BASE, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で元に戻らない' })
    await dragEnd()
  })

  it('AC6：落としたあとに間の編集をして Ctrl+Z 1 回を押すと、間の編集だけが戻り @実施日時 は残る。「戻せませんでした」の知らせは出ない', async () => {
    await reset(BASE)
    await setSource(false)
    await pick('見積もりを出す')
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 11)
    await browser.waitUntil(async () => (await fileText()).includes(`@実施日時: ${day}T11:00/11:30`), { timeout: 5000, interval: 100, timeoutMsg: '落としが書かれない' })
    // 間に編集する（文書の末尾に 1 行足す）
    await browser.execute((p: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
      const cm = leaf.view.editor.cm
      cm.dispatch({ changes: { from: cm.state.doc.length, insert: '- 間の編集\n' }, userEvent: 'input.type' })
      return null
    }, FILE)
    await browser.waitUntil(async () => (await fileText()).includes('- 間の編集'), { timeout: 3000, interval: 100, timeoutMsg: '間の編集が入らない' })
    await undoOnce()
    await browser.waitUntil(async () => !(await fileText()).includes('- 間の編集'), { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で間の編集が戻らない' })
    const text = await fileText()
    expect(text).toContain(`@実施日時: ${day}T11:00/11:30`)
    expect((await noticeTexts()).some((t) => t.includes('落とした日時を戻せませんでした'))).toBe(false)
    await dragEnd()
  })

  it('AC7：ガントに落とすと、落とした位置の日付が @実施日時 に入り、ヘルパーは開かず、Ctrl+Z 1 回で戻る', async () => {
    await reset(BASE)
    await setSource(false)
    await pick('見積もりを出す')
    await runCommand('mywork:open-gantt')
    await waitFor('.mw-gantt-host [data-testid="gantt-grid-cell"]')
    const info = await browser.execute(() => {
      const w = window as unknown as MwWin
      const cells = w.mwqa('.mw-gantt-host [data-testid="gantt-grid-cell"]') as HTMLElement[]
      const cell = cells[Math.floor(cells.length / 2)]
      const r = cell.getBoundingClientRect()
      const rows = w.mwq('.mw-gantt-host [data-testid="gantt-rows"]') as HTMLElement
      const rr = rows.getBoundingClientRect()
      return { start: cell.dataset.start ?? '', x: Math.round(r.left + r.width / 2), y: Math.round(rr.top + 10) }
    })
    expect(info.start).not.toBe('')
    await dropOn('.mw-gantt-host [data-testid="gantt-rows"]', info.x, info.y)
    await browser.waitUntil(async () => (await fileText()).includes(`  - @実施日時: ${info.start.slice(0, 10)}`), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: `ガントの落としで書かれない（今の中身: ${await fileText()}、セル: ${info.start}）`,
    })
    await pickerStaysClosed()
    await undoOnce()
    await browser.waitUntil(async () => (await fileText()) === BASE, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で元に戻らない' })
    await dragEnd()
  })
})

// ここから TASK-79：書けない場合の知らせと、ロック・見出し 1・複数の行・完了/中止・読む画面・続けて落とす場合
const MIX = [
  '# 落とし先', // 0
  '## 見出し 2', // 1
  '普通の文です', // 2
  '> 引用です', // 3
  '- [x] 終わったタスク', // 4
  '- [-] 中止したタスク', // 5
  '- [ ] 一つ目のタスク', // 6
  '- [ ] 二つ目のタスク', // 7
  '- [ ] ロックのタスク', // 8
  '  - @EVENT_LOCK:', // 9
  '# 11/12 会議 ##会議', // 10
  '- @実施日時: 2026-11-12T10:00/11:30', // 11
  '# 生 ##raw', // 12
  '- [ ] 生のタスク', // 13
  '',
].join('\n')

/** 開始の文字 first から、終わりの文字 last（行の終わり）までを選んで dragstart を送る */
async function pickRange(first: string, last: string): Promise<void> {
  await browser.execute((a: string, b: string, p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
    const editor = leaf.view.editor
    const lines = editor.getValue().split('\n') as string[]
    const l1 = lines.findIndex((l) => l.includes(a))
    const l2 = lines.findIndex((l) => l.includes(b))
    editor.setSelection({ line: l1, ch: lines[l1].indexOf(a) }, { line: l2, ch: lines[l2].length })
    editor.cm.contentDOM.dispatchEvent(new DragEvent('dragstart', { bubbles: true }))
    return null
  }, first, last, FILE)
  await browser.waitUntil(async () => (await memory()) !== null, { timeout: 2000, interval: 100, timeoutMsg: 'ドラッグの記憶に入らない' })
}

async function clearNotices(): Promise<void> {
  await browser.execute(() => {
    document.querySelectorAll('.notice').forEach((e) => e.remove())
    return null
  })
}

/** カレンダーの今日の 11 時へ落とす（カレンダーを前に出してから） */
async function dropToday11(day: string): Promise<void> {
  await runCommand('mywork:open-calendar')
  await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
  await dropOnCalendarTime(day, 11)
}

async function expectNotice(message: string): Promise<void> {
  await browser.waitUntil(async () => (await noticeTexts()).some((t) => t.includes(message)), { timeout: 3000, interval: 100, timeoutMsg: `知らせ「${message}」が出ない` })
}

describe('書けない場合の知らせと場合分け（TASK-79）', () => {
  let day = ''
  before(async () => {
    await installShadowQuery()
    await writeVaultFile(FILE, MIX)
    await openFile(FILE)
    day = await today()
  })

  after(async () => {
    await dragEnd()
    await deleteVaultFile(FILE)
  })

  const notTask: Array<[string, string]> = [
    ['見出し 2 の行', '見出し 2'],
    ['ふつうの文', '普通の文です'],
    ['引用', '引用です'],
  ]
  for (const [name, text] of notTask) {
    it(`AC1：${name}を落としても、md が変わらず、ヘルパーも開かず、「${MSG_NOT_TASK}」が出る`, async () => {
      await reset(MIX)
      await setSource(false)
      await clearNotices()
      await pick(text)
      await dropToday11(day)
      await expectNotice(MSG_NOT_TASK)
      expect(await fileText()).toBe(MIX)
      expect((await pickerState()).count).toBe(0)
      await dragEnd()
    })
  }

  it(`AC2：ロックされたタスクを落としても、md が変わらず、ヘルパーも開かず、「${MSG_LOCKED}」が出る`, async () => {
    await reset(MIX)
    await clearNotices()
    await pick('ロックのタスク')
    await dropToday11(day)
    await expectNotice(MSG_LOCKED)
    expect(await fileText()).toBe(MIX)
    expect((await pickerState()).count).toBe(0)
    await dragEnd()
  })

  it(`AC3：##raw の配下の行を落としても、md が変わらず、ヘルパーも開かず、「${MSG_NOT_TASK}」が出る`, async () => {
    await reset(MIX)
    await clearNotices()
    await pick('生のタスク')
    await dropToday11(day)
    await expectNotice(MSG_NOT_TASK)
    expect(await fileText()).toBe(MIX)
    expect((await pickerState()).count).toBe(0)
    await dragEnd()
  })

  it('AC4：見出し 1（会議メモ）を落とすと、見出しの直下のメタ行が書かれ（置き換え）、ヘルパーは開かず、カーソルは見出しの行、Ctrl+Z 1 回で戻る', async () => {
    await reset(MIX)
    await pick('11/12 会議')
    await dropToday11(day)
    const expected = MIX.replace('2026-11-12T10:00/11:30', `${day}T11:00/11:30`)
    await browser.waitUntil(async () => (await fileText()) === expected, { timeout: 5000, interval: 100, timeoutMsg: `見出しのメタ行が書かれない（今の中身: ${await fileText()}）` })
    await pickerStaysClosed()
    // カーソルは見出しの行（0 始まりの 10 行目）
    expect(await browser.execute((p: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
      return leaf.view.editor.getCursor().line as number
    }, FILE)).toBe(10)
    await undoOnce()
    await browser.waitUntil(async () => (await fileText()) === MIX, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で元に戻らない' })
    await dragEnd()
  })

  it('AC5：複数のタスクにまたがる選択は、始まりの行のタスクにだけ書かれ、ほかは変わらない（Ctrl+Z 1 回で戻る）', async () => {
    await reset(MIX)
    await pickRange('一つ目のタスク', '二つ目のタスク')
    await dropToday11(day)
    const expected = MIX.replace('- [ ] 一つ目のタスク\n', `- [ ] 一つ目のタスク\n  - @実施日時: ${day}T11:00/11:30\n`)
    await browser.waitUntil(async () => (await fileText()) === expected, { timeout: 5000, interval: 100, timeoutMsg: `始まりの行のタスクだけに書かれない（今の中身: ${await fileText()}）` })
    await pickerStaysClosed()
    await undoOnce()
    await browser.waitUntil(async () => (await fileText()) === MIX, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で元に戻らない' })
    await dragEnd()
  })

  for (const [name, text] of [['完了（[x]）', '終わったタスク'], ['中止（[-]）', '中止したタスク']] as const) {
    it(`AC6：状態が${name}のタスクの行にも @実施日時 が書かれ、Ctrl+Z 1 回で戻る`, async () => {
      await reset(MIX)
      await pick(text)
      await dropToday11(day)
      await browser.waitUntil(async () => (await fileText()).includes(`  - @実施日時: ${day}T11:00/11:30`), { timeout: 5000, interval: 100, timeoutMsg: '書かれない' })
      await pickerStaysClosed()
      await undoOnce()
      await browser.waitUntil(async () => (await fileText()) === MIX, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で元に戻らない' })
      await dragEnd()
    })
  }

  it(`AC7：読む画面の文字をドラッグした（記憶が空のまま）あとの落としは、「${MSG_NO_DRAG}」で何も書かない`, async () => {
    await reset(MIX)
    await dragEnd()
    await clearNotices()
    // 読む画面の要素に dragstart を送る（記憶には入らない）
    await browser.execute(async (p: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
      await leaf.setViewState({ type: 'markdown', state: { ...leaf.view.getState(), mode: 'preview', source: false } })
      return null
    }, FILE)
    await browser.waitUntil(async () => browser.execute(() => !!document.querySelector('.workspace-leaf.mod-active .markdown-preview-view')), { timeout: 3000, interval: 100 })
    await browser.execute(() => {
      ;(document.querySelector('.workspace-leaf.mod-active .markdown-preview-view') as HTMLElement).dispatchEvent(new DragEvent('dragstart', { bubbles: true }))
      return null
    })
    expect(await memory()).toBeNull()
    await dropToday11(day)
    await expectNotice(MSG_NO_DRAG)
    await setSource(false)
    expect(await fileText()).toBe(MIX)
  })

  it('分割した別のエディタのサジェストの一覧は、落としで閉じない（先の落としの書き込みだけに関わる）。ヘルパーは開かない', async () => {
    const OTHER = '落とし先の別のエディタ.md'
    await writeVaultFile(OTHER, '# 別\n##\n')
    await reset(MIX)
    await setSource(false)
    // 分割した葉に別のファイルを開き、## の行で候補の一覧を出す
    await browser.execute(async (o: string) => {
      const app = (window as any).app
      const leaf = app.workspace.getLeaf('split')
      await leaf.openFile(app.vault.getAbstractFileByPath(o))
      app.workspace.setActiveLeaf(leaf, { focus: true })
      leaf.view.editor.setCursor({ line: 1, ch: 2 })
      leaf.view.editor.focus()
      app.commands.executeCommandById('mywork:open-suggest')
      return null
    }, OTHER)
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-suggest"]').length > 0), { timeout: 3000, interval: 100, timeoutMsg: '別のエディタの候補が出ない' })
    await pick('一つ目のタスク')
    await dropToday11(day)
    await browser.waitUntil(async () => (await fileText()).includes(`  - @実施日時: ${day}T11:00/11:30`), { timeout: 5000, interval: 100, timeoutMsg: '落としが書かれない' })
    await pickerStaysClosed()
    expect(await browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-suggest"]').length)).toBeGreaterThan(0)
    await dragEnd()
    await browser.execute(async (o: string) => {
      const app = (window as any).app
      for (const l of app.workspace.getLeavesOfType('markdown')) if (l.view.file?.path === o) l.detach()
      return null
    }, OTHER)
    await deleteVaultFile(OTHER)
  })

  it('続けて 2 回落とす：2 つとも書かれ（先の分は戻らない）、ヘルパーは開かず、Ctrl+Z 1 回で後の落としだけ戻る', async () => {
    await reset(MIX)
    await setSource(false)
    await pick('一つ目のタスク')
    await dropToday11(day)
    await browser.waitUntil(async () => (await fileText()).includes(`  - @実施日時: ${day}T11:00/11:30`), { timeout: 5000, interval: 100, timeoutMsg: '1 つ目が書かれない' })
    // 2 回目：別のタスクを選んで、別の時刻へ落とす
    await pick('二つ目のタスク')
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 15)
    const both = MIX.replace('- [ ] 一つ目のタスク\n', `- [ ] 一つ目のタスク\n  - @実施日時: ${day}T11:00/11:30\n`).replace(
      '- [ ] 二つ目のタスク\n',
      `- [ ] 二つ目のタスク\n  - @実施日時: ${day}T15:00/15:30\n`,
    )
    await browser.waitUntil(async () => (await fileText()) === both, { timeout: 5000, interval: 100, timeoutMsg: `2 つとも書かれない（今の中身: ${await fileText()}）` })
    await pickerStaysClosed()
    await undoOnce()
    const onlyFirst = MIX.replace('- [ ] 一つ目のタスク\n', `- [ ] 一つ目のタスク\n  - @実施日時: ${day}T11:00/11:30\n`)
    await browser.waitUntil(async () => (await fileText()) === onlyFirst, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Z で後の落としだけ戻らない' })
    await dragEnd()
  })
})
