import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// チェックの循環（WIP → DONE → TODO → WIP）・Alt+Q・@DONE の設定を、Obsidian の実機で確かめる（M33・TASK-86）。
// 箱のクリックは、markdownEditor の状態の箱（data-testid="mw-state"）の mousedown を WebDriver の pointer で押す。
// Alt+Q は既定のキーを WebDriver の keys で押す。試験用の md は、このファイルだけの名前で writeVaultFile する（ほかの spec の md と重ならない）。
// 設定 addDoneOnCheck は、before で保存して OFF にし、場面 2 だけ ON にして戻す。after で保存していた値に戻す。

const LIVE = '循環の確かめ.md'
const SOURCE = '案件/循環元.md'
const MEMO = '会議/循環試験.md'

const LIVE_TEXT = ['# 循環の確かめ', '- [ ] 循環の試験', '- [!] 待ちの試験', 'ふつうの行', ''].join('\n')
const SOURCE_TEXT = '# 循環元の案件\n## タスク\n- [ ] 循環の差し込み\n'
const MEMO_TEXT = '# 循環試験\n\n```include\n[[循環元#循環元の案件#タスク]]\n```\n\n## メモ\n'

const CTRL_Q = ['Control', 'q']
const ALT_Q = ['Alt', 'q']

// @DONE の日付（今日。ローカルの日付）
const TODAY = (() => {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
})()

/** 設定 addDoneOnCheck の今の値 */
async function getAddDone(): Promise<boolean> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.parser.addDoneOnCheck as boolean)
}

/** 設定 addDoneOnCheck を変える（この spec の中だけ。after で戻す） */
async function setAddDone(value: boolean): Promise<void> {
  await browser.execute((v: boolean) => {
    ;(window as any).app.plugins.plugins['mywork'].settings.parser.addDoneOnCheck = v
    return null
  }, value)
}

/** 開いている md の葉の、状態（source が true はソースモード） */
async function viewState(): Promise<{ mode: string; source: boolean }> {
  return browser.execute(() => {
    const s = (window as any).app.workspace.activeLeaf.view.getState()
    return { mode: s.mode as string, source: s.source === true }
  })
}

/** アクティブなエディタのカーソルを、文字 text を含む行の末尾へ置き、フォーカスする */
async function cursorInLine(text: string): Promise<void> {
  await browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const lines = editor.getValue().split('\n') as string[]
    const line = lines.findIndex((l) => l.includes(t))
    editor.setCursor({ line, ch: lines[line].length })
    editor.focus()
    return null
  }, text)
}

/** 画面の、text を含む行の状態の箱の中央の位置（箱がなければ null） */
async function boxPoint(text: string): Promise<{ x: number; y: number } | null> {
  return browser.execute((t: string) => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
    const box = Array.from(leaf?.querySelectorAll('[data-testid="mw-state"]') ?? []).find((b) =>
      (b.closest('.cm-line')?.textContent ?? '').includes(t),
    ) as HTMLElement | undefined
    if (!box) return null
    const r = box.getBoundingClientRect()
    if (r.width === 0) return null
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, text)
}

