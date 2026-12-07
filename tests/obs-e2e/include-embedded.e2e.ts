import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery } from './helpers/shadow-query'

// 差し込みの中が、Obsidian の埋め込みエディタ（外と同じ編集機能）で出ることを実機で確かめる（M94・TASK-144。ext の createEmbeddedEditor）。
// 入口は利用者の操作（枠の中の行を本物のマウスで押す・キー入力・ソースモードの切り替え・ファイルを閉じる）。試験の md は spec だけの名前で、after で消す。
// 中の編集欄は Shadow DOM でなく普通の DOM に出る（.mw-nested-embedded）。元のファイルは、範囲の行だけが書き換わる（保存は markdownEditor の syncWithSource だけ）。

const SOURCE = '案件/埋込元.md'
const MEMO = '会議/埋込試験.md'
const SOURCE_TEXT = '# 元の案件\n## タスク\n- [ ] 元のタスク\n- [ ] 兄弟\n# 後ろの案件\n- 範囲の外\n'
const TAIL = '# 後ろの案件\n- 範囲の外\n'
const MEMO_TEXT = '# 埋込試験\n\n前の行\n```include\n[[埋込元#元の案件#タスク]]\n```\n後の行\n'
const ACTIVE = '.workspace-leaf.mod-active'

type Point = { x: number; y: number }

async function waitFor(fn: () => Promise<boolean>, msg: string, timeout = 8000): Promise<void> {
  await browser.waitUntil(fn, { timeout, interval: 150, timeoutMsg: msg })
}

async function openMemo(): Promise<void> {
  // helpers の openFile は getActiveFile() を待つが、埋め込みエディタがあると activeEditor（と getActiveFile）が中の元のファイルになる（実機で確かめた）。葉の持ち主で待つ
  await browser.execute((p: string) => {
    const app = (window as any).app
    void app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(p))
    return null
  }, MEMO)
  await waitFor(
    async () => browser.execute((p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue), MEMO),
    'メモが開かない',
  )
}

async function closeMemo(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.workspace.detachLeavesOfType('markdown')
    return null
  })
}

/** 中の編集欄（埋め込み）の数 */
async function embeddedCount(): Promise<number> {
  return browser.execute((a: string) => document.querySelectorAll(`${a} .mw-nested-embedded`).length, ACTIVE)
}

async function nestedCount(): Promise<number> {
  return browser.execute((a: string) => document.querySelectorAll(`${a} .mw-nested`).length, ACTIVE)
}

/** 中の編集欄の、文字（行をつなぐ） */
async function nestedText(): Promise<string> {
  return browser.execute((a: string) => {
    const root = document.querySelector(`${a} .mw-nested-embedded, ${a} .mw-nested`) as HTMLElement | null
    return Array.from(root?.querySelectorAll('.cm-line') ?? []).map((l) => l.textContent ?? '').join('\n')
  }, ACTIVE)
}

/** 中の、text を含む行の右端の少し内側（画面の座標） */
async function lineEnd(text: string): Promise<Point> {
  const p = await browser.execute((a: string, t: string) => {
    const el = Array.from(document.querySelectorAll(`${a} .mw-nested-embedded .cm-line, ${a} .mw-nested .cm-line`)).find((l) => (l.textContent ?? '').includes(t)) as HTMLElement | undefined
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + 60), y: Math.round(r.top + r.height / 2) }
  }, ACTIVE, text)
  if (!p) throw new Error(`中に「${text}」の行がない（今: ${await nestedText()}）`)
  return p
}

async function clickLineEnd(text: string): Promise<void> {
  const p = await lineEnd(text)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move(p).down().up().perform()
  await browser.keys(['End'])
}

async function setSource(source: boolean): Promise<void> {
  await browser.execute(async (s: boolean, p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    await leaf.setViewState({ type: 'markdown', state: { ...leaf.view.getState(), mode: 'source', source: s } })
    return null
  }, source, MEMO)
  await waitFor(
    async () => browser.execute((s: boolean, p: string) => (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)?.view.getState().source === s, source, MEMO),
    'ソースモードの切り替えが終わらない',
  )
}

