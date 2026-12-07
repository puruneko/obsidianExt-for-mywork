import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'

// エディタの改修（2026-11-29 の要望。markdownEditor M44・M49・M53 の TASK-81〜84）を、Obsidian の実機で確かめる（M56・TASK-107）。
// 入口は利用者の操作（マウスのクリック・矢印キー・コピーのアイコン）。カーソルは、行の右の余白をマウスで押して置く。
// 試験用の md は、この spec だけの名前（エディタの確かめ.md）で書き、after で消す。固定の待ちはしない（表示・文字を待つ）。

const NAME = 'エディタの確かめ.md'
const MD = [
  '# エディタの確かめ',
  '- [ ] 通知のボタンの確かめ',
  '## 会議の行',
  '- @実施日時: 2026-11-29T10:00/11:00',
  '- @関係者: 田中',
  '- @EVENT: 定例',
  '- 案件：[[新基幹システム導入]]',
  '## raw の行',
  '- 生のまとまり ##raw',
  '  - 子の一',
  '  - 子の二',
  '',
].join('\n')

/** 縦の線をそろえる 4 つの行（行の文字・値の文字）。順は md の順 */
const VALUE_ROWS: { line: string; value: string }[] = [
  { line: '@実施日時', value: '2026' },
  { line: '@関係者', value: '田中' },
  { line: '@EVENT', value: '定例' },
  // 「案件：」のラベルは行の文字に入らない（ラベルの見た目は別に描かれる）ので、行は同じ行のリンクの文字で探す
  { line: '新基幹システム導入', value: '新基幹' },
]

/** 矢印キー（WebDriver の文字） */
const ARROW_LEFT = ''
const ARROW_RIGHT = ''

type Box = { left: number; right: number; top: number; bottom: number }

/** 有効な md のエディタ（アクティブな leaf）で、text を含む最初の行の枠（なければ null） */
async function lineBox(text: string): Promise<Box | null> {
  return browser.execute((t: string) => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
    const line = Array.from(leaf?.querySelectorAll<HTMLElement>('.cm-line') ?? []).find((l) => (l.textContent ?? '').includes(t))
    if (!line) return null
    const r = line.getBoundingClientRect()
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
  }, text)
}

/** 行の右の余白（文字の右）をマウスで押して、その行の末尾にカーソルを置く */
async function clickLineEnd(text: string): Promise<void> {
  await browser.waitUntil(async () => (await lineBox(text)) !== null, { timeout: 5000, interval: 100, timeoutMsg: `行が見つからない: ${text}` })
  const b = (await lineBox(text))!
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } })
    .move({ x: Math.round(b.right - 6), y: Math.round((b.top + b.bottom) / 2) })
    .down()
    .up()
    .perform()
}

/** カーソルのある行（.cm-line.cm-active）に text が入るまで待つ */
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

/**
 * 行の中の値の文字の、最初の 1 文字の左端（画面の x）。
 * 値の文字は 1 つの文字の並びとして見つける（見つからなければ例外。見えている文字で測る）。
 */
async function valueLeft(lineText: string, valueText: string): Promise<number> {
  const res = await browser.execute(
    (lt: string, vt: string) => {
      const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
      const line = Array.from(leaf?.querySelectorAll<HTMLElement>('.cm-line') ?? []).find((l) => (l.textContent ?? '').includes(lt))
      if (!line) return { left: null, why: `行なし（active leaf: ${leaf ? 'あり' : 'なし'}・.cm-line 数 ${leaf?.querySelectorAll('.cm-line').length ?? 0}）` }
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n.textContent ?? ''
        const i = text.indexOf(vt)
        if (i >= 0) {
          const range = document.createRange()
          range.setStart(n, i)
          range.setEnd(n, i + 1)
          return { left: range.getBoundingClientRect().left, why: '' }
        }
      }
      return { left: null, why: `行の文字 ${JSON.stringify(line.textContent)}・innerHTML ${JSON.stringify(line.innerHTML.slice(0, 300))}` }
    },
    lineText,
    valueText,
  )
  if (res.left === null) throw new Error(`行「${lineText}」の中に「${valueText}」が見つからない: ${res.why}`)
  return res.left
}

