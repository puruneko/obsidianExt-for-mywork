import { browser, expect } from '@wdio/globals'
import { openFile, readVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ガント・かんばん・ダッシュボードの見た目（TASK-33）：Shadow DOM の入れ物の中に描き、Obsidian の CSS を入れない。
const SHELF = '案件/社内システム.md'
const SHELF_LINE_TITLE = '画面一覧の作成'
const ACTIVE_SHADOW = '.workspace-leaf.mod-active .mw-shadow-host'
// ガントは、アクティブな葉でないことがあるので、ガントの入れ物（.mw-gantt-host）の中を探す
const GANTT_SHADOW = '.mw-gantt-host .mw-shadow-host'

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

/** 入れ物（host）の Shadow DOM の中に、部品の一番外の要素が出るまで待つ */
async function waitForShadowRoot(rootSelector: string, host: string = ACTIVE_SHADOW): Promise<void> {
  await browser.waitUntil(
    async () =>
      browser.execute(
        (h: string, s: string) => {
          const el = document.querySelector(h) as HTMLElement | null
          return !!el?.shadowRoot?.querySelector(s)
        },
        host,
        rootSelector,
      ),
    { timeout: 6000, interval: 200, timeoutMsg: `${rootSelector} が Shadow DOM の中に出ない（${host}）` },
  )
}

async function click(selector: string, host: string = ACTIVE_SHADOW): Promise<void> {
  await browser.execute(
    (h: string, s: string) => {
      const root = (document.querySelector(h) as HTMLElement).shadowRoot!
      ;(root.querySelector(s) as HTMLElement).click()
      return null
    },
    host,
    selector,
  )
}

/**
 * ガントの中の要素（selector）の、画面で見えている部分の真ん中の点（ポインターで押す点）。
 * 要素の四角と、時間の軸（gantt-timeline）・ガントの入れ物（host）の見えている四角の重なりの真ん中を取る。
 * 表は横にスクロールするので、要素の左端は入れ物の外（ファイル一覧の下）にあることがある。
 * その点で一番上にある要素が selector の要素の中でなければ、失敗にする（押しても届かないため）。
 */
async function visiblePoint(selector: string): Promise<{ x: number; y: number }> {
  const r = await browser.execute(
    (h: string, s: string) => {
      const host = document.querySelector(h) as HTMLElement
      const root = host.shadowRoot!
      const el = root.querySelector(s) as HTMLElement
      el.scrollIntoView({ block: 'center', inline: 'center' }) // 左の名前の列の下に隠れないよう、真ん中に出す
      const boxes = [el, root.querySelector('[data-testid="gantt-timeline"]') as HTMLElement, host].map((e) => e.getBoundingClientRect())
      const left = Math.max(...boxes.map((b) => b.left))
      const right = Math.min(...boxes.map((b) => b.right))
      const top = Math.max(...boxes.map((b) => b.top))
      const bottom = Math.min(...boxes.map((b) => b.bottom))
      const y = Math.round((top + bottom) / 2)
      // 左には名前の列（ツリー）が重なるので、右から 10px ずつ、要素に当たる点を探す
      let hitName = 'なし'
      for (let x = Math.floor(right) - 2; x > left; x -= 10) {
        const hit = root.elementFromPoint(x, y)
        if (hit && el.contains(hit)) return { x, y, ok: true, hit: '' }
        hitName = hit ? `${hit.tagName}.${hit.className}` : 'なし'
      }
      return { x: Math.round(left), y, ok: false, hit: hitName }
    },
    GANTT_SHADOW,
    selector,
  )
  if (!r.ok) throw new Error(`${selector} の見えている点がない（${r.x},${r.y} にあるのは ${r.hit}）`)
  return { x: r.x, y: r.y }
}

/** 案件の md を開いてから、ガントを開く（案件が決まって描けるまで、数回試す。gantt.e2e と同じ手順） */
async function openGanttFor(path: string): Promise<void> {
  await openFile(path)
  await browser.pause(500)
  // ガントは、アクティブな md のカーソルのある案件を出す。タスクの行にカーソルを置く（gantt.e2e の cursorTo と同じ）
  await browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const line = (editor.getValue().split('\n') as string[]).findIndex((l) => l.includes(t))
    editor.setCursor({ line, ch: 0 })
    editor.focus()
    return null
  }, SHELF_LINE_TITLE)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await runCommand('mywork:open-gantt')
    try {
      await waitForShadowRoot('.gantt-root', GANTT_SHADOW)
      return
    } catch {
      // もう一度
    }
  }
  throw new Error('ガントの .gantt-root が Shadow DOM の中に出ない（3 回試した）')
}

