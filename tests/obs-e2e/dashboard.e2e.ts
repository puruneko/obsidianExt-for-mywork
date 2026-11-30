import { browser, $, expect } from '@wdio/globals'
import { deleteVaultFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ダッシュボードは Shadow DOM の中に描く（TASK-33）。探すのは window.mwq・mwqa
before(async () => {
  await installShadowQuery()
})

const SHELF = '案件/社内システム.md'

/** ダッシュボードを開く（開いていれば、そのタブを前に出す）。案件の行が出るまで待つ */
async function openDashboard(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.commands.executeCommandById('mywork:open-dashboard')
    return null
  })
  await browser.waitUntil(
    async () => browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]').length >= 2),
    { timeout: 5000, interval: 100, timeoutMsg: 'ダッシュボードの案件の行が出ない' },
  )
}

/** 案件の名前 → 案件の行（data-id）。ダッシュボードのタブの中だけ見る */
async function projectId(name: string): Promise<string> {
  return browser.execute((n: string) => {
    const rows = ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]'))
    const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
    return row?.getAttribute('data-id') ?? ''
  }, name)
}

/** 案件の行の中の要素（CSS セレクタ）を、クリックする */
async function clickIn(name: string, selector: string): Promise<void> {
  await browser.execute(
    (n: string, sel: string) => {
      const rows = ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]'))
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)!
      ;(row.querySelector(sel) as HTMLElement).click()
      return null
    },
    name,
    selector,
  )
}

/** 案件を開く（閉じていれば三角を押す）。表（プロパティの表）は開いたときに出る（TASK-109） */
async function openProject(name: string): Promise<void> {
  const state = () =>
    browser.execute((n: string) => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
      return row?.querySelector('.db-toggle')?.getAttribute('aria-expanded') ?? null
    }, name)
  if ((await state()) === 'false') {
    await clickIn(name, '.db-toggle')
    await browser.waitUntil(async () => (await state()) === 'true', { timeout: 3000, interval: 100, timeoutMsg: `${name} が開かない` })
  }
}

/** 案件を閉じる（開いていれば三角を押す）。開閉の覚えを、開く前の値（閉じている）に戻すため（後の spec の既定に影響させない） */
async function closeProject(name: string): Promise<void> {
  const state = () =>
    browser.execute((n: string) => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === n)
      return row?.querySelector('.db-toggle')?.getAttribute('aria-expanded') ?? null
    }, name)
  if ((await state()) === 'true') {
    await clickIn(name, '.db-toggle')
    await browser.waitUntil(async () => (await state()) === 'false', { timeout: 3000, interval: 100, timeoutMsg: `${name} が閉じない` })
  }
}

/** 案件の並び（上から）の名前 */
async function projectNames(): Promise<string[]> {
  return browser.execute(() =>
    ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"] .db-project-name')).map((e) =>
      (e.textContent ?? '').trim(),
    ),
  )
}

async function activeCursor(): Promise<{ path: string | null; line: number }> {
  return browser.execute(() => {
    const app = (window as any).app
    return { path: app.workspace.getActiveFile()?.path ?? null, line: app.workspace.activeEditor.editor.getCursor().line as number }
  })
}

