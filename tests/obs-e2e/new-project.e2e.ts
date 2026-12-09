import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'

const SHELF = '案件/社内システム.md'

const A3 = (name: string) => `# ${name}
- @ゴール:
- @期限:

## タスク
- 最初の区切り
  - @期限:
  - [ ]

## メモ
`

/** カーソルを最初の空欄（ゴール）へ移すとき、値を書く位置の前に空白が 1 つ足される（markdownEditor の goToField） */
const A3_CURSOR = (name: string) => A3(name).replace('- @ゴール:\n', '- @ゴール: \n')

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

async function runCommand(id: string): Promise<void> {
  await browser.execute((i: string) => {
    ;(window as any).app.commands.executeCommandById(i)
    return null
  }, id)
}

async function waitFor(testId: string): Promise<void> {
  await browser.waitUntil(async () => browser.execute((t: string) => !!document.querySelector(`[data-testid="${t}"]`), testId), {
    timeout: 4000,
    interval: 100,
    timeoutMsg: `${testId} が出ない`,
  })
}

async function click(testId: string): Promise<void> {
  await browser.execute((t: string) => {
    ;(document.querySelector(`[data-testid="${t}"]`) as HTMLElement).click()
    return null
  }, testId)
}

/** 入力欄に文字を入れる */
async function type(testId: string, value: string): Promise<void> {
  await browser.execute(
    (t: string, v: string) => {
      const el = document.querySelector(`[data-testid="${t}"]`) as HTMLInputElement
      el.value = v
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return null
    },
    testId,
    value,
  )
}

async function selectShelf(label: string): Promise<void> {
  await browser.execute((l: string) => {
    const sel = document.querySelector('[data-testid="mw-np-shelf"]') as HTMLSelectElement
    const opt = Array.from(sel.options).find((o) => o.text === l)
    if (!opt) throw new Error(`棚の候補にない: ${l}`)
    sel.value = opt.value
    sel.dispatchEvent(new Event('change', { bubbles: true }))
    return null
  }, label)
}

async function shelfOptions(): Promise<string[]> {
  return browser.execute(() =>
    Array.from((document.querySelector('[data-testid="mw-np-shelf"]') as HTMLSelectElement).options).map((o) => o.text),
  )
}

async function errorText(): Promise<string> {
  return browser.execute(() => (document.querySelector('[data-testid="mw-np-error"]')?.textContent ?? '').trim())
}

async function modalOpen(): Promise<boolean> {
  return browser.execute(() => !!document.querySelector('.mw-new-project'))
}

/** 画面が閉じるまで待つ */
async function waitClosed(): Promise<void> {
  await browser.waitUntil(async () => !(await modalOpen()), { timeout: 4000, interval: 100, timeoutMsg: '画面が閉じない' })
}

/** 「新しい案件を作成」を開き、名前と棚を入れて「作る」を押す。画面は閉じるのを待たない */
async function fillNewProject(name: string, shelfLabel: string, newShelfName?: string): Promise<void> {
  await runCommand('mywork:new-project')
  await waitFor('mw-np-name')
  await type('mw-np-name', name)
  await selectShelf(shelfLabel)
  if (newShelfName !== undefined) await type('mw-np-newshelf', newShelfName)
  await click('mw-np-ok')
}

/** アクティブなエディタの、いまの行の文字とカーソルの桁 */
async function cursor(): Promise<{ line: string; ch: number; lineNo: number }> {
  return browser.execute(() => {
    const e = (window as any).app.workspace.activeEditor.editor
    const c = e.getCursor()
    return { line: e.getLine(c.line) as string, ch: c.ch as number, lineNo: c.line as number }
  })
}

async function editorValue(): Promise<string> {
  return browser.execute(() => (window as any).app.workspace.activeEditor.editor.getValue() as string)
}

