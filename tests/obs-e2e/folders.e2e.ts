import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// TASK-51：案件・会議・週報のフォルダは設定にせず、作るときに選ぶ（前に選んだフォルダを覚える）

before(async () => {
  await installShadowQuery()
})

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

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

async function waitFile(path: string): Promise<string> {
  await browser.waitUntil(async () => (await readVaultFile(path)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `${path} ができない` })
  return (await readVaultFile(path)) as string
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

async function textOf(testId: string): Promise<string> {
  return browser.execute((t: string) => (document.querySelector(`[data-testid="${t}"]`)?.textContent ?? '').trim(), testId)
}

async function memoryOf(key: string): Promise<unknown> {
  return browser.execute((k: string) => (window as any).app.plugins.plugins['mywork'].memory.get(k), key)
}

async function forget(key: string): Promise<void> {
  await browser.execute((k: string) => (window as any).app.plugins.plugins['mywork'].memory.set(k, undefined), key)
}

async function ensureFolder(path: string): Promise<void> {
  await browser.execute(async (p: string) => {
    const app = (window as any).app
    if (!app.vault.getAbstractFileByPath(p)) await app.vault.createFolder(p)
    return null
  }, path)
}

/** フォルダの候補の小窓の、候補の文字の一覧（上から） */
async function suggestions(): Promise<string[]> {
  return browser.execute(() => Array.from(document.querySelectorAll('.prompt .suggestion-item')).map((e) => (e.textContent ?? '').trim()))
}

async function waitSuggest(): Promise<void> {
  await browser.waitUntil(async () => (await suggestions()).length > 0, { timeout: 4000, interval: 100, timeoutMsg: 'フォルダの候補の小窓が出ない' })
}

/** フォルダの候補の小窓で、label の候補を選ぶ */
async function chooseSuggestion(label: string): Promise<void> {
  await waitSuggest()
  await browser.execute((l: string) => {
    const item = Array.from(document.querySelectorAll('.prompt .suggestion-item')).find((e) => (e.textContent ?? '').trim() === l) as HTMLElement
    if (!item) throw new Error(`候補にない: ${l}`)
    item.click()
    return null
  }, label)
  await browser.waitUntil(async () => (await suggestions()).length === 0, { timeout: 3000, interval: 100, timeoutMsg: '小窓が閉じない' })
}

async function selectShelf(label: string): Promise<void> {
  await browser.execute((l: string) => {
    const sel = document.querySelector('[data-testid="mw-np-shelf"]') as HTMLSelectElement
    const opt = Array.from(sel.options).find((o) => o.text === l)
    if (!opt) throw new Error(`候補にない: ${l}`)
    sel.value = opt.value
    sel.dispatchEvent(new Event('change', { bubbles: true }))
    return null
  }, label)
}

describe('フォルダの設定をやめ、作るときにフォルダを選ぶ', () => {
  before(async () => {
    await waitIndex()
    await ensureFolder('総務')
    await ensureFolder('打合せ')
    await ensureFolder('メモ')
  })

  after(async () => {
    for (const p of ['メモ/雑記.md', '総務/イベント.md', '総務/行事.md', '総務/完了/行事.md', '案件/会議の場所試験.md']) await deleteVaultFile(p).catch(() => undefined)
  })

  it('AC1: 設定ページに、案件の棚のフォルダ・会議フォルダ・週報のフォルダの行がなく、テンプレートのフォルダの行はある', async () => {
    await browser.execute(() => {
      const s = (window as any).app.setting
      s.open()
      s.openTabById('mywork')
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => !!(window as any).app.setting.activeTab?.containerEl?.querySelector('[data-testid="mw-set-section-place"]')),
      { timeout: 5000, interval: 100, timeoutMsg: '設定画面が出ない' },
    )
    const names = await browser.execute(() =>
      Array.from(((window as any).app.setting.activeTab.containerEl as HTMLElement).querySelectorAll('.setting-item-name')).map((e) => (e.textContent ?? '').trim()),
    )
    await browser.execute(() => {
      ;(window as any).app.setting.close()
      return null
    })
    expect(names).not.toContain('案件の棚のフォルダ')
    expect(names).not.toContain('会議フォルダ')
    expect(names).not.toContain('週報のフォルダ')
    expect(names).toContain('テンプレートのフォルダ')
  })

  it('AC2: メモ/雑記.md（案件/ の外）の見出し 1 が、案件になる', async () => {
    await writeVaultFile('メモ/雑記.md', '# 引っ越しの準備\n- [ ] 業者を探す\n')
    await waitIndexed('メモ/雑記.md', '引っ越し')
    const names = await browser.execute(() =>
      ((window as any).app.plugins.plugins['mywork'].index.index.projects() as { name: string }[]).map((p) => p.name),
    )
    expect(names).toContain('引っ越しの準備')
    // ダッシュボードの案件のタブにも出る
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:open-dashboard')
      return null
    })
    await browser.waitUntil(
      async () =>
        browser.execute(() =>
          (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"] .db-project-name').some((e) => (e.textContent ?? '').trim() === '引っ越しの準備'),
        ),
      { timeout: 5000, interval: 100, timeoutMsg: 'ダッシュボードに「引っ越しの準備」が出ない' },
    )
  })

  it('AC3・AC4: 「新しい案件」→ 新しい案件ファイル… → 名前 → 置くフォルダを変える… で 総務 → できるパスの文字 → 作る。次に開くと初めの値が 総務/', async () => {
    await forget('folder.project')
    await openFile('案件/社内システム.md')
    await runCommand('mywork:new-project')
    await waitFor('mw-np-name')
    await type('mw-np-name', '忘年会')
    await selectShelf('新しい案件ファイル…')
    await type('mw-np-newshelf', 'イベント')
    // 初めの値は Vault の直下
    expect(await textOf('mw-folder-text')).toBe('（Vault の直下）')
    expect(await textOf('mw-np-path')).toBe('イベント.md ができます')
    await click('mw-folder-change')
    // 候補：いちばん上が（Vault の直下）。あとはパスの順
    await waitSuggest()
    const list = await suggestions()
    expect(list[0]).toBe('（Vault の直下）')
    expect(list).toContain('総務/')
    await chooseSuggestion('総務/')
    expect(await textOf('mw-folder-text')).toBe('総務/')
    expect(await textOf('mw-np-path')).toBe('総務/イベント.md ができます')
    await click('mw-np-ok')
    await waitFile('総務/イベント.md')
    expect(await memoryOf('folder.project')).toBe('総務/')

    // もう 1 回開くと、置くフォルダの初めの値は 総務/
    await runCommand('mywork:new-project')
    await waitFor('mw-np-name')
    await selectShelf('新しい案件ファイル…')
    expect(await textOf('mw-folder-text')).toBe('総務/')
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => browser.execute(() => !document.querySelector('.mw-new-project')), { timeout: 4000, interval: 100 })
  })

  it('AC5: 会議メモは、初めて作るときだけフォルダを聞き、2 回目からは聞かずに同じフォルダに作る', async () => {
    // TASK-139：「会議を始める」（Alt+M）の廃止に合わせ、会議の行の右クリック「会議メモを作る」で確かめる（主張は同じ：聞くのは初めてだけ・覚える・2 回目は同じフォルダ）
    const MEETING_MD = '案件/会議の場所試験.md'
    await writeVaultFile(MEETING_MD, '# 会議の場所試験\n- [ ] 一回目 ##会議\n- [ ] 二回目 ##会議\n')
    await waitIndexed(MEETING_MD, '二回目')
    await openFile(MEETING_MD)
    await forget('folder.meeting')
    const startMeeting = async (title: string): Promise<void> => {
      await browser.execute((t: string) => {
        const editor = (window as any).app.workspace.activeEditor.editor
        const line = (editor.getValue().split('\n') as string[]).findIndex((l) => l.includes(t))
        editor.setCursor({ line, ch: 0 })
        editor.focus()
        const root = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active') as HTMLElement
        const el = Array.from(root.querySelectorAll('.cm-line')).find((l) => (l.textContent ?? '').includes(t)) as HTMLElement
        const r = el.getBoundingClientRect()
        el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 40, clientY: r.top + r.height / 2 }))
        return null
      }, title)
      await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('.menu .menu-item-title').length > 0), { timeout: 3000, interval: 100 })
      await browser.execute(() => {
        const item = (window as unknown as MwWin).mwqa('.menu .menu-item').find((e) => (e.querySelector('.menu-item-title')?.textContent ?? '').trim() === '会議メモを作る') as HTMLElement
        item.click()
        return null
      })
    }
    await startMeeting('一回目')
    await chooseSuggestion('打合せ/')
    const first = await browser.execute(() => (window as any).app.workspace.getActiveFile().path as string)
    await browser.waitUntil(async () => browser.execute(() => ((window as any).app.workspace.getActiveFile()?.path ?? '').startsWith('打合せ/')), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '打合せ/ の下に会議メモができない',
    })
    expect(await memoryOf('folder.meeting')).toBe('打合せ/')
    expect(first.length).toBeGreaterThan(0)

    // 2 回目は、小窓が出ずに、同じフォルダにできる
    await openFile(MEETING_MD)
    await browser.waitUntil(async () => browser.execute(() => (window as any).app.workspace.getActiveFile()?.path === '案件/会議の場所試験.md'), { timeout: 4000, interval: 100 })
    await startMeeting('二回目')
    await browser.waitUntil(async () => browser.execute(() => ((window as any).app.workspace.getActiveFile()?.path ?? '').includes('二回目')), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '2 回目の会議メモができない',
    })
    expect(await suggestions()).toEqual([])
    expect(await browser.execute(() => (window as any).app.workspace.getActiveFile().path as string)).toMatch(/^打合せ\/.* 二回目\.md$/)
  })

  it('AC5: 週報も、初めてのときだけフォルダを聞く。選ばずに閉じたら何も作らない', async () => {
    await forget('folder.weekly')
    await runCommand('mywork:export-weekly-report')
    await waitSuggest()
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => (await suggestions()).length === 0, { timeout: 3000, interval: 100 })
    expect(await memoryOf('folder.weekly')).toBeFalsy() // 覚えていない（ブラウザからは null で返る）
    await runCommand('mywork:export-weekly-report')
    await chooseSuggestion('メモ/')
    await browser.waitUntil(async () => (await memoryOf('folder.weekly')) === 'メモ/', { timeout: 4000, interval: 100 })
    const path = await browser.execute(() => {
      const app = (window as any).app
      return (app.vault.getFiles() as { path: string }[]).map((f) => f.path).find((p) => /^メモ\/.* 週報\.md$/.test(p)) ?? ''
    })
    expect(path).not.toBe('')
    await deleteVaultFile(path).catch(() => undefined)
  })

  it('AC6: 閉じた案件（総務/行事.md の中）を しまう → 総務/完了/行事.md に移る', async () => {
    await writeVaultFile('総務/行事.md', '# 行事 ##終了\n- [x] 終わった作業\n')
    await waitIndexed('総務/行事.md', '終わった作業')
    await openFile('総務/行事.md')
    await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      editor.setCursor({ line: 0, ch: 0 })
      editor.focus()
      const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
      const el = Array.from(root.querySelectorAll('.cm-line')).find((l) => (l.textContent ?? '').includes('行事')) as HTMLElement
      const r = el.getBoundingClientRect()
      el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 40, clientY: r.top + r.height / 2 }))
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => document.querySelectorAll('.menu .menu-item').length > 0), { timeout: 3000, interval: 100 })
    await browser.execute(() => {
      const item = Array.from(document.querySelectorAll('.menu .menu-item')).find(
        (e) => (e.querySelector('.menu-item-title')?.textContent ?? '').trim() === 'しまう',
      ) as HTMLElement
      item.click()
      return null
    })
    expect(await waitFile('総務/完了/行事.md')).toContain('# 行事 ##終了')
  })
})
