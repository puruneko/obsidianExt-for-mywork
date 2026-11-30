import { browser, expect } from '@wdio/globals'
import { readVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// カレンダーは Shadow DOM の中に描く（TASK-32）。探すのは window.mwq・mwqa
before(async () => {
  await installShadowQuery()
})

const SHELF = '案件/社内システム.md'

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

/** アクティブなタブの中に、条件に合う要素が出るのを待つ */
async function waitFor(selector: string, count = 1): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute((s: string, n: number) => (window as unknown as MwWin).mwqa(`.workspace-leaf.mod-active ${s}`).length >= n, selector, count),
    { timeout: 5000, interval: 100, timeoutMsg: `${selector} が ${count} 個以上出ない` },
  )
}

describe('カレンダー', () => {
  before(async () => {
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
      { timeout: 5000, interval: 100 },
    )
  })

  it('「カレンダーを開く」で週の表示が出る（日の列が 7 つ）', async () => {
    await runCommand('mywork:open-calendar')
    await waitFor('[data-testid="cal-day"]', 7)
    const count = await browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="cal-day"]').length)
    expect(count).toBe(7)
  })

  it('Aさんにお礼を言う（小タスク）が、持ち越しの欄に出て、今日やるの欄には出ない', async () => {
    // 11/10 の予定は、実機の今日（11/10 より後）では持ち越しの写し。持ち越しの欄（data-sec="carry"）に出て、今日やる（data-sec="todo"）には出ない（TASK-101）
    await waitFor('[data-testid="cal-todo"]')
    // 合図: 持ち越しの欄に行が描かれたのを待ってから、今日やるの欄に無いことを確かめる（否定の前の待ち）
    await browser.waitUntil(
      async () =>
        browser.execute(() =>
          ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-sec="carry"] [data-testid="cal-todo"]')).some((e) => (e.textContent ?? '').includes('Aさんにお礼を言う')),
        ),
      { timeout: 5000, interval: 100, timeoutMsg: '持ち越しの欄に「Aさんにお礼を言う」が出ない' },
    )
    const inTodo = await browser.execute(() =>
      ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-sec="todo"] [data-testid="cal-todo"]')).some((e) => (e.textContent ?? '').includes('Aさんにお礼を言う')),
    )
    expect(inTodo).toBe(false)
  })
})

describe('かんばん', () => {
  it('「かんばんを開く」でレーンが出る', async () => {
    await runCommand('mywork:open-kanban')
    await waitFor('[data-testid="kanban-lane"]', 4)
    const states = await browser.execute(() =>
      ((window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="kanban-lane"]')).map((e) => e.getAttribute('data-state')),
    )
    expect(states).toContain('todo')
    expect(states).toContain('doing')
  })

  it('カードを作業中のレーンへ動かすと、md の状態が [>] になる', async () => {
    const id = `${SHELF}#26` // Aさんにお礼を言う（[ ]）
    expect(((await readVaultFile(SHELF)) as string).split('\n')[26]).toContain('- [ ] Aさんにお礼を言う')
    await waitFor(`[data-testid="kanban-card"][data-id="${id}"]`)
    const pos = await browser.execute((cardId: string) => {
      const card = (window as unknown as MwWin).mwq(`.workspace-leaf.mod-active [data-testid="kanban-card"][data-id="${cardId}"]`) as HTMLElement
      const lane = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="kanban-lane"][data-state="doing"]') as HTMLElement
      // カードが窓の下の外にあることがある（窓は 800px）。見える位置にスクロールしてから測る
      card.scrollIntoView({ block: 'center' })
      const c = card.getBoundingClientRect()
      const l = lane.getBoundingClientRect()
      // 置く先は、作業中のレーンの、カードと同じ高さ（レーンは縦に長いので、その高さもレーンの中）
      return { x: c.left + c.width / 2, y: c.top + c.height / 2, tx: l.left + l.width / 2, ty: c.top + c.height / 2 }
    }, id)
    await browser
      .action('pointer', { parameters: { pointerType: 'mouse' } })
      .move({ x: Math.round(pos.x), y: Math.round(pos.y) })
      .down()
      .move({ x: Math.round((pos.x + pos.tx) / 2), y: Math.round((pos.y + pos.ty) / 2) })
      .move({ x: Math.round(pos.tx), y: Math.round(pos.ty) })
      .up()
      .perform()
    await browser.waitUntil(async () => (((await readVaultFile(SHELF)) as string).split('\n')[26]).includes('- [>] Aさんにお礼を言う'), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: 'md の状態が [>] にならない',
    })
  })
})
