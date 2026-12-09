import { browser, expect } from '@wdio/globals'
import { readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 週次（ダッシュボード）は Shadow DOM の中に描く（TASK-33）。探すのは window.mwq・mwqa
before(async () => {
  await installShadowQuery()
})

const DONE_FILE = '週報の試験.md'
const PROJECT = '案件/週次試験.md'

async function waitIndex(): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
    { timeout: 5000, interval: 100 },
  )
}

async function waitDoc(path: string, includes: string): Promise<void> {
  await browser.waitUntil(
    async () => browser.execute((p: string, t: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes(t), path, includes),
    { timeout: 5000, interval: 100 },
  )
}

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

/** 日付（YYYY-MM-DD）を含む週の月曜 */
function mondayOf(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

async function click(selector: string): Promise<void> {
  await browser.execute((s: string) => {
    ;((window as unknown as MwWin).mwq(s) as HTMLElement).click()
    return null
  }, selector)
}

async function activePath(): Promise<string | null> {
  return browser.execute(() => (window as any).app.workspace.getActiveFile()?.path ?? null)
}

async function openWeekly(): Promise<void> {
  await browser.execute(() => {
    void (window as any).app.plugins.plugins['mywork'].openDashboard('weekly')
    return null
  })
  await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="db-weekly"]').length === 4), { timeout: 5000, interval: 100, timeoutMsg: '週次タブが出ない' })
}

/** 週次タブのまとまり（needMilestone・unknowns・longCarry・unowned）の、中の文字 */
async function partText(part: string): Promise<string> {
  return browser.execute((p: string) => ((window as unknown as MwWin).mwq(`[data-testid="db-weekly"][data-part="${p}"]`)?.textContent ?? '').trim(), part)
}

async function confirmMessage(): Promise<string | null> {
  return browser.execute(() => (window as unknown as MwWin).mwq('[data-testid="mw-confirm-message"]')?.textContent ?? null)
}

describe('週次タブと週報を書き出す', () => {
  let monday = ''
  let report = ''

  before(async () => {
    await waitIndex()
    // 週報を置くフォルダは、作るときに選んで覚える（設定ではない）。ここでは 週報/ を覚えた状態から始める（初めて聞く場面は folders.e2e.ts）
    await browser.execute(async () => {
      const app = (window as any).app
      if (!app.vault.getAbstractFileByPath('週報')) await app.vault.createFolder('週報')
      app.plugins.plugins['mywork'].memory.set('folder.weekly', '週報/')
    })
    const t = await today()
    monday = mondayOf(t)
    const [, m, d] = t.split('-')
    // 置き換え（TASK-157。parser M97）：H1 のない 週報の試験.md はファイル名が案件になるので、完了したタスクは「## 案件の外」でなく「## 週報の試験」（案件名）の下に出る。前: `## 案件の外` → 後: `## 週報の試験`
    report = `## 週報の試験\n- 週報の試験タスク（${Number(m)}/${Number(d)}）\n`
    // 今日完了したタスク 1 つ（案件の外）と、区切りのない案件（わからない つき）
    await writeVaultFile(DONE_FILE, `- [x] 週報の試験タスク\n  - @DONE: ${t}\n`)
    await writeVaultFile(PROJECT, '# 週次試験案件\n## タスク\n- [ ] 週次のタスク\n  - わからない：週次の疑問\n')
    await waitDoc(DONE_FILE, '週報の試験タスク')
    await waitDoc(PROJECT, '週次の疑問')
  })

  it('週次タブの 4 つのまとまりに、区切りを置く案件・わからない・案件に属さないタスクが出る', async () => {
    await openWeekly()
    expect(await partText('needMilestone')).toContain('週次試験案件')
    expect(await partText('unknowns')).toContain('週次の疑問')
    // 案件に属さないタスクは、テスト用の Vault の _その他.md の「個人の用事」など
    expect(await partText('unowned')).toContain('健康診断の予約')
  })

  it('コマンド「週報を書き出す」で <覚えた週報のフォルダ>/<月曜> 週報.md ができて開き、中身は週報の文字', async () => {
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:export-weekly-report')
      return null
    })
    const path = `週報/${monday} 週報.md`
    await browser.waitUntil(async () => (await readVaultFile(path)) !== null, { timeout: 5000, interval: 100, timeoutMsg: '週報のファイルができない' })
    expect(await readVaultFile(path)).toBe(report)
    await browser.waitUntil(async () => (await activePath()) === path, { timeout: 5000, interval: 100, timeoutMsg: '週報が開かない' })
  })

  it('もう一度押すと「上書きしますか」が出て、やめるなら何も変わらず、上書きするなら書き直される', async () => {
    const path = `週報/${monday} 週報.md`
    await writeVaultFile(path, '手で書き足した週報\n')
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:export-weekly-report')
      return null
    })
    await browser.waitUntil(async () => (await confirmMessage()) !== null, { timeout: 3000, interval: 100, timeoutMsg: '上書きの確かめが出ない' })
    expect(await confirmMessage()).toBe(`${monday} 週報.md を上書きしますか`)
    // Enter の続きで、そのまま上書きされない
    await browser.pause(300)
    expect(await readVaultFile(path)).toBe('手で書き足した週報\n')
    await click('[data-testid="mw-confirm-cancel"]')
    await browser.pause(300)
    expect(await readVaultFile(path)).toBe('手で書き足した週報\n')

    // 週次タブのボタンでも同じ。今度は「上書きする」
    await openWeekly()
    await click('[data-testid="db-report"]')
    await browser.waitUntil(async () => (await confirmMessage()) !== null, { timeout: 3000, interval: 100, timeoutMsg: '上書きの確かめが出ない（ボタン）' })
    await click('[data-testid="mw-confirm-ok"]')
    await browser.waitUntil(async () => (await readVaultFile(path)) === report, { timeout: 5000, interval: 100, timeoutMsg: '上書きされない' })
  })

  it('「＋区切りを置く」で名前と日付を聞き、案件の「## タスク」の最後に区切りが入る', async () => {
    await openWeekly()
    await browser.execute(() => {
      const rows = ((window as unknown as MwWin).mwqa('[data-testid="db-weekly"][data-part="needMilestone"] [data-testid="db-weekly-row"]'))
      const row = rows.find((r) => (r.textContent ?? '').includes('週次試験案件')) as HTMLElement
      ;(row.querySelector('.db-add-milestone') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-milestone-name"]')), { timeout: 3000, interval: 100 })
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-name"]') as HTMLInputElement).value = '週次の区切り'
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-date"]') as HTMLInputElement).value = '11/30'
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-ok"]') as HTMLElement).click()
      return null
    })
    // 入れる日は「11/30」。今日以降の最初の 11/30 になる（今日が 11/30 より後なら翌年）。年は今日の日付から決める
    const clock = await today()
    const year = Number(clock.slice(0, 4)) + (clock.slice(5) > '11-30' ? 1 : 0)
    const due = `${year}-11-30`
    await browser.waitUntil(async () => ((await readVaultFile(PROJECT)) ?? '').includes(`- 週次の区切り\n  - @期限: ${due}`), { timeout: 5000, interval: 200, timeoutMsg: '区切りが書かれない' })
  })

  // 旧 dashboard.e2e.ts の「置く」場面にあった確かめ（TASK-126 で「置く」が表から週次へ移ったので、ここへ移す）
  it('「＋区切りを置く」で日付が読めないと「日付を読めません」が出て、md は変わらない', async () => {
    await openWeekly()
    const before = (await readVaultFile(PROJECT)) as string
    await browser.execute(() => {
      const rows = ((window as unknown as MwWin).mwqa('[data-testid="db-weekly"][data-part="needMilestone"] [data-testid="db-weekly-row"]'))
      const row = rows.find((r) => (r.textContent ?? '').includes('週次試験案件')) as HTMLElement
      ;(row.querySelector('.db-add-milestone') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => !!(window as unknown as MwWin).mwq('[data-testid="mw-milestone-name"]')), { timeout: 3000, interval: 100 })
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-name"]') as HTMLInputElement).value = '設計'
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-date"]') as HTMLInputElement).value = 'あした以外の謎の日'
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-ok"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(
      async () => browser.execute(() => ((window as unknown as MwWin).mwq('[data-testid="mw-milestone-error"]')?.textContent ?? '').includes('日付を読めません')),
      { timeout: 3000, interval: 100, timeoutMsg: '日付が読めないのに、エラーが出ない' },
    )
    // 書かれていないことを確かめる。番兵: 同じ窓で正しい日付（11/30）を入れると、書けることを見る（書けないなら、窓が壊れている）
    await browser.pause(1000)
    expect(await readVaultFile(PROJECT)).toBe(before)
    await browser.execute(() => {
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-date"]') as HTMLInputElement).value = '11/30'
      ;((window as unknown as MwWin).mwq('[data-testid="mw-milestone-ok"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(async () => ((await readVaultFile(PROJECT)) ?? '').includes('- 設計\n  - @期限:'), { timeout: 5000, interval: 200, timeoutMsg: '番兵（正しい日付）でも書かれない' })
  })

  it('わからない を右クリックして「解決にする」で、md の「わからない」が「わかった」になる', async () => {
    // 前の確かめの書き込みが索引に入り、タブが描き直されたあとで開く（描き直しでメニューが消えないように）
    await waitDoc(PROJECT, '週次の区切り')
    await browser.pause(500)
    await openWeekly()
    await browser.execute(() => {
      const el = ((window as unknown as MwWin).mwqa('[data-testid="db-unknown"]')).find((e) => (e.textContent ?? '').includes('週次の疑問')) as HTMLElement
      const r = el.getBoundingClientRect()
      el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 4, clientY: r.top + 4 }))
      return null
    })
    await browser.waitUntil(async () => browser.execute(() => ((window as unknown as MwWin).mwqa('.db-context-menu, [role="menu"] button, .db-menu-item')).some((e) => (e.textContent ?? '').includes('解決にする'))), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '右クリックのメニューが出ない',
    })
    await browser.execute(() => {
      const item = ((window as unknown as MwWin).mwqa('button, [role="menuitem"], .db-menu-item')).find((e) => (e.textContent ?? '').trim() === '解決にする') as HTMLElement
      item.click()
      return null
    })
    await browser.waitUntil(async () => ((await readVaultFile(PROJECT)) ?? '').includes('わかった：週次の疑問'), { timeout: 5000, interval: 200, timeoutMsg: '解決にならない' })
  })
})
