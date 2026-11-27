import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// エディタで選んだ文字をカレンダー・ガントへ落とす（TASK-78）。
// テスト用の md は、テストの中で作って消す（Vault の md を書き換えない）。
// エディタの選択は editor.setSelection、dragstart は .cm-content に DragEvent、落とすのはカレンダー・ガントの Shadow DOM の中へ
// dragover・drop（text/plain を入れた DataTransfer と座標）を送る。
const FILE = '落とし先の確かめ.md'
const HOUR = 48 // 時間の欄の 1 時間の高さ（px。calendar の既定）
const ACTIVE = '.workspace-leaf.mod-active'
const BASE = ['# 落とし先の確かめ', '- [ ] 見積もりを出す', '- [ ] 資料を作る', '  - @実施日時: 2026-11-20', ''].join('\n')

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

/** 日時ヘルパーの欄の値と、フォーカスのある欄が開始の日付の欄か */
async function pickerState(): Promise<{ count: number; startDate: string; startTime: string; endTime: string; focusOnStartDate: boolean }> {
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
      focusOnStartDate: !!sd && (sd.getRootNode() as ShadowRoot).activeElement === sd,
    }
  })
}

async function pickerClosed(): Promise<void> {
  await browser.waitUntil(async () => (await pickerState()).count === 0, { timeout: 3000, interval: 100, timeoutMsg: 'ヘルパーが閉じない' })
}