describe('ダッシュボード（案件タブ）', () => {
  before(async () => {
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.projects().length >= 3),
      { timeout: 5000, interval: 100 },
    )
    await openDashboard()
  })

  it('案件タブが出て、開いている案件（新基幹システム導入・勤怠システムの更新）が並ぶ。閉じた案件は件数だけ', async () => {
    // 古い書き方.md（案件/ の外）の「旧案件」も案件（M14：フォルダで決めない）
    expect((await projectNames()).sort()).toEqual(['勤怠システムの更新', '新基幹システム導入', '旧案件'])
    const closed = await browser.execute(() => (window as unknown as MwWin).mwq('[data-testid="db-closed"]')?.textContent ?? '')
    expect(closed).toContain('閉じた案件 1 件')
  })

  it('TASK-71 AC7: 保存された設定なしで開くと、並びは「優先度」で、取っ手はつかめる（data-sortable が true）', async () => {
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-view-open"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-sort"]')),
      { timeout: 5000, interval: 100, timeoutMsg: '並び方のメニューが出ない' },
    )
    const label = await browser.execute(() => (window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-sort"]')?.textContent ?? '')
    expect(label).toContain('優先度')
    const sortable = await browser.execute(() =>
      (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-handle"]').map((h) => h.getAttribute('data-sortable')),
    )
    expect(sortable.length).toBeGreaterThan(0)
    expect(sortable.every((s) => s === 'true')).toBe(true)
    // メニューを閉じる（次の場面に残さない）
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-view-open"]') as HTMLElement).click()
      return null
    })
  })

  it('案件名を押すと、その案件の見出し 1 の行にカーソルが移る', async () => {
    await clickIn('勤怠システムの更新', '.db-project-name')
    await browser.waitUntil(async () => (await activeCursor()).path === SHELF, { timeout: 5000, interval: 100 })
    const text = (await readVaultFile(SHELF)) as string
    const heading = text.split('\n').findIndex((l) => l.startsWith('# 勤怠システムの更新'))
    expect((await activeCursor()).line).toBe(heading)
  })

  it('勤怠システムの更新の取っ手を新基幹システム導入の上へドラッグすると、優先度が書き換わる', async () => {
    await openDashboard()
    // 並びを「優先度」にする（取っ手は優先度のときだけ動く）。並びは「見え方 ▾」のメニューの中にある
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-view-open"]') as HTMLElement).click()
      return null
    })
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-sort"]') as HTMLElement).click()
      return null
    })
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-sort-option"][data-mode="priority"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => (await projectNames())[0] === '新基幹システム導入', { timeout: 3000, interval: 100 })

    const idKintai = await projectId('勤怠システムの更新')
    const idMain = await projectId('新基幹システム導入')
    const pos = await browser.execute(
      (a: string, b: string) => {
        const handle = (window as unknown as MwWin).mwq(`[data-testid="db-project"][data-id="${a}"] [data-testid="db-handle"]`) as HTMLElement
        const target = (window as unknown as MwWin).mwq(`[data-testid="db-project"][data-id="${b}"]`) as HTMLElement
        const h = handle.getBoundingClientRect()
        const t = target.getBoundingClientRect()
        return { fromX: h.left + h.width / 2, fromY: h.top + h.height / 2, toY: t.top + 2 }
      },
      idKintai,
      idMain,
    )
    await browser
      .action('pointer', { parameters: { pointerType: 'mouse' } })
      .move({ x: Math.round(pos.fromX), y: Math.round(pos.fromY) })
      .down()
      .move({ x: Math.round(pos.fromX), y: Math.round((pos.fromY + pos.toY) / 2) })
      .move({ x: Math.round(pos.fromX), y: Math.round(pos.toY) })
      .up()
      .perform()

    await browser.waitUntil(
      async () => {
        const text = (await readVaultFile(SHELF)) as string
        const kintai = text.slice(text.indexOf('# 勤怠システムの更新'))
        return kintai.includes('@優先度: 1')
      },
      { timeout: 5000, interval: 200, timeoutMsg: '勤怠システムの更新に @優先度: 1 が書かれない' },
    )
    const text = (await readVaultFile(SHELF)) as string
    const mainPart = text.slice(text.indexOf('# 新基幹システム導入'), text.indexOf('# 勤怠システムの更新'))
    const kintaiPart = text.slice(text.indexOf('# 勤怠システムの更新'), text.indexOf('# 古い案件'))
    expect(mainPart).toContain('@優先度: 2')
    expect(kintaiPart).toContain('@優先度: 1')
    // 並びも入れ替わる
    await browser.waitUntil(async () => (await projectNames())[0] === '勤怠システムの更新', { timeout: 3000, interval: 100 })
  })

  it('「＋区切りを置く」で名前と日付を聞き、「設計」「11/30」で案件の「## タスク」の最後に入る（表の『置く』から）', async () => {
    await openDashboard()
    // 表の「置く」は、案件を開いたときに出る（TASK-109）。次の区切りのない案件（勤怠）を開いてから探す
    await openProject('勤怠システムの更新')
    const target = await browser.execute(() => {
      const rows = ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]'))
      // 案件ファイル（SHELF）の案件だけを対象にする（古い書き方.md の「旧案件」は別のファイル）
      const row = rows.find((r) => r.querySelector('[data-testid="db-add-milestone"]') && (r.querySelector('.db-project-name')?.textContent ?? '').trim() !== '旧案件')
      return row ? (row.querySelector('.db-project-name')?.textContent ?? '').trim() : null
    })
    expect(target).not.toBeNull()
    const before = (await readVaultFile(SHELF)) as string
    await clickIn(target as string, '[data-testid="db-add-milestone"]')
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-milestone-name"]')), { timeout: 3000, interval: 100 })

    // 日付が読めなければ、画面に出る
    await browser.execute(() => {
      const n = (window as unknown as MwWin).mwq('[data-testid="mw-milestone-name"]') as HTMLInputElement
      const d = (window as unknown as MwWin).mwq('[data-testid="mw-milestone-date"]') as HTMLInputElement
      n.value = '設計'
      d.value = 'あした以外の謎の日'
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-ok"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => ((window as unknown as MwWin).mwq('[data-testid="mw-milestone-error"]')?.textContent ?? '').includes('日付を読めません')),
      { timeout: 3000, interval: 100 },
    )
    expect(await readVaultFile(SHELF)).toBe(before)

    await browser.execute(() => {
      const d = (window as unknown as MwWin).mwq('[data-testid="mw-milestone-date"]') as HTMLInputElement
      d.value = '11/30'
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-ok"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => ((await readVaultFile(SHELF)) as string).includes('- 設計\n  - @期限: 2026-11-30'), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '区切りが書かれない',
    })
    await closeProject('勤怠システムの更新') // 開いた置く（表）を閉じ、開く前の値に戻す
  })

  it('表の『ゴール まだ空です ・ 書く』で、案件の見出しにカーソルが移り、プロパティパネルが開く', async () => {
    // テスト用の Vault の案件はどれもゴールがあるので、ゴールのない案件を作る
    const NEW = '案件/ゴールなし.md'
    await writeVaultFile(NEW, '# ゴールなし案件\n## タスク\n- [ ] 最初のタスク\n')
    await openDashboard()
    await browser.waitUntil(async () => (await projectNames()).includes('ゴールなし案件'), { timeout: 5000, interval: 100 })
    // 案件の行は、初めは閉じている。ゴールの行は開いたときだけ出る
    await clickIn('ゴールなし案件', '.db-toggle')
    await browser.waitUntil(
      async () =>
        browser.execute(() => {
          const rows = ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]'))
          const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === 'ゴールなし案件')
          // 表の「ゴール」の行（data-name）の値（置き換え 2026-11-29: 1 行目の「ゴール ・ 書く」から、表の行へ）
          return (row?.querySelector('[data-testid="db-prop"][data-name="ゴール"]')?.textContent ?? '').includes('まだ空です')
        }),
      { timeout: 3000, interval: 100, timeoutMsg: '表のゴールの行「まだ空です」が出ない' },
    )
    await clickIn('ゴールなし案件', '[data-testid="db-write-goal"]')
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('.mw-panel').length > 0), { timeout: 5000, interval: 100 })
    expect(await activeCursor()).toEqual({ path: NEW, line: 0 })
    await deleteVaultFile(NEW)
  })

  it('「コピー」で、クリップボードに状況の文字が入る', async () => {
    await openDashboard()
    await browser.execute(() => {
      const w = window as any
      w.__copied = null
      w.require('electron').clipboard.writeText('')
      return null
    })
    // 案件ごとのコピーは「状況」の表示のときの行にある。全部コピーは、「見え方 ▾」のメニューの中にある
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-view-open"]') as HTMLElement).click()
      return null
    })
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-copy"][data-scope="all"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => ((window as any).require('electron').clipboard.readText() as string).includes('新基幹システム導入')),
      { timeout: 3000, interval: 100, timeoutMsg: 'クリップボードに入らない' },
    )
    const notice = await browser.execute(() =>
      ((window as unknown as MwWin).mwqa('.notice')).some((n) => (n.textContent ?? '').includes('コピーしました')),
    )
    expect(notice).toBe(true)
  })

  it('「閉じた案件 1 件」を押すと、閉じた案件の一覧が出る', async () => {
    await openDashboard()
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-closed"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => ((window as unknown as MwWin).mwqa('.suggestion-item')).some((e) => (e.textContent ?? '').includes('古い案件'))),
      { timeout: 3000, interval: 100 },
    )
    // 開いた一覧（モーダル）を閉じる。残ると、あとの場面のドラッグの座標が modal-bg に当たる
    await closeModals()
  })
})

