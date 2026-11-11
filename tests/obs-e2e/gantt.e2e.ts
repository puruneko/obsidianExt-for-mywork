import { browser, expect } from '@wdio/globals'
import { openFile, writeVaultFile } from './helpers/obsidian-helpers'

const SHELF = '案件/社内システム.md'
const TRIAL = '案件/ガント試験.md'

/** ガントの 1 日の幅（目盛りが日のとき。ガントの tests/e2e/paint.spec.ts と同じ決まり） */
const DAY_PX = 28

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

/** PC の今日（'YYYY-MM-DD'） */
async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

/** 今日から n 日後（'YYYY-MM-DD'） */
async function addDays(date: string, n: number): Promise<string> {
  return browser.execute(
    (d: string, k: number) => {
      const t = new Date(`${d}T00:00:00`)
      t.setDate(t.getDate() + k)
      const p = (x: number) => String(x).padStart(2, '0')
      return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`
    },
    date,
    n,
  )
}

/** 開いている md（path）のエディタの文字 */
async function mdText(path: string): Promise<string> {
  return browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    return (leaf ? leaf.view.editor.getValue() : '') as string
  }, path)
}

/** md（path）の、text を含む行にカーソルを置く（ガントは、アクティブな md のカーソルのある案件を出す） */
async function cursorTo(text: string): Promise<void> {
  await browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const line = (editor.getValue().split('\n') as string[]).findIndex((l) => l.includes(t))
    editor.setCursor({ line, ch: 0 })
    editor.focus()
    return null
  }, text)
}

/** md を開き、エディタに出るまで待つ（openFile は、開き終わる前に返ることがある。あとでガントが隠れるのを防ぐ） */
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

/**
 * 「ガントを開く」を実行し、ガントが前に出る（見える）まで待つ。
 * ガントを閉じた直後に開くと、Obsidian が閉じたあとの「前のタブへ戻す」を少し遅れて行い、ガントが隠れることがある。
 * そのときは、もう一度「ガントを開く」（開いていれば前に出す）。
 */
async function openGantt(): Promise<void> {
  const visible = () => browser.execute(() => ((document.querySelector('.mw-gantt-host') as HTMLElement | null)?.getBoundingClientRect().width ?? 0) > 0)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:open-gantt')
      return null
    })
    try {
      await browser.waitUntil(visible, { timeout: 1500, interval: 100 })
      // 少し待っても、前に出たまま
      await browser.pause(400)
      if (await visible()) return
    } catch {
      // もう一度
    }
  }
  throw new Error('ガントが前に出ない')
}

async function closeGantt(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.workspace.detachLeavesOfType('mywork-gantt')
    return null
  })
}

/** 出ている行の data-id の一覧 */
async function rowIds(): Promise<string[]> {
  return browser.execute(() => Array.from(document.querySelectorAll('.mw-gantt-host [data-testid="gantt-row"]')).map((e) => (e as HTMLElement).dataset.id ?? ''))
}

async function waitRows(min: number): Promise<void> {
  await browser.waitUntil(async () => (await rowIds()).length >= min, { timeout: 5000, interval: 100, timeoutMsg: 'ガントの行が出ない' })
}

/** 行の id（<パス>#<行>）。md の中の、題を含む行の番号から作る */
async function idOf(path: string, title: string): Promise<string> {
  const text = await mdText(path)
  const line = text.split('\n').findIndex((l) => l.includes(title))
  return `${path}#${line}`
}

/** 日付の、画面上の真ん中の x（タイムラインの左端が、今日の 7 日前） */
async function dayX(date: string): Promise<number> {
  const t = await today()
  const from = await addDays(t, -7)
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000)
  const left = await browser.execute(() => (document.querySelector('.mw-gantt-host [data-testid="gantt-timeline"]') as HTMLElement).getBoundingClientRect().left)
  return Math.round(left + days * DAY_PX + DAY_PX / 2)
}

/** 行（id）の縦の真ん中の y */
async function rowY(id: string): Promise<number> {
  return browser.execute((i: string) => {
    const r = (document.querySelector(`.mw-gantt-host [data-testid="gantt-row"][data-id="${i}"]`) as HTMLElement).getBoundingClientRect()
    return Math.round(r.top + r.height / 2)
  }, id)
}

async function drag(from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  await browser
    .action('pointer', { parameters: { pointerType: 'mouse' } })
    .move({ x: from.x, y: from.y })
    .down()
    .move({ x: Math.round((from.x + to.x) / 2), y: to.y })
    .move({ x: to.x, y: to.y })
    .up()
    .perform()
}

describe('ガント', () => {
  before(async () => {
    await waitIndex()
  })

  afterEach(async () => {
    await browser.keys(['Escape'])
  })

  it('案件の中にカーソルがなく、前に出した案件もないとき：「案件の中にカーソルを置いてから開いてください」だけが出る', async () => {
    await browser.execute(() => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.cursor = null
      p.memory.set('gantt.lastProject', null)
      return null
    })
    await openGantt()
    expect(await browser.execute(() => (document.querySelector('[data-testid="mw-gantt-empty"]')?.textContent ?? '').trim())).toBe(
      '案件の中にカーソルを置いてから開いてください',
    )
    expect((await rowIds()).length).toBe(0)
    await closeGantt()
  })

  it('新基幹システム導入の中にカーソルを置いて「ガントを開く」と、その案件の行（設計フェーズと 6 つのタスク）が出る。「タスク」「メモ」の行は出ない', async () => {
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(7)
    const ids = await rowIds()
    expect(ids.length).toBe(7)
    for (const t of ['設計フェーズ', '帳票レイアウト確認', '画面一覧の作成', 'Bさんに見積を依頼', '要件の確認', 'Aさんにお礼を言う', '締め日を経理に確認']) {
      expect(ids).toContain(await idOf(SHELF, t))
    }
    const titles = await browser.execute(() => Array.from(document.querySelectorAll('.mw-gantt-host [data-testid="gantt-tree-title"]')).map((e) => (e.textContent ?? '').trim()))
    expect(titles).not.toContain('タスク')
    expect(titles).not.toContain('メモ')
    // 最後に出した案件が覚えられる
    expect(await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.get('gantt.lastProject'))).toEqual({
      path: SHELF,
      name: '新基幹システム導入',
    })
    await closeGantt()
  })

  it('カーソルが案件の外（棚のメモ）なら、最後に出した案件のまま出る', async () => {
    await open(SHELF)
    await cursorTo('棚のメモのタスク')
    await openGantt()
    await waitRows(7)
    expect(await rowIds()).toContain(await idOf(SHELF, '設計フェーズ'))
    await closeGantt()
  })

  it('カーソルが別の案件へ移ると、ガントの行がその案件になる', async () => {
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(7)
    // ガントを開いたまま、エディタのタブへ戻ってカーソルを動かす
    await open(SHELF)
    await cursorTo('端末の見積を取る')
    await browser.waitUntil(async () => (await rowIds()).length === 1, { timeout: 5000, interval: 100, timeoutMsg: '行が勤怠システムの更新にならない' })
    expect(await rowIds()).toEqual([await idOf(SHELF, '端末の見積を取る')])
    await closeGantt()
  })

  it('右上の「この棚の全案件」で、棚の全部の案件（閉じた案件を除く）が案件ごとのまとまりの行で出る', async () => {
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(7)
    await browser.execute(() => {
      ;(document.querySelector('.workspace-leaf.mod-active .view-action[aria-label="この棚の全案件"]') as HTMLElement).click()
      return null
    })
    // 案件 2 つ（新基幹システム導入・勤怠システムの更新）＋ 7 ＋ 1 行
    await browser.waitUntil(async () => (await rowIds()).length === 10, { timeout: 5000, interval: 100, timeoutMsg: '棚の全案件にならない' })
    const ids = await rowIds()
    expect(ids).toContain(await idOf(SHELF, '# 新基幹システム導入'))
    expect(ids).toContain(await idOf(SHELF, '# 勤怠システムの更新'))
    expect(ids).not.toContain(await idOf(SHELF, '# 古い案件'))
    await closeGantt()
  })
})

