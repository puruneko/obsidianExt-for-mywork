import { browser, expect } from '@wdio/globals'
import { meetingNoteText } from '../../src/features/meeting'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'

// 2026-11-30 の要望（editor の 2・3 つ目。markdownEditor M60・M61）を、Obsidian の実機で確かめる（M64・TASK-115）。
// ① 会議メモのテンプレ（meetingNoteText）が書く 4 通りの縦線（.mw-lt-sep）が 1 本にそろう
// ② 差し込みは枠なし・左に 3px の線・折り返し（横スクロールなし）・たたむと高さ 22px。
// 入口は利用者の操作（行の右の余白をマウスで押す・ヘッダーのボタンを押す）。試験用の md はこの spec だけの名前で書き、after で消す。

const NAMES = ['会議の確かめ-1.md', '会議の確かめ-2.md', '会議の確かめ-3.md', '会議の確かめ-4.md', '差し込みの確かめ-元.md', '差し込みの確かめ.md']
const SCHEDULE = '2026-11-30T10:00/11:00'
const EVENT_ID = 'AAMkAGI2TG93AAA1234567890'
const LINK = '[[社内システム#新基幹システム導入|新基幹システム導入]]'

type Box = { left: number; right: number; top: number; bottom: number }

async function lineBox(text: string): Promise<Box | null> {
  return browser.execute((t: string) => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
    const line = Array.from(leaf?.querySelectorAll<HTMLElement>('.cm-line') ?? []).find((l) => (l.textContent ?? '').includes(t))
    if (!line) return null
    const r = line.getBoundingClientRect()
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
  }, text)
}

/** 行の右の余白をマウスで押して、その行の末尾にカーソルを置く */
async function clickLineEnd(text: string): Promise<void> {
  await browser.waitUntil(async () => (await lineBox(text)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `行が見つからない: ${text}` })
  const b = (await lineBox(text))!
  await browser
    .action('pointer', { parameters: { pointerType: 'mouse' } })
    .move({ x: Math.round(b.right - 6), y: Math.round((b.top + b.bottom) / 2) })
    .down()
    .up()
    .perform()
}

async function waitActiveLine(text: string): Promise<void> {
  await browser.waitUntil(
    async () =>
      browser.execute((t: string) => {
        const el = document.querySelector('.workspace-leaf.mod-active .cm-line.cm-active') as HTMLElement | null
        return !!el && (el.textContent ?? '').includes(t)
      }, text),
    { timeout: 5000, interval: 100, timeoutMsg: `カーソルの行に「${text}」が入らない` },
  )
}

async function openLive(name: string, md: string): Promise<void> {
  await writeVaultFile(name, md)
  await openFile(name)
  await browser.waitUntil(
    async () => browser.execute(() => (window as any).app.workspace.activeLeaf?.view?.getState?.().source === false),
    { timeout: 5000, interval: 100, timeoutMsg: 'ライブプレビューになっていない' },
  )
}

type Measure = { lefts: number[]; bullets: number[]; texts: string[]; count: number }

/** 見出し 1 の次の n 行の .mw-lt-sep の left・見えている .list-bullet の数・innerText */
async function measure(n: number): Promise<Measure> {
  return browser.execute((num: number) => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
    const lines = Array.from(leaf?.querySelectorAll<HTMLElement>('.cm-content > .cm-line') ?? []).slice(1, num + 1)
    const lefts: number[] = []
    const bullets: number[] = []
    const texts: string[] = []
    for (const l of lines) {
      const sep = l.querySelector<HTMLElement>('.mw-lt-sep')
      if (sep) lefts.push(sep.getBoundingClientRect().left)
      bullets.push(
        Array.from(l.querySelectorAll<HTMLElement>('.list-bullet')).filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).length,
      )
      texts.push(l.innerText)
    }
    return { lefts, bullets, texts, count: lines.length }
  }, n)
}

const spreadOf = (a: number[]): number => (a.length ? Math.max(...a) - Math.min(...a) : NaN)

async function scene(no: number, name: string, md: string, n: number, cursor: string | null, shot: boolean): Promise<Measure> {
  await openLive(name, md)
  if (cursor) {
    await clickLineEnd(cursor)
    await waitActiveLine(cursor)
  }
  await browser.waitUntil(async () => (await measure(n)).lefts.length === n, { timeout: 5000, interval: 100, timeoutMsg: `縦線が ${n} 本そろわない` })
  const m1 = await measure(n)
  await browser.pause(2000) // 字体の読み込みの遅れの切り分け（時間をおいて測り直す間隔）
  const m2 = await measure(n)
  const spread = spreadOf(m1.lefts)
  console.log(`[TASK-115 場面 ${no}] left ${JSON.stringify(m1.lefts)} 差 ${spread.toFixed(2)}px 2 秒後 ${JSON.stringify(m2.lefts)}`)
  console.log(`[TASK-115 場面 ${no}] bullet ${JSON.stringify(m1.bullets)} innerText ${JSON.stringify(m1.texts)}`)
  if (shot) await browser.saveScreenshot(`tests/obs-e2e/screenshots/task-115-meeting-${no}.png`)
  expect(m1.lefts.length).toBe(n)
  expect(spread).toBeLessThanOrEqual(1)
  m1.lefts.forEach((x, i) => expect(Math.abs(m2.lefts[i] - x)).toBeLessThanOrEqual(0.5))
  return m1
}

