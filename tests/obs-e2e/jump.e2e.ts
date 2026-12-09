import { browser, expect } from '@wdio/globals'
import { openFile, writeVaultFile } from './helpers/obsidian-helpers'

const SHELF = '案件/社内システム.md'

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

/** md を開いて、エディタが出るまで待つ */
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

async function activePath(): Promise<string> {
  return browser.execute(() => (window as any).app.workspace.getActiveFile()?.path as string)
}

async function cursorLine(): Promise<string> {
  return browser.execute(() => {
    const e = (window as any).app.workspace.activeEditor.editor
    return e.getLine(e.getCursor().line) as string
  })
}

async function editorValue(): Promise<string> {
  return browser.execute(() => (window as any).app.workspace.activeEditor.editor.getValue() as string)
}

async function mdLeaves(): Promise<number> {
  return browser.execute(() => (window as any).app.workspace.getLeavesOfType('markdown').length as number)
}

/** 案件の一覧の行（名前の一覧） */
async function jumpNames(): Promise<string[]> {
  return browser.execute(() => Array.from(document.querySelectorAll('[data-testid="mw-jump-name"]')).map((e) => (e.textContent ?? '').trim()))
}

async function openJump(): Promise<void> {
  await browser.keys(['Alt', 'j'])
  await browser.waitUntil(async () => (await jumpNames()).length > 0, { timeout: 4000, interval: 100, timeoutMsg: '案件の一覧が出ない' })
}

async function closeModal(): Promise<void> {
  await browser.keys(['Escape'])
  await browser.waitUntil(async () => browser.execute(() => !document.querySelector('.prompt')), { timeout: 3000, interval: 100 })
}

describe('案件ジャンプ（Alt+J）', () => {
  before(async () => {
    await waitIndex()
  })

  it('Alt+J で、閉じた案件を除く案件が出る。各行に気にすることのチップと次の区切りが出る', async () => {
    await open('_その他.md')
    await openJump()
    // 古い書き方.md（案件/ の外）の「旧案件」も案件（M14：フォルダで決めない）。
    // 並びはボードの並び（M21 の TASK-71 で既定が「優先度」になった）。優先度の 1 番が先頭
    // 置き換え（TASK-157。parser M97）：前は ['新基幹システム導入', '旧案件', '勤怠システムの更新']。ファイル名の案件（社内システム・無題）が加わる。優先度の 1 番（新基幹）が先頭のまま
    const names = await jumpNames()
    expect(names[0]).toBe('新基幹システム導入')
    expect([...names].sort()).toEqual(['新基幹システム導入', '旧案件', '勤怠システムの更新', '社内システム', '無題'].sort())
    // 新基幹システム導入の行：チップと次の区切り
    const first = await browser.execute(() => {
      const item = Array.from(document.querySelectorAll('[data-testid="mw-jump-item"]')).find((e) =>
        (e.querySelector('[data-testid="mw-jump-name"]')?.textContent ?? '').trim() === '新基幹システム導入',
      ) as HTMLElement
      return {
        chips: Array.from(item.querySelectorAll('[data-testid="mw-jump-chip"]')).map((e) => (e.textContent ?? '').trim()),
        milestone: (item.querySelector('[data-testid="mw-jump-milestone"]')?.textContent ?? '').trim(),
        goal: (item.querySelector('[data-testid="mw-jump-goal"]')?.textContent ?? '').trim(),
      }
    })
    expect(first.chips.length).toBeGreaterThan(0)
    expect(first.chips[0]).toMatch(/^(超過|今週まで|待ち) \d+$/)
    expect(first.milestone).toMatch(/^次の区切り /)
    expect(first.goal).toBe('3 月に新システムで受注が回っている')
    await closeModal()
  })

  it('「勤怠」と打つと勤怠システムの更新だけが出る。Enter で今のタブに、その案件の見出しが開く', async () => {
    await open('_その他.md')
    const before = await mdLeaves()
    await openJump()
    await browser.keys(['勤', '怠'])
    await browser.waitUntil(async () => (await jumpNames()).join() === '勤怠システムの更新', { timeout: 3000, interval: 100, timeoutMsg: '絞り込めない' })
    await browser.keys(['Enter'])
    await browser.waitUntil(async () => (await activePath()) === SHELF, { timeout: 4000, interval: 100, timeoutMsg: '棚が開かない' })
    await browser.waitUntil(async () => (await cursorLine()) === '# 勤怠システムの更新', { timeout: 4000, interval: 100, timeoutMsg: '見出しへ移らない' })
    // 今のタブで開いた（md のタブは増えない）
    expect(await mdLeaves()).toBe(before)
  })

  it('ゴールの文字（「受注」）でも探せる。Ctrl+Enter で横に開く（元のタブはそのまま）', async () => {
    await open('_その他.md')
    const before = await mdLeaves()
    await openJump()
    await browser.keys(['受', '注'])
    await browser.waitUntil(async () => (await jumpNames()).join() === '新基幹システム導入', { timeout: 3000, interval: 100 })
    await browser.keys(['Control', 'Enter'])
    await browser.waitUntil(async () => (await mdLeaves()) === before + 1, { timeout: 4000, interval: 100, timeoutMsg: '横に開かない' })
    await browser.waitUntil(async () => (await activePath()) === SHELF, { timeout: 4000, interval: 100 })
    await browser.waitUntil(async () => (await cursorLine()) === '# 新基幹システム導入', { timeout: 4000, interval: 100 })
    // 元のタブ（_その他.md）も開いたまま
    expect(
      await browser.execute(() => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === '_その他.md')),
    ).toBe(true)
  })

  it('一致する案件がないとき「一致する案件がありません」', async () => {
    await openJump()
    await browser.keys(['ぜ', 'ん', 'ぜ', 'ん', '違', 'う'])
    await browser.waitUntil(async () => browser.execute(() => (document.querySelector('.prompt .suggestion-empty')?.textContent ?? '').includes('一致する案件がありません')), {
      timeout: 3000,
      interval: 100,
    })
    await closeModal()
  })
})

