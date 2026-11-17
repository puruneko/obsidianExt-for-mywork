import { browser, expect } from '@wdio/globals'
import { openFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 「対象」の行（TASK-52）：4 つのビューの 1 段上に、ビューの部品の外にある行を置き、ガントに範囲を当てる

before(async () => {
  await installShadowQuery()
})

const SHELF = '案件/社内システム.md'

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
    { timeout: 5000, interval: 100, timeoutMsg: `${path} のエディタが開かない` },
  )
}

async function cursorTo(text: string): Promise<void> {
  await browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const line = (editor.getValue().split('\n') as string[]).findIndex((l) => l.includes(t))
    editor.setCursor({ line, ch: 0 })
    editor.focus()
    return null
  }, text)
}

type ViewKind = 'gantt' | 'calendar' | 'dashboard' | 'kanban'

/** ビューを開き、前に出るまで待つ（閉じた直後は、Obsidian が前のタブへ戻すことがあるので、見えるまで繰り返す） */
async function openView(v: ViewKind): Promise<void> {
  const visible = () => browser.execute((k: string) => (((window as unknown as MwWin).mwq(`.mw-${k}-host`) as HTMLElement | null)?.getBoundingClientRect().width ?? 0) > 0, v)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await browser.execute((k: string) => {
      ;(window as any).app.commands.executeCommandById(`mywork:open-${k}`)
      return null
    }, v)
    try {
      await browser.waitUntil(visible, { timeout: 1500, interval: 100 })
      await browser.pause(400)
      if (await visible()) return
    } catch {
      // もう一度
    }
  }
  throw new Error(`${v} が前に出ない`)
}

async function closeView(v: ViewKind): Promise<void> {
  await browser.execute((k: string) => {
    ;(window as any).app.workspace.detachLeavesOfType(`mywork-${k}`)
    return null
  }, v)
}

/** 「対象」の行の中のボタンの shadowRoot を返す関数の文（browser.execute の中で使う） */
const ROOT = (v: ViewKind) => `(document.querySelector('.mw-${v}-host .mw-scope-host') as HTMLElement).shadowRoot!`

async function waitScopeBar(v: ViewKind): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute((k: string) => !!(document.querySelector(`.mw-${k}-host .mw-scope-host`) as HTMLElement | null)?.shadowRoot?.querySelector('[data-testid="mw-scope-button"]'), v),
    { timeout: 5000, interval: 100, timeoutMsg: `${v} の「対象」のボタンが出ない` },
  )
}

/** ボタンの文字（名前・数・絞っているか） */
async function buttonInfo(v: ViewKind): Promise<{ name: string; count: string; narrowed: string | null }> {
  return browser.execute((k: string) => {
    const root = (document.querySelector(`.mw-${k}-host .mw-scope-host`) as HTMLElement).shadowRoot!
    const b = root.querySelector('[data-testid="mw-scope-button"]') as HTMLElement
    return {
      name: (b.querySelector('.mw-scope-name')?.textContent ?? '').trim(),
      count: (b.querySelector('.mw-scope-count')?.textContent ?? '').trim(),
      narrowed: b.getAttribute('data-narrowed'),
    }
  }, v)
}

async function openMenu(v: ViewKind): Promise<void> {
  await browser.execute((k: string) => {
    const root = (document.querySelector(`.mw-${k}-host .mw-scope-host`) as HTMLElement).shadowRoot!
    ;(root.querySelector('[data-testid="mw-scope-button"]') as HTMLElement).click()
    return null
  }, v)
  await browser.waitUntil(
    async () => browser.execute((k: string) => !!(document.querySelector(`.mw-${k}-host .mw-scope-host`) as HTMLElement).shadowRoot!.querySelector('[data-testid="mw-scope-menu"]'), v),
    { timeout: 3000, interval: 100, timeoutMsg: '「対象」のメニューが開かない' },
  )
}

async function menuLabels(v: ViewKind): Promise<string[]> {
  return browser.execute(
    (k: string) =>
      Array.from(((document.querySelector(`.mw-${k}-host .mw-scope-host`) as HTMLElement).shadowRoot!).querySelectorAll('[data-testid="mw-scope-item"] .mw-scope-item-label')).map((e) => (e.textContent ?? '').trim()),
    v,
  )
}

/** メニューの行（id）を押す。メニューが開いていなければ開く */
async function pickItem(v: ViewKind, id: string): Promise<void> {
  await openMenu(v)
  await browser.execute(
    (k: string, i: string) => {
      const root = (document.querySelector(`.mw-${k}-host .mw-scope-host`) as HTMLElement).shadowRoot!
      ;(root.querySelector(`[data-testid="mw-scope-item"][data-id="${i}"]`) as HTMLElement).click()
      return null
    },
    v,
    id,
  )
}

