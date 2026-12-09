import { browser, expect } from '@wdio/globals'
import { openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ガントは Shadow DOM の中に描く（TASK-33）。探すのは window.mwq・mwqa
before(async () => {
  await installShadowQuery()
})

// ファイルの行（TASK-103）を出さない設定で、前の形（ファイルの行がない 8 行など）を確かめる（TASK-105）。
// 既定（出す）の形は gantt-special.e2e.ts の場面 3。ここの期待は 1 つも変えていない。
before(async () => {
  await browser.execute(async () => {
    const p = (window as any).app.plugins.plugins['mywork']
    p.settings.gantt.showFileRows = false
    await p.applySettings()
    return null
  })
})
after(async () => {
  await browser.execute(async () => {
    const p = (window as any).app.plugins.plugins['mywork']
    p.settings.gantt.showFileRows = true
    await p.applySettings()
    return null
  })
})

const SHELF = '案件/社内システム.md'
const TRIAL = '案件/ガント試験.md'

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
  const visible = () => browser.execute(() => (((window as unknown as MwWin).mwq('.mw-gantt-host') as HTMLElement | null)?.getBoundingClientRect().width ?? 0) > 0)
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
  return browser.execute(() => ((window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-row"]')).map((e) => (e as HTMLElement).dataset.id ?? ''))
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

/**
 * 日付の、画面上の真ん中の x。ガントが描いた日のマス（gantt-grid-cell の data-start）の位置から取る
 * （1 日の幅・左端の日はガントの決まりで変わるため、計算しない）。
 */
async function dayX(date: string): Promise<number> {
  return browser.execute((d: string) => {
    const cell = (window as unknown as MwWin).mwq(`.mw-gantt-host [data-testid="gantt-grid-cell"][data-start^="${d}"]`) as HTMLElement
    const r = cell.getBoundingClientRect()
    return Math.round(r.left + r.width / 2)
  }, date)
}

/** 行（id）の縦の真ん中の y */
async function rowY(id: string): Promise<number> {
  return browser.execute((i: string) => {
    const r = ((window as unknown as MwWin).mwq(`.mw-gantt-host [data-testid="gantt-row"][data-id="${i}"]`) as HTMLElement).getBoundingClientRect()
    return Math.round(r.top + r.height / 2)
  }, id)
}

/**
 * 窓の中に見えている日のマスのうち、x より 60px 以上右にある最初のマス（日付と真ん中の x）。
 * 試験の窓は狭く（1024px）、今日の数日後のマスは窓の外になることがあるので、見えているマスから選ぶ。
 */
async function visibleDayRightOf(x: number): Promise<{ date: string; x: number }> {
  const r = await browser.execute((fromX: number) => {
    const cells = (window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-grid-cell"]') as HTMLElement[]
    for (const c of cells) {
      const b = c.getBoundingClientRect()
      const cx = Math.round(b.left + b.width / 2)
      if (cx >= fromX + 60 && cx < window.innerWidth - 5) return { date: (c.dataset.start ?? '').slice(0, 10), x: cx }
    }
    return null
  }, x)
  if (!r) throw new Error(`x=${x} の右に、見えている日のマスがない`)
  return r
}

/** 日付のない行（id）の名前（gantt-undated）の真ん中の点（つかむ点） */
async function undatedPoint(id: string): Promise<{ x: number; y: number }> {
  return browser.execute((i: string) => {
    const el = (window as unknown as MwWin).mwq(`.mw-gantt-host [data-testid="gantt-row"][data-id="${i}"] [data-testid="gantt-undated"]`) as HTMLElement
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + Math.min(20, r.width / 2)), y: Math.round(r.top + r.height / 2) }
  }, id)
}

async function drag(from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  try {
    await browser
      .action('pointer', { parameters: { pointerType: 'mouse' } })
      .move({ x: from.x, y: from.y })
      .down()
      .move({ x: Math.round((from.x + to.x) / 2), y: to.y })
      .move({ x: to.x, y: to.y })
      .up()
      .perform()
  } catch (e) {
    // 窓の外の点を押そうとしたときに、どの点だったかを残す
    const win = await browser.execute(() => ({ w: window.innerWidth, h: window.innerHeight }))
    throw new Error(`ドラッグできない（${from.x},${from.y} → ${to.x},${to.y}。窓 ${win.w}x${win.h}）：${(e as Error).message}`)
  }
}

describe('ガント', () => {
  before(async () => {
    await waitIndex()
    // markdownParser の M9 で、見出し「タスク」を隠す既定がなくなった。この確かめは「タスク」を隠す設定（設定ページの「所属の行に出さない見出し」）で行う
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

  it('案件の中にカーソルがなく、前に出した案件もないとき：「案件の中にカーソルを置いてから開いてください」だけが出る', async () => {
    await browser.execute(() => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.cursor = null
      p.memory.set('gantt.lastProject', null)
      return null
    })
    await openGantt()
    expect(await browser.execute(() => ((window as unknown as MwWin).mwq('[data-testid="mw-view-empty"]')?.textContent ?? '').trim())).toBe(
      '案件の中にカーソルを置いてから開いてください',
    )
    expect((await rowIds()).length).toBe(0)
    await closeGantt()
  })

  it('新基幹システム導入の中にカーソルを置いて「ガントを開く」と、案件の行と、その案件の行（設計フェーズと 6 つのタスク）が出る。「タスク」「メモ」の行は出ない', async () => {
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(8)
    const ids = await rowIds()
    expect(ids.length).toBe(8)
    // AC3: ツリーの最初の行が案件の名前。タイムラインに案件のバーが 1 つ
    const first = await browser.execute(() => ((window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-tree-title"]')?.textContent ?? '').trim())
    expect(first).toBe('新基幹システム導入')
    expect(await browser.execute(() => (window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-project-bar"]').length)).toBe(1)
    for (const t of ['設計フェーズ', '帳票レイアウト確認', '画面一覧の作成', 'Bさんに見積を依頼', '要件の確認', 'Aさんにお礼を言う', '締め日を経理に確認']) {
      expect(ids).toContain(await idOf(SHELF, t))
    }
    const titles = await browser.execute(() => ((window as unknown as MwWin).mwqa('.mw-gantt-host [data-testid="gantt-tree-title"]')).map((e) => (e.textContent ?? '').trim()))
    expect(titles).not.toContain('タスク')
    expect(titles).not.toContain('メモ')
    // 最後に出した案件が覚えられる
    expect(await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.get('gantt.lastProject'))).toEqual({
      path: SHELF,
      name: '新基幹システム導入',
    })
    await closeGantt()
  })

  // 置き換え（TASK-157。parser M97）：前は「カーソルが案件の外（棚のメモ）なら、最後に出した案件（新基幹システム導入）のまま」（8 行以上・設計フェーズが出る）。
  // 今は、H1 より前の棚のメモは、ファイル名の案件「社内システム」に属するので、カーソルがそこにあれば、その案件（案件の行＋棚のメモのタスク）が出る
  it('カーソルが H1 より前（棚のメモ）なら、ファイル名の案件「社内システム」の行（案件の行と棚のメモのタスク）が出る。新基幹システム導入の行は出ない', async () => {
    await open(SHELF)
    await cursorTo('棚のメモのタスク')
    await openGantt()
    await waitRows(2)
    const ids = await rowIds()
    // 案件の行の id は <パス>#project（0 行目がタスクのファイルでも、タスクの行 id と重ならない。TASK-157）
    expect(ids).toEqual([`${SHELF}#project`, await idOf(SHELF, '棚のメモのタスク')])
    expect(ids).not.toContain(await idOf(SHELF, '設計フェーズ'))
    await closeGantt()
  })

  it('カーソルが別の案件へ移ると、ガントの行がその案件になる', async () => {
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(8)
    // ガントを開いたまま、エディタのタブへ戻ってカーソルを動かす
    await open(SHELF)
    await cursorTo('端末の見積を取る')
    await browser.waitUntil(async () => (await rowIds()).length === 2, { timeout: 5000, interval: 100, timeoutMsg: '行が勤怠システムの更新にならない' })
    // いちばん上は案件の行（勤怠システムの更新）、その下にタスク
    expect((await rowIds())[1]).toBe(await idOf(SHELF, '端末の見積を取る'))
    await closeGantt()
  })

  it('「対象」→「いま開いているファイル」で、そのファイルの全部の案件（閉じた案件を除く）が案件ごとのまとまりの行で出る（前の「この棚の全案件」）', async () => {
    await open(SHELF)
    await cursorTo('画面一覧の作成')
    await openGantt()
    await waitRows(8)
    // 「対象」の行（ビューの部品の外）のボタンを押し、メニューの「いま開いているファイル」を選ぶ
    await browser.execute(() => {
      const host = document.querySelector('.mw-gantt-host .mw-scope-host') as HTMLElement
      ;(host.shadowRoot!.querySelector('[data-testid="mw-scope-button"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!(document.querySelector('.mw-gantt-host .mw-scope-host') as HTMLElement).shadowRoot!.querySelector('[data-testid="mw-scope-menu"]')), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '「対象」のメニューが開かない',
    })
    await browser.execute(() => {
      const root = (document.querySelector('.mw-gantt-host .mw-scope-host') as HTMLElement).shadowRoot!
      ;(root.querySelector('[data-testid="mw-scope-item"][data-id="file"]') as HTMLElement).click()
      return null
    })
    // 置き換え（TASK-157。parser M97）：前は 案件 2 つ（新基幹システム導入・勤怠システムの更新）＋ 7 ＋ 1 行 = 10 行 → 今は、ファイル名の案件「社内システム」（案件の行＋棚のメモのタスク）の 2 行が加わり 12 行
    await browser.waitUntil(async () => (await rowIds()).length === 12, { timeout: 5000, interval: 100, timeoutMsg: '棚の全案件にならない' })
    const ids = await rowIds()
    expect(ids).toContain(`${SHELF}#project`)
    expect(ids).toContain(await idOf(SHELF, '棚のメモのタスク'))
    expect(ids).toContain(await idOf(SHELF, '# 新基幹システム導入'))
    expect(ids).toContain(await idOf(SHELF, '# 勤怠システムの更新'))
    expect(ids).not.toContain(await idOf(SHELF, '# 古い案件'))
    // 範囲はビューごとに覚えている。あとの確かめは「いまの案件」なので、戻しておく
    await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.set('gantt.scope', { type: 'project' }))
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

  // ganttchart の TASK-19 で「なぞる」はなくなり、日付のない行の名前（gantt-undated）をつかんでマスに置くようになった。
  // 置くと、そのマスの 1 マス分（日の目盛りでは、その日）を書く。書く先は、想定期間を出していれば @想定期間、隠していれば @実施日時。
  it('日付のない行の名前をつかんで、右のマスに置くと、md にそのマスの日の @想定期間 が書かれる', async () => {
    const id = await idOf(TRIAL, '日付なしの行')
    const from = await undatedPoint(id)
    const day = await visibleDayRightOf(from.x)
    const d = day.date
    await drag(from, { x: day.x, y: await rowY(id) })
    await browser.waitUntil(async () => (await mdText(TRIAL)).includes('@想定期間'), { timeout: 5000, interval: 100, timeoutMsg: '想定期間が書かれない' })
    expect(await mdText(TRIAL)).toBe(`# ガント試験\n## タスク\n- [ ] 日付なしの行\n  - @想定期間: ${d}\n- [ ] 別の行\n`)
  })

  it('表示で想定期間を隠して開き直し、別の行の名前を置くと、md に @実施日時 が書かれる', async () => {
    // 表示の絞り込みは、覚えておく値 gantt.filter（ganttchart が読む）。想定期間を隠して、ガントを開き直す
    await browser.execute(() => {
      ;(window as any).app.plugins.plugins['mywork'].memory.set('gantt.filter', { plan: false, schedule: true })
      return null
    })
    await closeGantt()
    await openGantt()
    await waitRows(2)
    try {
      const id = await idOf(TRIAL, '別の行')
      const from = await undatedPoint(id)
      const day = await visibleDayRightOf(from.x)
      const d = day.date
      await drag(from, { x: day.x, y: await rowY(id) })
      await browser.waitUntil(async () => (await mdText(TRIAL)).includes('@実施日時'), { timeout: 5000, interval: 100, timeoutMsg: '実施日時が書かれない' })
      expect(await mdText(TRIAL)).toContain(`- [ ] 別の行\n  - @実施日時: ${d}\n`)
    } finally {
      // 表示を元に戻す（ほかの試験に残さない）
      await browser.execute(() => {
        ;(window as any).app.plugins.plugins['mywork'].memory.set('gantt.filter', undefined)
        return null
      })
      await closeGantt()
      await openGantt()
      await waitRows(2)
    }
  })

  it('行の右クリック「ここを期限にする」で、その行のタスクの @期限 が押した日になる', async () => {
    const t = await today()
    const d = await addDays(t, 5)
    const id = await idOf(TRIAL, '日付なしの行')
    const x = await dayX(d)
    const y = await rowY(id)
    // ガントは、右ボタンを押して動かさずに離したときにメニューを出す（ganttchart の Timeline の onTimelineDown。contextmenu では出さない）
    await browser.execute(
      (i: string, cx: number, cy: number) => {
        const row = (window as unknown as MwWin).mwq(`.mw-gantt-host [data-testid="gantt-row"][data-id="${i}"]`) as HTMLElement
        const init = { bubbles: true, composed: true, cancelable: true, button: 2, buttons: 2, clientX: cx, clientY: cy, pointerType: 'mouse' }
        row.dispatchEvent(new PointerEvent('pointerdown', init))
        window.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }))
        return null
      },
      id,
      x,
      y,
    )
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-menu"]')), { timeout: 3000, interval: 100, timeoutMsg: 'ガントの右クリックのメニューが出ない' })
    const labels = await browser.execute(() => ((window as unknown as MwWin).mwqa('[data-testid="mw-menu-item"]')).map((e) => (e.textContent ?? '').trim()))
    expect(labels).toContain('ここを期限にする')
    await browser.execute(() => {
      const item = ((window as unknown as MwWin).mwqa('[data-testid="mw-menu-item"]')).find((e) => (e.textContent ?? '').trim() === 'ここを期限にする') as HTMLElement
      item.click()
      return null
    })
    await browser.waitUntil(async () => (await mdText(TRIAL)).includes('@期限'), { timeout: 5000, interval: 100, timeoutMsg: '期限が書かれない' })
    expect(await mdText(TRIAL)).toContain(`  - @期限: ${d}\n`)
  })

  it('「次の区切りがありません ・ 置く」で区切りを置く小さな画面が出て、名前と日付を入れると区切りが足される', async () => {
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-milestone-hint"]')), {
      timeout: 4000,
      interval: 100,
      timeoutMsg: '区切りがない知らせが出ない',
    })
    expect(await browser.execute(() => ((window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-milestone-hint"]')?.textContent ?? '').replace(/\s+/g, ''))).toBe(
      '次の区切りがありません・置く',
    )
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-milestone-hint"] button') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.mw-milestone')), { timeout: 3000, interval: 100, timeoutMsg: '区切りを置く画面が出ない' })
    const date = await addDays(await today(), 10)
    await browser.execute((d: string) => {
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-name"]') as HTMLInputElement).value = '設計'
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-date"]') as HTMLInputElement).value = d
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-ok"]') as HTMLElement).click()
      return null
    }, date)
    await browser.waitUntil(async () => (await mdText(TRIAL)).includes('- 設計\n'), { timeout: 5000, interval: 100, timeoutMsg: '区切りが足されない' })
    expect(await mdText(TRIAL)).toContain(`- 設計\n  - @期限: ${date}\n`)
  })
})

describe('ガントの見た目（設定の gantt.look。ガントの小窓と設定ページで同じ 1 つのデータ）', () => {
  const settingsNow = () => browser.execute(() => JSON.parse(JSON.stringify((window as any).app.plugins.plugins['mywork'].settings.gantt.look)))

  /** 設定ページを開き、欄（testid）の値を返す・入れる。設定ページの要素は、activeTab.containerEl の中から探す */
  async function openSettings(): Promise<void> {
    await browser.execute(() => {
      const s = (window as any).app.setting
      s.open()
      s.openTabById('mywork')
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => !!(window as any).app.setting.activeTab?.containerEl?.querySelector('[data-testid="mw-set-gantt-rowPx"]')),
      { timeout: 5000, interval: 100, timeoutMsg: '設定画面にガントの見た目が出ない' },
    )
  }
  const closeSettings = () => browser.execute(() => { (window as any).app.setting.close(); return null })
  const field = (id: string) =>
    browser.execute((i: string) => ((window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="${i}"]`) as HTMLInputElement).value, id)
  const setField = (id: string, v: string) =>
    browser.execute(
      (i: string, value: string) => {
        const el = (window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="${i}"]`) as HTMLInputElement
        el.value = value
        el.dispatchEvent(new Event('change', { bubbles: true }))
        return null
      },
      id,
      v,
    )
  const errorText = (id: string) =>
    browser.execute((i: string) => ((window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="mw-err-${i}"]`)?.textContent ?? '').trim(), id)

  /** ガントの行の高さ・文字の大きさ（Shadow DOM の中の、実際の寸法） */
  const rowHeight = () =>
    browser.execute(() => ((window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-row"]') as HTMLElement).getBoundingClientRect().height)
  const treeFont = () =>
    browser.execute(() => getComputedStyle((window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-tree-title"]') as HTMLElement).fontSize)

  async function openLookMenu(): Promise<void> {
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-filter-open"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-look-row"]')), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '「表示」の小窓が開かない',
    })
  }
  /** 小窓の、見た目の項目（testid）の ＋（plus）か −（minus）を押す */
  const step = (id: string, plus: boolean) =>
    browser.execute(
      (i: string, p: boolean) => {
        const btns = (window as unknown as MwWin).mwqa(`.mw-gantt-host [data-testid="${i}"] button`) as HTMLElement[]
        btns[p ? 1 : 0].click()
        return null
      },
      id,
      plus,
    )

  before(async () => {
    await waitIndex()
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.gantt.look = {}
      await p.applySettings()
      return null
    })
    await open(SHELF)
    await cursorTo('画面一覧の作成')
  })

  after(async () => {
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.gantt.look = {}
      await p.applySettings()
      return null
    })
    await closeGantt()
  })

  it('AC4・5: 小窓で行の高さの ＋ を 2 回 → 28px。設定の gantt.look に入り、開き直しても同じで、設定ページの「行の高さ（px）」が 28', async () => {
    await openGantt()
    await waitRows(8)
    await openLookMenu()
    await step('gantt-look-row', true)
    await step('gantt-look-row', true)
    await browser.waitUntil(async () => (await rowHeight()) === 28, { timeout: 3000, interval: 100, timeoutMsg: '行が 28px にならない' })
    // ganttchart の stepLook は、ほかの 2 つも今の数（既定）で埋めた look を返す
    expect(await settingsNow()).toMatchObject({ rowPx: 28 })
    await closeGantt()
    await openGantt()
    await waitRows(8)
    expect(await rowHeight()).toBe(28)
    await openSettings()
    expect(await field('mw-set-gantt-rowPx')).toBe('28')
    await closeSettings()
  })

  it('AC5: 設定ページで「文字の大きさ（px）」を 14 にすると、開いているガントの文字が 14px になる。小窓の数も 14', async () => {
    await openGantt()
    await waitRows(8)
    await openSettings()
    await setField('mw-set-gantt-fontPx', '14')
    await closeSettings()
    await openGantt()
    // ツリーの文字は 14 の 14/12 倍（ganttchart の決まり）。設定の値が出ていることを、小窓の数で確かめる
    await browser.waitUntil(async () => (await settingsNow()).fontPx === 14, { timeout: 3000, interval: 100 })
    await openLookMenu()
    const shown = await browser.execute(
      () => ((window as unknown as MwWin).mwq('.mw-gantt-host [data-testid="gantt-look-font"] .gantt-step-value') as HTMLElement).textContent?.trim(),
    )
    expect(shown).toBe('14')
    expect(parseFloat(await treeFont())).toBeCloseTo((14 * 14) / 12, 1)
  })

  it('範囲の外の数（行の高さ 100）は、赤い文を出し、前の値（28）に戻す。空にすると既定に戻り、設定の値が消える', async () => {
    await openSettings()
    await setField('mw-set-gantt-rowPx', '100')
    expect(await errorText('gantt-rowPx')).not.toBe('')
    expect(await field('mw-set-gantt-rowPx')).toBe('28')
    expect((await settingsNow()).rowPx).toBe(28)
    await setField('mw-set-gantt-rowPx', '')
    expect((await settingsNow()).rowPx).toBeUndefined()
    await closeSettings()
  })

  it('小窓の「元に戻す」で、設定の gantt.look が {} になる', async () => {
    // 前の確かめで小窓が開いたままなので、ガントを開き直してから開く
    await closeGantt()
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.gantt.look = { rowPx: 28 }
      await p.applySettings()
      return null
    })
    await openGantt()
    await waitRows(8)
    await openLookMenu()
    await browser.execute(() => {
      const btn = ((window as unknown as MwWin).mwqa('.mw-gantt-host .mw-togglemenu-reset') as HTMLElement[])[0]
      btn.click()
      return null
    })
    await browser.waitUntil(async () => Object.keys(await settingsNow()).length === 0, { timeout: 3000, interval: 100, timeoutMsg: 'look が {} にならない' })
  })
})
