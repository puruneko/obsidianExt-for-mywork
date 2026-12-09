import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ファイル名の案件（H1 のないファイル）・案件のプロパティ・会議の挿入を、Obsidian の実機で確かめる（M99・TASK-157。parser M97・editor M98 の dist を使う）。
// 入口は利用者の操作（本物の Control+Space・一覧の項目を本物のマウスで選ぶ・ダッシュボード・ガント）。試験の md は spec だけの名前で、after で消す。

const NEW = '案件/zz試験-新基幹.md'
const NEW_TEXT = '- @ゴール: 年内に切り替える\n- @期限: 2026-12-31\n- [ ] 画面を決める\n## 設計\n- [ ] 構成を描く\n'
const MIX = '案件/zz試験-社内.md'
const MIX_TEXT = '- @ゴール: 全体\n- [ ] 月次を回す\n# zz試験の別件\n- @ゴール: 別\n- [ ] 作業する\n'
const EMPTY = '案件/zz試験-空.md'
// 0 行目は文（text）の行。タスクの行（- [ ]）には「案件のプロパティ」は出ない（editor の defs。lines が heading・blank・text・meta）
const EMPTY_TEXT = 'メモ\n- [ ] 先に書くタスク\n'
const H1 = '案件/zz試験案件.md'
const H1_TEXT = '# zz試験案件\n- [ ] a\n'
const MEET = '案件/zz試験-会議.md'
const MEET_TEXT = '- [ ] 設計\n  - [ ] 子\n- [ ] 実装\n'
const SRC = '案件/zz試験-埋込元.md'
const SRC_TEXT = '# 元の案件\n## タスク\n- [ ] 元のタスク\n普通の文\n# 後ろ\n- 範囲の外\n'
const MEMO = '会議/zz試験-埋込.md'
const MEMO_TEXT = '# 測定\n\n前の行\n```include\n[[zz試験-埋込元#元の案件#タスク]]\n```\n後の行\n'
const ALL = [NEW, MIX, EMPTY, H1, MEET, SRC, MEMO]

type Point = { x: number; y: number }

async function waitFor(fn: () => Promise<boolean>, msg: string, timeout = 8000): Promise<void> {
  await browser.waitUntil(fn, { timeout, interval: 150, timeoutMsg: msg })
}

async function waitIndexed(path: string, includes: string): Promise<void> {
  await waitFor(
    async () => browser.execute((p: string, t: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes(t), path, includes),
    `${path} が索引に入らない`,
  )
}

/** md を開く（葉の持ち主で待つ。埋め込みのあるメモでは getActiveFile() を待てない） */
async function open(path: string): Promise<void> {
  await browser.execute((p: string) => {
    const app = (window as any).app
    void app.workspace.getLeaf(false).openFile(app.vault.getAbstractFileByPath(p))
    return null
  }, path)
  await waitFor(
    async () => browser.execute((p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue), path),
    `${path} が開かない`,
  )
}

async function editorText(path: string): Promise<string> {
  return browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    return leaf ? (leaf.view.editor.getValue() as string) : ''
  }, path)
}

async function cursorTo(path: string, line: number): Promise<void> {
  await browser.execute((p: string, l: number) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((x: any) => x.view.file?.path === p)
    ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
    leaf.view.editor.setCursor({ line: l, ch: (leaf.view.editor.getLine(l) as string).length })
    leaf.view.editor.focus()
    return null
  }, path, line)
}

async function suggestLabels(): Promise<string[]> {
  return browser.execute(() => ((window as unknown as MwWin).mwqa('[data-testid="mw-suggest-item"]')).map((e) => (e.querySelector('[data-testid="mw-suggest-label"]')?.textContent ?? e.textContent ?? '').trim()))
}

async function closeSuggest(): Promise<void> {
  if ((await suggestLabels()).length > 0) {
    await browser.keys(['Escape'])
    await browser.pause(200)
  }
}

