import { browser, expect } from '@wdio/globals'
import { readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ダッシュボードは Shadow DOM の中に描く（TASK-33）。探すのは window.mwq・mwqa
// TASK-83：完了で @DONE を足す設定（既定 OFF）を、この spec の間だけ ON にする（チェックで @DONE が付く期待はそのまま。M31 の対応 A）。終わったら元に戻す
let addDoneWas = false
before(async () => {
  await installShadowQuery()
  addDoneWas = await browser.execute(() => {
    const p = (window as any).app.plugins.plugins['mywork']
    const was = p.settings.parser.addDoneOnCheck as boolean
    p.settings.parser.addDoneOnCheck = true
    return was
  })
})
after(async () => {
  await browser.execute((was: boolean) => {
    ;(window as any).app.plugins.plugins['mywork'].settings.parser.addDoneOnCheck = was
    return null
  }, addDoneWas)
})

const FILE = 'いま試験.md'

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

/** ダッシュボードをいまタブで開き、まとまり（リマインド・今日やる・作業中・今日の完了）が出るまで待つ */
async function openNow(): Promise<void> {
  await browser.execute(() => {
    void (window as any).app.plugins.plugins['mywork'].openDashboard('now')
    return null
  })
  await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="db-now-part"]').length === 4), {
    timeout: 5000,
    interval: 100,
    timeoutMsg: 'いまタブが出ない',
  })
}

/** まとまり（remind・today・doing・done）の、行の題の一覧 */
async function titlesIn(part: 'remind' | 'today' | 'doing' | 'done'): Promise<string[]> {
  return browser.execute(
    (p: string) =>
      Array.from((window as unknown as MwWin).mwqa(`[data-testid="db-now-part"][data-part="${p}"] .db-task-title`)).map((e) => (e.textContent ?? '').trim()),
    part,
  )
}

describe('ダッシュボードのいまタブ', () => {
  before(async () => {
    await waitIndex()
    const t = await today()
    // 今日やる 2 つ・作業中 1 つ・時刻を過ぎたリマインド 1 つ（00:00 は必ず過ぎている）
    await writeVaultFile(
      FILE,
      [
        '- [ ] 今日やる試験 A',
        `  - @実施日時: ${t}`,
        '- [ ] 今日やる試験 B',
        `  - @実施日時: ${t}`,
        '- [>] 作業中の試験',
        '- [ ] 試験のリマインド ##リマインド',
        `  - @実施日時: ${t}T00:00`,
        '',
      ].join('\n'),
    )
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('試験のリマインド'), FILE),
      { timeout: 5000, interval: 100 },
    )
  })

  it('いまタブに、リマインド（いちばん上）・今日やる・作業中・今日の完了 の 4 つのまとまりが、この順で出る', async () => {
    await openNow()
    const parts = await browser.execute(() => Array.from((window as unknown as MwWin).mwqa('[data-testid="db-now-part"]')).map((e) => (e as HTMLElement).dataset.part))
    expect(parts).toEqual(['remind', 'today', 'doing', 'done'])
    expect(await titlesIn('remind')).toContain('試験のリマインド')
    expect(await titlesIn('today')).toEqual(expect.arrayContaining(['今日やる試験 A', '今日やる試験 B']))
    expect(await titlesIn('doing')).toEqual(expect.arrayContaining(['作業中の試験', '画面一覧の作成']))
  })

  it('今日やるのチェックを押すと、md が [x]（@DONE: 今日）になり、今日の完了に移る', async () => {
    const t = await today()
    await openNow()
    // 「今日やる試験 A」の行のチェックを押す
    await browser.execute(() => {
      const rows = Array.from((window as unknown as MwWin).mwqa('[data-testid="db-now-part"][data-part="today"] .db-task'))
      const row = rows.find((r) => (r.querySelector('.db-task-title')?.textContent ?? '').trim() === '今日やる試験 A') as HTMLElement
      ;(row.querySelector('[data-testid="db-check"]') as HTMLInputElement).click()
      return null
    })
    // md が書き換わる
    await browser.waitUntil(async () => ((await readVaultFile(FILE)) ?? '').includes('- [x] 今日やる試験 A'), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'md が [x] にならない',
    })
    expect(await readVaultFile(FILE)).toContain(`  - @DONE: ${t}\n`)
    // 画面は作り直される：今日やるから消え、今日の完了に入る（閉じた既定。数が出る）
    await browser.waitUntil(async () => !(await titlesIn('today')).includes('今日やる試験 A'), { timeout: 5000, interval: 100, timeoutMsg: '今日やるに残る' })
    expect(await titlesIn('today')).toContain('今日やる試験 B')
    // 置き換え（2026-11-29 の要望・見出し）: 見出しは「▸ 今日の完了」（開閉のボタン）と、件数（別の要素の db-part-count）に分かれた
    const header = await browser.execute(() => {
      const part = (window as unknown as MwWin).mwq('[data-testid="db-now-part"][data-part="done"]') as HTMLElement | null
      return {
        toggle: (part?.querySelector('.db-now-toggle')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        count: (part?.querySelector('[data-testid="db-part-count"]')?.textContent ?? '').trim(),
      }
    })
    expect(header.toggle).toBe('▸ 今日の完了')
    expect(header.count).toMatch(/^\d+$/)
    expect(Number(header.count)).toBeGreaterThanOrEqual(1)
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('[data-testid="db-now-part"][data-part="done"] .db-now-toggle') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => (await titlesIn('done')).includes('今日やる試験 A'), { timeout: 3000, interval: 100, timeoutMsg: '今日の完了に出ない' })
  })

  it('md で [ ] に戻す（@DONE を消す）と、画面が追従して 今日やる に戻り、今日の完了から消える', async () => {
    await openNow()
    await browser.execute(() => {
      const toggle = (window as unknown as MwWin).mwq('[data-testid="db-now-part"][data-part="done"] .db-now-toggle') as HTMLElement | null
      if (toggle && toggle.getAttribute('aria-expanded') !== 'true') toggle.click()
      return null
    })
    await browser.waitUntil(async () => (await titlesIn('done')).includes('今日やる試験 A'), { timeout: 3000, interval: 100 })
    // 今日の完了の行には、チェックの箱はない（今日やるだけ）。md を直接 [ ] に戻して、画面が追従することを確かめる
    await browser.execute(async (p: string) => {
      const app = (window as any).app
      const file = app.vault.getAbstractFileByPath(p)
      await app.vault.process(file, (s: string) => s.replace('- [x] 今日やる試験 A', '- [ ] 今日やる試験 A').replace(/ {2}- @DONE: [0-9-]+\n/, ''))
      return null
    }, FILE)
    await browser.waitUntil(async () => (await titlesIn('today')).includes('今日やる試験 A'), { timeout: 5000, interval: 100, timeoutMsg: '今日やるに戻らない' })
    expect(await titlesIn('done')).not.toContain('今日やる試験 A')
  })
})