describe('新しい案件を作成', () => {
  before(async () => {
    await waitIndex()
    await openFile(SHELF)
  })

  it('名前が空：「名前を入れてください」が出て、画面は閉じない。# [ ] | ^ は「使えません」', async () => {
    await runCommand('mywork:new-project')
    await waitFor('mw-np-name')
    await type('mw-np-name', '   ')
    await click('mw-np-ok')
    expect(await errorText()).toBe('名前を入れてください')
    expect(await modalOpen()).toBe(true)
    await type('mw-np-name', '見積#2')
    await click('mw-np-ok')
    expect(await errorText()).toBe('# [ ] | ^ は案件の名前に使えません（リンクが壊れるため）')
    expect(await modalOpen()).toBe(true)
    await browser.keys(['Escape'])
    await waitClosed()
  })

  it('AC3: 案件ファイルの候補：今開いている案件ファイルが先頭（既定）で、最後が「新しい案件ファイル…」。欄の名前は「入れる案件ファイル」', async () => {
    await runCommand('mywork:new-project')
    await waitFor('mw-np-name')
    const options = await shelfOptions()
    expect(options[0]).toBe(SHELF)
    expect(options[options.length - 1]).toBe('新しい案件ファイル…')
    const labels = await browser.execute(() => Array.from(document.querySelectorAll('.mw-np-row label')).map((l) => l.textContent ?? ''))
    expect(labels).toContain('入れる案件ファイル')
    expect(labels).toContain('新しい案件ファイルの名前')
    await browser.keys(['Escape'])
    await waitClosed()
  })

  it('同じ名前の案件があれば「同じ名前の案件があります」と出して作らない', async () => {
    const before = await readVaultFile(SHELF)
    await fillNewProject('新基幹システム導入', SHELF)
    await browser.waitUntil(async () => (await errorText()) === '同じ名前の案件があります', { timeout: 3000, interval: 100 })
    expect(await modalOpen()).toBe(true)
    expect(await readVaultFile(SHELF)).toBe(before)
    await browser.keys(['Escape'])
    await waitClosed()
  })

  it('「展示会の準備」を棚「案件/社内システム.md」に作る：棚の最後に入り、棚が開いて、カーソルが ゴール の値の位置に来る', async () => {
    const before = (await readVaultFile(SHELF)) as string
    await fillNewProject('展示会の準備', SHELF)
    await waitClosed()
    // 棚の最後の文字の後に、空行 1 つで区切って A3 の形が入る
    // エディタで開いている棚への書き込みは、Obsidian の自動保存（2 秒ほど）で、ファイルに入る
    await browser.waitUntil(async () => ((await readVaultFile(SHELF)) ?? '').includes('# 展示会の準備'), { timeout: 8000, interval: 200 })
    const after = (await readVaultFile(SHELF)) as string
    expect(after).toBe(`${before}\n${A3_CURSOR('展示会の準備')}`)
    // 棚が開いていて、カーソルが「- @ゴール: 」の行の終わり（値を書く位置）
    await browser.waitUntil(async () => (await cursor()).line === '- @ゴール: ', { timeout: 4000, interval: 100, timeoutMsg: 'カーソルが ゴール の値に来ない' })
    const c = await cursor()
    expect(c.ch).toBe('- @ゴール: '.length)
    const active = await browser.execute(() => (window as any).app.workspace.getActiveFile().path as string)
    expect(active).toBe(SHELF)
    // 最近使った棚に入る
    const recent = await browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.recentShelves as string[])
    expect(recent[0]).toBe(SHELF)
  })

  it('「新しい案件ファイル…」で「イベント」と打つと、覚えたフォルダ（案件/）に イベント.md ができて、そこに入る。同じ名前のファイルは「同じ名前のファイルがあります」', async () => {
    // 置くフォルダは作るときに選んで覚える（設定ではない）。フォルダを選ぶ場面そのものは folders.e2e.ts
    await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.set('folder.project', '案件/'))
    await fillNewProject('忘年会', '新しい案件ファイル…', 'イベント')
    await waitClosed()
    await browser.waitUntil(async () => (await readVaultFile('案件/イベント.md')) !== null, { timeout: 4000, interval: 100, timeoutMsg: '棚ができない' })
    await browser.waitUntil(async () => (await cursor()).line === '- @ゴール: ', { timeout: 4000, interval: 100 })
    await browser.waitUntil(async () => (await readVaultFile('案件/イベント.md')) === A3_CURSOR('忘年会'), { timeout: 8000, interval: 200, timeoutMsg: '新しい棚の中身が A3 の形にならない' })
    expect(await browser.execute(() => (window as any).app.workspace.getActiveFile().path as string)).toBe('案件/イベント.md')

    // もう一度、同じ名前の棚を作ろうとする
    await fillNewProject('新年会', '新しい案件ファイル…', 'イベント')
    await browser.waitUntil(async () => (await errorText()) === '同じ名前のファイルがあります', { timeout: 3000, interval: 100 })
    expect(await readVaultFile('案件/イベント.md')).toBe(A3_CURSOR('忘年会'))
    await browser.keys(['Escape'])
    await waitClosed()
  })

  it('次に開いた画面の案件ファイルの候補は、今のファイル（イベント）→ 最近使ったファイル（社内システム）→ 残りの案件ファイル（パスの順）→ 新しい案件ファイル…', async () => {
    await runCommand('mywork:new-project')
    await waitFor('mw-np-name')
    // 置き換え（TASK-157。parser M97）：前は [イベント, 社内システム, 古い書き方, 新しい案件ファイル…] → 今は 無題.md（H1 のないファイル＝ファイル名の案件）が残りの案件ファイル（パスの順）に加わる
    expect(await shelfOptions()).toEqual(['案件/イベント.md', SHELF, '古い書き方.md', '無題.md', '新しい案件ファイル…'])
    await browser.keys(['Escape'])
    await waitClosed()
  })
})