/** 本物の Control+Space で候補を出し、項目（label を含む）を本物のマウスで選ぶ */
async function chooseSuggest(label: string): Promise<void> {
  await closeSuggest()
  await browser.keys(['Control', ' '])
  await waitFor(async () => (await suggestLabels()).length > 0, `Ctrl+Space で候補が出ない（今: ${JSON.stringify(await suggestLabels())}）`)
  const labels = await suggestLabels()
  if (!labels.some((l) => l.includes(label))) throw new Error(`候補に「${label}」がない（今: ${JSON.stringify(labels)}）`)
  const p = await browser.execute((t: string) => {
    const el = (window as unknown as MwWin).mwqa('[data-testid="mw-suggest-item"]').find((e) => (e.textContent ?? '').includes(t)) as HTMLElement
    // 一覧は窓に合わせた高さの中でスクロールする（候補が窓の下に出ると、下の項目は一覧の中でスクロールしないと押せない）。先に項目を見える所へ出す
    el.scrollIntoView({ block: 'nearest' })
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, label)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move(p as Point).down().up().perform()
}

/** 本物の Control+Space で候補を出し、↓ で label の項目まで進めて Enter（座標が画面の外になる場合の選び方） */
async function chooseSuggestByKeys(label: string): Promise<void> {
  await closeSuggest()
  await browser.keys(['Control', ' '])
  await waitFor(async () => (await suggestLabels()).length > 0, `Ctrl+Space で候補が出ない（今: ${JSON.stringify(await suggestLabels())}）`)
  const labels = await suggestLabels()
  const at = labels.findIndex((l) => l.includes(label))
  if (at < 0) throw new Error(`候補に「${label}」がない（今: ${JSON.stringify(labels)}）`)
  const selected = await browser.execute(() =>
    ((window as unknown as MwWin).mwqa('[data-testid="mw-suggest-item"]')).findIndex((e) => e.getAttribute('aria-selected') === 'true'),
  )
  for (let i = 0; i < at - Math.max(selected, 0); i += 1) await browser.keys(['ArrowDown'])
  await browser.keys(['Enter'])
}

async function mdCount(): Promise<number> {
  return browser.execute(() => (window as any).app.vault.getMarkdownFiles().length as number)
}

describe('ファイル名の案件・案件のプロパティ・会議の挿入（M99・TASK-157）', function () {
  this.timeout(240_000)

  before(async () => {
    await installShadowQuery()
    await writeVaultFile(NEW, NEW_TEXT)
    await writeVaultFile(MIX, MIX_TEXT)
    await waitIndexed(NEW, '構成を描く')
    await waitIndexed(MIX, '作業する')
  })

  after(async () => {
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('markdown')
      ;(window as any).app.workspace.detachLeavesOfType('mywork-dashboard')
      ;(window as any).app.workspace.detachLeavesOfType('mywork-gantt')
      return null
    })
    for (const p of ALL) await deleteVaultFile(p).catch(() => undefined)
  })

  it('F1（索引）：H1 のない md の案件は 1 つ（ファイル名・file true・line 0）。途中に H1 のある md は 2 つ（ファイル名の案件と見出し 1 の案件）', async () => {
    const projects = await browser.execute(() =>
      ((window as any).app.plugins.plugins['mywork'].index.index.projects() as any[])
        .filter((p) => p.path.startsWith('案件/zz試験-'))
        .map((p) => ({ path: p.path as string, name: p.name as string, file: p.file as boolean, line: p.line as number })),
    )
    expect(projects.filter((p) => p.path === NEW)).toEqual([{ path: NEW, name: 'zz試験-新基幹', file: true, line: 0 }])
    expect(projects.filter((p) => p.path === MIX).map((p) => [p.name, p.file])).toEqual([
      ['zz試験-社内', true],
      ['zz試験の別件', false],
    ])
  })

  it('F2（ダッシュボード）：案件タブにファイル名の案件のカードが出て、ゴールが見える。途中に H1 のある md の 2 つの案件のカードも出る', async () => {
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:open-dashboard')
      return null
    })
    const cards = async () =>
      browser.execute(() => ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')).map((e) => e.textContent ?? ''))
    await waitFor(async () => (await cards()).some((t) => t.includes('zz試験-新基幹')), `ファイル名の案件のカードが出ない（今: ${(await cards()).length} 枚）`)
    const all = await cards()
    // ゴールは閉じたカードには出ない（開くと出る）。ゴールの値は索引の案件が持つことを確かめる
    const goal = await browser.execute(() => ((window as any).app.plugins.plugins['mywork'].index.index.projects() as any[]).find((p) => p.path === '案件/zz試験-新基幹.md')?.goal as string)
    expect(goal).toBe('年内に切り替える')
    expect(all.some((t) => t.includes('zz試験-社内'))).toBe(true)
    expect(all.some((t) => t.includes('zz試験の別件'))).toBe(true)
  })

  it('F3（ガント）：案件の行（ファイル名）→ タスク → まとまり → その中のタスク の順に出る', async () => {
    await open(NEW)
    await cursorTo(NEW, 2)
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:open-gantt')
      return null
    })
    const titles = async () =>
      browser.execute(() => ((window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-tree-title"]')).map((e) => (e.textContent ?? '').trim()))
    await waitFor(async () => (await titles()).includes('構成を描く'), `ガントに行が出ない（今: ${JSON.stringify(await titles())}）`)
    // ファイルの行（設定 gantt.showFileRows。「案件/zz試験-新基幹」）が先頭に出ることがある。案件の行からの 4 つの順を見る
    expect((await titles()).slice(-4)).toEqual(['zz試験-新基幹', '画面を決める', '設計', '構成を描く'])
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-gantt')
      return null
    })
  })

  it('F4（案件のプロパティ・ファイル名の案件）：0 行目で Ctrl+Space →「案件のプロパティ」→ 足りない空のメタ行が先頭に入る', async () => {
    await writeVaultFile(EMPTY, EMPTY_TEXT)
    await waitIndexed(EMPTY, '先に書くタスク')
    await open(EMPTY)
    await cursorTo(EMPTY, 0)
    await chooseSuggest('案件のプロパティ')
    await waitFor(async () => (await editorText(EMPTY)).includes('@ゴール'), `空のメタ行が入らない（今: ${JSON.stringify(await editorText(EMPTY))}）`)
    const text = await editorText(EMPTY)
    console.log(`[TASK-157 F4] ${JSON.stringify(text)}`)
    expect(text.endsWith('- [ ] 先に書くタスク\n')).toBe(true)
    expect(text).toContain('- @ゴール:')
    expect(text.split('\n').filter((l) => l.startsWith('- @')).length).toBeGreaterThanOrEqual(2)
  })

  it('F5（案件のプロパティ・見出し 1）：1 行目で Ctrl+Space →「案件のプロパティ」→ 見出しの直下に入り、Ctrl+Z 1 回で戻る', async () => {
    await writeVaultFile(H1, H1_TEXT)
    await waitIndexed(H1, 'zz試験案件')
    await open(H1)
    await cursorTo(H1, 0)
    await chooseSuggest('案件のプロパティ')
    await waitFor(async () => (await editorText(H1)).includes('@ゴール'), `空のメタ行が入らない（今: ${JSON.stringify(await editorText(H1))}）`)
    const text = await editorText(H1)
    console.log(`[TASK-157 F5] ${JSON.stringify(text)}`)
    expect(text.startsWith('# zz試験案件\n- @')).toBe(true)
    await browser.keys(['Control', 'z'])
    await waitFor(async () => (await editorText(H1)) === H1_TEXT, `Ctrl+Z 1 回で戻らない（今: ${JSON.stringify(await editorText(H1))}）`)
  })

  it('F6（会議の挿入）：タスクの行で Ctrl+Space →「会議の挿入」→ 会議の準備が入り、新しいファイルは作られない', async () => {
    await writeVaultFile(MEET, MEET_TEXT)
    await waitIndexed(MEET, '実装')
    await open(MEET)
    await cursorTo(MEET, 0)
    const before = await mdCount()
    await chooseSuggest('会議の挿入')
    await waitFor(async () => (await editorText(MEET)).includes('##会議'), `会議が入らない（今: ${JSON.stringify(await editorText(MEET))}）`)
    const text = await editorText(MEET)
    console.log(`[TASK-157 F6] ${JSON.stringify(text)}`)
    expect(text.split('\n')).toEqual(expect.arrayContaining(['- [ ] 設計', '  - [ ] 子', '- [ ] 実装']))
    expect(text).toContain('- [ ] 会議 ##会議')
    expect(await mdCount()).toBe(before)
  })

  it('F7（会議の挿入・差し込みの中）：差し込みの中のタスクの行で Ctrl+Space →「会議の挿入」→ 元のファイルに入る', async () => {
    await writeVaultFile(SRC, SRC_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    await waitIndexed(SRC, '範囲の外')
    await open(MEMO)
    await waitFor(async () => browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active .mw-nested-embedded').length >= 1), '埋め込みの編集欄が出ない')
    const p = await browser.execute(() => {
      const el = Array.from(document.querySelectorAll('.workspace-leaf.mod-active .mw-nested-embedded .cm-line')).find((l) => (l.textContent ?? '').includes('元のタスク')) as HTMLElement
      const r = el.getBoundingClientRect()
      return { x: Math.round(r.left + 60), y: Math.round(r.top + r.height / 2) }
    })
    await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move(p).down().up().perform()
    await browser.keys(['End'])
    // 差し込みの中の候補を本物のマウスで押すと、mousedown のあとに中の編集欄がフォーカスを失い（focusout）、一覧が閉じて click が起きない（実機で確かめた。
    // 外のエディタでは起きない。editor 側の確認事項として報告）。ここは ↓ と Enter で選ぶ（会議の挿入が元のファイルに入ることの確かめ）
    await chooseSuggestByKeys('会議の挿入')
    await waitFor(async () => ((await readVaultFile(SRC)) ?? '').includes('##会議'), `元のファイルに会議が入らない（元: ${JSON.stringify(await readVaultFile(SRC))}）`)
    const src = (await readVaultFile(SRC)) as string
    expect(src.endsWith('# 後ろ\n- 範囲の外\n')).toBe(true)
    expect(await readVaultFile(MEMO)).toBe(MEMO_TEXT)
  })
})