describe('会議メモの縦線と差し込みの見た目の実機（TASK-115）', () => {
  after(async () => {
    for (const n of NAMES) {
      try {
        await deleteVaultFile(n)
      } catch {
        /* 無ければよい */
      }
    }
  })

  it('場面 ①：関係者なし・EVENT なし（カーソルは ## 宿題）で、3 行の縦線が 1px 以内にそろい、記号・@・コロンが見えず、関係者の行に「だれと？」が出る', async () => {
    const md = meetingNoteText({ title: '定例', schedule: SCHEDULE, people: [], event: null, projectLink: null })
    const m = await scene(1, NAMES[0], md, 3, '宿題', true)
    expect(m.bullets.reduce((a, b) => a + b, 0)).toBe(0)
    // 値の日時（10:00/11:00）には時刻のコロンが入るので、値を除いた「名前の所」で見る（@・コロンの記号が見えないことの確かめ）
    m.texts.forEach((raw) => {
      const t = raw.replace(SCHEDULE, '')
      expect(t).not.toContain('@')
      expect(t).not.toContain(':')
      expect(t).not.toContain('：')
    })
    expect(m.texts.some((t) => t.includes('だれと？'))).toBe(true)
  })

  it('場面 ②：関係者 2 人・EVENT・リンクあり（カーソルは ## 宿題）で、4 行の縦線が 1px 以内にそろう', async () => {
    const md = meetingNoteText({ title: '定例', schedule: SCHEDULE, people: ['田中', '佐藤'], event: EVENT_ID, projectLink: LINK })
    await scene(2, NAMES[1], md, 4, '宿題', true)
  })

  it('場面 ③：関係者なし・EVENT あり（カーソルは ## 宿題）で、4 行の縦線が 1px 以内にそろう', async () => {
    const md = meetingNoteText({ title: '定例', schedule: SCHEDULE, people: [], event: EVENT_ID, projectLink: null })
    await scene(3, NAMES[2], md, 4, '宿題', false)
  })

  it('場面 ④：場面 ① のまま、カーソルを見出し 1 の行末に置いても、3 行の縦線が 1px 以内にそろい、2 秒後も 0.5px より動かない', async () => {
    const md = meetingNoteText({ title: '定例', schedule: SCHEDULE, people: [], event: null, projectLink: null })
    await scene(4, NAMES[3], md, 3, '定例', false)
  })

  describe('差し込み', () => {
    const sel = '.workspace-leaf.mod-active .mw-include'

    before(async () => {
      await writeVaultFile(NAMES[4], ['# 元', '## タスク', '- [ ] ' + '長'.repeat(200), ''].join('\n'))
      // 先に plugin の索引に元ファイルが入るのを待つ（include-head.e2e.ts と同じ）
      await browser.waitUntil(
        async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('長'), NAMES[4]),
        { timeout: 8000, interval: 100, timeoutMsg: '索引に元ファイルが入らない' },
      )
      await openLive(NAMES[5], ['## 前回', '', '```include', '[[差し込みの確かめ-元#元#タスク]]', '```', '', '## メモ', ''].join('\n'))
      await browser.waitUntil(
        async () => browser.execute(() => !!document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"] .cm-scroller')),
        { timeout: 10000, interval: 200, timeoutMsg: '差し込みが出ない' },
      )
    })

    it('場面 ⑤：差し込みの左の線は 3px・上の線は 0px', async () => {
      const r = await browser.execute((s: string) => {
        const cs = getComputedStyle(document.querySelector(s) as HTMLElement)
        return { l: cs.borderLeftWidth, t: cs.borderTopWidth }
      }, sel)
      expect(r.l).toBe('3px')
      expect(r.t).toBe('0px')
    })

    it('場面 ⑥：全角 200 字の行は折り返し（行の高さが 1 行の 2 倍以上）、中の .cm-scroller は横にあふれない', async () => {
      const r = await browser.execute((s: string) => {
        const inc = document.querySelector(s) as HTMLElement
        const sc = inc.querySelector('.mw-include-body .cm-scroller') as HTMLElement
        const ct = inc.querySelector('.mw-include-body .cm-content') as HTMLElement
        const line = Array.from(inc.querySelectorAll<HTMLElement>('.mw-include-body .cm-line')).find((l) => (l.textContent ?? '').includes('長長長'))!
        const lh = parseFloat(getComputedStyle(line).lineHeight)
        return {
          over: sc.scrollWidth - sc.clientWidth,
          lineHeight: lh,
          height: line.getBoundingClientRect().height,
          contentMaxWidth: getComputedStyle(ct).maxWidth,
          contentWidth: ct.getBoundingClientRect().width,
        }
      }, sel)
      console.log(`[TASK-115 場面 6] ${JSON.stringify(r)}`)
      expect(r.over).toBeLessThanOrEqual(1)
      expect(r.height).toBeGreaterThanOrEqual(r.lineHeight * 2)
    })

    it('場面 ⑦：「▾ 中身」を押すと高さが 22px ±1px になり、左の線は 3px のまま。もう一度押すと戻る', async () => {
      const press = async (): Promise<void> => {
        const p = await browser.execute(() => {
          const b = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-toggle"]') as HTMLElement
          const r = b.getBoundingClientRect()
          return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
        })
        await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
      }
      const look = async (): Promise<{ h: number; l: string }> =>
        browser.execute((s: string) => {
          const el = document.querySelector(s) as HTMLElement
          return { h: el.getBoundingClientRect().height, l: getComputedStyle(el).borderLeftWidth }
        }, sel)
      await press()
      await browser.waitUntil(async () => Math.abs((await look()).h - 22) <= 1, { timeout: 3000, interval: 100, timeoutMsg: 'たたんでも高さが 22px にならない' })
      const folded = await look()
      console.log(`[TASK-115 場面 7] ${JSON.stringify(folded)}`)
      expect(folded.l).toBe('3px')
      await press()
      await browser.waitUntil(async () => (await look()).h > 30, { timeout: 3000, interval: 100, timeoutMsg: '戻らない' })
    })
  })
})