describe('テンプレート', () => {
  before(async () => {
    await waitIndex()
    // 設定のテンプレートのフォルダを決めて、日報.md を置く
    await browser.execute(async () => {
      const app = (window as any).app
      const plugin = app.plugins.plugins['mywork']
      plugin.settings.templateFolder = 'テンプレート'
      await plugin.saveAll()
      if (!app.vault.getAbstractFileByPath('テンプレート')) await app.vault.createFolder('テンプレート')
      return null
    })
  })

  it('プリセット 5 つのコマンド「テンプレート：<名前>を入れる」がある', async () => {
    await waitIndex()
    const names = await browser.execute(() =>
      Object.values((window as any).app.commands.commands as Record<string, { id: string; name: string }>)
        .filter((c) => c.id.startsWith('mywork:insert-template:'))
        .map((c) => c.name),
    )
    // Obsidian が、コマンドの名前の前にプラグインの名前（mywork: ）を付けて出す
    for (const n of ['案件', '区切り', '依頼', 'リマインド', '会議の見出し']) expect(names).toContain(`mywork: テンプレート：${n}を入れる`)
  })

  it('フォルダに 日報.md を置くと、コマンド「テンプレート：日報を入れる」が増え、右クリックの「テンプレートを入れる ▸」にも出る', async () => {
    await writeVaultFile('テンプレート/日報.md', '## 日報\n- 今日やったこと\n')
    await browser.waitUntil(
      async () =>
        browser.execute(() => !!(window as any).app.commands.commands['mywork:insert-template:日報']),
      { timeout: 4000, interval: 100, timeoutMsg: '日報のコマンドが増えない' },
    )
    expect(
      await browser.execute(() => (window as any).app.commands.commands['mywork:insert-template:日報'].name as string),
    ).toBe('mywork: テンプレート：日報を入れる')

    // 空白の行を右クリック
    await writeVaultFile('雑記.md', 'あ\n\nい\n')
    await openFile('雑記.md')
    await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      editor.setCursor({ line: 1, ch: 0 })
      editor.focus()
      const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
      const el = root.querySelectorAll('.cm-line')[1] as HTMLElement
      const r = el.getBoundingClientRect()
      el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 40, clientY: r.top + r.height / 2 }))
      return null
    })
    await browser.waitUntil(async () => (await menuTitles()).includes('テンプレートを入れる'), { timeout: 3000, interval: 100 })
    // 親を押すと、子のメニューが開く
    await browser.execute(() => {
      const item = Array.from(document.querySelectorAll('.menu .menu-item')).find(
        (e) => (e.querySelector('.menu-item-title')?.textContent ?? '').trim() === 'テンプレートを入れる',
      ) as HTMLElement
      item.click()
      return null
    })
    await browser.waitUntil(async () => (await menuTitles()).includes('日報'), { timeout: 3000, interval: 100, timeoutMsg: '子のメニューに日報がない' })
    const titles = await menuTitles()
    for (const n of ['案件', '区切り', '依頼', 'リマインド', '会議の見出し', '日報']) expect(titles).toContain(n)

    // 日報を選ぶと、その行に入る
    await browser.execute(() => {
      const item = Array.from(document.querySelectorAll('.menu .menu-item')).find(
        (e) => (e.querySelector('.menu-item-title')?.textContent ?? '').trim() === '日報',
      ) as HTMLElement
      item.click()
      return null
    })
    await browser.waitUntil(async () => (await editorValue()).includes('## 日報'), { timeout: 3000, interval: 100 })
    expect(await editorValue()).toBe('あ\n## 日報\n- 今日やったこと\n\nい\n')
  })

  it('フォルダの 日報.md を消すと、コマンドも消える', async () => {
    await browser.execute(async () => {
      const app = (window as any).app
      await app.vault.delete(app.vault.getAbstractFileByPath('テンプレート/日報.md'))
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => !(window as any).app.commands.commands['mywork:insert-template:日報']),
      { timeout: 4000, interval: 100, timeoutMsg: '日報のコマンドが消えない' },
    )
  })

  it('案件のテンプレートを、棚のメモ（見出しの外）に入れると、段は聞かず、カーソルが ゴール の値の位置に来る', async () => {
    await writeVaultFile('案件/雑記3.md', '棚のメモ\n\n')
    await openFile('案件/雑記3.md')
    await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      editor.setCursor({ line: 1, ch: 0 })
      editor.focus()
      return null
    })
    await runCommand('mywork:insert-template:案件')
    await waitFor('mw-np-name')
    // 名前が空なら閉じずに「名前を入れてください」
    await click('mw-np-ok')
    expect(await errorText()).toBe('名前を入れてください')
    await type('mw-np-name', '新しい案件X')
    await click('mw-np-ok')
    await waitClosed()
    await browser.waitUntil(async () => (await editorValue()).includes('# 新しい案件X'), { timeout: 3000, interval: 100 })
    expect(await browser.execute(() => !!document.querySelector('[data-testid="mw-choice-message"]'))).toBe(false)
    expect(await editorValue()).toBe(`棚のメモ\n${A3_CURSOR('新しい案件X')}\n`)
    await browser.waitUntil(async () => (await cursor()).line === '- @ゴール: ', { timeout: 3000, interval: 100, timeoutMsg: 'カーソルが ゴール の値に来ない' })
  })

  it('案件のテンプレートを見出し 1 の中に入れると、段を下げるか聞く。「下げる」で ## になる', async () => {
    await writeVaultFile('案件/雑記2.md', '# 既存の案件\n\n')
    await openFile('案件/雑記2.md')
    await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      editor.setCursor({ line: 1, ch: 0 })
      editor.focus()
      return null
    })
    await runCommand('mywork:insert-template:案件')
    await waitFor('mw-np-name')
    await type('mw-np-name', '子の案件')
    await click('mw-np-ok')
    await waitFor('mw-choice-message')
    expect(await browser.execute(() => document.querySelector('[data-testid="mw-choice-message"]')?.textContent)).toBe(
      'いまの案件の中に入れます。見出しの段を 1 つ下げますか？',
    )
    await click('mw-choice-0')
    await browser.waitUntil(async () => (await editorValue()).includes('## 子の案件'), { timeout: 3000, interval: 100 })
    const text = await editorValue()
    expect(text).toContain('## 子の案件\n- @ゴール:')
    expect(text).toContain('### タスク')
    expect(text.startsWith('# 既存の案件\n')).toBe(true)
  })
})

async function menuTitles(): Promise<string[]> {
  return browser.execute(() => Array.from(document.querySelectorAll('.menu .menu-item-title')).map((e) => (e.textContent ?? '').trim()))
}