/** text を含む行の状態の箱を、マウスで押す（mousedown で循環する） */
async function clickBox(text: string): Promise<void> {
  await browser.waitUntil(async () => (await boxPoint(text)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `状態の箱が見つからない: ${text}` })
  const p = await boxPoint(text)
  if (p === null) throw new Error(`状態の箱が見つからない: ${text}`)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** ファイルの内容に line が入るまで待つ */
async function waitFileHas(path: string, line: string, msg: string): Promise<void> {
  await browser.waitUntil(async () => ((await readVaultFile(path)) ?? '').includes(line), {
    timeout: 5000,
    interval: 100,
    timeoutMsg: `${msg}（期待: ${line}）`,
  })
}

/** 差し込みの枠の中の文字（見えているもの）。読み込みが要る枠は、読み込む */
async function frameText(): Promise<string> {
  return browser.execute(() => {
    const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    const load = root.querySelector('[data-testid="mw-include-load"]') as HTMLElement | null
    if (load) load.click()
    return (root.querySelector('[data-testid="mw-include-body"]')?.textContent ?? '').trim()
  })
}

/** 枠の中の、text を含む行の、text の最初の文字の中央をクリックして、中のエディタにカーソルを置く（include-mode.e2e.ts と同じ） */
async function clickInFrame(text: string): Promise<void> {
  const p = await browser.execute((t: string) => {
    const body = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"]') as HTMLElement
    const line = Array.from(body.querySelectorAll('.cm-line')).find((l) => (l.textContent ?? '').includes(t)) as HTMLElement
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const at = (n.textContent ?? '').indexOf(t[0])
      if (at < 0) continue
      const range = document.createRange()
      range.setStart(n, at)
      range.setEnd(n, at + 1)
      const r = range.getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
    }
    throw new Error(`行の中に文字が見つからない: ${t}`)
  }, text)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** 中のタスクの行の末尾へカーソルを置く（Alt+Q の前） */
async function cursorAtInnerTask(): Promise<void> {
  await clickInFrame('循環の差し込み')
  await browser.keys(['End'])
}

describe('チェックの循環・Alt+Q・@DONE の設定（Obsidian の実機）', () => {
  let addDoneWas = false

  before(async () => {
    await installShadowQuery()
    addDoneWas = await getAddDone()
    await setAddDone(false)
    await writeVaultFile(LIVE, LIVE_TEXT)
    await openFile(LIVE)
  })

  after(async () => {
    await setAddDone(addDoneWas)
    if ((await viewState()).source) {
      await browser.keys(CTRL_Q)
      await browser.waitUntil(async () => (await viewState()).source === false, { timeout: 3000, interval: 100 })
    }
    await deleteVaultFile(LIVE)
    await deleteVaultFile(SOURCE)
    await deleteVaultFile(MEMO)
  })

  it('AC1: 既定 OFF で、箱を 3 回クリックすると [>] → [x] → [ ]。@DONE の行は出ない', async () => {
    expect(await getAddDone()).toBe(false)
    await clickBox('循環の試験')
    await waitFileHas(LIVE, '- [>] 循環の試験', '1 回目のクリックで作業中にならない')
    await clickBox('循環の試験')
    await waitFileHas(LIVE, '- [x] 循環の試験', '2 回目のクリックで完了にならない')
    await clickBox('循環の試験')
    await waitFileHas(LIVE, '- [ ] 循環の試験', '3 回目のクリックでまだに戻らない')
    expect(await readVaultFile(LIVE)).not.toContain('@DONE')
  })

  it('AC2: 設定を ON にして箱を 3 回クリックすると、2 回目に @DONE が入り、3 回目で消える', async () => {
    await setAddDone(true)
    try {
      expect(await getAddDone()).toBe(true)
      await clickBox('循環の試験')
      await waitFileHas(LIVE, '- [>] 循環の試験', 'ON の 1 回目で作業中にならない')
      expect(await readVaultFile(LIVE)).not.toContain('@DONE')
      await clickBox('循環の試験')
      await waitFileHas(LIVE, '- [x] 循環の試験', 'ON の 2 回目で完了にならない')
      await waitFileHas(LIVE, `@DONE: ${TODAY}`, 'ON の 2 回目で @DONE が入らない')
      await clickBox('循環の試験')
      await waitFileHas(LIVE, '- [ ] 循環の試験', 'ON の 3 回目でまだに戻らない')
      await browser.waitUntil(async () => !((await readVaultFile(LIVE)) ?? '').includes('@DONE'), {
        timeout: 5000,
        interval: 100,
        timeoutMsg: 'ON の 3 回目で @DONE が消えない',
      })
    } finally {
      await setAddDone(false)
    }
  })

  it('AC3: カーソルをタスクの行に置いて Alt+Q を 3 回で [>] → [x] → [ ]。ソースモードでも同じ', async () => {
    expect(await getAddDone()).toBe(false)
    // ライブプレビュー
    await cursorInLine('循環の試験')
    await browser.keys(ALT_Q)
    await waitFileHas(LIVE, '- [>] 循環の試験', 'Alt+Q の 1 回目で作業中にならない（ライブプレビュー）')
    await browser.keys(ALT_Q)
    await waitFileHas(LIVE, '- [x] 循環の試験', 'Alt+Q の 2 回目で完了にならない（ライブプレビュー）')
    await browser.keys(ALT_Q)
    await waitFileHas(LIVE, '- [ ] 循環の試験', 'Alt+Q の 3 回目でまだに戻らない（ライブプレビュー）')
    expect(await readVaultFile(LIVE)).not.toContain('@DONE')

    // ソースモード
    await browser.keys(CTRL_Q)
    await browser.waitUntil(async () => (await viewState()).source === true, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Q でソースモードにならない' })
    await cursorInLine('循環の試験')
    await browser.keys(ALT_Q)
    await waitFileHas(LIVE, '- [>] 循環の試験', 'Alt+Q の 1 回目で作業中にならない（ソースモード）')
    await browser.keys(ALT_Q)
    await waitFileHas(LIVE, '- [x] 循環の試験', 'Alt+Q の 2 回目で完了にならない（ソースモード）')
    await browser.keys(ALT_Q)
    await waitFileHas(LIVE, '- [ ] 循環の試験', 'Alt+Q の 3 回目でまだに戻らない（ソースモード）')

    await browser.keys(CTRL_Q)
    await browser.waitUntil(async () => (await viewState()).source === false, { timeout: 3000, interval: 100, timeoutMsg: 'Ctrl+Q でライブプレビューに戻らない' })
  })

  it('AC4: 差し込みの中のタスクで Alt+Q を押すと、中のタスクが切り替わり、元のファイルに入る', async () => {
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    // 差し込み元が索引に入ってから、差し込み先を開く（include-mode.e2e.ts と同じ順。先に開くと、枠が「ファイルが見つかりません」で作られることがある）
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('循環の差し込み'), SOURCE),
      { timeout: 5000, interval: 100 },
    )
    await openFile(MEMO)
    // include-mode.e2e.ts と同じ手順：エディタの値が読めるまで待ち、外のエディタにカーソルを置いてフォーカスする
    await browser.waitUntil(
      async () =>
        browser.execute((p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue), MEMO),
      { timeout: 5000, interval: 100 },
    )
    await browser.execute(() => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setCursor({ line: 0, ch: 0 })
      e.focus()
      return null
    })
    try {
      await browser.waitUntil(async () => (await frameText()).includes('循環の差し込み'), { timeout: 8000, interval: 200 })
    } catch (e) {
      // 診断（原因を調べるため。判定は変えていない）：枠の DOM の印・解決の結果・見出しの名前
      const diag = await browser.execute((m: string, src: string) => {
        const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
        const ids = Array.from(root?.querySelectorAll('[data-testid^="mw-include"]') ?? []).map((e) => e.getAttribute('data-testid'))
        const err = root?.querySelector('[data-testid="mw-include-error"]')?.textContent ?? null
        const idx = (window as any).app.plugins.plugins['mywork'].index.index
        const res = idx.findFile('循環元', m)
        const titles = (idx.doc(src)?.headings ?? []).map((h: any) => h.title)
        return { ids, err, res, titles, active: (window as any).app.workspace.getActiveFile()?.path ?? null }
      }, MEMO, SOURCE)
      throw new Error(`差し込みの枠に中身が出ない: ${JSON.stringify(diag)} / ${(e as Error).message}`)
    }

    await cursorAtInnerTask()
    await browser.keys(ALT_Q)
    await waitFileHas(SOURCE, '- [>] 循環の差し込み', '中の Alt+Q の 1 回目で元のファイルが作業中にならない')
    await cursorAtInnerTask()
    await browser.keys(ALT_Q)
    await waitFileHas(SOURCE, '- [x] 循環の差し込み', '中の Alt+Q の 2 回目で元のファイルが完了にならない')
    await cursorAtInnerTask()
    await browser.keys(ALT_Q)
    await waitFileHas(SOURCE, '- [ ] 循環の差し込み', '中の Alt+Q の 3 回目で元のファイルがまだに戻らない')
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
  })

  it('AC5: 待ち（[!]）の箱をクリックすると [>]。タスクでない行で Alt+Q を押しても文字は変わらない', async () => {
    await openFile(LIVE)
    await clickBox('待ちの試験')
    await waitFileHas(LIVE, '- [>] 待ちの試験', '待ち（[!]）の箱のクリックで作業中にならない')

    await cursorInLine('ふつうの行')
    const before = (await readVaultFile(LIVE)) ?? ''
    await browser.keys(ALT_Q)
    expect(await readVaultFile(LIVE)).toBe(before)
  })
})
