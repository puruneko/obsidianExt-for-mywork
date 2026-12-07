import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ピックアップ（エディタで選んだ文字 → ダッシュボードのタブ「ピックアップ」→ md の @pickup → カード）の全部の道を実機で確かめる（TASK-140）。
// エディタの選択は editor.setSelection、dragstart は .cm-content に DragEvent、落とすのはタブへ dragover・drop（text/plain の DataTransfer）。
// 並べ替え・題のクリック・✕ は本物のマウス。取り消しは、エディタで Ctrl+Z を 1 回押す（通常の履歴）。
// ダッシュボードは左の枠・md は右の枠（split）に出し、両方を見えるままにする。試験の md は案件/ピックアップ試験.md だけ（after で消す）。
const FILE = '案件/ピックアップ試験.md'
const BASE = ['# ピックアップ試験', '## 区画A', '- [ ] タスク一', '- [ ] タスク二', '- リスト三', ''].join('\n')
const DASH = '.mw-dashboard-host '
const MSG_ADDED = 'ピックアップに足しました'
const MSG_ALREADY = 'すでにピックアップに入っています'
const MSG_NO_DRAG = 'エディタで文字を選んで、そのままドラッグしてください'

type Point = { x: number; y: number }

before(async () => {
  await installShadowQuery()
})

after(async () => {
  await deleteVaultFile(FILE).catch(() => undefined)
})

async function waitFor(fn: () => Promise<boolean>, msg: string): Promise<void> {
  await browser.waitUntil(fn, { timeout: 5000, interval: 100, timeoutMsg: msg })
}

/** FILE のエディタの文字（保存前でも、開いているエディタの中身） */
async function fileText(): Promise<string> {
  return browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    return leaf ? (leaf.view.editor.getValue() as string) : ''
  }, FILE)
}

async function setFileText(text: string): Promise<void> {
  await browser.execute((p: string, t: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    leaf.view.editor.setValue(t)
    return null
  }, FILE, text)
  await waitFor(async () => (await fileText()) === text, '文字が入れ替わらない')
}