/** 4 つの値の左端（md の順） */
async function valueLefts(): Promise<number[]> {
  const out: number[] = []
  for (const r of VALUE_ROWS) out.push(await valueLeft(r.line, r.value))
  return out
}

/** 1 つの行の innerText（見えている文字。カーソルのあるなしで変わらないことを見る） */
async function lineInnerText(text: string): Promise<string> {
  return browser.execute((t: string) => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
    const line = Array.from(leaf?.querySelectorAll<HTMLElement>('.cm-line') ?? []).find((l) => (l.textContent ?? '').includes(t))
    return line ? line.innerText : ''
  }, text)
}

/** カーソルのある行の中に、リストの記号（.list-bullet・.cm-formatting-list）が何個あるか */
async function activeLineMarkers(): Promise<number> {
  return browser.execute(() => {
    const el = document.querySelector('.workspace-leaf.mod-active .cm-line.cm-active') as HTMLElement | null
    return el ? el.querySelectorAll('.list-bullet, .cm-formatting-list').length : -1
  })
}

/** 指定の md のエディタの文字（Obsidian の編集中の内容） */
async function editorText(): Promise<string> {
  return browser.execute(() => (window as any).app.workspace.activeEditor.editor.getValue() as string)
}

/** 画面の中で、コピーのアイコン（mw-raw-copy）の中央の位置（なければ null） */
async function copyPoint(): Promise<{ x: number; y: number; count: number; label: string | null } | null> {
  return browser.execute(() => {
    const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
    const all = Array.from(leaf?.querySelectorAll<HTMLElement>('[data-testid="mw-raw-copy"]') ?? [])
    const btn = all[0]
    if (!btn) return null
    const r = btn.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), count: all.length, label: btn.getAttribute('aria-label') }
  })
}

async function clipboardText(): Promise<string> {
  return browser.execute(() => (window as any).require('electron').clipboard.readText() as string)
}