describe('ガントの操作', () => {
  before(async () => {
    await waitIndex()
    // ガント専用の案件（日付のない行と、区切りのない案件）
    await writeVaultFile(TRIAL, '# ガント試験\n## タスク\n- [ ] 日付なしの行\n- [ ] 別の行\n')
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('別の行'), TRIAL),
      { timeout: 5000, interval: 100 },
    )
    await open(TRIAL)
    await cursorTo('日付なしの行')
    await openGantt()
    await waitRows(2)
  })

  it('日付のない行をなぞると、md に @想定期間 が書かれる', async () => {
    const t = await today()
    const d1 = await addDays(t, 3)
    const d2 = await addDays(t, 6)
    const id = await idOf(TRIAL, '日付なしの行')
    const y = await rowY(id)
    await drag({ x: await dayX(d1), y }, { x: await dayX(d2), y })
    await browser.waitUntil(async () => (await mdText(TRIAL)).includes('@想定期間'), { timeout: 5000, interval: 100, timeoutMsg: '想定期間が書かれない' })
    expect(await mdText(TRIAL)).toBe(`# ガント試験\n## タスク\n- [ ] 日付なしの行\n  - @想定期間: ${d1}/${d2}\n- [ ] 別の行\n`)
  })

  it('書く項目を実施日時に変えて、閉じて開き直すと、実施日時のまま（設定の gantt に残る）', async () => {
    await browser.execute(() => {
      ;(document.querySelector('.mw-gantt-host [data-testid="gantt-target"][data-target="schedule"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.gantt.writeTarget === 'schedule'),
      { timeout: 3000, interval: 100 },
    )
    // 閉じて、もう一度「ガントを開く」（カーソルは、最後にいた md の案件のまま）
    await closeGantt()
    await openGantt()
    await waitRows(2)
    expect(
      await browser.execute(() => (document.querySelector('.mw-gantt-host [data-testid="gantt-target"][data-target="schedule"]') as HTMLElement).getAttribute('aria-pressed')),
    ).toBe('true')
    expect(
      await browser.execute(() => (document.querySelector('.mw-gantt-host [data-testid="gantt-target"][data-target="plan"]') as HTMLElement).getAttribute('aria-pressed')),
    ).toBe('false')
    // 保存もされている（プラグインのデータ）
    expect(
      await browser.execute(async () => ((await (window as any).app.plugins.plugins['mywork'].loadData()).settings.gantt.writeTarget) as string),
    ).toBe('schedule')
  })

  it('実施日時に書く設定で、別の行をなぞると @実施日時 が書かれる', async () => {
    const t = await today()
    const d1 = await addDays(t, 2)
    const d2 = await addDays(t, 4)
    const id = await idOf(TRIAL, '別の行')
    const y = await rowY(id)
    await drag({ x: await dayX(d1), y }, { x: await dayX(d2), y })
    await browser.waitUntil(async () => (await mdText(TRIAL)).includes('@実施日時'), { timeout: 5000, interval: 100, timeoutMsg: '実施日時が書かれない' })
    expect(await mdText(TRIAL)).toContain(`- [ ] 別の行\n  - @実施日時: ${d1}/${d2}\n`)
  })

  it('行の右クリック「ここを期限にする」で、その行のタスクの @期限 が押した日になる', async () => {
    const t = await today()
    const d = await addDays(t, 5)
    const id = await idOf(TRIAL, '日付なしの行')
    const x = await dayX(d)
    const y = await rowY(id)
    await browser.execute(
      (i: string, cx: number, cy: number) => {
        const row = document.querySelector(`.mw-gantt-host [data-testid="gantt-row"][data-id="${i}"]`) as HTMLElement
        row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: cx, clientY: cy }))
        return null
      },
      id,
      x,
      y,
    )
    await browser.waitUntil(async () => browser.execute(() => !!document.querySelector('[data-testid="gantt-menu"]')), { timeout: 3000, interval: 100 })
    const labels = await browser.execute(() => Array.from(document.querySelectorAll('[data-testid="gantt-menu-item"]')).map((e) => (e.textContent ?? '').trim()))
    expect(labels).toContain('ここを期限にする')
    await browser.execute(() => {
      const item = Array.from(document.querySelectorAll('[data-testid="gantt-menu-item"]')).find((e) => (e.textContent ?? '').trim() === 'ここを期限にする') as HTMLElement
      item.click()
      return null
    })
    await browser.waitUntil(async () => (await mdText(TRIAL)).includes('@期限'), { timeout: 5000, interval: 100, timeoutMsg: '期限が書かれない' })
    expect(await mdText(TRIAL)).toContain(`  - @期限: ${d}\n`)
  })

  it('「次の区切りがありません ・ 置く」で区切りを置く小さな画面が出て、名前と日付を入れると区切りが足される', async () => {
    await browser.waitUntil(async () => browser.execute(() => !!document.querySelector('.mw-gantt-host [data-testid="gantt-milestone-hint"]')), {
      timeout: 4000,
      interval: 100,
      timeoutMsg: '区切りがない知らせが出ない',
    })
    expect(await browser.execute(() => (document.querySelector('.mw-gantt-host [data-testid="gantt-milestone-hint"]')?.textContent ?? '').replace(/\s+/g, ''))).toBe(
      '次の区切りがありません・置く',
    )
    await browser.execute(() => {
      ;(document.querySelector('.mw-gantt-host [data-testid="gantt-milestone-hint"] button') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!document.querySelector('.mw-milestone')), { timeout: 3000, interval: 100, timeoutMsg: '区切りを置く画面が出ない' })
    const date = await addDays(await today(), 10)
    await browser.execute((d: string) => {
      ;(document.querySelector('[data-testid="mw-milestone-name"]') as HTMLInputElement).value = '設計'
      ;(document.querySelector('[data-testid="mw-milestone-date"]') as HTMLInputElement).value = d
      ;(document.querySelector('[data-testid="mw-milestone-ok"]') as HTMLElement).click()
      return null
    }, date)
    await browser.waitUntil(async () => (await mdText(TRIAL)).includes('- 設計\n'), { timeout: 5000, interval: 100, timeoutMsg: '区切りが足されない' })
    expect(await mdText(TRIAL)).toContain(`- 設計\n  - @期限: ${date}\n`)
  })
})