/** md の @pickup を { 持ち主の題: 番号 } にする（@pickup の行の直前の、@pickup でない行が持ち主） */
async function pickups(): Promise<Record<string, number>> {
  const lines = (await fileText()).split('\n')
  const out: Record<string, number> = {}
  lines.forEach((l, i) => {
    const m = /@pickup: (\d+)/.exec(l)
    if (!m) return
    let j = i - 1
    while (j >= 0 && lines[j].includes('@pickup')) j--
    out[lines[j].replace(/^(#+ |- \[ \] |- )/, '')] = Number(m[1])
  })
  return out
}

/** md の @pickup が exp と同じか（キーの並びは見ない） */
async function pickupsAre(exp: Record<string, number>): Promise<boolean> {
  const now = await pickups()
  const keys = Object.keys(exp)
  return keys.length === Object.keys(now).length && keys.every((k) => now[k] === exp[k])
}

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

/** md を右の枠（split）に開く。ダッシュボードは左の枠のまま見えている */
async function openSplit(): Promise<void> {
  await browser.execute(async (p: string) => {
    const app = (window as any).app
    const file = app.vault.getAbstractFileByPath(p)
    const leaf = app.workspace.getLeaf('split')
    await leaf.openFile(file)
    return null
  }, FILE)
  await waitFor(async () => (await fileText()) !== '', 'md が開かない')
}

/** 文字 text（1 つの行の中）を選んで dragstart を送る。記憶に入ったことを確かめる */
async function pick(text: string): Promise<void> {
  await browser.execute((t: string, p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
    const editor = leaf.view.editor
    const lines = editor.getValue().split('\n') as string[]
    const line = lines.findIndex((l) => l.includes(t))
    const ch = lines[line].indexOf(t)
    editor.setSelection({ line, ch }, { line, ch: ch + t.length })
    editor.cm.contentDOM.dispatchEvent(new DragEvent('dragstart', { bubbles: true }))
    return null
  }, text, FILE)
  await waitFor(async () => (await memory()) !== null, 'ドラッグの記憶に入らない')
}

async function memory(): Promise<unknown> {
  return browser.execute(() => {
    const m = (window as any).app.plugins.plugins['mywork'].dragMemory.get()
    return m ? { ...m } : null
  })
}

async function dragEnd(): Promise<void> {
  await browser.execute(() => {
    document.body.dispatchEvent(new DragEvent('dragend', { bubbles: true }))
    return null
  })
}

async function clearNotices(): Promise<void> {
  await browser.execute(() => {
    document.querySelectorAll('.notice').forEach((n) => n.remove())
    return null
  })
}

async function noticeWith(text: string): Promise<boolean> {
  return browser.execute((t: string) => Array.from(document.querySelectorAll('.notice')).some((n) => (n.textContent ?? '').includes(t)), text)
}

/** ダッシュボードのタブ「ピックアップ」へ、dragover → drop（text/plain の DataTransfer つき）を送る */
async function dropOnTab(): Promise<void> {
  await browser.execute((sel: string) => {
    const el = (window as unknown as MwWin).mwq(sel) as HTMLElement
    const make = (type: string): DragEvent => {
      const dt = new DataTransfer()
      dt.setData('text/plain', '選んだ文字')
      return new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt })
    }
    el.dispatchEvent(make('dragover'))
    el.dispatchEvent(make('drop'))
    return null
  }, `${DASH}[data-testid="db-tab"][data-tab="pickup"]`)
}

/** 索引（次の番号を決めるもと）が、書いた @pickup を取り込むまで待つ。続けて落とすときの番号は索引から決まる（取り込みは保存の待ちのあと） */
async function waitIndexed(text: string): Promise<void> {
  await waitFor(
    async () => browser.execute((p: string, t: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes(t), FILE, text),
    `索引に ${text} が入らない`,
  )
}

/** 選んで落とす。落としたあとの Notice の文を返さず、呼ぶ側で確かめる */
async function pickAndDrop(text: string): Promise<void> {
  await clearNotices()
  await pick(text)
  await dropOnTab()
}

async function cardTitles(): Promise<string[]> {
  return browser.execute((root: string) => {
    const cards = (window as unknown as MwWin).mwqa(`${root}[data-testid="db-pickup-card"]`)
    return cards.map((c) => (c.querySelector('[data-testid="db-pickup-title"]')?.textContent ?? '').trim())
  }, DASH)
}

async function cardKinds(): Promise<string[]> {
  return browser.execute((root: string) => {
    const cards = (window as unknown as MwWin).mwqa(`${root}[data-testid="db-pickup-card"]`)
    return cards.map((c) => (c.querySelector('[data-testid="db-pickup-kind"]')?.textContent ?? '').trim())
  }, DASH)
}

async function waitCards(titles: string[]): Promise<void> {
  await waitFor(async () => JSON.stringify(await cardTitles()) === JSON.stringify(titles), `カードの並びが ${JSON.stringify(titles)} にならない（今: ${JSON.stringify(await cardTitles())}）`)
}

/** 題が title のカードの中の、part の要素の中央（画面の座標）と、カードの上端。なければ null */
async function cardPoint(title: string, part: 'card' | 'handle' | 'main' | 'del'): Promise<(Point & { top: number }) | null> {
  return browser.execute((root: string, t: string, p: string) => {
    const card = (window as unknown as MwWin)
      .mwqa(`${root}[data-testid="db-pickup-card"]`)
      .find((c) => (c.querySelector('[data-testid="db-pickup-title"]')?.textContent ?? '').trim() === t) as HTMLElement | undefined
    if (!card) return null
    const sel = { card: null, handle: '.db-handle', main: '[data-testid="db-pickup-main"]', del: '[data-testid="db-pickup-del"]' }[p]
    const el = (sel ? card.querySelector(sel) : card) as HTMLElement
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), top: Math.round(card.getBoundingClientRect().top) }
  }, DASH, title, part)
}

/** 本物のマウスで押す（mousedown → mouseup） */
async function press(p: Point): Promise<void> {
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move(p).down().up().perform()
}