/** フォルダの候補の小窓で、label の候補を選ぶ */
async function chooseSuggestion(label: string): Promise<void> {
  await browser.waitUntil(async () => browser.execute(() => document.querySelectorAll('.prompt .suggestion-item').length > 0), { timeout: 4000, interval: 100, timeoutMsg: '候補の小窓が出ない' })
  await browser.execute((l: string) => {
    const item = Array.from(document.querySelectorAll('.prompt .suggestion-item')).find((e) => (e.textContent ?? '').trim() === l) as HTMLElement
    if (!item) throw new Error(`候補にない: ${l}`)
    item.click()
    return null
  }, label)
  await browser.waitUntil(async () => browser.execute(() => document.querySelectorAll('.prompt .suggestion-item').length === 0), { timeout: 3000, interval: 100 })
}

/** ガントの行の題の一覧（上から） */
async function ganttTitles(): Promise<string[]> {
  return browser.execute(() => ((window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-tree-title"]')).map((e) => (e.textContent ?? '').trim()))
}

async function waitGanttTitles(pred: (t: string[]) => boolean, msg: string): Promise<void> {
  await browser.waitUntil(async () => pred(await ganttTitles()), { timeout: 5000, interval: 100, timeoutMsg: msg })
}

async function memoryOf(key: string): Promise<unknown> {
  return browser.execute((k: string) => (window as any).app.plugins.plugins['mywork'].memory.get(k), key)
}

async function setMemory(key: string, value: unknown): Promise<void> {
  await browser.execute((k: string, v: unknown) => (window as any).app.plugins.plugins['mywork'].memory.set(k, v), key, value)
}

describe('「対象」の行（ガント）', () => {
  before(async () => {
    await waitIndex()
    await setMemory('gantt.scope', undefined)
    await setMemory('scope.lastFolder', undefined)
    await setMemory('scope.lastQuery', undefined)
    // markdownParser の M9 で、見出し「タスク」を隠す既定がなくなった。行の数を、「タスク」を隠す設定で確かめる
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.parser.hiddenHeadings = ['タスク']
      await p.applySettings()
      return null
    })
  })

  afterEach(async () => {
    await browser.keys(['Escape'])
  })

  it('AC1: 「対象」の行が、ガントの部品の入れ物（.mw-shadow-host）の前の兄弟の中にあり、高さ 34px・背景 --mw-surface-2。ボタンの文字は「案件：<カーソルの案件>」', async () => {
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openView('gantt')
    await waitScopeBar('gantt')
    const info = await browser.execute(() => {
      const bar = document.querySelector('.mw-gantt-host [data-testid="mw-scope-bar"]') as HTMLElement
      const body = bar.nextElementSibling as HTMLElement
      const probe = document.createElement('span')
      probe.style.background = 'var(--mw-surface-2)'
      document.body.appendChild(probe)
      const surface = getComputedStyle(probe).backgroundColor
      probe.remove()
      return {
        height: bar.getBoundingClientRect().height,
        background: getComputedStyle(bar).backgroundColor,
        surface,
        bodyHasChart: !!body.querySelector(':scope > .mw-shadow-host'),
        barHasChart: !!bar.querySelector('.mw-shadow-host'),
      }
    })
    expect(info.height).toBe(34)
    expect(info.background).toBe(info.surface)
    expect(info.bodyHasChart).toBe(true)
    expect(info.barHasChart).toBe(false)
    expect((await buttonInfo('gantt')).name).toBe('案件：新基幹システム導入')
  })

  it('AC2: メニューに Vault 全体・フォルダ…・条件…・いま開いているファイル・いまの案件 が、この順で出る', async () => {
    await openMenu('gantt')
    expect(await menuLabels('gantt')).toEqual(['Vault 全体', 'フォルダ…', '条件…', 'いま開いているファイル', 'いまの案件'])
    await browser.keys(['Escape'])
  })

  it('AC3・AC4: Vault 全体 → 全部の閉じていない案件の行が出る。ボタンは「Vault 全体」・色なし', async () => {
    await pickItem('gantt', 'vault')
    await waitGanttTitles((t) => t.includes('旧案件') && t.includes('新基幹システム導入') && t.includes('勤怠システムの更新'), 'Vault 全体の案件が出ない')
    const titles = await ganttTitles()
    expect(titles).not.toContain('古い案件') // 閉じた案件
    const b = await buttonInfo('gantt')
    expect(b.name).toBe('Vault 全体')
    expect(b.narrowed).toBe('false')
    expect(b.count).toBe('')
  })

  it('AC3・AC4: フォルダ… → 候補の小窓 → 案件 → 案件/ の下の案件だけ。ボタンは「フォルダ：案件」・色つき・「・ 案件 n」', async () => {
    await pickItem('gantt', 'folder')
    await chooseSuggestion('案件/')
    await waitGanttTitles((t) => !t.includes('旧案件') && t.includes('新基幹システム導入'), '案件/ の下の案件だけにならない')
    const b = await buttonInfo('gantt')
    expect(b.name).toBe('フォルダ：案件')
    expect(b.narrowed).toBe('true')
    expect(b.count).toMatch(/^・ 案件 \d+$/)
    expect(await memoryOf('scope.lastFolder')).toBe('案件/')
    // 2 回目からは、小窓を出さずに、覚えたフォルダにする
    await pickItem('gantt', 'vault')
    await waitGanttTitles((t) => t.includes('旧案件'), 'Vault 全体に戻らない')
    await pickItem('gantt', 'folder')
    await waitGanttTitles((t) => !t.includes('旧案件'), '覚えたフォルダにならない')
    expect(await browser.execute(() => document.querySelectorAll('.prompt .suggestion-item').length)).toBe(0)
  })

  it('AC3: いま開いているファイル → そのファイルの全部の案件。別の md を開くと、そのファイルの案件に変わる', async () => {
    await open(SHELF)
    await pickItem('gantt', 'file')
    await waitGanttTitles((t) => t.includes('新基幹システム導入') && t.includes('勤怠システムの更新') && !t.includes('旧案件'), 'そのファイルの全案件にならない')
    expect((await buttonInfo('gantt')).name).toBe('ファイル：社内システム.md')
    await open('古い書き方.md')
    await waitGanttTitles((t) => t.includes('旧案件') && !t.includes('新基幹システム導入'), '別の md を開いても変わらない')
    expect((await buttonInfo('gantt')).name).toBe('ファイル：古い書き方.md')
  })

  it('AC5: 範囲に当たる案件がないとき、空の文が出て、「Vault 全体に戻す」で戻る', async () => {
    await setMemory('gantt.scope', { type: 'query', name: 'ない名前の条件' })
    await browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index && null)
    await closeView('gantt')
    await open(SHELF)
    await openView('gantt')
    await waitScopeBar('gantt')
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-view-empty"]')), { timeout: 5000, interval: 100, timeoutMsg: '空の文が出ない' })
    expect(await browser.execute(() => ((window as unknown as MwWin).mwq('[data-testid="mw-view-empty"]')?.textContent ?? '').trim())).toBe('対象：条件「ない名前の条件」が見つかりません ・ Vault 全体に戻す')
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('[data-testid="mw-view-empty-reset"]') as HTMLElement).click()
      return null
    })
    await waitGanttTitles((t) => t.includes('旧案件') && t.includes('新基幹システム導入'), 'Vault 全体に戻らない')
    expect((await buttonInfo('gantt')).name).toBe('Vault 全体')
    expect(await memoryOf('gantt.scope')).toEqual({ type: 'vault' })
  })

  it('AC6: 範囲は開き直しても同じ。カレンダーの「対象」はビューごとに別で「Vault 全体」', async () => {
    await pickItem('gantt', 'file')
    await open(SHELF)
    await closeView('gantt')
    await openView('gantt')
    await waitScopeBar('gantt')
    expect((await buttonInfo('gantt')).name).toBe('ファイル：社内システム.md')
    expect(await memoryOf('gantt.scope')).toEqual({ type: 'file' })
    await openView('calendar')
    await waitScopeBar('calendar')
    expect((await buttonInfo('calendar')).name).toBe('Vault 全体')
    expect(await memoryOf('calendar.scope')).toBeFalsy()
  })

  it('AC7: タイトルバーに「この棚の全案件」のボタンがない', async () => {
    await openView('gantt')
    const has = await browser.execute(() => !!document.querySelector('.view-action[aria-label="この棚の全案件"]'))
    expect(has).toBe(false)
    await setMemory('gantt.scope', { type: 'project' })
  })
})

