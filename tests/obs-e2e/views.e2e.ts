import { browser, expect } from '@wdio/globals'
import { readVaultFile } from './helpers/obsidian-helpers'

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
    async () => browser.execute((s: string, n: number) => document.querySelectorAll(`.workspace-leaf.mod-active ${s}`).length >= n, selector, count),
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
    const count = await browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active [data-testid="cal-day"]').length)
    expect(count).toBe(7)
  })

  it('Aさんにお礼を言う（小タスク）が、今日やるに出る', async () => {
    // 11/10 の予定が、持ち越しとして今日のぶんの「今日やる」に出る（実機の今日は 11/10 以降）
    await waitFor('[data-testid="cal-todo"]')
    await browser.waitUntil(
      async () =>
        browser.execute(() =>
          Array.from(document.querySelectorAll('.workspace-leaf.mod-active [data-testid="cal-todo"]')).some((e) => (e.textContent ?? '').includes('Aさんにお礼を言う')),
        ),
      { timeout: 5000, interval: 100, timeoutMsg: '今日やるに「Aさんにお礼を言う」が出ない' },
    )
  })
})

describe('かんばん', () => {
  it('「かんばんを開く」でレーンが出る', async () => {
    await runCommand('mywork:open-kanban')
    await waitFor('[data-testid="kanban-lane"]', 4)
    const states = await browser.execute(() =>
      Array.from(document.querySelectorAll('.workspace-leaf.mod-active [data-testid="kanban-lane"]')).map((e) => e.getAttribute('data-state')),
    )
    expect(states).toContain('todo')
    expect(states).toContain('doing')
  })

  it('カードを作業中のレーンへ動かすと、md の状態が [>] になる', async () => {
    const id = `${SHELF}#26` // Aさんにお礼を言う（[ ]）
    expect(((await readVaultFile(SHELF)) as string).split('\n')[26]).toContain('- [ ] Aさんにお礼を言う')
    await waitFor(`[data-testid="kanban-card"][data-id="${id}"]`)
    const pos = await browser.execute((cardId: string) => {
      const card = document.querySelector(`.workspace-leaf.mod-active [data-testid="kanban-card"][data-id="${cardId}"]`) as HTMLElement
      const lane = document.querySelector('.workspace-leaf.mod-active [data-testid="kanban-lane"][data-state="doing"]') as HTMLElement
      const c = card.getBoundingClientRect()
      const l = lane.getBoundingClientRect()
      return { x: c.left + c.width / 2, y: c.top + c.height / 2, tx: l.left + l.width / 2, ty: l.top + Math.min(l.height / 2, 120) }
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
