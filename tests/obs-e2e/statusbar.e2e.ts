import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ダッシュボードは Shadow DOM の中に描く（TASK-33）。探すのは window.mwq・mwqa（ステータスバーは document にあるので、そのまま見つかる）
before(async () => {
  await installShadowQuery()
})

const MAIN = '[data-testid="mw-status-main"]'
const REMINDER = '[data-testid="mw-status-reminder"]'

async function textOf(selector: string): Promise<string> {
  return browser.execute((s: string) => ((window as unknown as MwWin).mwq(s)?.textContent ?? '').trim(), selector)
}

/** 「超過 n ・ 今日 n」の n（超過）を読む */
async function overdueCount(): Promise<number> {
  const m = (await textOf(MAIN)).match(/^超過 (\d+) ・ 今日 (\d+)$/)
  if (!m) throw new Error(`ステータスバーの文字が想定と違う: ${await textOf(MAIN)}`)
  return Number(m[1])
}

async function click(selector: string): Promise<void> {
  await browser.execute((s: string) => {
    ;((window as unknown as MwWin).mwq(s) as HTMLElement).click()
    return null
  }, selector)
}

/** 表示の切り替え（タスク／状況）のうち、今選ばれているもの */
async function boardMode(): Promise<string | null> {
  // 表示の切り替えは「見え方 ▾」のメニューの中にある。閉じていれば開いて読む（開いたままでも、次の切り替えに影響しない）
  await browser.execute(() => {
    const w = window as unknown as MwWin
    if (!w.mwq('.workspace-leaf.mod-active [data-testid="db-mode"]')) (w.mwq('.workspace-leaf.mod-active [data-testid="db-view-open"]') as HTMLElement | null)?.click()
    return null
  })
  return browser.execute(
    () => (window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-mode"][aria-pressed="true"]')?.getAttribute('data-mode') ?? null,
  )
}

describe('ステータスバー', () => {
  before(async () => {
    await browser.waitUntil(
      async () => /^超過 \d+ ・ 今日 \d+$/.test(await textOf(MAIN)),
      { timeout: 5000, interval: 100, timeoutMsg: 'ステータスバーに「超過 n ・ 今日 n」が出ない' },
    )
  })

  it('「超過 n ・ 今日 n」が出る', async () => {
    expect(await textOf(MAIN)).toMatch(/^超過 \d+ ・ 今日 \d+$/)
    // テスト用の Vault には、期限が過ぎた帳票レイアウト確認がある（実機の今日は、それより後）
    // 起動の直後は、索引にファイルが入りきるまで少しかかる
    await browser.waitUntil(async () => (await overdueCount()) >= 1, {
      timeout: 5000,
      interval: 100,
      timeoutMsg: '超過が 1 以上にならない',
    })
  })

  it('md を書き換える（タスクを完了にする）と、1 秒以内に超過の数が 1 つ減る', async () => {
    const before = await overdueCount()
    const path = '案件/社内システム.md'
    const text = (await readVaultFile(path)) as string
    expect(text).toContain('- [ ] 帳票レイアウト確認')
    await writeVaultFile(path, text.replace('- [ ] 帳票レイアウト確認', '- [x] 帳票レイアウト確認'))
    // 100ms ごとに最大 1 秒まで見る（200ms のまとめと Vault の知らせの遅れがあるため）
    await browser.waitUntil(async () => (await overdueCount()) === before - 1, {
      timeout: 1000,
      interval: 100,
      timeoutMsg: `1 秒以内に超過が ${before - 1} にならなかった（今 ${await overdueCount()}）`,
    })
  })

  it('過ぎたリマインドがあると、左に「リマインド n」が --mw-remind の文字で出て、押すとそのタスクの行へ移る', async () => {
    // テスト用の Vault の「部長に予算を確認」は 2026-11-10 15:00 のリマインドで、実機の今日はそれより後
    expect(await textOf(REMINDER)).toMatch(/^リマインド \d+$/)
    const colors = await browser.execute(
      (s: string) => {
        const probe = document.createElement('span')
        probe.style.color = 'var(--mw-remind)'
        document.body.append(probe)
        const expected = getComputedStyle(probe).color
        probe.remove()
        return { actual: getComputedStyle((window as unknown as MwWin).mwq(s) as HTMLElement).color, expected }
      },
      REMINDER,
    )
    expect(colors.actual).toBe(colors.expected)

    // 左にある（同じ項目の中で、超過の文字より前）
    const order = await browser.execute(
      (a: string, b: string) => {
        const r = ((window as unknown as MwWin).mwq(a) as HTMLElement).getBoundingClientRect()
        const m = ((window as unknown as MwWin).mwq(b) as HTMLElement).getBoundingClientRect()
        return r.right <= m.left + 1
      },
      REMINDER,
      MAIN,
    )
    expect(order).toBe(true)

    await click(REMINDER)
    await browser.waitUntil(
      async () =>
        browser.execute(() => {
          const app = (window as any).app
          return app.workspace.getActiveFile()?.path === '_その他.md'
        }),
      { timeout: 5000, interval: 100 },
    )
    const line = await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      return { cursor: editor.getCursor().line as number, text: editor.getLine(editor.getCursor().line) as string }
    })
    expect(line.text).toContain('部長に予算を確認')
  })

  it('押すと、ダッシュボードの案件タブが開く', async () => {
    await click(MAIN)
    await browser.waitUntil(
      async () => browser.execute(() => (window as unknown as MwWin).mwqa('.workspace-leaf.mod-active [data-testid="db-project"]').length >= 2),
      { timeout: 5000, interval: 100 },
    )
  })
})

describe('Alt+B', () => {
  it('案件タブが開き、もう一度で「状況」、もう一度で「タスク」に戻る', async () => {
    // ダッシュボードが前に出ていない状態から始める
    await openFile('_その他.md')
    await browser.keys(['Alt', 'b'])
    await browser.waitUntil(async () => (await boardMode()) !== null, { timeout: 5000, interval: 100, timeoutMsg: '案件タブが開かない' })
    expect(await boardMode()).toBe('task')

    await browser.keys(['Alt', 'b'])
    await browser.waitUntil(async () => (await boardMode()) === 'status', { timeout: 3000, interval: 100, timeoutMsg: '状況に切り替わらない' })

    await browser.keys(['Alt', 'b'])
    await browser.waitUntil(async () => (await boardMode()) === 'task', { timeout: 3000, interval: 100, timeoutMsg: 'タスクに戻らない' })
  })
})
