import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ソースモードの伝え方（TASK-55）。テスト用の md を、テストの中で作って消す。
const FILE = 'ソースモードの確かめ.md'
const TARGET = 'ソースモードの確かめ先.md'
const TEXT = [
  '# ソースモードの確かめ',
  '- [ ] 資料を作る',
  '  - @実施日時: 2026-11-17T10:00',
  '  - 参照 [[ソースモードの確かめ先]] と https://example.com と #タグの例',
  '  - 確認メモ: 来週までに返事をもらう',
  '- [!] 幹事に確認 ##依頼',
  '',
].join('\n')

/** WebDriver の Control キー */
const CTRL = ''
/** 「何も出ない」ことを見るための待ち（開くなら数百ミリ秒で出る。状態の待ちではなく、出ないことの確かめ用） */
const SETTLE_MS = 600

/** 開いている md の葉（タブ）の、いまの状態（状態の箱の数・ソースモードの印・ビューの source の値） */
async function leafInfo(i: number): Promise<{
  file: string | null
  boxes: number
  labels: number
  chips: number
  sourceMark: number
  source: boolean
} | null> {
  return browser.execute((idx: number) => {
    const leaf = (window as any).__srcLeaves?.[idx]
    if (!leaf) return null
    const root = leaf.containerEl as HTMLElement
    return {
      file: leaf.view?.file?.path ?? null,
      boxes: root.querySelectorAll('[data-testid="mw-state"]').length,
      // 種類のラベル（ラベルの表）と、期限などのチップ。ソースモードでは出さない（E3 の 1）
      labels: root.querySelectorAll('[data-testid="mw-lt-label"]').length,
      chips: root.querySelectorAll('.mw-chips').length,
      sourceMark: root.querySelectorAll('.mw-source').length,
      source: leaf.view?.getState?.().source === true,
    }
  }, i)
}

/** 葉 i のタブを前に出して、コマンド「ソースモードを切り替え」（editor:toggle-source）を実行する */
async function toggleSourceIn(i: number): Promise<void> {
  await browser.execute((idx: number) => {
    const app = (window as any).app
    app.workspace.setActiveLeaf((window as any).__srcLeaves[idx], { focus: true })
    app.commands.executeCommandById('editor:toggle-source')
    return null
  }, i)
}

/** 前に出ているエディタで、文字 text を含む行の文字（見えている md の文字） */
async function lineText(text: string): Promise<string> {
  return browser.execute((t: string) => {
    const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
    const line = Array.from(root?.querySelectorAll('.cm-line') ?? []).find((l) => (l.textContent ?? '').includes(t))
    return line?.textContent ?? ''
  }, text)
}

/** 前に出ているエディタの中で、文字 text の真ん中の画面の位置（ビューポートの座標）。見つからなければ null */
async function pointOf(text: string): Promise<{ x: number; y: number } | null> {
  return browser.execute((t: string) => {
    const root = document.querySelector('.workspace-leaf.mod-active .cm-content') as HTMLElement | null
    if (!root) return null
    // 行をまたがない文字列なので、テキストの節を全部つないで位置を探し、その範囲の矩形を取る
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const nodes: Text[] = []
    let all = ''
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      nodes.push(n as Text)
      all += n.textContent ?? ''
    }
    const at = all.indexOf(t)
    if (at < 0) return null
    const locate = (offset: number): { node: Text; off: number } | null => {
      let acc = 0
      for (const n of nodes) {
        const len = (n.textContent ?? '').length
        if (offset <= acc + len) return { node: n, off: offset - acc }
        acc += len
      }
      return null
    }
    const s = locate(at)
    const e = locate(at + t.length)
    if (!s || !e) return null
    const range = document.createRange()
    range.setStart(s.node, s.off)
    range.setEnd(e.node, e.off)
    const r = range.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, text)
}

/** ふつうのクリック（カーソルを置くだけ） */
async function plainClick(p: { x: number; y: number }): Promise<void> {
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y, origin: 'viewport' }).down().up().perform()
}

/** Ctrl を押したまま左クリック（キーとポインターを 1 回の操作にまとめる。calendar-ops の Ctrl＋クリックと同じ書き方） */
async function ctrlClick(p: { x: number; y: number }): Promise<void> {
  await browser.actions([
    browser.action('key').down(CTRL).pause(100).pause(100).pause(100).up(CTRL),
    browser
      .action('pointer', { parameters: { pointerType: 'mouse' } })
      .pause(100)
      .move({ x: p.x, y: p.y, origin: 'viewport' })
      .down()
      .up(),
  ])
}