/** ダッシュボードのタブ（data-tab の名前）を本物のマウスで押す */
async function pressTab(tab: string): Promise<void> {
  const p = await browser.execute((s: string) => {
    const r = ((window as unknown as MwWin).mwq(s) as HTMLElement).getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, `${DASH}[data-testid="db-tab"][data-tab="${tab}"]`)
  await press(p)
}

/**
 * 並べ替えのあとの Ctrl+Z で md の番号が元に戻ったあと、タブを切り替えて描き直す。
 * 実機で見つけた dashboard の癖：離した直後の並び（settle）が、元の並びと同じ鍵に戻ると、取り消しのあとも新しい並びを出し続ける（コミュニケーションに記録）
 */
async function remountPickupTab(): Promise<void> {
  await pressTab('now')
  await pressTab('pickup')
}

/** 本物のマウスで、from から to へ少しずつ動かして離す */
async function pointerDrag(from: Point, to: Point): Promise<void> {
  const mid = Math.round((from.y + to.y) / 2)
  await browser
    .action('pointer', { parameters: { pointerType: 'mouse' } })
    .move(from)
    .down()
    .move({ x: from.x, y: from.y + 8 })
    .pause(150)
    .move({ x: from.x, y: mid })
    .pause(150)
    .move({ x: to.x, y: to.y - 2 })
    .pause(150)
    .move({ x: to.x, y: to.y })
    .up()
    .perform()
}

/** カード fromTitle を、カード toTitle の上端へ動かして離す */
async function dragCardAbove(fromTitle: string, toTitle: string): Promise<void> {
  const from = (await cardPoint(fromTitle, 'handle'))!
  const to = (await cardPoint(toTitle, 'card'))!
  await pointerDrag({ x: from.x, y: from.y }, { x: to.x, y: to.top + 2 })
}

/** エディタにフォーカスして Ctrl+Z を 1 回押す */
async function undoOnce(): Promise<void> {
  await browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    ;(window as any).app.workspace.setActiveLeaf(leaf, { focus: true })
    leaf.view.editor.focus()
    return null
  }, FILE)
  await browser.keys(['Control', 'z'])
}

