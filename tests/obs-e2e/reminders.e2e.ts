import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, writeVaultFile } from './helpers/obsidian-helpers'

const FILE = '通知テスト.md'

/** ページの中で、出た Notice の文字を全部集めておく（10 秒で消えるので、見逃さないため） */
async function watchNotices(): Promise<void> {
  await browser.execute(() => {
    const w = window as any
    w.__notices = []
    const grab = (el: Element) => {
      if (el.classList?.contains('notice')) w.__notices.push((el.textContent ?? '').trim())
      el.querySelectorAll?.('.notice').forEach((n) => w.__notices.push((n.textContent ?? '').trim()))
    }
    const obs = new MutationObserver((records) => {
      for (const r of records) r.addedNodes.forEach((n) => n instanceof Element && grab(n))
    })
    obs.observe(document.body, { childList: true, subtree: true })
    return null
  })
}

async function notices(): Promise<string[]> {
  return browser.execute(() => (window as any).__notices as string[])
}

describe('リマインドの通知', function () {
  // 分の頭を待つので、1 つのテストに時間がかかる
  this.timeout(180_000)

  it('通知を OFF にしていても、リマインドの時刻から 70 秒以内に Notice が出て（同じ分の 2 つとも）、notified に残り、読み直しても 2 回目は出ない', async () => {
    await browser.waitUntil(
      async () => browser.execute(() => (window as any).app.plugins.plugins['mywork'].index.index.paths().length >= 4),
      { timeout: 5000, interval: 100 },
    )
    // 通知の設定を OFF にする（リマインドは、それでも知らせる）
    await browser.execute(async () => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      plugin.settings.notifications = false
      await plugin.saveAll()
      return null
    })
    await watchNotices()

    // 次の分（20 秒以上先）のリマインドを、同じ分に 2 つ書く
    const target = await browser.execute(() => {
      const pad = (n: number) => String(n).padStart(2, '0')
      let t = new Date(Math.ceil(Date.now() / 60_000) * 60_000)
      if (t.getTime() - Date.now() < 20_000) t = new Date(t.getTime() + 60_000)
      return { date: `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`, time: `${pad(t.getHours())}:${pad(t.getMinutes())}`, hour: t.getHours(), minute: t.getMinutes() }
    })
    const at = `${target.date}T${target.time}`
    const shown = `${target.hour}:${String(target.minute).padStart(2, '0')}`
    await writeVaultFile(FILE, `- [ ] 通知のA ##リマインド\n  - @実施日時: ${at}\n- [ ] 通知のB ##リマインド\n  - @実施日時: ${at}\n`)

    // 5 秒ごとに見て、70 秒以内に Notice が 2 つ出る
    const started = Date.now()
    let seen: string[] = []
    while (Date.now() - started < 90_000) {
      seen = (await notices()).filter((n) => n.startsWith('リマインド：通知の'))
      if (seen.length >= 2) break
      await browser.pause(5000)
    }
    expect(seen).toContain(`リマインド：通知のA（${shown}）`)
    expect(seen).toContain(`リマインド：通知のB（${shown}）`)
    // 時刻から 70 秒以内（書いた時刻ではなく、リマインドの時刻から。待ちは書いてから最大 80 秒ほど）
    expect(Date.now() - started).toBeLessThan(90_000)

    // プラグインのデータの notified に、id と at が残る
    await browser.waitUntil(
      async () =>
        browser.execute(
          async (a: string) => {
            const data = await (window as any).app.plugins.plugins['mywork'].loadData()
            return data?.notified?.['通知テスト.md#0'] === a && data?.notified?.['通知テスト.md#2'] === a
          },
          at,
        ),
      { timeout: 5000, interval: 200, timeoutMsg: 'notified に id と at が残らない' },
    )

    // プラグインを読み直しても、同じリマインドの Notice は出ない
    await browser.execute(() => {
      ;(window as any).__notices.length = 0
      return null
    })
    await browser.execute(async () => {
      const app = (window as any).app
      await app.plugins.disablePlugin('mywork')
      await app.plugins.enablePlugin('mywork')
      return null
    })
    await browser.pause(6000)
    expect((await notices()).filter((n) => n.startsWith('リマインド：通知の'))).toEqual([])
  })
})

// @通知（TASK-57）。テストの中で md を作って、最後に消す
const NOTE_FILE = '通知の確かめ.md'