async function noticeTexts(): Promise<string[]> {
  return browser.execute(() => Array.from(document.querySelectorAll('.notice')).map((e) => e.textContent ?? ''))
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
    await browser.keys(['Escape'])
    await dragEnd()
    await deleteVaultFile(FILE)
  })

  it('AC1：覚えたドラッグがないとき、知らせを出して何も書かない', async () => {
    await reset(BASE)
    await dragEnd()
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 11)
    await browser.waitUntil(async () => (await noticeTexts()).some((t) => t.includes('エディタで文字を選んで、そのままドラッグしてください')), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '知らせが出ない',
    })
    expect(await fileText()).toBe(BASE)
  })

  for (const [name, source] of [['ライブプレビュー', false], ['ソースモード', true]] as const) {
    it(`AC2〜5：${name}。時間の欄に落とすと 30 分の @実施日時 が足され、ヘルパーが開き、文字は消えず、Esc で元に戻る`, async () => {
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
      // ヘルパーが開き、開始の日付の欄にフォーカスがあり、値は書いた値
      await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 4000, interval: 100, timeoutMsg: 'ヘルパーが開かない' })
      const st = await pickerState()
      expect(st.focusOnStartDate).toBe(true)
      expect(st.startDate.startsWith(day)).toBe(true) // 欄には曜日も付く（2026-11-26(木)）
      expect(st.startTime).toBe('11:00')
      expect(st.endTime).toBe('11:30')
      // 選んだ文字は消えていない（足した行の差だけ違う）
      expect(await fileText()).toContain('- [ ] 見積もりを出す')
      // 取消（Esc）で、落とす前に戻る
      await browser.keys(['Escape'])
      await pickerClosed()
      expect(await fileText()).toBe(BASE)
      await dragEnd()
    })
  }

  it('AC4：決定（Enter）すると @実施日時 が 1 行のまま（メタ行が増えない）', async () => {
    await reset(BASE)
    await setSource(false)
    await pick('見積もりを出す')
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 14)
    await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 5000, interval: 100, timeoutMsg: 'ヘルパーが開かない' })
    await browser.keys(['Enter'])
    await pickerClosed()
    const text = await fileText()
    expect(text.split('\n').filter((l) => l.includes('@実施日時')).length).toBe(2) // 見積もり 1 つ・資料 1 つ
    expect(text).toContain(`  - @実施日時: ${day}T14:00/14:30`)
    await dragEnd()
  })

  it('AC2・4：すでに @実施日時 があるタスクは、その行が置き換わり、取消で元の値に戻る', async () => {
    await reset(BASE)
    await setSource(false)
    await pick('資料を作る')
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 9)
    const replaced = BASE.replace('2026-11-20', `${day}T09:00/09:30`)
    await browser.waitUntil(async () => (await fileText()) === replaced, { timeout: 5000, interval: 100, timeoutMsg: `置き換わらない（今の中身: ${await fileText()}）` })
    await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 4000, interval: 100 })
    await browser.keys(['Escape'])
    await pickerClosed()
    expect(await fileText()).toBe(BASE)
    await dragEnd()
  })

  it('AC2：終日欄に落とすと、日付だけの @実施日時 が足される', async () => {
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
    await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 4000, interval: 100 })
    await browser.keys(['Escape'])
    await pickerClosed()
    expect(await fileText()).toBe(BASE)
    await dragEnd()
  })

  it('AC4：取消のとき、書いた直後から文書が変わっていれば、戻さずに知らせる', async () => {
    await reset(BASE)
    await setSource(false)
    await pick('見積もりを出す')
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 11)
    await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 5000, interval: 100, timeoutMsg: 'ヘルパーが開かない' })
    // 間に編集する（文書の末尾に 1 行足す）
    await browser.execute((p: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
      const cm = leaf.view.editor.cm
      cm.dispatch({ changes: { from: cm.state.doc.length, insert: '- 間の編集\n' } })
      return null
    }, FILE)
    await browser.keys(['Escape'])
    await pickerClosed()
    const text = await fileText()
    expect(text).toContain('- 間の編集')
    expect(text).toContain(`@実施日時: ${day}T11:00/11:30`)
    await browser.waitUntil(async () => (await noticeTexts()).some((t) => t.includes('落とした日時を戻せませんでした')), { timeout: 3000, interval: 100, timeoutMsg: '戻せない知らせが出ない' })
    await dragEnd()
  })

  it('AC6：ガントに落としても、カレンダーと同じ結果になる（落とした位置の日付が @実施日時 に入る）', async () => {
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
    await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 4000, interval: 100, timeoutMsg: 'ヘルパーが開かない' })
    await browser.keys(['Escape'])
    await pickerClosed()
    expect(await fileText()).toBe(BASE)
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
    await browser.keys(['Escape'])
    await dragEnd()
    await deleteVaultFile(FILE)
  })

  const notTask: Array<[string, string]> = [
    ['見出し 2 の行', '見出し 2'],
    ['ふつうの文', '普通の文です'],
    ['引用', '引用です'],
  ]
  for (const [name, text] of notTask) {
    it(`AC1：${name}を落としても、md が変わらず、ヘルパーも開かず、「タスクの行を選んでください」が出る`, async () => {
      await reset(MIX)
      await setSource(false)
      await clearNotices()
      await pick(text)
      await dropToday11(day)
      await expectNotice('タスクの行を選んでください')
      expect(await fileText()).toBe(MIX)
      expect((await pickerState()).count).toBe(0)
      await dragEnd()
    })
  }

  it('AC2：ロックされたタスクを落としても、md が変わらず、ヘルパーも開かず、「ロックされているので書けません」が出る', async () => {
    await reset(MIX)
    await clearNotices()
    await pick('ロックのタスク')
    await dropToday11(day)
    await expectNotice('ロックされているので書けません')
    expect(await fileText()).toBe(MIX)
    expect((await pickerState()).count).toBe(0)
    await dragEnd()
  })

  it('AC3：##raw の配下の行を落としても、md が変わらず、ヘルパーも開かず、「タスクの行を選んでください」が出る', async () => {
    await reset(MIX)
    await clearNotices()
    await pick('生のタスク')
    await dropToday11(day)
    await expectNotice('タスクの行を選んでください')
    expect(await fileText()).toBe(MIX)
    expect((await pickerState()).count).toBe(0)
    await dragEnd()
  })

  it('AC4：見出し 1（会議メモ）を落とすと、見出しの直下のメタ行が書かれ、見出しの行でヘルパーが開き、取消で戻る', async () => {
    await reset(MIX)
    await pick('11/12 会議')
    await dropToday11(day)
    const expected = MIX.replace('2026-11-12T10:00/11:30', `${day}T11:00/11:30`)
    await browser.waitUntil(async () => (await fileText()) === expected, { timeout: 5000, interval: 100, timeoutMsg: `見出しのメタ行が書かれない（今の中身: ${await fileText()}）` })
    await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 4000, interval: 100, timeoutMsg: 'ヘルパーが開かない' })
    // ヘルパーは見出しの行（0 始まりの 10 行目）で開いている：カーソルがその行にある
    expect(await browser.execute((p: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
      return leaf.view.editor.getCursor().line as number
    }, FILE)).toBe(10)
    await browser.keys(['Escape'])
    await pickerClosed()
    expect(await fileText()).toBe(MIX)
    await dragEnd()
  })

  it('AC5：複数のタスクにまたがる選択は、始まりの行のタスクにだけ書かれ、ほかは変わらない', async () => {
    await reset(MIX)
    await pickRange('一つ目のタスク', '二つ目のタスク')
    await dropToday11(day)
    const expected = MIX.replace('- [ ] 一つ目のタスク\n', `- [ ] 一つ目のタスク\n  - @実施日時: ${day}T11:00/11:30\n`)
    await browser.waitUntil(async () => (await fileText()) === expected, { timeout: 5000, interval: 100, timeoutMsg: `始まりの行のタスクだけに書かれない（今の中身: ${await fileText()}）` })
    await browser.keys(['Escape'])
    await pickerClosed()
    expect(await fileText()).toBe(MIX)
    await dragEnd()
  })

  for (const [name, text] of [['完了（[x]）', '終わったタスク'], ['中止（[-]）', '中止したタスク']] as const) {
    it(`AC6：状態が${name}のタスクの行にも @実施日時 が書かれる`, async () => {
      await reset(MIX)
      await pick(text)
      await dropToday11(day)
      await browser.waitUntil(async () => (await fileText()).includes(`  - @実施日時: ${day}T11:00/11:30`), { timeout: 5000, interval: 100, timeoutMsg: '書かれない' })
      await browser.keys(['Escape'])
      await pickerClosed()
      expect(await fileText()).toBe(MIX)
      await dragEnd()
    })
  }

  it('AC7：読む画面の文字をドラッグした（記憶が空のまま）あとの落としは、「エディタで文字を選んで、そのままドラッグしてください」で何も書かない', async () => {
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
    await expectNotice('エディタで文字を選んで、そのままドラッグしてください')
    await setSource(false)
    expect(await fileText()).toBe(MIX)
  })

  it('分割した別のエディタのサジェストの一覧は、落としで閉じない（先の落としのヘルパーだけを閉じる）', async () => {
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
    await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 5000, interval: 100, timeoutMsg: 'ヘルパーが開かない' })
    expect(await browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-suggest"]').length)).toBeGreaterThan(0)
    await browser.keys(['Escape'])
    await pickerClosed()
    await dragEnd()
    await browser.execute(async (o: string) => {
      const app = (window as any).app
      for (const l of app.workspace.getLeavesOfType('markdown')) if (l.view.file?.path === o) l.detach()
      return null
    }, OTHER)
    await deleteVaultFile(OTHER)
  })

  it('続けて落とす：ヘルパーが開いている間に別の落としが来ると、先の分が取り消されて（戻って）から、新しい落としが書かれる', async () => {
    await reset(MIX)
    await setSource(false)
    await pick('一つ目のタスク')
    await dropToday11(day)
    await browser.waitUntil(async () => (await pickerState()).count === 1, { timeout: 5000, interval: 100, timeoutMsg: 'ヘルパーが開かない' })
    // 2 回目：別のタスクを選んで、別の時刻へ落とす（先のヘルパーは開いたまま）
    await pick('二つ目のタスク')
    await runCommand('mywork:open-calendar')
    await waitFor(`${ACTIVE} [data-testid="cal-day"][data-date="${day}"]`)
    await dropOnCalendarTime(day, 15)
    const expected = MIX.replace('- [ ] 二つ目のタスク\n', `- [ ] 二つ目のタスク\n  - @実施日時: ${day}T15:00/15:30\n`)
    await browser.waitUntil(async () => (await fileText()) === expected, { timeout: 5000, interval: 100, timeoutMsg: `先の分が戻らない／新しい分が書かれない（今の中身: ${await fileText()}、知らせ: ${(await noticeTexts()).join('／')}、記憶: ${JSON.stringify(await memory())}、ヘルパー: ${(await pickerState()).count}）` })
    await browser.keys(['Escape'])
    await pickerClosed()
    expect(await fileText()).toBe(MIX)
    await dragEnd()
  })
})
