import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// ガントのツリーで、見出し 2 から作ったセクションの行の帯・太さ・幅を、本物の Obsidian で確かめる（TASK-112）。
const FILE = 'セクションの確かめ.md'
const ROW = (id: string) => `.mw-gantt-host [data-testid="gantt-tree-row"][data-id="${id}"]`

let ids: Record<string, string> = {}

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

async function open(path: string): Promise<void> {
  await openFile(path)
  await browser.waitUntil(
    async () =>
      browser.execute(
        (p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue),
        path,
      ),
    { timeout: 5000, interval: 100, timeoutMsg: `${path} のエディタが開かない` },
  )
}

async function mdText(path: string): Promise<string> {
  return browser.execute((p: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('markdown').find((l: any) => l.view.file?.path === p)
    return (leaf ? leaf.view.editor.getValue() : '') as string
  }, path)
}

async function idOf(path: string, title: string): Promise<string> {
  const line = (await mdText(path)).split('\n').findIndex((l) => l.includes(title))
  return `${path}#${line}`
}

async function openGantt(): Promise<void> {
  const visible = () => browser.execute(() => (((window as unknown as MwWin).mwq('.mw-gantt-host') as HTMLElement | null)?.getBoundingClientRect().width ?? 0) > 0)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:open-gantt')
      return null
    })
    try {
      await browser.waitUntil(visible, { timeout: 1500, interval: 100 })
      await browser.pause(400)
      if (await visible()) return
    } catch {
      // もう一度
    }
  }
  throw new Error('ガントが前に出ない')
}

async function closeGantt(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.workspace.detachLeavesOfType('mywork-gantt')
    return null
  })
}

async function pickScope(item: 'vault' | 'file' | 'project'): Promise<void> {
  await browser.execute(() => {
    const host = document.querySelector('.mw-gantt-host .mw-scope-host') as HTMLElement
    ;(host.shadowRoot!.querySelector('[data-testid="mw-scope-button"]') as HTMLElement).click()
    return null
  })
  await browser.waitUntil(
    async () => browser.execute(() => !!(document.querySelector('.mw-gantt-host .mw-scope-host') as HTMLElement).shadowRoot!.querySelector('[data-testid="mw-scope-menu"]')),
    { timeout: 3000, interval: 100, timeoutMsg: '「対象」のメニューが開かない' },
  )
  await browser.execute((i: string) => {
    const root = (document.querySelector('.mw-gantt-host .mw-scope-host') as HTMLElement).shadowRoot!
    ;(root.querySelector(`[data-testid="mw-scope-item"][data-id="${i}"]`) as HTMLElement).click()
    return null
  }, item)
}

async function resetScope(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.plugins.plugins['mywork'].memory.set('gantt.scope', { type: 'project' })
    return null
  })
}

const rowCount = (sel: string): Promise<number> => browser.execute((s: string) => (window as unknown as MwWin).mwqa(s).length, sel)

/** 行の class に gantt-section があるか */
const isSection = (id: string): Promise<boolean> =>
  browser.execute((s: string) => !!(window as unknown as MwWin).mwq(s)?.classList.contains('gantt-section'), ROW(id))

const titleStyle = (id: string, prop: 'fontWeight'): Promise<string> =>
  browser.execute(
    (s: string, p: string) => {
      const t = (window as unknown as MwWin).mwq(`${s} [data-testid="gantt-tree-title"]`) as HTMLElement
      return (getComputedStyle(t) as any)[p] as string
    },
    ROW(id),
    prop,
  )