/** 出ているエディタの補助の数（日付ピッカー・プロパティパネル）と、いま前に出ているファイル */
async function helpersNow(): Promise<{ picker: number; panel: number; activeFile: string | null }> {
  return browser.execute(() => {
    const w = window as unknown as MwWin & { app: any }
    return {
      picker: w.mwqa('[data-testid="mw-picker"]').length,
      panel: w.mwqa('.mw-panel').length,
      activeFile: w.app.workspace.getActiveFile()?.path ?? null,
    }
  })
}

/** 元の md のタブを前に出す（タグの Ctrl+クリックで、Obsidian の検索などの欄が前に出て、md が前から外れるため） */
async function activateMdLeaf(): Promise<void> {
  await browser.execute(() => {
    const w = window as any
    w.app.workspace.setActiveLeaf(w.__srcLeaves[0], { focus: true })
    return null
  })
}

/**
 * 開いているプロパティパネル・日付ピッカーを、すべて閉じる（閉じたことを確かめてから戻る）。
 * パネルは、パネルの外の mousedown で閉じる（Escape は入力欄にフォーカスがあるときだけ効く）。
 * そのため、タスクより上の見出し（# ソースモードの確かめ）を普通にクリックして閉じる。
 */
async function closeHelpers(): Promise<void> {
  if ((await helpersNow()).picker > 0) {
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => (await helpersNow()).picker === 0, { timeout: 3000, interval: 100, timeoutMsg: 'ピッカーが閉じない' })
  }
  if ((await helpersNow()).panel > 0) {
    const heading = await pointOf('# ソースモードの確かめ')
    expect(heading).not.toBeNull()
    await plainClick(heading!)
    await browser.waitUntil(async () => (await helpersNow()).panel === 0, { timeout: 3000, interval: 100, timeoutMsg: 'プロパティパネルが閉じない' })
  }
}