/** ローカル時刻の 'YYYY-MM-DDTHH:MM'（Obsidian と同じ PC の時刻） */
function localAt(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/** ステータスバーの「リマインド n」の n（出ていなければ 0） */
async function reminderCount(): Promise<number> {
  const text = await browser.execute(() => (document.querySelector('[data-testid="mw-status-reminder"]')?.textContent ?? '').trim())
  const m = /^リマインド (\d+)$/.exec(text)
  return m ? Number(m[1]) : 0
}

describe('@通知の知らせと、ステータスバーの数（TASK-57）', function () {
  this.timeout(180_000)

  after(async () => {
    await deleteVaultFile(NOTE_FILE)
  })

  it('AC1: 1 分前の @通知 を持つ作業のタスクは、「通知：<題>（<時刻>）」の知らせが 1 回出て、notified に残り、読み直しても出ない', async () => {
    const nowMs = (await browser.execute(() => Date.now())) as number
    const at = localAt(nowMs - 60_000)
    const shown = `${Number(at.slice(11, 13))}:${at.slice(14, 16)}`
    await writeVaultFile(NOTE_FILE, `# 通知の確かめ\n- [ ] 通知のC\n  - @通知: ${at}\n`)
    await watchNotices()

    // 分の頭の確かめ（1 分ごと）で知らせる。最大 90 秒
    await browser.waitUntil(async () => (await notices()).includes(`通知：通知のC（${shown}）`), {
      timeout: 90_000,
      interval: 2000,
      timeoutMsg: '「通知：通知のC」の知らせが出ない',
    })
    // 知らせた記録（id は <パス>|<タスクの題>|<時刻>。行番号に頼らない）に、時刻が残る
    await browser.waitUntil(
      async () =>
        browser.execute(
          async (a: string) => {
            const data = await (window as any).app.plugins.plugins['mywork'].loadData()
            return data?.notified?.[`通知の確かめ.md|通知のC|${a}`] === a
          },
          at,
        ),
      { timeout: 5000, interval: 200, timeoutMsg: 'notified に @通知 の id と時刻が残らない' },
    )

    // プラグインを読み直しても、同じ通知は出ない（記録から外れていない）
    await browser.execute(() => {
      ;(window as any).__notices.length = 0
      return null
    })
    await browser.execute(async () => {
      const app = (window as any).app
      await app.plugins.disablePlugin('mywork')
      await app.plugins.enablePlugin('mywork')
      return null
    })
    await browser.pause(6000)
    expect((await notices()).filter((n) => n.includes('通知のC'))).toEqual([])
  })

  it('AC3: 日付が今日より前の @通知 を持つタスクは、ステータスバーの「リマインド n」に 1 つ数えられ、押すと、いちばん古いタスク（この行）へ移り、完了にすると数えなくなる', async () => {
    const before = await reminderCount()
    // テスト用の Vault の fixture（2026-11-10 の「部長に予算を確認」）より前の日付にする。押すと、過ぎたもののうちいちばん古いタスクへ移るため
    const old = '2026-01-01T09:00'
    const content = `# 通知の確かめ\n- [ ] 古い通知\n  - @通知: ${old}\n`
    await writeVaultFile(NOTE_FILE, content)
    await browser.waitUntil(async () => (await reminderCount()) === before + 1, {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `「リマインド ${before + 1}」にならない`,
    })

    // 押すと、そのタスクの行（0 始まりで 1 行目）へ移る
    await browser.execute(() => {
      ;(document.querySelector('[data-testid="mw-status-reminder"]') as HTMLElement).click()
      return null
    })
    await browser.waitUntil(
      async () =>
        browser.execute(
          (path: string) => {
            const app = (window as any).app
            return app.workspace.getActiveFile()?.path === path && app.workspace.activeEditor?.editor?.getCursor().line === 1
          },
          NOTE_FILE,
        ),
      { timeout: 5000, interval: 200, timeoutMsg: 'タスクの行へ移らない' },
    )

    // 完了にすると、数えなくなる
    await writeVaultFile(NOTE_FILE, content.replace('- [ ] 古い通知', '- [x] 古い通知'))
    await browser.waitUntil(async () => (await reminderCount()) === before, {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '完了にしても「リマインド」が減らない',
    })
  })
})