describe('ガント・かんばん・ダッシュボードの見た目（Shadow DOM）', () => {
  before(async () => {
    await installShadowQuery()
  })

  it('AC1: 3 つのビューの .mw-shadow-host に shadow root があり、その中にそれぞれの部品の一番外の要素がある', async () => {
    await runCommand('mywork:open-kanban')
    await waitForShadowRoot('.kanban-root')
    await browser.execute(() => {
      void (window as any).app.plugins.plugins['mywork'].openDashboard('board')
      return null
    })
    await waitForShadowRoot('.db-root')
    await openGanttFor(SHELF)
  })

  it('AC2: マイビューの名前の入力欄で j を打っても Obsidian のショートカットが動かず、入力欄に j が入る', async () => {
    await browser.execute(() => {
      void (window as any).app.plugins.plugins['mywork'].openDashboard('myview')
      return null
    })
    await waitForShadowRoot('.db-myview')
    // 「保存」で名前の入力欄を出す。document まで届いた keydown を数える（届けば、ショートカットに渡っている）
    await click('[data-testid="db-save"]')
    await browser.waitUntil(async () => browser.execute((h: string) => !!(document.querySelector(h) as HTMLElement | null)?.shadowRoot?.querySelector('[data-testid="db-save-name"]'), ACTIVE_SHADOW), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: 'マイビューの名前の入力欄が出ない',
    })
    await browser.execute((h: string) => {
      const w = window as any
      w.__mwKeys = []
      document.addEventListener('keydown', (e) => w.__mwKeys.push(e.key))
      const input = (document.querySelector(h) as HTMLElement).shadowRoot!.querySelector('[data-testid="db-save-name"]') as HTMLInputElement
      input.value = ''
      input.focus()
      return null
    }, ACTIVE_SHADOW)
    await browser.keys(['j'])
    const r = await browser.execute((h: string) => {
      const input = (document.querySelector(h) as HTMLElement).shadowRoot!.querySelector('[data-testid="db-save-name"]') as HTMLInputElement
      return { value: input.value, reachedDocument: ((window as any).__mwKeys as string[]).includes('j') }
    }, ACTIVE_SHADOW)
    expect(r.value).toBe('j')
    expect(r.reachedDocument).toBe(false)
  })

  it('AC3: ガントで、ロックの行のバーをドラッグしても md が変わらず、右クリックの「ロックする」で @EVENT_LOCK: が足される', async () => {
    await openGanttFor(SHELF)
    const lines = ((await readVaultFile(SHELF)) as string).split('\n')
    const id = `${SHELF}#${lines.findIndex((l) => l.includes(SHELF_LINE_TITLE))}`
    const rowSel = `[data-testid="gantt-row"][data-id="${id}"]`
    // 右クリック（右ボタンを押して、動かさずに離す。ガントはこれでメニューを出す）→「ロックする」
    const point = await visiblePoint(rowSel)
    await browser
      .action('pointer', { parameters: { pointerType: 'mouse' } })
      .move({ x: point.x, y: point.y })
      .down({ button: 2 })
      .up({ button: 2 })
      .perform()
    await browser.waitUntil(async () => browser.execute((h: string) => !!(document.querySelector(h) as HTMLElement | null)?.shadowRoot?.querySelector('[data-testid="mw-menu-item"]'), GANTT_SHADOW), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: 'ガントの右クリックのメニューが出ない',
    })
    await browser.execute((h: string) => {
      const items = Array.from((document.querySelector(h) as HTMLElement).shadowRoot!.querySelectorAll('[data-testid="mw-menu-item"]')) as HTMLElement[]
      items.find((e) => (e.textContent ?? '').trim() === 'ロックする')?.click()
      return null
    }, GANTT_SHADOW)
    await browser.waitUntil(async () => ((await readVaultFile(SHELF)) as string).includes('@EVENT_LOCK:'), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '@EVENT_LOCK: が足されない',
    })
    // ロックの行のバーをドラッグしても、md は変わらない
    const before = (await readVaultFile(SHELF)) as string
    const bar = await visiblePoint(`${rowSel} [data-testid="gantt-bar"]`)
    await browser
      .action('pointer', { parameters: { pointerType: 'mouse' } })
      .move({ x: bar.x, y: bar.y })
      .down()
      .move({ x: bar.x + 30, y: bar.y })
      .move({ x: bar.x + 60, y: bar.y })
      .up()
      .perform()
    await browser.pause(800)
    expect(await readVaultFile(SHELF)).toBe(before)
  })

  it('AC4: ダッシュボードの仕事の中身のリンクの色が --mw-accent', async () => {
    await browser.execute(() => {
      // 置き換え（2026-11-29）: 案件タブの「出すもの」は「件数」だけになり、「中身」は一覧のタブ（いま）に残った。中身のあるタスクは いまタブの作業中にある
      void (window as any).app.plugins.plugins['mywork'].openDashboard('now')
      return null
    })
    await waitForShadowRoot('.db-root')
    // 「見え方 ▾」のメニューの「出すもの ▸ 中身」を入れて、仕事の中身を開く
    await click('[data-testid="db-view-open"]')
    // メニューが開いてから、「中身」を入れる（入ったことを、チェックの状態で待つ）
    await browser.waitUntil(async () => browser.execute((h: string) => !!(document.querySelector(h) as HTMLElement | null)?.shadowRoot?.querySelector('.db-view-menu'), ACTIVE_SHADOW), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '見え方のメニューが開かない',
    })
    // 「中身」は既定でオン。オフのときだけ押す（押すと切り替わるため）
    await browser.execute((h: string) => {
      const input = (document.querySelector(h) as HTMLElement).shadowRoot!.querySelector('input[data-key="content"]') as HTMLInputElement
      if (!input.checked) input.click()
      return null
    }, ACTIVE_SHADOW)
    await browser.waitUntil(
      async () => browser.execute((h: string) => (((document.querySelector(h) as HTMLElement).shadowRoot!.querySelector('input[data-key="content"]')) as HTMLInputElement).checked === true, ACTIVE_SHADOW),
      { timeout: 3000, interval: 100, timeoutMsg: '「中身」がオンにならない' },
    )
    // 案件は畳まれて出る。中身のあるタスク（画面一覧の作成）は案件の中にあるので、案件を開く
    await browser.execute((h: string) => {
      const root = (document.querySelector(h) as HTMLElement).shadowRoot!
      for (const t of Array.from(root.querySelectorAll('[data-testid="db-project"] .db-toggle[aria-expanded="false"]')) as HTMLElement[]) t.click()
      return null
    }, ACTIVE_SHADOW)
    await browser.waitUntil(async () => browser.execute((h: string) => !!(document.querySelector(h) as HTMLElement | null)?.shadowRoot?.querySelector('[data-testid="db-content-toggle"]'), ACTIVE_SHADOW), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '仕事の中身の開閉が出ない',
    })
    await browser.execute((h: string) => {
      const t = (document.querySelector(h) as HTMLElement).shadowRoot!.querySelector('[data-testid="db-content-toggle"][aria-expanded="false"]') as HTMLElement | null
      t?.click()
      return null
    }, ACTIVE_SHADOW)
    await browser.waitUntil(async () => browser.execute((h: string) => !!(document.querySelector(h) as HTMLElement | null)?.shadowRoot?.querySelector('[data-testid="db-content"]'), ACTIVE_SHADOW), {
      timeout: 5000,
      interval: 200,
      timeoutMsg: '仕事の中身が出ない',
    })
    const colors = await browser.execute((h: string) => {
      const content = (document.querySelector(h) as HTMLElement).shadowRoot!.querySelector('[data-testid="db-content"]') as HTMLElement
      // 中に 1 つリンクを足し、--mw-accent の色と比べる（同じ入れ物の中で計算した値）
      const link = document.createElement('a')
      link.textContent = 'リンクの確かめ'
      content.appendChild(link)
      const probe = document.createElement('span')
      probe.style.color = 'var(--mw-accent)'
      content.appendChild(probe)
      const result = { link: getComputedStyle(link).color, accent: getComputedStyle(probe).color }
      link.remove()
      probe.remove()
      return result
    }, ACTIVE_SHADOW)
    expect(colors.link).toBe(colors.accent)
  })
})