describe('ソースモードの伝え方（TASK-55）', function () {
  before(async () => {
    await installShadowQuery()
    await writeVaultFile(FILE, TEXT)
    await writeVaultFile(TARGET, '# ソースモードの確かめ先\n')
    await openFile(FILE)
    // 葉 0 は、この spec が開いた md のタブ（ライブプレビュー）
    await browser.execute(() => {
      ;(window as any).__srcLeaves = [(window as any).app.workspace.activeLeaf]
      return null
    })
    await browser.waitUntil(async () => ((await leafInfo(0))?.boxes ?? 0) >= 1, {
      timeout: 5000,
      interval: 200,
      timeoutMsg: 'ライブプレビューで状態の箱が出ない',
    })
  })

  after(async () => {
    await deleteVaultFile(FILE)
    await deleteVaultFile(TARGET)
  })

  it('AC2: ソースモードに切り替えると、すぐ、状態の箱・ラベル・チップが消え、エディタに mw-source が付き、[ ] の文字がそのまま見える', async () => {
    // 数える道具が効くことを、先にライブプレビューで確かめる（種類のラベルは「##依頼」の行に出る）
    expect((await leafInfo(0))?.labels ?? 0).toBeGreaterThan(0)
    await toggleSourceIn(0)
    await browser.waitUntil(
      async () => {
        const info = await leafInfo(0)
        return info !== null && info.boxes === 0 && info.sourceMark > 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: 'ソースモードに切り替えても、箱が消えない・mw-source が付かない' },
    )
    const src = await leafInfo(0)
    expect(src?.labels).toBe(0)
    expect(src?.chips).toBe(0)
    expect(await lineText('資料を作る')).toContain('[ ]')
  })

  it('AC3: ライブプレビューに戻すと、すぐ、元の形（状態の箱）に戻り、mw-source が外れる', async () => {
    await toggleSourceIn(0)
    await browser.waitUntil(
      async () => {
        const info = await leafInfo(0)
        return info !== null && info.boxes > 0 && info.sourceMark === 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: 'ライブプレビューに戻っても、箱が戻らない' },
    )
    expect((await leafInfo(0))?.labels ?? 0).toBeGreaterThan(0)
  })

  it('AC5: ソースモードで @実施日時 の値を Ctrl+クリックすると日付ピッカーが出て、ふつうのクリックでは出ない', async () => {
    await toggleSourceIn(0)
    await browser.waitUntil(async () => ((await leafInfo(0))?.sourceMark ?? 0) > 0, { timeout: 3000, interval: 100 })

    const value = '2026-11-17T10:00'
    const p = await pointOf(value)
    expect(p).not.toBeNull()
    await plainClick(p!)
    await browser.pause(SETTLE_MS)
    expect((await helpersNow()).picker).toBe(0)

    await ctrlClick(p!)
    await browser.waitUntil(async () => (await helpersNow()).picker > 0, {
      timeout: 3000,
      interval: 100,
      timeoutMsg: 'Ctrl+クリックで日付ピッカーが出ない',
    })
    await browser.keys(['Escape'])
    await browser.waitUntil(async () => (await helpersNow()).picker === 0, { timeout: 3000, interval: 100 })
  })

  it('AC4: 2 つのタブで、モードが別々に効く（片方をソースモードにしても、もう片方はライブプレビューのまま）', async () => {
    // 葉 0 はライブプレビューに戻しておく（AC5 のあとはソースモードのまま）
    if ((await leafInfo(0))?.source) await toggleSourceIn(0)
    await browser.waitUntil(async () => ((await leafInfo(0))?.boxes ?? 0) > 0, { timeout: 3000, interval: 100 })

    // 同じ md を、2 つ目のタブで開く
    await browser.execute(async (path: string) => {
      const w = window as any
      const file = w.app.vault.getAbstractFileByPath(path)
      const leaf = w.app.workspace.getLeaf('tab')
      await leaf.openFile(file)
      w.__srcLeaves.push(leaf)
      return null
    }, FILE)
    await browser.waitUntil(async () => ((await leafInfo(1))?.boxes ?? 0) > 0 || (await leafInfo(1))?.source === true, {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '2 つ目のタブが開かない',
    })
    // 2 つ目をライブプレビューにそろえてから、2 つ目だけをソースモードにする
    if ((await leafInfo(1))?.source) await toggleSourceIn(1)
    await browser.waitUntil(async () => ((await leafInfo(1))?.boxes ?? 0) > 0, { timeout: 3000, interval: 100 })

    await toggleSourceIn(1)
    await browser.waitUntil(
      async () => {
        const a = await leafInfo(0)
        const b = await leafInfo(1)
        return a !== null && b !== null && a.boxes > 0 && a.sourceMark === 0 && b.boxes === 0 && b.sourceMark > 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: '2 つのタブのモードが別々に効かない（片方だけソースモードになっていない）' },
    )

    // 逆向き：1 つ目をソースモードにすると、2 つ目はソースモードのまま、1 つ目だけが変わる
    await toggleSourceIn(0)
    await browser.waitUntil(
      async () => {
        const a = await leafInfo(0)
        const b = await leafInfo(1)
        return a !== null && b !== null && a.sourceMark > 0 && b.sourceMark > 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: '1 つ目をソースモードにしたとき、2 つ目も変わってしまった' },
    )
    await toggleSourceIn(1)
    await browser.waitUntil(async () => ((await leafInfo(1))?.boxes ?? 0) > 0, { timeout: 3000, interval: 100 })
    expect((await leafInfo(0))?.sourceMark ?? 0).toBeGreaterThan(0)

    // 2 つ目のタブを閉じ、1 つ目をライブプレビューに戻す
    await browser.execute(() => {
      const w = window as any
      w.__srcLeaves[1].detach()
      w.__srcLeaves = [w.__srcLeaves[0]]
      return null
    })
    await toggleSourceIn(0)
    await browser.waitUntil(async () => ((await leafInfo(0))?.boxes ?? 0) > 0, { timeout: 3000, interval: 100 })
  })

  it('AC6: Ctrl+クリックで、リンク・URL・タグ・タスクの題のそれぞれで起きたことを記録する（期待と違うものは、テストの出力と最終要約に書く）', async () => {
    await toggleSourceIn(0)
    await browser.waitUntil(async () => ((await leafInfo(0))?.sourceMark ?? 0) > 0, { timeout: 3000, interval: 100 })

    // 期待（doc-24 の E3 の表）：URL・タグ・リンクは、こちらの補助を出さない（Obsidian に任せる）。タスクの題は、プロパティパネルを出す
    const targets: { label: string; text: string; expectPanel: boolean }[] = [
      { label: 'URL', text: 'https://example.com', expectPanel: false },
      { label: 'タグ', text: '#タグの例', expectPanel: false },
      { label: 'タスクの題', text: '資料を作る', expectPanel: true },
      { label: 'リンク', text: 'ソースモードの確かめ先', expectPanel: false },
    ]
    const record: Record<string, unknown>[] = []

    for (const t of targets) {
      // 前の対象の補助（パネル）が残っていると、次の対象の位置に重なって、押した先がパネルになる。そこで、毎回閉じてから押す
      await activateMdLeaf()
      await closeHelpers()
      const before = await helpersNow()
      expect({ 対象: t.label, パネル: before.panel }).toEqual({ 対象: t.label, パネル: 0 })
      expect({ 対象: t.label, ピッカー: before.picker }).toEqual({ 対象: t.label, ピッカー: 0 })

      const p = await pointOf(t.text)
      if (p === null) throw new Error(`対象の位置が取れない: ${t.label}（${t.text}）`)
      await ctrlClick(p!)
      await browser.pause(SETTLE_MS)
      const now = await helpersNow()
      record.push({ 対象: t.label, 期待パネル: t.expectPanel, ピッカー: now.picker, パネル: now.panel, 前に出ているファイル: now.activeFile })
      // リンクで別のファイルに移ったときは、元の md に戻してから、補助を閉じる
      await activateMdLeaf()
      if (now.activeFile !== FILE) await openFile(FILE)
      await closeHelpers()
      await browser.waitUntil(async () => ((await leafInfo(0))?.sourceMark ?? 0) > 0, { timeout: 3000, interval: 100 })
    }
    // 記録（Ctrl+クリックの既定の動きは、Obsidian 側の結果。テストの出力に残し、最終要約に書く）
    console.log('[ソースモードの Ctrl+クリックの記録]', JSON.stringify(record))
    // 判定（記録の後に行う。期待と違えば、記録の行で、どの対象かが分かる）。
    // リンク・URL・タグは、こちらの補助を出さない（Obsidian に任せる）。タスクの題は、プロパティパネルを出す
    for (const r of record) {
      if (r['期待パネル']) expect(r['パネル']).toBeGreaterThan(0)
      else {
        expect({ 対象: r['対象'], ピッカー: r['ピッカー'] }).toEqual({ 対象: r['対象'], ピッカー: 0 })
        expect({ 対象: r['対象'], パネル: r['パネル'] }).toEqual({ 対象: r['対象'], パネル: 0 })
      }
    }
  })
})

