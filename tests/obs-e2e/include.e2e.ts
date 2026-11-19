import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

before(async () => {
  await installShadowQuery()
})

const SOURCE = '案件/差し込み元.md'
const MEMO = '会議/差し込み試験.md'

const SOURCE_TEXT = '# 元の案件\n## タスク\n- [ ] 元のタスク\n'
const MEMO_TEXT = '# 11/12 差し込み試験 ##会議\n- @実施日時: 2026-11-12T10:00/11:00\n\n```include\n[[差し込み元#元の案件#タスク]]\n```\n\n## メモ\n'

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

async function open(path: string): Promise<void> {
  await openFile(path)
  await browser.waitUntil(
    async () =>
      browser.execute(
        (p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue),
        path,
      ),
    { timeout: 5000, interval: 100 },
  )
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

async function waitFrame(includes: string): Promise<void> {
  await browser.waitUntil(async () => (await frameText()).includes(includes), { timeout: 8000, interval: 200, timeoutMsg: `差し込みの枠に「${includes}」が出ない（出ている文字: ${await frameText()}）` })
}

/**
 * 枠の中の、text を含む行の、text の最初の文字の中央をクリックして、中のエディタにカーソルを置く（呼ぶ側で End を押して行の終わりへ）。
 * 行の右端は使わない。カーソルのタスクの行の右端に、通知のボタンが重なって出るため（markdownEditor の TASK-43。押すとリマインドを追加する。TASK-68）。
 */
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

describe('差し込みの読み書きと追従', () => {
  before(async () => {
    await waitIndex()
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('元のタスク'), SOURCE),
      { timeout: 5000, interval: 100 },
    )
    await open(MEMO)
    // カーソルを枠の外（先頭）に置いて、枠で出す
    await browser.execute(() => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setCursor({ line: 0, ch: 0 })
      return null
    })
    await waitFrame('元のタスク')
  })

  it('枠の中に、元の棚の範囲（タスク）が出る', async () => {
    expect(await frameText()).toContain('元のタスク')
  })

  it('枠の中のタスクの題を変えると、0.5 秒ほど後に元のファイルが変わる', async () => {
    await clickInFrame('元のタスク')
    await browser.keys(['End'])
    await browser.keys(['X'])
    await browser.waitUntil(async () => ((await readVaultFile(SOURCE)) ?? '').includes('元のタスクX'), { timeout: 5000, interval: 100, timeoutMsg: '元のファイルが変わらない' })
    expect(await readVaultFile(SOURCE)).toBe('# 元の案件\n## タスク\n- [ ] 元のタスクX\n')
  })

  it('枠の中のタスクの行で Alt+S を押すと状態が次へ変わり、元のファイルに書かれる', async () => {
    await clickInFrame('元のタスクX')
    // 行の終わりへ（行のどこかにカーソルを置く）
    await browser.keys(['End'])
    await browser.keys(['Alt', 's'])
    await browser.waitUntil(async () => !((await readVaultFile(SOURCE)) ?? '').includes('- [ ] 元のタスクX'), { timeout: 5000, interval: 100, timeoutMsg: '状態が変わらない' })
    expect(await readVaultFile(SOURCE)).toContain('- [>] 元のタスクX')
    // Alt+Shift+S で戻る
    await clickInFrame('元のタスクX')
    await browser.keys(['Alt', 'Shift', 's'])
    await browser.waitUntil(async () => ((await readVaultFile(SOURCE)) ?? '').includes('- [ ] 元のタスクX'), { timeout: 5000, interval: 100, timeoutMsg: '状態が戻らない' })
  })

  it('枠の中のタスクの行で Alt+P を押すとプロパティパネルが開く', async () => {
    await clickInFrame('元のタスクX')
    await browser.keys(['Alt', 'p'])
    // パネルは markdownEditor の M12（TASK-27）から .mw-overlay の Shadow DOM の中に描かれる。mwqa で中まで探す
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('.mw-panel').length > 0), { timeout: 4000, interval: 100, timeoutMsg: 'パネルが開かない' })
    // パネルは、外のタブへ移ると閉じる（次の確かめのため、会議メモのタブの外のクリックで閉じておく）
    await browser.execute(() => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      return null
    })
  })

  it('元の棚を別のタブで書き換えると、会議メモの枠の中が読み直される', async () => {
    // 元の棚を横のタブで開き、題を書き換える（エディタの自動保存で、ファイルが変わる）
    await browser.execute(async (p: string) => {
      const app = (window as any).app
      const leaf = app.workspace.getLeaf('split', 'vertical')
      await leaf.openFile(app.vault.getAbstractFileByPath(p))
      return null
    }, SOURCE)
    await browser.waitUntil(async () => (await activePath()) === SOURCE, { timeout: 4000, interval: 100 })
    await browser.execute(() => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setValue(e.getValue().replace('元のタスクX', '書き換えたタスク'))
      return null
    })
    // 会議メモのタブを前に出して、枠を確かめる
    await browser.waitUntil(async () => ((await readVaultFile(SOURCE)) ?? '').includes('書き換えたタスク'), { timeout: 8000, interval: 200, timeoutMsg: '自動保存されない' })
    await open(MEMO)
    await waitFrame('書き換えたタスク')
    expect(await frameText()).not.toContain('元のタスクX')
  })

  it('元の棚の名前を変えると、会議メモの include の囲みの中が新しい名前になり、枠が出続ける', async () => {
    await browser.execute(async (p: string) => {
      const app = (window as any).app
      await app.fileManager.renameFile(app.vault.getAbstractFileByPath(p), '案件/差し込み元B.md')
      return null
    }, SOURCE)
    await browser.waitUntil(
      async () => ((await readVaultFile(MEMO)) ?? '').includes('[[差し込み元B#元の案件#タスク]]'),
      { timeout: 8000, interval: 200, timeoutMsg: 'include の囲みが新しい名前にならない' },
    )
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT.replace('[[差し込み元#', '[[差し込み元B#'))
    await open(MEMO)
    await browser.execute(() => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setCursor({ line: 0, ch: 0 })
      return null
    })
    await waitFrame('書き換えたタスク')
  })
})

async function activePath(): Promise<string> {
  return browser.execute(() => (window as any).app.workspace.getActiveFile()?.path as string)
}