describe('エディタの実機（2026-11-29 の要望）', () => {
  before(async () => {
    await writeVaultFile(NAME, MD)
    await openFile(NAME)
    // ライブプレビュー（ソースモードでない）で確かめる
    await browser.waitUntil(
      async () =>
        browser.execute(() => (window as any).app.workspace.activeLeaf?.view?.getState?.().source === false),
      { timeout: 5000, interval: 100, timeoutMsg: 'ライブプレビューになっていない' },
    )
  })

  after(async () => {
    await deleteVaultFile(NAME)
  })

  it('場面 1: タスクの行の行末にカーソルを置いても、通知のボタン（mw-remind-button）は出ない', async () => {
    await clickLineEnd('通知のボタンの確かめ')
    await waitActiveLine('通知のボタンの確かめ')
    const remindHosts = await browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active .mw-remind-host').length)
    const remindButtons = await browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active [data-testid="mw-remind-button"]').length)
    expect(remindHosts).toBe(0)
    expect(remindButtons).toBe(0)
  })

  it('場面 2: カーソルを見出しから @関係者 の行に動かしても、4 つの値の左端は動かず、その行に記号（.list-bullet）と文字が増えない', async () => {
    // 見出しにカーソルを置き、4 つの値の左端と、@関係者 の行の見えている文字を測る
    await clickLineEnd('エディタの確かめ')
    await waitActiveLine('エディタの確かめ')
    const before = await valueLefts()
    const beforeText = await lineInnerText('田中')

    await clickLineEnd('田中')
    await waitActiveLine('田中')
    const after = await valueLefts()
    const afterText = await lineInnerText('田中')

    console.log(`[TASK-107 場面 2] 前 ${JSON.stringify(before)} 後 ${JSON.stringify(after)} 行の文字 前 ${JSON.stringify(beforeText)} 後 ${JSON.stringify(afterText)}`)
    expect(await activeLineMarkers()).toBe(0)
    expect(afterText).toBe(beforeText)
    before.forEach((x, i) => expect(Math.abs(after[i] - x)).toBeLessThanOrEqual(1))
  })

  it('場面 3: 4 つの値の左端は 1px 以内にそろう（縦の線が 1 本）', async () => {
    await clickLineEnd('田中')
    await waitActiveLine('田中')
    const lefts = await valueLefts()
    const spread = Math.max(...lefts) - Math.min(...lefts)
    console.log(`[TASK-107 場面 3] 値の左端 ${JSON.stringify(lefts)} 差 ${spread.toFixed(2)}px`)
    expect(spread).toBeLessThanOrEqual(1)
  })

  it('場面 4: 矢印キーで左右に動かしても、md もエディタの文字も準備のままである', async () => {
    await clickLineEnd('田中')
    await waitActiveLine('田中')
    await browser.keys([ARROW_LEFT, ARROW_LEFT, ARROW_LEFT, ARROW_RIGHT, ARROW_RIGHT, ARROW_RIGHT])
    expect(await readVaultFile(NAME)).toBe(MD)
    expect(await editorText()).toBe(MD)
  })

  it('場面 5: raw の配下の行は、Obsidian の「・」（.list-bullet の :after）を描かず、記号の「-」は行の色と同じ。行の左の線は 3px の実線', async () => {
    const raw = await browser.execute(() => {
      const leaf = document.querySelector('.workspace-leaf.mod-active') as HTMLElement | null
      const line = Array.from(leaf?.querySelectorAll<HTMLElement>('.cm-line.mw-raw-line') ?? []).find((l) => (l.textContent ?? '').includes('子の一'))
      if (!line) return null
      const bullet = line.querySelector<HTMLElement>('.list-bullet')
      const own = getComputedStyle(line)
      const base = { borderLeftWidth: own.borderLeftWidth, borderLeftStyle: own.borderLeftStyle, lineColor: own.color, text: line.innerText }
      if (!bullet) return { ...base, bullets: 0, afterDisplay: '', afterContent: '', bulletColor: '' }
      const after = getComputedStyle(bullet, '::after')
      return { ...base, bullets: 1, afterDisplay: after.display, afterContent: after.content, bulletColor: getComputedStyle(bullet).color }
    })
    console.log(`[TASK-107 場面 5] ${JSON.stringify(raw)}`)
    expect(raw).not.toBeNull()
    expect(raw!.borderLeftWidth).toBe('3px')
    expect(raw!.borderLeftStyle).toBe('solid')
    if (raw!.bullets === 0) {
      // Obsidian が記号を包まない場合: 「・」が字として入っていないことを見る
      expect(raw!.text).toContain('- 子の一')
      expect(raw!.text).not.toContain('・')
    } else {
      expect(raw!.afterDisplay).toBe('none')
      expect(raw!.bulletColor).toBe(raw!.lineColor)
      expect(raw!.bulletColor).not.toBe('rgba(0, 0, 0, 0)')
    }
  })

  it('場面 6: raw のコピーのアイコンを押すと、配下の 2 行がクリップボードに入り「コピーしました」が出て、md は変わらない', async () => {
    await browser.execute(() => {
      ;(window as any).require('electron').clipboard.writeText('')
      return null
    })
    await browser.waitUntil(async () => (await copyPoint()) !== null, { timeout: 5000, interval: 100, timeoutMsg: 'raw のコピーのアイコンが出ない' })
    const p = (await copyPoint())!
    expect(p.count).toBe(1)
    expect(p.label).toBe('raw をコピー')
    await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
    // 置き換え（TASK-144。markdownEditor M84・TASK-117〜120）：raw の字下げは文字でなく構造になり、コピーは中身だけ（先頭の字下げ 2 つを含めない）。
    // 前の期待 '  - 子の一\n  - 子の二'（字下げつき）→ 今の期待 '- 子の一\n- 子の二'（中身だけ）。配下が 2 行であること・md が変わらないことの確かめはそのまま
    await browser.waitUntil(async () => (await clipboardText()) === '- 子の一\n- 子の二', {
      timeout: 5000,
      interval: 100,
      timeoutMsg: `クリップボードが期待と違う: ${await clipboardText()}`,
    })
    await browser.waitUntil(
      async () => browser.execute(() => Array.from(document.querySelectorAll('.notice')).some((n) => (n.textContent ?? '').includes('コピーしました'))),
      { timeout: 5000, interval: 100, timeoutMsg: '「コピーしました」の知らせが出ない' },
    )
    expect(await readVaultFile(NAME)).toBe(MD)
  })
})