describe('案件の差し込み（Alt+Enter）', () => {
  before(async () => {
    await waitIndex()
    await writeVaultFile('雑記J.md', 'あ\n\nい\n')
    await open('雑記J.md')
  })

  it('エディタがないとき、Alt+Enter で「差し込むファイルを開いてください」が出る', async () => {
    // エディタのないタブ（カレンダー）を前に出して、Alt+J → Alt+Enter
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:open-calendar')
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => (window as any).app.workspace.activeLeaf?.view.getViewType() === 'mywork-calendar'), { timeout: 4000, interval: 100 })
    await openJump()
    await browser.keys(['Alt', 'Enter'])
    await browser.waitUntil(
      async () => browser.execute(() => Array.from(document.querySelectorAll('.notice')).some((n) => (n.textContent ?? '').includes('差し込むファイルを開いてください'))),
      { timeout: 3000, interval: 100, timeoutMsg: 'Notice が出ない' },
    )
  })

  it('Alt+Enter で見出しの一覧（新基幹システム導入・タスク・メモ）が出て、「タスク」を選ぶと、カーソルの行に差し込みの囲みが入り、差し込みの枠で出る', async () => {
    await open('雑記J.md')
    await browser.execute(() => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setCursor({ line: 1, ch: 0 })
      e.focus()
      return null
    })
    await openJump()
    await browser.keys(['新', '基'])
    await browser.waitUntil(async () => (await jumpNames()).join() === '新基幹システム導入', { timeout: 3000, interval: 100 })
    await browser.keys(['Alt', 'Enter'])
    await browser.waitUntil(async () => browser.execute(() => document.querySelectorAll('[data-testid="mw-heading-item"]').length >= 3), {
      timeout: 4000,
      interval: 100,
      timeoutMsg: '見出しの一覧が出ない',
    })
    expect(await browser.execute(() => Array.from(document.querySelectorAll('[data-testid="mw-heading-item"]')).map((e) => (e.textContent ?? '').trim()))).toEqual([
      '新基幹システム導入',
      'タスク',
      'メモ',
    ])
    await browser.keys(['タ', 'ス', 'ク'])
    await browser.waitUntil(async () => browser.execute(() => document.querySelectorAll('[data-testid="mw-heading-item"]').length === 1), { timeout: 3000, interval: 100 })
    await browser.keys(['Enter'])
    await browser.waitUntil(async () => (await editorValue()).includes('```include'), { timeout: 4000, interval: 100, timeoutMsg: '囲みが入らない' })
    expect(await editorValue()).toBe('あ\n```include\n[[社内システム#新基幹システム導入#タスク]]\n```\nい\n')
    // カーソルを囲みの外へ動かすと、差し込みの枠で出る
    await browser.execute(() => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setCursor({ line: 0, ch: 0 })
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active [data-testid="mw-include"], .workspace-leaf.mod-active [data-testid="mw-include-load"]').length >= 1),
      { timeout: 5000, interval: 100, timeoutMsg: '差し込みの枠が出ない' },
    )
  })

  it('コマンド「案件を差し込む」：Enter で見出しの一覧へ進み、選ぶと囲みが入る（空でない行の次の行）', async () => {
    await writeVaultFile('雑記K.md', '見出しの行\n終わり\n')
    await open('雑記K.md')
    await browser.execute(() => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setCursor({ line: 0, ch: 0 })
      e.focus()
      ;(window as any).app.commands.executeCommandById('mywork:insert-include')
      return null
    })
    await browser.waitUntil(async () => (await jumpNames()).length > 0, { timeout: 4000, interval: 100 })
    await browser.keys(['勤', '怠'])
    await browser.waitUntil(async () => (await jumpNames()).join() === '勤怠システムの更新', { timeout: 3000, interval: 100 })
    await browser.keys(['Enter'])
    await browser.waitUntil(async () => browser.execute(() => document.querySelectorAll('[data-testid="mw-heading-item"]').length >= 2), { timeout: 4000, interval: 100 })
    await browser.keys(['Enter'])
    await browser.waitUntil(async () => (await editorValue()).includes('```include'), { timeout: 4000, interval: 100 })
    expect(await editorValue()).toBe('見出しの行\n```include\n[[社内システム#勤怠システムの更新]]\n```\n終わり\n')
  })
})
