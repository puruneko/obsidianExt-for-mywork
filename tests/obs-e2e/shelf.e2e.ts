import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'

const SHELF = '案件/社内システム.md'
const OLD_SECTION = '# 古い案件 ##終了\n- @優先度: 2\n## タスク\n- [x] 終わった作業\n'

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

/** アクティブなエディタの文字 */
async function editorValue(): Promise<string> {
  return browser.execute(() => (window as any).app.workspace.activeEditor.editor.getValue() as string)
}

/** 索引が、そのパスの文字を読み終えるまで待つ（書いてすぐは、索引が古いことがある） */
async function waitIndexed(path: string, includes: string): Promise<void> {
  await browser.waitUntil(
    async () =>
      browser.execute(
        (p: string, t: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes(t),
        path,
        includes,
      ),
    { timeout: 5000, interval: 100, timeoutMsg: `${path} が索引に入らない` },
  )
}

/** text を含む行（md の文字）にカーソルを置き、その行を右クリックして、出たメニューの項目の一覧を返す（メニューは開いたまま） */
async function openContextMenu(text: string): Promise<string[]> {
  await browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const lines = editor.getValue().split('\n') as string[]
    editor.setCursor({ line: lines.findIndex((l) => l.includes(t)), ch: 0 })
    editor.focus()
    return null
  }, text)
  await browser.execute((t: string) => {
    const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    const key = t.replace(/^#+ /, '')
    const el = Array.from(root.querySelectorAll('.cm-line')).find((l) => (l.textContent ?? '').includes(key)) as HTMLElement
    const r = el.getBoundingClientRect()
    el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 40, clientY: r.top + r.height / 2 }))
    return null
  }, text)
  await browser.waitUntil(async () => (await menuTitles()).length > 0, { timeout: 3000, interval: 100 })
  return menuTitles()
}

async function menuTitles(): Promise<string[]> {
  return browser.execute(() => Array.from(document.querySelectorAll('.menu .menu-item-title')).map((e) => (e.textContent ?? '').trim()))
}

async function clickMenuItem(title: string): Promise<void> {
  await browser.execute((t: string) => {
    const item = Array.from(document.querySelectorAll('.menu .menu-item')).find(
      (e) => (e.querySelector('.menu-item-title')?.textContent ?? '').trim() === t,
    ) as HTMLElement
    item.click()
    return null
  }, title)
}

/** 出ている Notice の文字の一覧 */
async function noticeTexts(): Promise<string[]> {
  return browser.execute(() => Array.from(document.querySelectorAll('.notice')).map((n) => (n.textContent ?? '').trim()))
}

async function waitFile(path: string): Promise<string> {
  await browser.waitUntil(async () => (await readVaultFile(path)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `${path} ができない` })
  return (await readVaultFile(path)) as string
}