// ---- TASK-65 の場面 1〜4：部品が、取引のたびに Obsidian の値（editorLivePreviewField）を読む ----
const FILE2 = 'ソースモードの場面.md'
// 小さい字の行（アプリの項目・引用・raw）を、ライブプレビューで必ず出す md（場面 1 で 0 本になることを、0 の前に数えて確かめる）
const TEXT2 = [
  '# ソースモードの場面',
  '- [ ] 資料を作る',
  '  - @DONE: 2026-11-17',
  '    > 引用の例',
  '- [ ] 生の項目 ##raw',
  '  - 生の行の例',
  '',
].join('\n')

/** 場面の葉（__t65 に入れた名前）の、状態の箱・小さい字の行の数・ソースモードの印と値 */
async function sceneInfo(key: string): Promise<{ boxes: number; meta: number; quote: number; raw: number; mark: number; source: boolean } | null> {
  return browser.execute((k: string) => {
    const leaf = (window as any).__t65?.[k]
    if (!leaf) return null
    const root = leaf.containerEl as HTMLElement
    return {
      boxes: root.querySelectorAll('[data-testid="mw-state"]').length,
      meta: root.querySelectorAll('.cm-line.mw-meta-app').length,
      quote: root.querySelectorAll('.cm-line.mw-quote-line').length,
      raw: root.querySelectorAll('.cm-line.mw-raw-line').length,
      mark: root.querySelectorAll('.mw-source').length,
      source: leaf.view?.getState?.().source === true,
    }
  }, key)
}

/** 場面の葉を前に出して、コマンド「ソースモードを切り替え」（editor:toggle-source）を実行する */
async function toggleLeaf(key: string): Promise<void> {
  await browser.execute((k: string) => {
    const w = window as any
    w.app.workspace.setActiveLeaf(w.__t65[k], { focus: true })
    w.app.commands.executeCommandById('editor:toggle-source')
    return null
  }, key)
}