describe('ガントのセクションの行の帯・太さ・幅（TASK-112）', () => {
  before(async () => {
    await installShadowQuery()
    await browser.execute(() => {
      ;(window as any).app.workspace.detachLeavesOfType('mywork-gantt')
      return null
    })
    const t = await today()
    const t3 = addDays(t, 3)
    const task = (name: string) => `- [ ] ${name}\n  - @想定期間: ${t}/${t3}\n`
    await writeVaultFile(FILE, `# セクションの確かめ案件\n${task('先頭のタスク')}## 設計の段\n${task('画面を描く')}## 試験の段\n${task('結合の試験')}`)
    await open(FILE)
    ids = {
      project: `${FILE}#0`,
      file: `${FILE}#file`,
      first: await idOf(FILE, '先頭のタスク'),
      design: await idOf(FILE, '設計の段'),
      test: await idOf(FILE, '試験の段'),
      draw: await idOf(FILE, '画面を描く'),
      join: await idOf(FILE, '結合の試験'),
    }
    await openGantt()
    await pickScope('file')
    await browser.waitUntil(async () => (await rowCount(ROW(ids.design))) === 1, { timeout: 5000, interval: 100, timeoutMsg: 'セクションの行がツリーに出ない' })
  })

  after(async () => {
    await closeGantt()
    await resetScope()
    await deleteVaultFile(FILE)
  })

  it('場面 1（AC4）: 設計の段・試験の段の行にだけ gantt-section がある', async () => {
    expect(await isSection(ids.design)).toBe(true)
    expect(await isSection(ids.test)).toBe(true)
    for (const k of ['first', 'draw', 'join', 'project', 'file']) {
      expect(await rowCount(ROW(ids[k]))).toBe(1)
      expect(await isSection(ids[k])).toBe(false)
    }
  })

  it('場面 2（AC11）: セクションの題の fontWeight が 700、タスクの題が 400', async () => {
    expect(await titleStyle(ids.design, 'fontWeight')).toBe('700')
    expect(await titleStyle(ids.first, 'fontWeight')).toBe('400')
  })

  // 場面 3（TASK-112・行全体が --mw-surface-2）は、TASK-123 で 3a〜3e に置き換えた（帯は名前の位置から右端まで）
  it('場面 3a（TASK-123・AC1）: セクションの行の背景は linear-gradient の帯で、その色は --mw-surface-2 を解いた色', async () => {
    const probe = await browser.execute((s: string) => {
      const li = (window as unknown as MwWin).mwq(s) as HTMLElement
      const d = li.ownerDocument.createElement('div')
      d.style.background = 'var(--mw-surface-2)'
      li.parentElement!.appendChild(d)
      const v = getComputedStyle(d).backgroundColor
      d.remove()
      return v
    }, ROW(ids.design))
    const image = await browser.execute((s: string) => getComputedStyle((window as unknown as MwWin).mwq(s) as HTMLElement).backgroundImage, ROW(ids.design))
    console.log(`[TASK-123 ガント] 帯=${image} 解いた色=${probe}`)
    expect(image).toContain('linear-gradient')
    expect(image).toContain(probe)
  })

  it('場面 3b（TASK-123・AC2）: セクションの行の --gantt-name-left は、深さ × 字下げ 1 つ分の幅（px）と同じ（±1px）', async () => {
    const r = await browser.execute((s: string) => {
      const li = (window as unknown as MwWin).mwq(s) as HTMLElement
      const indents = Array.from(li.querySelectorAll<HTMLElement>('.gantt-indent'))
      const indentPx = indents.length ? indents[0].getBoundingClientRect().width : 0
      return { depth: indents.length, indentPx, nameLeft: parseFloat(li.style.getPropertyValue('--gantt-name-left')) }
    }, ROW(ids.design))
    console.log(`[TASK-123 ガント] 設計の段 ${JSON.stringify(r)}`)
    expect(Number.isNaN(r.nameLeft)).toBe(false)
    expect(Math.abs(r.nameLeft - r.depth * r.indentPx)).toBeLessThanOrEqual(1)
  })

  it('場面 3c（TASK-123・AC2）: セクションの ▾ の左端は、行の左端 + --gantt-name-left（±1px）。帯は名前の位置から始まる', async () => {
    const r = await browser.execute((s: string) => {
      const li = (window as unknown as MwWin).mwq(s) as HTMLElement
      const tog = li.querySelector('[data-testid="gantt-toggle"]') as HTMLElement | null
      return {
        toggleLeft: tog ? tog.getBoundingClientRect().left : null,
        rowLeft: li.getBoundingClientRect().left,
        nameLeft: parseFloat(li.style.getPropertyValue('--gantt-name-left')),
      }
    }, ROW(ids.design))
    console.log(`[TASK-123 ガント] ▾ の左端 ${JSON.stringify(r)}`)
    expect(r.toggleLeft).not.toBeNull()
    expect(Math.abs((r.toggleLeft ?? 0) - (r.rowLeft + r.nameLeft))).toBeLessThanOrEqual(1)
  })

  it('場面 3e（TASK-123・AC1）: タスクの行には帯が無い（背景画像は none・背景色は透明）', async () => {
    const r = await browser.execute((s: string) => {
      const cs = getComputedStyle((window as unknown as MwWin).mwq(s) as HTMLElement)
      return { image: cs.backgroundImage, color: cs.backgroundColor }
    }, ROW(ids.first))
    expect(r.image).toBe('none')
    expect(r.color).toBe('rgba(0, 0, 0, 0)')
  })

  it('場面 4（AC5）: 同じ深さの「先頭のタスク」と「設計の段」の題の左端の差が 1px 以下', async () => {
    const lefts = await browser.execute(
      (a: string, b: string) => {
        const left = (s: string) => ((window as unknown as MwWin).mwq(`${s} [data-testid="gantt-tree-title"]`) as HTMLElement).getBoundingClientRect().left
        return [left(a), left(b)]
      },
      ROW(ids.first),
      ROW(ids.design),
    )
    console.log(`[TASK-112 ガント] 題の left タスク=${lefts[0]} セクション=${lefts[1]}`)
    expect(Math.abs(lefts[0] - lefts[1])).toBeLessThanOrEqual(1)
  })

  it('場面 5（AC4）: 時間の軸の行（gantt-row）に gantt-section が無い', async () => {
    expect(await rowCount('.mw-gantt-host [data-testid="gantt-row"]')).toBeGreaterThan(0)
    expect(await rowCount('.mw-gantt-host [data-testid="gantt-row"].gantt-section')).toBe(0)
    await browser.saveScreenshot('tests/obs-e2e/screenshots/task-112-gantt-section.png')
  })
})