describe('しまう・自分のファイルにする', () => {
  before(async () => {
    await waitIndex()
  })

  afterEach(async () => {
    await browser.keys(['Escape'])
  })

  it('閉じた案件の見出し 1 の右クリックに「しまう」が出る。閉じていない案件には出ない（「自分のファイルにする」は出る）', async () => {
    await openFile(SHELF)
    const closed = await openContextMenu('# 古い案件')
    expect(closed).toContain('しまう')
    expect(closed).toContain('自分のファイルにする')
    await browser.keys(['Escape'])
    const open = await openContextMenu('# 勤怠システムの更新')
    expect(open).not.toContain('しまう')
    expect(open).toContain('自分のファイルにする')
  })

  it('「しまう」で、案件が 案件/完了/社内システム.md に移り、ほかのファイルのリンクが [[案件/完了/社内システム#古い案件]] になる', async () => {
    await writeVaultFile('リンク元.md', '- 名前だけ [[社内システム#古い案件]]\n- パス [[案件/社内システム#古い案件|別名]]\n- ほかの案件 [[社内システム#新基幹システム導入]]\n')
    await waitIndexed('リンク元.md', '別名')
    await openFile(SHELF)
    const before = await editorValue()
    await openContextMenu('# 古い案件')
    await clickMenuItem('しまう')

    // 完了の棚ができて、案件の範囲がそのまま入る
    expect(await waitFile('案件/完了/社内システム.md')).toBe(OLD_SECTION)
    // 元の棚（開いているので、エディタの文字）から消える。ほかの案件は残る
    await browser.waitUntil(async () => !(await editorValue()).includes('古い案件'), { timeout: 4000, interval: 100 })
    expect(await editorValue()).toBe(before.replace(OLD_SECTION, ''))
    // ほかのファイルのリンク：古い案件へのものだけが変わる
    await browser.waitUntil(async () => ((await readVaultFile('リンク元.md')) ?? '').includes('案件/完了/社内システム'), { timeout: 4000, interval: 100 })
    expect(await readVaultFile('リンク元.md')).toBe(
      '- 名前だけ [[案件/完了/社内システム#古い案件]]\n- パス [[案件/完了/社内システム#古い案件|別名]]\n- ほかの案件 [[社内システム#新基幹システム導入]]\n',
    )
  })

  it('もう 1 つしまうと、完了の棚の最後に空行 1 つで足される（元の棚の中の別の案件へのリンクも書き直る）', async () => {
    await writeVaultFile('案件/棚B.md', '# 案件B ##終了\n- a\n\n# 案件C ##終了\n- b\n- [[棚B#案件B]]\n')
    await waitIndexed('案件/棚B.md', '案件C')
    await openFile('案件/棚B.md')
    await openContextMenu('# 案件B')
    await clickMenuItem('しまう')
    expect(await waitFile('案件/完了/棚B.md')).toBe('# 案件B ##終了\n- a\n\n')
    await browser.waitUntil(async () => !(await editorValue()).includes('案件B ##終了'), { timeout: 4000, interval: 100 })
    // 元の棚に残ったリンクは、完了の棚を指す
    expect(await editorValue()).toBe('# 案件C ##終了\n- b\n- [[案件/完了/棚B#案件B]]\n')

    await waitIndexed('案件/棚B.md', '案件/完了/棚B')
    await openContextMenu('# 案件C')
    await clickMenuItem('しまう')
    await browser.waitUntil(async () => ((await readVaultFile('案件/完了/棚B.md')) ?? '').includes('案件C'), { timeout: 5000, interval: 100 })
    expect(await readVaultFile('案件/完了/棚B.md')).toBe('# 案件B ##終了\n- a\n\n# 案件C ##終了\n- b\n- [[案件/完了/棚B#案件B]]\n')
  })

  it('「自分のファイルにする」で、案件が 案件/勤怠システムの更新.md に移り、元の場所に差し込みの囲みが 1 つ残る', async () => {
    await openFile(SHELF)
    await waitIndexed(SHELF, '勤怠システムの更新')
    await openContextMenu('# 勤怠システムの更新')
    await clickMenuItem('自分のファイルにする')
    expect(await waitFile('案件/勤怠システムの更新.md')).toBe(
      '# 勤怠システムの更新\n- @ゴール: 4 月から新しい打刻端末で運用している\n## タスク\n- [ ] 端末の見積を取る\n  - @期限: 2026-11-12\n\n',
    )
    await browser.waitUntil(async () => (await editorValue()).includes('```include'), { timeout: 4000, interval: 100 })
    const text = await editorValue()
    expect(text).toContain('```include\n[[勤怠システムの更新#勤怠システムの更新]]\n```\n')
    expect(text).not.toContain('端末の見積を取る')
    expect(text.match(/```include/g)?.length).toBe(1)
  })

  it('同じ名前のファイルがあれば「同じ名前のファイルがあります」を出して何もしない', async () => {
    await writeVaultFile('案件/新基幹システム導入.md', 'すでにあるファイル\n')
    await openFile(SHELF)
    const before = await editorValue()
    await openContextMenu('# 新基幹システム導入')
    await clickMenuItem('自分のファイルにする')
    await browser.waitUntil(async () => (await noticeTexts()).includes('同じ名前のファイルがあります'), { timeout: 3000, interval: 100 })
    expect(await editorValue()).toBe(before)
    expect(await readVaultFile('案件/新基幹システム導入.md')).toBe('すでにあるファイル\n')
  })
})

/** 開いている案件が n 件ある棚の文字 */
const shelfWith = (n: number) =>
  Array.from({ length: n }, (_, i) => `# P${String(i + 1).padStart(2, '0')}\n- @ゴール: g\n\n`).join('')

describe('棚の目安の知らせと分ける', () => {
  before(async () => {
    await waitIndex()
  })

  afterEach(async () => {
    await browser.keys(['Escape'])
  })

  const noticeText = async () =>
    browser.execute(() => (document.querySelector('.workspace-leaf.mod-active [data-testid="mw-shelf-notice"]')?.textContent ?? '').trim())

  it('開いている案件が 10 件では知らせが出ない', async () => {
    await writeVaultFile('案件/十個.md', shelfWith(10))
    await waitIndexed('案件/十個.md', 'P10')
    await openFile('案件/十個.md')
    await browser.waitUntil(async () => browser.execute(() => (document.querySelector('.workspace-leaf.mod-active')?.textContent ?? '').includes('P10')), {
      timeout: 4000,
      interval: 100,
    })
    expect(await noticeText()).toBe('')
  })

  it('11 件の棚を開くと、最初の行の上に灰色で「開いている案件 11 件 ・ 分ける」が出る', async () => {
    await writeVaultFile('案件/多い棚.md', shelfWith(11))
    await waitIndexed('案件/多い棚.md', 'P11')
    await openFile('案件/多い棚.md')
    await browser.waitUntil(async () => (await noticeText()) !== '', { timeout: 4000, interval: 100, timeoutMsg: '知らせが出ない' })
    expect(await noticeText()).toBe('開いている案件 11 件 ・ 分ける')
    // 棚の最初の行の上（エディタの中の最初のもの）に出る
    const above = await browser.execute(() => {
      const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
      const notice = leaf.querySelector('[data-testid="mw-shelf-notice"]') as HTMLElement
      const firstLine = leaf.querySelector('.cm-line') as HTMLElement
      return notice.getBoundingClientRect().bottom <= firstLine.getBoundingClientRect().top + 1
    })
    expect(above).toBe(true)
  })

  it('「分ける」を押すと案件の一覧が出る。何も選ばずに決めたら何も変わらない', async () => {
    const before = await readVaultFile('案件/多い棚.md')
    await browser.execute(() => {
      ;(document.querySelector('[data-testid="mw-shelf-split"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!document.querySelector('.mw-split')), { timeout: 3000, interval: 100 })
    expect(await browser.execute(() => document.querySelectorAll('[data-testid="mw-split-item"]').length)).toBe(11)
    await browser.execute(() => {
      ;(document.querySelector('[data-testid="mw-split-ok"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !document.querySelector('.mw-split')), { timeout: 3000, interval: 100, timeoutMsg: '画面が閉じない' })
    expect(await readVaultFile('案件/多い棚.md')).toBe(before)
    expect(await readVaultFile('案件/分けた棚.md')).toBeNull()
  })

  it('2 つ選んで「新しい棚」に「分けた棚」と打つと、案件/分けた棚.md に 2 つが移り、元の棚は 9 件になって知らせが消える', async () => {
    await browser.execute(() => {
      ;(document.querySelector('[data-testid="mw-shelf-split"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!document.querySelector('.mw-split')), { timeout: 3000, interval: 100 })
    await browser.execute(() => {
      const items = Array.from(document.querySelectorAll('[data-testid="mw-split-item"]'))
      for (const i of [0, 1]) (items[i].querySelector('input') as HTMLInputElement).click()
      const name = document.querySelector('[data-testid="mw-split-name"]') as HTMLInputElement
      name.value = '分けた棚'
      return null
    })
    await browser.execute(() => {
      ;(document.querySelector('[data-testid="mw-split-ok"]') as HTMLElement).click()
      return null
    })
    expect(await waitFile('案件/分けた棚.md')).toBe('# P01\n- @ゴール: g\n\n# P02\n- @ゴール: g\n\n')
    await browser.waitUntil(async () => !(await editorValue()).includes('# P01'), { timeout: 4000, interval: 100 })
    expect(await editorValue()).toBe(shelfWith(11).replace('# P01\n- @ゴール: g\n\n# P02\n- @ゴール: g\n\n', ''))
    await browser.waitUntil(async () => (await noticeText()) === '', { timeout: 4000, interval: 100, timeoutMsg: '知らせが消えない' })
  })

  it('同じ名前のファイルがあれば「同じ名前のファイルがあります」を出して、画面は開いたまま', async () => {
    // 案件/分けた棚.md はもうある
    await browser.execute(() => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.shelfOpenLimit = 5
      return null
    })
    // 目安を下げて、知らせを出す（9 件 > 5）。エディタの再描画のため、少し書き換える
    await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      editor.replaceRange('\n', { line: editor.lastLine(), ch: editor.getLine(editor.lastLine()).length })
      return null
    })
    await browser.waitUntil(async () => (await noticeText()) === '開いている案件 9 件 ・ 分ける', { timeout: 4000, interval: 100 })
    await browser.execute(() => {
      ;(document.querySelector('[data-testid="mw-shelf-split"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!document.querySelector('.mw-split')), { timeout: 3000, interval: 100 })
    await browser.execute(() => {
      const items = Array.from(document.querySelectorAll('[data-testid="mw-split-item"]'))
      ;(items[0].querySelector('input') as HTMLInputElement).click()
      ;(document.querySelector('[data-testid="mw-split-name"]') as HTMLInputElement).value = '分けた棚'
      ;(document.querySelector('[data-testid="mw-split-ok"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => (document.querySelector('[data-testid="mw-split-error"]')?.textContent ?? '') === '同じ名前のファイルがあります'),
      { timeout: 3000, interval: 100 },
    )
    expect(await browser.execute(() => !!document.querySelector('.mw-split'))).toBe(true)
  })
})
