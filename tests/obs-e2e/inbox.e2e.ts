import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 通知の未読一覧（ダッシュボードの「通知」タブ）と、Notice のクリックを、Obsidian の実機で確かめる（M77・TASK-127）。
// 入口は利用者の操作: コマンド「通知の一覧を開く」・本物のマウスでの「既読」「行の本体」「すべて既読にする」・Notice のクリック。
// 試験の md（通知/一覧試験.md）は before で書き、after で消す。既読の記録（notifyRead）は before で空にし、after で元に戻す。
// 時刻依存: 今日の過去の分は 00:00・今日のこれからは 23:59 で書く。0:00〜0:01 と 23:58 以降には動かさない。

const FILE = '通知/一覧試験.md'
const LEAF = '.workspace-leaf.mod-active'

type Point = { x: number; y: number }

/** 日付（YYYY-MM-DD）を日数だけずらす */
function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`
}

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

async function centerOf(sel: string): Promise<Point | null> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, sel)
}

/** 本物のマウスで押す（見つかるまで待ってから） */
async function pressSel(sel: string): Promise<void> {
  await browser.waitUntil(async () => (await centerOf(sel)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `${sel} が出ない` })
  const p = (await centerOf(sel))!
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move(p).down().up().perform()
}

/** 通知の行（data-part の中。today・older）の項目 */
async function items(part: 'today' | 'older'): Promise<{ id: string; status: string }[]> {
  return browser.execute((p: string) => {
    const sel = `.workspace-leaf.mod-active [data-testid="db-inbox-part"][data-part="${p}"] [data-testid="db-inbox-item"]`
    return (window as unknown as MwWin).mwqa(sel).map((e) => ({ id: e.getAttribute('data-id') ?? '', status: e.getAttribute('data-status') ?? '' }))
  }, part)
}

async function itemStatus(id: string): Promise<string | null> {
  return browser.execute((i: string) => {
    const el = (window as unknown as MwWin).mwq(`${'.workspace-leaf.mod-active'} [data-testid="db-inbox-item"][data-id="${i}"]`) as HTMLElement | null
    return el ? el.getAttribute('data-status') : null
  }, id)
}

async function tabCount(): Promise<string | null> {
  return browser.execute(() => {
    const el = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-tab-count"]') as HTMLElement | null
    return el ? (el.textContent ?? '').trim() : null
  })
}

async function summary(): Promise<string> {
  return browser.execute(() => {
    const el = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-inbox-summary"]') as HTMLElement | null
    return (el?.textContent ?? '').trim()
  })
}

/** Notice（document の中。Shadow DOM の外）を本物のマウスで押す */
/** 「通知のクリック」の Notice（document の中）を本物のマウスで押す。出ている Notice の数も記録する */
async function pressNotice(): Promise<void> {
  await browser.waitUntil(async () => noticeShown(), { timeout: 5000, interval: 100, timeoutMsg: 'Notice が出ていない' })
  const p = await browser.execute(() => {
    const all = Array.from(document.querySelectorAll('[data-testid="mw-notice"]')) as HTMLElement[]
    const el = all.find((e) => (e.textContent ?? '').includes('通知のクリック')) ?? all[0]
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), count: all.length }
  })
  console.log(`[TASK-127 ⑪] 押す前の Notice の数 ${p?.count}`)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p!.x, y: p!.y }).down().up().perform()
}

async function noticeShown(): Promise<boolean> {
  return browser.execute(() => !!document.querySelector('[data-testid="mw-notice"]'))
}

/** 文字を含む Notice が出ているか */
async function noticeWith(text: string): Promise<boolean> {
  return browser.execute((t: string) => Array.from(document.querySelectorAll('[data-testid="mw-notice"]')).some((e) => (e.textContent ?? '').includes(t)), text)
}

async function readOf(id: string): Promise<unknown> {
  return browser.execute((i: string) => (window as any).app.plugins.plugins['mywork'].getRead()[i] ?? null, id)
}

async function openInbox(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.commands.executeCommandById('mywork:open-inbox')
    return null
  })
  await browser.waitUntil(async () => (await centerOf('.workspace-leaf.mod-active [data-testid="db-inbox-summary"]')) !== null, {
    timeout: 5000,
    interval: 100,
    timeoutMsg: '通知の一覧が出ない',
  })
}

describe('通知の未読一覧（ダッシュボードの通知タブ）と Notice のクリック（M77・TASK-127）', function () {
  // 次の分を待つ場面があるので、時間がかかる
  this.timeout(240_000)

  let t = ''
  let yesterday = ''
  let d14 = ''
  let d15 = ''
  // 場面 ⑩ で足す「通知のクリック」の行（0 始まり）と、その id（場面 ⑪ で使う）
  let clickLineNo = -1
  let clickId = ''

  before(async () => {
    await installShadowQuery()
    const now = new Date()
    if ((now.getHours() === 0 && now.getMinutes() < 2) || (now.getHours() === 23 && now.getMinutes() >= 58)) {
      throw new Error('0:00〜0:01 と 23:58 以降には動かさない（今日の過去・これからの分が時刻をまたぐ）')
    }
    t = await today()
    yesterday = addDays(t, -1)
    d14 = addDays(t, -14)
    d15 = addDays(t, -15)
    // 既読の記録を空にする（この spec の前の状態に影響されない）
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.notifyRead = {}
      await p.saveAll()
      return null
    })
    const task = (title: string, at: string) => `- [ ] ${title}\n  - @通知: ${at}\n`
    const body = [
      task('通知の今日 A', `${t}T00:00`),
      task('通知の今日 B', `${t}T00:00`),
      task('通知のこれから', `${t}T23:59`),
      task('通知の昨日 A', `${yesterday}T09:00`),
      task('通知の昨日 B', `${yesterday}T10:00`),
      task('通知の 14 日前', `${d14}T09:00`),
      task('通知の 15 日前', `${d15}T09:00`),
    ].join('')
    await writeVaultFile(FILE, body)
    await browser.waitUntil(
      async () => browser.execute((f: string) => (window as any).app.plugins.plugins['mywork'].index.index.paths().includes(f), FILE),
      { timeout: 8000, interval: 200, timeoutMsg: '試験の md が索引に入らない' },
    )
    await openFile(FILE)
  })

  after(async () => {
    await deleteVaultFile(FILE)
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.notifyRead = {}
      p.memory.set('db.tab', 'board')
      await p.saveAll()
      return null
    })
  })

  it('① コマンド「通知の一覧を開く」で、ダッシュボードが通知タブ（db.tab が inbox）になる', async () => {
    await openInbox()
    const tab = await browser.execute(() => (window as any).app.plugins.plugins['mywork'].memory.get('db.tab'))
    expect(tab).toBe('inbox')
  })

  it('② タブの未読の数が 5（今日の未読 2 ＋ 昨日以前 3）。概要は「未読 5 件」', async () => {
    await browser.waitUntil(async () => (await tabCount()) === '5', { timeout: 5000, interval: 100, timeoutMsg: '未読の数が 5 にならない' })
    expect(await summary()).toBe('未読 5 件')
  })

  it('③ 今日の部は 3 つ。今日 A・B が unread、これからが upcoming。時刻の昇順（00:00・00:00・23:59）', async () => {
    const list = await items('today')
    expect(list.length).toBe(3)
    expect(list[0].id).toBe(`${FILE}|通知の今日 A|${t}T00:00`)
    expect(list[1].id).toBe(`${FILE}|通知の今日 B|${t}T00:00`)
    expect(list[2].id).toBe(`${FILE}|通知のこれから|${t}T23:59`)
    expect(list.map((x) => x.status)).toEqual(['unread', 'unread', 'upcoming'])
  })

  it('④ 昨日以前の部は 3 つ（昨日 A・B・14 日前。15 日前は出ない）。新しい日が先。全部 unread', async () => {
    const list = await items('older')
    expect(list.map((x) => x.id)).toEqual([
      `${FILE}|通知の昨日 A|${yesterday}T09:00`,
      `${FILE}|通知の昨日 B|${yesterday}T10:00`,
      `${FILE}|通知の 14 日前|${d14}T09:00`,
    ])
    expect(list.every((x) => x.status === 'unread')).toBe(true)
  })

  it('⑤ 昨日以前の「昨日 A」の既読を本物のマウスで押すと、行が消え、既読の記録に入り、タブの数が 4', async () => {
    const id = `${FILE}|通知の昨日 A|${yesterday}T09:00`
    await pressSel(`.workspace-leaf.mod-active [data-testid="db-inbox-item"][data-id="${id}"] [data-testid="db-inbox-read"]`)
    await browser.waitUntil(async () => (await itemStatus(id)) === null, { timeout: 5000, interval: 100, timeoutMsg: '既読にした行が消えない' })
    expect(await readOf(id)).toBe(`${yesterday}T09:00`)
    await browser.waitUntil(async () => (await tabCount()) === '4', { timeout: 5000, interval: 100, timeoutMsg: 'タブの数が 4 にならない' })
  })

  it('⑥ 今日の「今日 B」の既読を押すと、行は残って read になり（今日の分は既読でも出る）、タブの数が 3・概要が 未読 3 件', async () => {
    const id = `${FILE}|通知の今日 B|${t}T00:00`
    await pressSel(`.workspace-leaf.mod-active [data-testid="db-inbox-item"][data-id="${id}"] [data-testid="db-inbox-read"]`)
    await browser.waitUntil(async () => (await itemStatus(id)) === 'read', { timeout: 5000, interval: 100, timeoutMsg: '今日の既読の行が read にならない' })
    await browser.waitUntil(async () => (await tabCount()) === '3', { timeout: 5000, interval: 100, timeoutMsg: 'タブの数が 3 にならない' })
    expect(await summary()).toBe('未読 3 件')
  })

  it('⑦ 今日 A の行の本体を押すと、アクティブな md が 通知/一覧試験.md でカーソルが 0 行目（そのタスク）になり、その行が read', async () => {
    const id = `${FILE}|通知の今日 A|${t}T00:00`
    // 行の本体（class の .db-inbox-main）。押すと、その md を開き、未読なら既読にする
    await pressSel(`.workspace-leaf.mod-active [data-testid="db-inbox-item"][data-id="${id}"] .db-inbox-main`)
    await browser.waitUntil(
      async () => browser.execute((f: string) => (window as any).app.workspace.getActiveFile()?.path === f, FILE),
      { timeout: 5000, interval: 100, timeoutMsg: '通知の行を押しても md が開かない' },
    )
    const cursor = await browser.execute(() => (window as any).app.workspace.activeEditor.editor.getCursor().line as number)
    expect(cursor).toBe(0)
    await browser.waitUntil(async () => (await itemStatus(id)) === 'read', { timeout: 5000, interval: 100, timeoutMsg: '押した行が read にならない' })
  })

  it('⑧ 「すべて既読にする」で、概要が 未読はありません・タブの数が 0 個・昨日以前の部が出ず、今日の 3 つは残る（これからは upcoming）。ボタンは disabled', async () => {
    // ⑦ で md を開いたので、通知の一覧をもう一度アクティブにする（隠れた葉のボタンを押さない）
    await openInbox()
    const btn = await browser.execute(() => {
      const b = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-inbox-markall"]') as HTMLElement | null
      if (!b) return null
      const r = b.getBoundingClientRect()
      const x = Math.round(r.left + r.width / 2)
      const y = Math.round(r.top + r.height / 2)
      const at = document.elementFromPoint(x, y) as HTMLElement | null
      return { x, y, disabled: (b as HTMLButtonElement).disabled, at: at ? `${at.tagName}.${at.className}`.slice(0, 80) : null, w: window.innerWidth, h: window.innerHeight }
    })
    console.log('[TASK-127 ⑧ ボタン] ' + JSON.stringify(btn))
    await pressSel('.workspace-leaf.mod-active [data-testid="db-inbox-markall"]')
    await browser.waitUntil(async () => (await summary()) === '未読はありません', { timeout: 5000, interval: 100 }).catch(() => undefined)
    const keys = await browser.execute(() => Object.keys((window as any).app.plugins.plugins['mywork'].getRead()))
    console.log(`[TASK-127 ⑧] 既読の数 ${keys.length} ${JSON.stringify(keys)}`)
    console.log(`[TASK-127 ⑧] 概要=${JSON.stringify(await summary())} 昨日以前=${JSON.stringify(await items('older'))}`)
    expect(await summary()).toBe('未読はありません')
    expect(await tabCount()).toBeNull()
    expect((await items('older')).length).toBe(0)
    const today3 = await items('today')
    expect(today3.length).toBe(3)
    expect(today3.find((x) => x.id.includes('通知のこれから'))?.status).toBe('upcoming')
    const disabled = await browser.execute(() => {
      const b = (window as unknown as MwWin).mwq('.workspace-leaf.mod-active [data-testid="db-inbox-markall"]') as HTMLButtonElement | null
      return b ? b.disabled : null
    })
    expect(disabled).toBe(true)
  })

  it('⑨ 保存: data.json の notifyRead に既読にした id が全部入り、15 日前の id は無い', async () => {
    const raw = await browser.execute(async () => (window as any).app.vault.adapter.read('.obsidian/plugins/mywork/data.json'))
    const saved = JSON.parse(raw as string).notifyRead as Record<string, string>
    for (const id of [
      `${FILE}|通知の昨日 A|${yesterday}T09:00`,
      `${FILE}|通知の今日 B|${t}T00:00`,
      `${FILE}|通知の今日 A|${t}T00:00`,
      `${FILE}|通知の昨日 B|${yesterday}T10:00`,
      `${FILE}|通知の 14 日前|${d14}T09:00`,
    ]) {
      expect(saved[id]).toBeDefined()
    }
    expect(Object.keys(saved).some((k) => k.includes('通知の 15 日前'))).toBe(false)
  })

  it('⑩ 1 分ごとの描き直し: 次の分の @通知 は、何も操作せず upcoming から unread に変わり、同時に Notice が出る', async () => {
    // 次の分（20 秒以上先）の「通知のクリック」を末尾に足す（行番号を記録する）
    const pad = (n: number) => String(n).padStart(2, '0')
    const next = await browser.execute(() => {
      let d = new Date(Math.ceil(Date.now() / 60_000) * 60_000)
      if (d.getTime() - Date.now() < 20_000) d = new Date(d.getTime() + 60_000)
      return { date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
    })
    const at = `${next.date}T${next.time}`
    const shown = next.time
    const current = ((await readVaultFile(FILE)) as string) ?? ''
    // 末尾は改行で終わるので、split の最後の空の要素を除いた数が、足すタスクの行の番号（0 始まり）
    clickLineNo = current.split('\n').length - 1
    await writeVaultFile(FILE, `${current}- [ ] 通知のクリック\n  - @通知: ${at}\n`)
    const id = `${FILE}|通知のクリック|${at}`
    clickId = id
    await browser.waitUntil(async () => (await itemStatus(id)) === 'upcoming', { timeout: 8000, interval: 200, timeoutMsg: '通知のクリックが upcoming で出ない' })

    // Notice を見張る（10 秒で消えるので、出た文字を全部集める）
    await browser.execute(() => {
      const w = window as any
      w.__notices = []
      const obs = new MutationObserver((rs) => {
        for (const r of rs) {
          r.addedNodes.forEach((n) => {
            if (n instanceof Element && n.getAttribute('data-testid') === 'mw-notice') w.__notices.push((n.textContent ?? '').trim())
          })
        }
      })
      obs.observe(document.body, { childList: true, subtree: true })
      return null
    })
    await browser.waitUntil(async () => (await itemStatus(id)) === 'unread', { timeout: 90_000, interval: 1000, timeoutMsg: '次の分に unread に変わらない（1 分ごとの描き直し）' })
    await browser.waitUntil(
      async () => browser.execute(() => ((window as any).__notices as string[]).some((n) => n.includes('通知のクリック'))),
      { timeout: 10_000, interval: 200, timeoutMsg: 'その分の Notice が出ない' },
    )
    const notice = await browser.execute(() => ((window as any).__notices as string[]).find((n) => n.includes('通知のクリック')) ?? '')
    console.log(`[TASK-127 ⑩] 行=${clickLineNo} Notice=${JSON.stringify(notice)} 時刻=${shown}`)
    expect(notice).toContain(`（${shown.replace(/^0/, '')}）`)
  })

  it('⑪ Notice を本物のマウスで押すと 1 秒以内に消え、アクティブな md が 通知/一覧試験.md でカーソルが「通知のクリック」の行、既読に入り、行が read', async () => {
    await pressNotice()
    // 押した「通知のクリック」の Notice が 1 秒以内に消える（ほかの Notice は数えない）
    await browser.waitUntil(async () => !(await noticeWith('通知のクリック')), { timeout: 1000, interval: 100, timeoutMsg: '押した Notice が 1 秒で消えない' })
    await browser.waitUntil(async () => browser.execute((f: string) => (window as any).app.workspace.getActiveFile()?.path === f, FILE), {
      timeout: 5000,
      interval: 100,
      timeoutMsg: 'Notice を押しても md が開かない',
    })
    const cursor = await browser.execute(() => (window as any).app.workspace.activeEditor.editor.getCursor().line as number)
    expect(cursor).toBe(clickLineNo)
    expect(await readOf(clickId)).not.toBeNull()
    // 通知タブの行を見るため、一覧をもう一度アクティブにする（md が前に出ている）
    await openInbox()
    await browser.waitUntil(async () => (await itemStatus(clickId)) === 'read', { timeout: 5000, interval: 100, timeoutMsg: '通知タブの行が read にならない' })
  })
})
