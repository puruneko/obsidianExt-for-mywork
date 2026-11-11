import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile } from './helpers/obsidian-helpers'

const TARGET = '古い書き方.md'
const BEFORE = '# 旧案件 #close\n- [ ] 古い書き方のタスク\n  - @due: 2026/11/6\n  - @schedule: 2026.11.10\n- [ ] 11/6まで!! 見積を送る\n'
const AFTER = '# 旧案件 ##終了\n- [ ] 古い書き方のタスク\n  - @期限: 2026-11-06\n  - @実施日時: 2026-11-10\n- [ ] 11/6まで!! 見積を送る\n'

async function runCommand(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.commands.executeCommandById('mywork:normalize-style')
    return null
  })
}

/** 画面が出るのを待つ */
async function waitModal(): Promise<void> {
  await browser.waitUntil(async () => browser.execute(() => !!document.querySelector('.mw-normalize')), { timeout: 3000, interval: 100 })
}

async function modalOpen(): Promise<boolean> {
  return browser.execute(() => !!document.querySelector('.mw-normalize'))
}

async function clickTestId(id: string, index = 0): Promise<void> {
  await browser.execute(
    (i: string, n: number) => {
      ;(document.querySelectorAll(`[data-testid="${i}"]`)[n] as HTMLElement).click()
      return null
    },
    id,
    index,
  )
}

async function noticeShown(text: string): Promise<boolean> {
  return browser.execute(
    (t: string) => Array.from(document.querySelectorAll('.notice')).some((n) => (n.textContent ?? '').includes(t)),
    text,
  )
}

/** Vault の全部の md の文字（パス → 文字） */
async function snapshot(): Promise<Record<string, string>> {
  return browser.execute(async () => {
    const app = (window as any).app
    const out: Record<string, string> = {}
    for (const f of app.vault.getMarkdownFiles()) out[f.path] = await app.vault.read(f)
    return out
  })
}

describe('書き方をそろえる', () => {
  before(async () => {
    // 索引に入るのを待つ
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().includes('古い書き方.md')),
      { timeout: 5000, interval: 100 },
    )
  })

  it('動かすと、古い書き方のあるファイルの一覧（件数）が出て、選ぶと右に前と後が出る', async () => {
    await runCommand()
    await waitModal()
    const rows = await browser.execute(() =>
      Array.from(document.querySelectorAll('[data-testid="mw-normalize-file"]')).map((r) => ({
        path: r.getAttribute('data-path'),
        text: (r.textContent ?? '').trim(),
      })),
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].path).toBe(TARGET)
    expect(rows[0].text).toContain('3 件')

    await clickTestId('mw-normalize-file', 0)
    const pairs = await browser.execute(() => {
      const bs = Array.from(document.querySelectorAll('[data-testid="mw-normalize-before"]')).map((e) => e.textContent)
      const as = Array.from(document.querySelectorAll('[data-testid="mw-normalize-after"]')).map((e) => e.textContent)
      return bs.map((b, i) => [b, as[i]])
    })
    expect(pairs).toEqual([
      ['# 旧案件 #close', '# 旧案件 ##終了'],
      ['  - @due: 2026/11/6', '  - @期限: 2026-11-06'],
      ['  - @schedule: 2026.11.10', '  - @実施日時: 2026-11-10'],
    ])
  })

  it('何も選ばずに閉じると、何も変わらない（「書き換える」も押せない）', async () => {
    const before = await snapshot()
    const disabled = await browser.execute(() => (document.querySelector('[data-testid="mw-normalize-apply"]') as HTMLButtonElement).disabled)
    expect(disabled).toBe(true)
    await clickTestId('mw-normalize-close')
    await browser.waitUntil(async () => !(await modalOpen()), { timeout: 3000, interval: 100 })
    expect(await snapshot()).toEqual(before)
  })

  it('チェックを付けて書き換えると、そのファイルだけ変わり、開いていれば 1 回の取り消しで戻る', async () => {
    await openFile(TARGET)
    const before = await snapshot()
    expect(before[TARGET]).toBe(BEFORE)

    await runCommand()
    await waitModal()
    await browser.execute(() => {
      const box = document.querySelector('[data-testid="mw-normalize-file"] input[type="checkbox"]') as HTMLInputElement
      box.click()
      return null
    })
    await clickTestId('mw-normalize-apply')
    await browser.waitUntil(async () => !(await modalOpen()), { timeout: 3000, interval: 100 })
    expect(await noticeShown('1 個のファイルを書き換えました')).toBe(true)

    // 開いているエディタの文字が変わっている
    const edited = await browser.execute(() => (window as any).app.workspace.activeEditor.editor.getValue() as string)
    expect(edited).toBe(AFTER)

    // 保存されたあと、ほかの md は 1 字も変わっていない
    await browser.waitUntil(async () => (await readVaultFile(TARGET)) === AFTER, { timeout: 5000, interval: 200 })
    const after = await snapshot()
    for (const path of Object.keys(before)) {
      if (path !== TARGET) expect(after[path]).toBe(before[path])
    }

    // 取り消し 1 回で元に戻る
    await browser.execute(() => {
      ;(window as any).app.workspace.activeEditor.editor.undo()
      return null
    })
    const undone = await browser.execute(() => (window as any).app.workspace.activeEditor.editor.getValue() as string)
    expect(undone).toBe(BEFORE)
  })

  it('直す候補がないときは、画面を開かず「直すところはありません」だけ出る', async () => {
    // 前のテストで、取り消しのあとのファイルを書き換え直す（直したあとの文字にして、候補をなくす）
    await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      editor.setValue('# 旧案件 ##終了\n')
      return null
    })
    await browser.waitUntil(async () => (await readVaultFile(TARGET)) === '# 旧案件 ##終了\n', { timeout: 5000, interval: 200 })
    // 索引に反映されるのを待つ
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.doc('古い書き方.md').text === '# 旧案件 ##終了\n'),
      { timeout: 3000, interval: 100 },
    )
    await runCommand()
    await browser.waitUntil(async () => noticeShown('直すところはありません'), { timeout: 3000, interval: 100 })
    expect(await modalOpen()).toBe(false)
  })
})
