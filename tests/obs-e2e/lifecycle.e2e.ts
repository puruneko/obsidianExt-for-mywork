import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'

// 有効⇄無効・読み込みの失敗のあとに、エディタの部品が残らないことを数えて確かめる（M18・TASK-64）。
// 実機で、ノートを開いたままの場面を 4 つ。テスト用の md を、テストの中で作って消す。
const FILE = '読み込みの確かめ.md'
const TEXT = [
  '# 読み込みの確かめ',
  '- @期限: 2026-12-18',
  '## 準備',
  '- [>] 依頼文を書く',
  '- [ ] 候補を集める',
  '',
].join('\n')
/** 「数えるもの」の組。extensions は Obsidian のエディタの部品の数（本体の分を含む） */
interface Counts {
  extensions: number
  boxes: number
  lens: number
}

/** いまの数。boxes と lens は、前に出ているノート（葉）の中だけを数える */
async function counts(): Promise<Counts> {
  return browser.execute(() => {
    const app = (window as any).app
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
    return {
      extensions: app.workspace.editorExtensions.length as number,
      boxes: leaf?.querySelectorAll('[data-testid="mw-state"]').length ?? 0,
      lens: leaf?.querySelectorAll('.mw-lens-panel').length ?? 0,
    }
  })
}

/** 数が期待の組になるまで待つ（sleep ではなく状態を待つ。上限 5 秒。届かなくても戻り、比べるのは呼ぶ側）。 */
async function waitCounts(want: Counts): Promise<void> {
  await browser
    .waitUntil(
      async () => {
        const c = await counts()
        return c.extensions === want.extensions && c.boxes === want.boxes && c.lens === want.lens
      },
      { timeout: 5000, interval: 200 },
    )
    .catch(() => undefined)
}

/** プラグインを無効にする */
async function disable(): Promise<void> {
  await browser.execute(async () => {
    await (window as any).app.plugins.disablePlugin('mywork')
  })
}

/** プラグインを有効にする。失敗（場面 3）は、例外でも false でも、ここでは止めない */
async function enableTolerant(): Promise<void> {
  await browser.execute(async () => {
    try {
      await (window as any).app.plugins.enablePlugin('mywork')
    } catch {
      // 読み込みの失敗の場面では、ここに来てよい。確かめは呼ぶ側が数えて行う
    }
  })
}

/** 有効でなければ有効にする（前後の片付けと、場面の始めに使う） */
async function ensureEnabled(): Promise<void> {
  const on = await browser.execute(() => (window as any).app.plugins.enabledPlugins.has('mywork') as boolean)
  if (!on) await enableTolerant()
}

describe('ノートを開いたままの有効・無効と失敗（TASK-64）', () => {
  /** 最初に、プラグインが有効でノートを開いたときの部品の数 */
  let base = 0

  before(async () => {
    await browser.execute(() => {
      ;(window as any).__myworkFailLoad = false
    })
    await writeVaultFile(FILE, TEXT)
    await openFile(FILE)
    await ensureEnabled()
    await browser.waitUntil(
      async () => {
        const c = await counts()
        return c.boxes === 2 && c.lens === 1
      },
      { timeout: 5000, interval: 200, timeoutMsg: '開いたノートに、箱 2・レンズ 1 が出ない' },
    )
    base = (await counts()).extensions
  })

  after(async () => {
    // 後のテストに響かないように、入口を必ず false に戻し、プラグインを有効に戻してから md を消す
    await browser.execute(() => {
      ;(window as any).__myworkFailLoad = false
    })
    await ensureEnabled()
    await deleteVaultFile(FILE)
  })

  it('AC1: ノートを開いたまま無効→有効にすると、部品は base・箱 2・レンズ 1 に戻る', async () => {
    await disable()
    await enableTolerant()
    await waitCounts({ extensions: base, boxes: 2, lens: 1 })
    expect(await counts()).toEqual({ extensions: base, boxes: 2, lens: 1 })
  })

  it('AC2: 無効⇄有効を 3 回くり返しても、場面 1 と同じになる', async () => {
    for (let i = 0; i < 3; i++) {
      await disable()
      await enableTolerant()
    }
    await waitCounts({ extensions: base, boxes: 2, lens: 1 })
    expect(await counts()).toEqual({ extensions: base, boxes: 2, lens: 1 })
  })

  it('AC3: 読み込みに失敗すると部品は 1 つも残らず、入口を false に戻して有効にすると場面 1 と同じになる', async () => {
    await disable()
    await browser.waitUntil(async () => (await counts()).boxes === 0, {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '無効にしたあと、箱が 0 にならない',
    })
    const off = (await counts()).extensions

    try {
      await browser.execute(() => {
        ;(window as any).__myworkFailLoad = true
      })
      await enableTolerant()
      expect(await counts()).toEqual({ extensions: off, boxes: 0, lens: 0 })
    } finally {
      await browser.execute(() => {
        ;(window as any).__myworkFailLoad = false
      })
    }

    await disable()
    await enableTolerant()
    await waitCounts({ extensions: base, boxes: 2, lens: 1 })
    expect(await counts()).toEqual({ extensions: base, boxes: 2, lens: 1 })
  })

  it('AC4: 無効にすると、箱・レンズは 0 になり、部品の数は mywork の分だけ減る', async () => {
    await ensureEnabled()
    await waitCounts({ extensions: base, boxes: 2, lens: 1 })
    const onCount = (await counts()).extensions

    await disable()
    await browser.waitUntil(async () => (await counts()).boxes === 0, {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '無効にしたあと、箱が 0 にならない',
    })
    const offCounts = await counts()
    // mywork の分は、無効の前後の差で決める（定数で書かない）
    const mywork = onCount - offCounts.extensions
    console.log(`lifecycle: base=${base} mywork=${mywork}`)

    expect(mywork).toBeGreaterThan(0)
    expect(offCounts).toEqual({ extensions: base - mywork, boxes: 0, lens: 0 })
  })
})