describe('「対象」の行（カレンダー・ダッシュボード・かんばん）', () => {
  before(async () => {
    // 最後に選んだフォルダ・条件は 4 つのビューで共通なので、覚えていない状態から始める
    await setMemory('scope.lastFolder', undefined)
    await setMemory('scope.lastQuery', undefined)
    // 前の確かめで開いたカレンダーは、覚えていたフォルダで描いてあるので、閉じて開き直す
    await closeView('calendar')
  })

  for (const v of ['calendar', 'dashboard', 'kanban'] as const) {
    it(`AC1: ${v} の「対象」の行が、部品の外・上にあり（高さ 34px）、ボタンは「Vault 全体」。メニューは 4 つ（いまの案件は出さない）`, async () => {
      await openView(v)
      await waitScopeBar(v)
      const info = await browser.execute((k: string) => {
        const bar = document.querySelector(`.mw-${k}-host [data-testid="mw-scope-bar"]`) as HTMLElement
        const body = bar.nextElementSibling as HTMLElement
        return { height: bar.getBoundingClientRect().height, chartInBody: !!body.querySelector(':scope > .mw-shadow-host'), chartInBar: !!bar.querySelector('.mw-shadow-host') }
      }, v)
      expect(info).toEqual({ height: 34, chartInBody: true, chartInBar: false })
      expect((await buttonInfo(v)).name).toBe('Vault 全体')
      await openMenu(v)
      expect(await menuLabels(v)).toEqual(['Vault 全体', 'フォルダ…', '条件…', 'いま開いているファイル'])
      await browser.keys(['Escape'])
    })
  }
})
