import { browser, expect } from '@wdio/globals'
import { writeVaultFile } from './helpers/obsidian-helpers'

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
