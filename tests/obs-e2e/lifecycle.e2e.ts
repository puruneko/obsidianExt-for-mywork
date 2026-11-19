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

/** mywork が登録したビューの数と、コマンドの数（どちらも、残っていないかを見る） */
async function remains(): Promise<{ views: number; commands: number }> {
  return browser.execute(() => {
    const app = (window as any).app
    const types = ['mywork-dashboard', 'mywork-calendar', 'mywork-kanban', 'mywork-gantt']
    const byType = app.viewRegistry.viewByType as Record<string, unknown>
    return {
      views: types.filter((t) => t in byType).length,
      commands: Object.keys(app.commands.commands as Record<string, unknown>).filter((id) => id.startsWith('mywork:'))
        .length,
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
    // 陽性の対照：有効のとき、ビューの 4 つとコマンドは実際に登録されている（場面 3 の「残らない」を意味のあるものにする）
    const r = await remains()
    expect(r.views).toBe(4)
    expect(r.commands).toBeGreaterThan(0)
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
      // ビュー（失敗の前に登録される）とコマンド（失敗のあとに登録される）が、1 つも残らない
      expect(await remains()).toEqual({ views: 0, commands: 0 })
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

  it('AC5: 片付けの途中で例外が出ても、元の読み込みの失敗を隠さず、部品は残らない', async () => {
    await disable()
    await browser.waitUntil(async () => (await counts()).boxes === 0, {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '無効にしたあと、箱が 0 にならない',
    })
    const off = (await counts()).extensions

    // この場面だけ、片付けの関数（workspace.unregisterEditorExtension）を例外にし、読み込みを失敗させる。
    // Obsidian の Component.unload は片付けを try で包まないため、例外は mywork の catch の unload まで届く。
    const r = await browser.execute(async () => {
      const w = window as any
      const ws = w.app.workspace
      const before = [...ws.editorExtensions] as unknown[]
      const realUnregister = ws.unregisterEditorExtension
      const realError = console.error
      const logged: string[] = []
      const text = (a: unknown) => (a instanceof Error ? a.message : String(a))
      console.error = (...args: unknown[]) => {
        logged.push(args.map(text).join(' '))
      }
      ws.unregisterEditorExtension = () => {
        throw new Error('テストのための片付けの失敗')
      }
      w.__myworkFailLoad = true
      try {
        await w.app.plugins.enablePlugin('mywork')
      } catch {
        // 読み込みの失敗の場面では、ここに来てよい
      } finally {
        w.__myworkFailLoad = false
        ws.unregisterEditorExtension = realUnregister
        console.error = realError
      }

      const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
      const boxes = leaf?.querySelectorAll('[data-testid="mw-state"]').length ?? 0
      const lens = leaf?.querySelectorAll('.mw-lens-panel').length ?? 0
      // 片付けに失敗して外れなかった配列（中身は空になっているはず）。後のテストに残さないため、ここで外す
      const stale = (ws.editorExtensions as unknown[]).filter((x) => !before.includes(x))
      const staleEmpty = stale.every((s) => Array.isArray(s) && s.length === 0)
      for (const s of stale) realUnregister.call(ws, s)
      return {
        logged,
        boxes,
        lens,
        stale: stale.length,
        staleEmpty,
        extensionsAfterCleanup: (ws.editorExtensions as unknown[]).length,
      }
    })

    expect(r.logged.some((m) => m.includes('片付けに失敗しました') && m.includes('テストのための片付けの失敗'))).toBe(true)
    expect(r.logged.some((m) => m.includes('読み込みに失敗しました') && m.includes('mywork: テストのための失敗'))).toBe(true)
    expect({ boxes: r.boxes, lens: r.lens }).toEqual({ boxes: 0, lens: 0 })
    expect(r.stale).toBe(1)
    expect(r.staleEmpty).toBe(true)
    expect(r.extensionsAfterCleanup).toBe(off)

    // 後片付けのあと、いったん無効にしてから有効に戻すと、場面 1 と同じになる（失敗のあとは「有効」の印が残るため、無効を挟む）
    await disable()
    await enableTolerant()
    await waitCounts({ extensions: base, boxes: 2, lens: 1 })
    expect(await counts()).toEqual({ extensions: base, boxes: 2, lens: 1 })
  })
})