/** 中の編集欄が、ライブプレビューの状態（is-live-preview が付いている）か。付く場所は 中の編集欄の中か外側 */
async function nestedLive(): Promise<boolean> {
  return browser.execute((a: string) => {
    const root = document.querySelector(`${a} .mw-nested-embedded`) as HTMLElement | null
    if (!root) return false
    return root.matches('.is-live-preview') || !!root.querySelector('.is-live-preview') || !!root.closest('.is-live-preview')
  }, ACTIVE)
}

describe('差し込みの中が Obsidian の埋め込みエディタになる（M94・TASK-144）', function () {
  this.timeout(180_000)

  before(async () => {
    await installShadowQuery()
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    await waitFor(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('範囲の外'), SOURCE),
      '元の md が索引に入らない',
    )
    await openMemo()
    await waitFor(async () => (await nestedCount()) >= 1, '差し込みの中の編集欄が出ない')
  })

  after(async () => {
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('markdown')
      return null
    })
    await deleteVaultFile(MEMO).catch(() => undefined)
    await deleteVaultFile(SOURCE).catch(() => undefined)
  })

  it('AC1：[操作] 差し込みのあるメモを開く [結果] 中が埋め込みエディタ（mw-nested-embedded）で、行に外と同じ HyperMD- の行クラスが付く', async () => {
    expect(await embeddedCount()).toBeGreaterThanOrEqual(1)
    const classes = await browser.execute((a: string) => {
      const lines = Array.from(document.querySelectorAll(`${a} .mw-nested-embedded .cm-line`)) as HTMLElement[]
      return lines.map((l) => l.className)
    }, ACTIVE)
    expect(classes.length).toBeGreaterThan(0)
    expect(classes.some((c) => c.includes('HyperMD-'))).toBe(true)
    // 外の行にも同じクラスがある（外と同じ見た目の元）
    const outer = await browser.execute((a: string) => {
      const lines = Array.from(document.querySelectorAll(`${a} .cm-line`)).filter((l) => !l.closest('.mw-nested-embedded')) as HTMLElement[]
      return lines.some((l) => l.className.includes('HyperMD-'))
    }, ACTIVE)
    expect(outer).toBe(true)
  })

  it('AC2：[操作] 中の「元のタスク」の行の終わりに **bold** を打つ [結果] 太字が描かれ、元のファイルは範囲の行だけが書き換わる（範囲の外・外のメモは変わらない）', async () => {
    await clickLineEnd('元のタスク')
    await browser.keys([' ', '*', '*', 'b', 'o', 'l', 'd', '*', '*'])
    await waitFor(
      async () => (await nestedText()).includes('bold'),
      `中に打った文字が入らない（中の文字: ${JSON.stringify(await nestedText())}・フォーカス: ${await browser.execute(() => `${document.activeElement?.tagName}.${document.activeElement?.className}`)}・外の行: ${await browser.execute((a: string) => Array.from(document.querySelectorAll(`${a} .cm-line`)).map((l) => l.textContent).join('|'), ACTIVE)}）`,
    )
    const strong = await browser.execute((a: string) => document.querySelectorAll(`${a} .mw-nested-embedded .cm-strong`).length, ACTIVE)
    expect(strong).toBeGreaterThan(0)
    await waitFor(
      async () => ((await readVaultFile(SOURCE)) ?? '').includes('**bold**'),
      `元のファイルに書き戻らない（保存は syncWithSource。元: ${JSON.stringify(await readVaultFile(SOURCE))}・中: ${JSON.stringify(await nestedText())}）`,
    )
    const src = (await readVaultFile(SOURCE)) as string
    expect(src.startsWith('# 元の案件\n## タスク\n- [ ] 元のタスク **bold**\n')).toBe(true)
    expect(src.endsWith(TAIL)).toBe(true) // 範囲の外は不変
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT) // 外のメモは書き換わらない
  })

  it('AC3：[操作] 中で Ctrl+Z を押す [結果] 打った文字が戻る（Obsidian の履歴）', async () => {
    await browser.keys(['Control', 'z'])
    // Obsidian の履歴は、続けて打った文字をひとまとめにして戻すので、全部が消えるとは限らない。打った **bold** が完全な形では残らないことを見る
    await waitFor(async () => !((await readVaultFile(SOURCE)) ?? '').includes('**bold**'), 'Ctrl+Z で戻らない（元のファイルに **bold** が残る）')
    expect(((await readVaultFile(SOURCE)) as string).endsWith(TAIL)).toBe(true)
  })

  it('AC5：[操作] 中に文字を打った直後に、外のメモで差し込みの指定を書き換えて中の編集欄を作り直す [結果] 入れかけの変更が元のファイルに書かれる（破棄時の書き出し）', async () => {
    // ファイル（葉）を閉じる場合は、埋め込みでも自前でも書き出されない（実機で確かめた。外のエディタごと消えて、範囲を引き直せない。markdownEditor 側の既知の挙動として記録）。
    // 外のエディタが生きている間の破棄（指定の書き換えで、古い編集欄が壊される）で確かめる
    await clickLineEnd('兄弟')
    await browser.keys(['z', 'z', 'q'])
    await browser.execute((p: string) => {
      const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
      const editor = leaf.view.editor
      const line = (editor.getValue().split('\n') as string[]).findIndex((l) => l.startsWith('[[埋込元#'))
      editor.replaceRange('[[埋込元#元の案件]]', { line, ch: 0 }, { line, ch: (editor.getLine(line) as string).length })
      return null
    }, MEMO)
    await waitFor(
      async () => ((await readVaultFile(SOURCE)) ?? '').includes('兄弟zzq'),
      `破棄のとき、入れかけの変更が書き出されない（元: ${JSON.stringify(await readVaultFile(SOURCE))}）`,
    )
    expect(((await readVaultFile(SOURCE)) as string).endsWith(TAIL)).toBe(true)
    // 次の場面のために、メモを元の文字に戻して開き直す
    await closeMemo()
    await writeVaultFile(MEMO, MEMO_TEXT)
  })

  it('AC6：[操作] 埋め込みの作り手が使えない状態（embedRegistry の md を外す）でメモを開く [結果] 自前の中のエディタ（mw-nested・mw-nested-embedded なし）になり、編集できる', async () => {
    await browser.execute(() => {
      const reg = (window as any).app.embedRegistry.embedByExtension
      ;(window as any).__mdEmbedBackup = reg.md
      reg.md = undefined
      return null
    })
    try {
      await openMemo()
      await waitFor(async () => (await nestedCount()) >= 1, '自前の中のエディタが出ない')
      expect(await embeddedCount()).toBe(0)
      await clickLineEnd('兄弟')
      await browser.keys(['y'])
      await waitFor(async () => /- \[ \] 兄弟.*y\n/.test((await readVaultFile(SOURCE)) ?? ''), '自前の中のエディタで編集が元に書き戻らない')
    } finally {
      await browser.execute(() => {
        ;(window as any).app.embedRegistry.embedByExtension.md = (window as any).__mdEmbedBackup
        return null
      })
    }
  })

  it('AC4：[操作] 外をソースモードにして、ライブプレビューへ戻す [結果] 中も追従する（is-live-preview が外れて付く）。そのあとも中の編集が元に書き戻る。外のメモは書き換わらない', async () => {
    // ほかの場面の影響を受けないよう、メモを開き直す（埋め込みの作り手は AC6 が戻してある）
    await closeMemo()
    await openMemo()
    await waitFor(async () => (await embeddedCount()) >= 1, '埋め込みの編集欄が出ない')
    expect(await nestedLive()).toBe(true)
    await setSource(true)
    await waitFor(async () => !(await nestedLive()), '外のソースモードに中が追従しない（is-live-preview が外れない）')
    await setSource(false)
    await waitFor(async () => nestedLive(), 'ライブプレビューへ戻らない')
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
    // ソースモードを往復したあとも、保存が動く（中の編集欄の設定が、切り替えで失われない）
    await clickLineEnd('兄弟')
    await browser.keys(['w'])
    await waitFor(
      async () => /- \[ \] 兄弟.*w\n/.test((await readVaultFile(SOURCE)) ?? ''),
      `ソースモードの往復のあと、中の編集が元に書き戻らない（元: ${JSON.stringify(await readVaultFile(SOURCE))}）`,
    )
  })
})