describe('TASK-65 場面 1〜4：ソースモードの値を、部品が取引のたびに読む', function () {
  before(async () => {
    await writeVaultFile(FILE2, TEXT2)
    await openFile(FILE2)
    await browser.execute(() => {
      ;(window as any).__t65 = { first: (window as any).app.workspace.activeLeaf }
      return null
    })
    // ライブプレビューで、数える道具が効くことを先に確かめる（箱・アプリの項目・引用・raw の行が 1 本以上）
    await browser.waitUntil(
      async () => {
        const info = await sceneInfo('first')
        return info !== null && info.boxes > 0 && info.meta > 0 && info.quote > 0 && info.raw > 0
      },
      { timeout: 5000, interval: 200, timeoutMsg: 'ライブプレビューで、箱・アプリの項目・引用・raw の行が出ない（場面の前提）' },
    )
  })

  after(async () => {
    await browser.execute(() => {
      const w = window as any
      for (const [k, leaf] of Object.entries(w.__t65 ?? {})) {
        if (k !== 'first') (leaf as any).detach()
      }
      return null
    })
    await deleteVaultFile(FILE2)
  })

  it('場面 1: ソースモードの葉では、小さい字の行（アプリの項目・引用・raw）が 0 本、状態の箱が 0 個', async () => {
    await toggleLeaf('first')
    await browser.waitUntil(
      async () => {
        const info = await sceneInfo('first')
        return info !== null && info.source && info.mark > 0 && info.boxes === 0
      },
      { timeout: 3000, interval: 100, timeoutMsg: '場面 1：ソースモードに切り替えても、箱が消えない' },
    )
    const info = await sceneInfo('first')
    expect({ 箱: info?.boxes, アプリの項目: info?.meta, 引用: info?.quote, raw: info?.raw }).toEqual({ 箱: 0, アプリの項目: 0, 引用: 0, raw: 0 })
  })

  it('場面 2: 新しいタブで同じファイルをソースモードで開いた葉でも、場面 1 と同じ', async () => {
    await browser.execute(async (path: string) => {
      const w = window as any
      const leaf = w.app.workspace.getLeaf('tab')
      await leaf.openFile(w.app.vault.getAbstractFileByPath(path), { state: { mode: 'source', source: true } })
      w.__t65.tab = leaf
      return null
    }, FILE2)
    await browser.waitUntil(
      async () => {
        const info = await sceneInfo('tab')
        return info !== null && info.source && info.mark > 0
      },
      { timeout: 5000, interval: 200, timeoutMsg: '場面 2：新しいタブがソースモードで開かない' },
    )
    const info = await sceneInfo('tab')
    expect({ 箱: info?.boxes, アプリの項目: info?.meta, 引用: info?.quote, raw: info?.raw }).toEqual({ 箱: 0, アプリの項目: 0, 引用: 0, raw: 0 })
    await browser.execute(() => {
      const w = window as any
      w.__t65.tab.detach()
      delete w.__t65.tab
      return null
    })
  })

  it('場面 3: 分割で開いたライブプレビューの葉では箱が出て、ソースモードの葉（場面 1）は 0 個のまま', async () => {
    await browser.execute(async (path: string) => {
      const w = window as any
      const leaf = w.app.workspace.getLeaf('split')
      await leaf.openFile(w.app.vault.getAbstractFileByPath(path), { state: { mode: 'source', source: false } })
      w.__t65.split = leaf
      return null
    }, FILE2)
    await browser.waitUntil(
      async () => {
        const live = await sceneInfo('split')
        return live !== null && !live.source && live.boxes > 0
      },
      { timeout: 5000, interval: 200, timeoutMsg: '場面 3：分割の葉が、ライブプレビューで箱を出さない' },
    )
    expect((await sceneInfo('first'))?.boxes).toBe(0)
    await browser.execute(() => {
      const w = window as any
      w.__t65.split.detach()
      delete w.__t65.split
      return null
    })
  })

  it('場面 4: Obsidian の既定のモードをソースにして新しく開いたノートは、場面 1 と同じ（設定は最後に元の値へ戻す）', async () => {
    const prev = await browser.execute(() => (window as any).app.vault.getConfig('livePreview'))
    try {
      await browser.execute(() => {
        ;(window as any).app.vault.setConfig('livePreview', false)
        return null
      })
      await browser.execute(async (path: string) => {
        const w = window as any
        const leaf = w.app.workspace.getLeaf('tab')
        await leaf.openFile(w.app.vault.getAbstractFileByPath(path))
        w.__t65.defaultSource = leaf
        return null
      }, FILE2)
      await browser.waitUntil(
        async () => {
          const info = await sceneInfo('defaultSource')
          return info !== null && info.source && info.mark > 0
        },
        { timeout: 5000, interval: 200, timeoutMsg: '場面 4：既定のモードをソースにしても、新しいノートがソースモードで開かない' },
      )
      const info = await sceneInfo('defaultSource')
      expect({ 箱: info?.boxes, アプリの項目: info?.meta, 引用: info?.quote, raw: info?.raw }).toEqual({ 箱: 0, アプリの項目: 0, 引用: 0, raw: 0 })
    } finally {
      await browser.execute((value: unknown) => {
        const w = window as any
        w.app.vault.setConfig('livePreview', value)
        if (w.__t65.defaultSource) {
          w.__t65.defaultSource.detach()
          delete w.__t65.defaultSource
        }
        return null
      }, prev)
    }
  })
})