describe('ピックアップ（TASK-140）', () => {
  before(async () => {
    await writeVaultFile(FILE, BASE)
    await waitFor(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('リスト三'), FILE),
      '索引に入らない',
    )
    await runCommand('mywork:open-pickup')
    await waitFor(async () => browser.execute((s: string) => (window as unknown as MwWin).mwqa(s).length >= 1, `${DASH}[data-testid="db-tab"][data-tab="pickup"]`), 'ダッシュボードが出ない')
    await openSplit()
  })

  it('AC1：[操作] タスク一を選んでドラッグし、タブ「ピックアップ」へ落とす [結果] 次の行に @pickup: 1・Notice・カード 1 枚（タスク・タスク一）', async () => {
    // 最初はほかの spec の残りがなく、ピックアップのカードが 0 件
    expect(await cardTitles()).toEqual([])
    await pickAndDrop('タスク一')
    await waitFor(async () => (await fileText()).includes('- [ ] タスク一\n  - @pickup: 1\n'), '「タスク一」の次の行に @pickup: 1 が入らない')
    await waitFor(async () => noticeWith(MSG_ADDED), 'ピックアップに足しましたの Notice が出ない')
    await pressTab('pickup')
    await waitCards(['タスク一'])
    expect(await cardKinds()).toEqual(['タスク'])
  })

  it('AC2：[操作] 区画A・リスト三・ピックアップ試験（見出し 1）を続けて落とす [結果] @pickup が 2・3・4・カードが 4 枚', async () => {
    await pickAndDrop('区画A')
    await waitFor(async () => (await fileText()).includes('## 区画A\n- @pickup: 2\n'), '見出し 2 の直下に @pickup: 2 が入らない')
    await waitIndexed('@pickup: 2')
    await pickAndDrop('リスト三')
    await waitFor(async () => (await fileText()).includes('- リスト三\n  - @pickup: 3\n'), `リストの子に @pickup: 3 が入らない（今の md: ${JSON.stringify(await fileText())}）`)
    await waitIndexed('@pickup: 3')
    await pickAndDrop('ピックアップ試験')
    await waitFor(async () => (await fileText()).startsWith('# ピックアップ試験\n- @pickup: 4\n'), '見出し 1 の直下に @pickup: 4 が入らない')
    await waitCards(['タスク一', '区画A', 'リスト三', 'ピックアップ試験'])
    expect(await cardKinds()).toEqual(['タスク', 'セクション', 'リスト', '案件'])
  })

  it('AC3：[操作] 入っている行をもう一度落とす／記憶なしで落とす [結果] md は変わらず、それぞれの Notice', async () => {
    const before = await fileText()
    await pickAndDrop('タスク一')
    await waitFor(async () => noticeWith(MSG_ALREADY), 'すでにピックアップに入っていますの Notice が出ない')
    expect(await fileText()).toBe(before)

    await clearNotices()
    await dragEnd()
    await browser.waitUntil(async () => (await memory()) === null, { timeout: 2000, interval: 100, timeoutMsg: '記憶が消えない' })
    await dropOnTab()
    await waitFor(async () => noticeWith(MSG_NO_DRAG), '記憶なしの Notice が出ない')
    expect(await fileText()).toBe(before)
  })

  it('AC4：[操作] リスト三のカードをタスク一の上へ本物のマウスで動かす [結果] 並びと md が 1〜4 に書き換わり、Ctrl+Z 1 回で全部戻る', async () => {
    await dragCardAbove('リスト三', 'タスク一')
    await waitCards(['リスト三', 'タスク一', '区画A', 'ピックアップ試験'])
    await waitFor(
      async () => pickupsAre({ 'リスト三': 1, 'タスク一': 2, '区画A': 3, 'ピックアップ試験': 4 }),
      `md の @pickup が書き換わらない（今: ${JSON.stringify(await pickups())}）`,
    )
    await undoOnce()
    await waitFor(
      async () => pickupsAre({ 'タスク一': 1, '区画A': 2, 'リスト三': 3, 'ピックアップ試験': 4 }),
      `Ctrl+Z 1 回で戻らない（今: ${JSON.stringify(await pickups())}）`,
    )
    await remountPickupTab()
    await waitCards(['タスク一', '区画A', 'リスト三', 'ピックアップ試験'])
  })

  it('AC5：[操作] md で区画A とリスト三が 2・2 に重なったあと、区画A を一番上へ並べ替える [結果] 1・2・3・4 に重なりなく詰まる', async () => {
    await setFileText((await fileText()).replace('  - @pickup: 3', '  - @pickup: 2'))
    await waitFor(async () => (await cardTitles()).length === 4, '重なったあとのカードが 4 枚にならない')
    await dragCardAbove('区画A', 'タスク一')
    await waitFor(
      async () => pickupsAre({ '区画A': 1, 'タスク一': 2, 'リスト三': 3, 'ピックアップ試験': 4 }),
      `重なりが詰まらない（今: ${JSON.stringify(await pickups())}）`,
    )
    await waitCards(['区画A', 'タスク一', 'リスト三', 'ピックアップ試験'])
  })

  it('AC6：[操作] リスト三のカードの題を本物のマウスで押す [結果] 案件/ピックアップ試験.md の「- リスト三」の行にカーソルが来て、番号は変わらない', async () => {
    const before = await pickups()
    await press((await cardPoint('リスト三', 'main'))!)
    await waitFor(
      async () =>
        browser.execute(() => {
          const app = (window as any).app
          const ed = app.workspace.activeEditor?.editor
          return !!ed && app.workspace.getActiveFile()?.path === '案件/ピックアップ試験.md' && (ed.getLine(ed.getCursor().line) as string).trim() === '- リスト三'
        }),
      'リスト三の行にカーソルが来ない',
    )
    expect(await pickups()).toEqual(before)
  })

  it('AC7：[操作] タスク一のカードの ✕ を本物のマウスで押す [結果] カードが 1 枚減り、その @pickup の行だけが消える（詰めない）。Ctrl+Z で戻る', async () => {
    const before = await pickups()
    await press((await cardPoint('タスク一', 'del'))!)
    await waitCards(['区画A', 'リスト三', 'ピックアップ試験'])
    const { 'タスク一': _removed, ...rest } = before
    expect(await pickups()).toEqual(rest)
    await undoOnce()
    await waitFor(async () => pickupsAre(before), `Ctrl+Z で行が戻らない（今: ${JSON.stringify(await pickups())}）`)
  })
})