/** 開いているモーダルをすべて閉じる（Escape。閉じるまで待つ） */
async function closeModals(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    const open = await browser.execute(() => document.querySelectorAll('.modal-container').length)
    if (open === 0) return
    await browser.keys(['Escape'])
    await browser.pause(300)
  }
  await browser.waitUntil(async () => (await browser.execute(() => document.querySelectorAll('.modal-container').length)) === 0, {
    timeout: 3000,
    interval: 100,
    timeoutMsg: 'モーダルが閉じない',
  })
}

describe('ダッシュボード：置き場所・次の区切りの言葉・フォルダごとにまとめる（TASK-60）', () => {
  const groupOn = () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.dashboard.groupByFolder as boolean)

  before(async () => {
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.projects().length >= 3),
      { timeout: 5000, interval: 100 },
    )
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.dashboard.groupByFolder = false
      await p.applySettings()
      return null
    })
    await openDashboard()
  })

  after(async () => {
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.dashboard.groupByFolder = false
      await p.applySettings()
      return null
    })
  })

  // 置き換え（2026-11-29）: 置き場所は 1 行目から外れ、表の「ファイル」の行に出る。押して開く動きはなくなった（dashboard の計画 doc-28 の仮定 5）
  it('1（AC4・置き換え 2026-11-29）: 1 行目に置き場所が出ず（db-location が 0 個）、勤怠システムの更新を開くと表の『ファイル』の値が 案件/社内システム.md', async () => {
    const locations = await browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-location"]').length)
    expect(locations).toBe(0)
    await openProject('勤怠システムの更新')
    const file = await browser.execute(() => {
      const rows = (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]')
      const row = rows.find((r) => (r.querySelector('.db-project-name')?.textContent ?? '').trim() === '勤怠システムの更新')
      return (row?.querySelector('[data-testid="db-prop"][data-name="ファイル"] .db-prop-value')?.textContent ?? '').trim()
    })
    expect(file).toBe(SHELF)
    await closeProject('勤怠システムの更新') // 開く前の値（閉じている）に戻す
  })

  // 置き換え（2026-11-29）: 次の区切りは 1 行目から外れ、表の「次の区切り」の行に出る
  it('2（AC5・置き換え 2026-11-29）: 区切りのある案件を開くと、表の『次の区切り』の値が「<区切りの名前> ・ M/D ・ <あと n 日|あした|今日|n 日超過>」。1 行目に db-next が 0 個', async () => {
    const firstLineNext = await browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-next"]').length)
    expect(firstLineNext).toBe(0)
    await openProject('新基幹システム導入')
    const texts = await browser.execute(() =>
      ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-name="次の区切り"] .db-prop-value')).map((e) => (e.textContent ?? '').trim()),
    )
    expect(texts.length).toBeGreaterThan(0)
    for (const t of texts) {
      expect(t).toMatch(/^.+ ・ \d+\/\d+ ・ (あと \d+ 日|あした|今日|\d+ 日超過)$/)
    }
  })

  it('3（AC6）: 「見え方 ▾」→「フォルダごとにまとめる」→ フォルダの見出しが出る。設定に覚えられ、開き直しても同じ', async () => {
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-view-open"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-group-folder"]')), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '見え方の小窓が開かない',
    })
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-group-folder"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => groupOn(), { timeout: 3000, interval: 100, timeoutMsg: 'groupByFolder が true にならない' })
    const folders = () =>
      browser.execute(() => ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-folder"]')).map((e) => (e.textContent ?? '').trim()))
    await browser.waitUntil(async () => (await folders()).length > 0, { timeout: 3000, interval: 100, timeoutMsg: 'フォルダの見出しが出ない' })
    expect(await folders()).toContain('案件')
    // 開き直しても、まとめたまま
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-dashboard')
      return null
    })
    await openDashboard()
    await browser.waitUntil(async () => (await folders()).length > 0, { timeout: 3000, interval: 100, timeoutMsg: '開き直したら、まとめていない' })
    expect(await groupOn()).toBe(true)
  })

  it('4（TASK-72 AC5）: まとめているとき、同じフォルダの案件を上へドラッグすると、その 2 件の優先度が入れ替わり、ほかのフォルダの 2 件の順は変わらない', async () => {
    const files = ['フォルダ甲/甲.md', 'フォルダ乙/乙.md']
    await writeVaultFile(files[0], '# 甲1\n- @優先度: 10\n\n## タスク\n- [ ] 甲1のタスク\n\n# 甲2\n- @優先度: 11\n\n## タスク\n- [ ] 甲2のタスク\n')
    await writeVaultFile(files[1], '# 乙1\n- @優先度: 12\n\n## タスク\n- [ ] 乙1のタスク\n\n# 乙2\n- @優先度: 13\n\n## タスク\n- [ ] 乙2のタスク\n')
    try {
      await browser.execute(async () => {
        const p = (window as any).app.plugins.plugins['mywork']
        p.settings.dashboard.groupByFolder = true
        p.settings.dashboard.sortMode = 'priority'
        await p.applySettings()
        return null
      })
      await openDashboard()
      await browser.waitUntil(async () => (await projectNames()).includes('乙2') && (await projectNames()).includes('甲2'), {
        timeout: 5000,
        interval: 100,
        timeoutMsg: '甲・乙の案件が出ない',
      })
      const priority = async (file: string, name: string): Promise<number> => {
        const text = (await readVaultFile(file)) as string
        const part = text.slice(text.indexOf(`# ${name}\n`))
        return Number(/@優先度: (\d+)/.exec(part)?.[1] ?? '0')
      }
      const before乙 = (await priority(files[1], '乙1')) < (await priority(files[1], '乙2'))
      expect(before乙).toBe(true)

      // 前の場面のモーダルが残っていても左右されないよう、先に閉じる
      await closeModals()
      // 設定を変えた直後の描き直しが落ち着くのを待つ（途中の位置で測ると、つかむ場所がずれる）
      await browser.pause(800)
      const idFrom = await projectId('甲2')
      const idTo = await projectId('甲1')
      const pos = await browser.execute(
        (a: string, b: string) => {
          const handle = (window as unknown as MwWin).mwq(`[data-testid="db-project"][data-id="${a}"] [data-testid="db-handle"]`) as HTMLElement
          const target = (window as unknown as MwWin).mwq(`[data-testid="db-project"][data-id="${b}"]`) as HTMLElement
          // 画面の外にあるとポインタを動かせないので、先に見える所へスクロールする
          handle.scrollIntoView({ block: 'center' })
          const h = handle.getBoundingClientRect()
          const t = target.getBoundingClientRect()
          return { fromX: h.left + h.width / 2, fromY: h.top + h.height / 2, toY: t.top + 2, win: window.innerHeight }
        },
        idFrom,
        idTo,
      )
      // ドラッグの直前：つかむ点が取っ手の上、落とす点が案件の行の中であること（ほかのものが重なっていないこと）
      const hit = await browser.execute(
        (x: number, y1: number, y2: number) => {
          const w = window as unknown as MwWin
          const inside = (y: number): string => {
            const roots = [document, ...w.mwqa('.mw-shadow-host').map((h) => (h as HTMLElement).shadowRoot).filter((r): r is ShadowRoot => !!r)]
            for (const r of roots) {
              const el = r.elementFromPoint(x, y)
              if (el && !el.classList.contains('mw-shadow-host')) return el.closest('[data-testid="db-project"]') ? 'row' : el.className
            }
            return 'none'
          }
          return { from: inside(y1), to: inside(y2) }
        },
        Math.round(pos.fromX),
        Math.round(pos.fromY),
        Math.round(pos.toY),
      )
      expect(hit).toEqual({ from: 'row', to: 'row' })
      await browser
        .action('pointer', { parameters: { pointerType: 'mouse' } })
        .move({ x: Math.round(pos.fromX), y: Math.round(pos.fromY) })
        .down()
        .move({ x: Math.round(pos.fromX), y: Math.round((pos.fromY + pos.toY) / 2) })
        .move({ x: Math.round(pos.fromX), y: Math.round(pos.toY) })
        .up()
        .perform()
      await browser.waitUntil(async () => (await priority(files[0], '甲2')) < (await priority(files[0], '甲1')), {
        timeout: 5000,
        interval: 200,
        timeoutMsg: `甲2 の優先度が甲1 より小さくならない（位置: ${JSON.stringify(pos)}）`,
      })
      expect((await priority(files[1], '乙1')) < (await priority(files[1], '乙2'))).toBe(true)
    } finally {
      for (const f of files) await deleteVaultFile(f)
    }
  })
})
