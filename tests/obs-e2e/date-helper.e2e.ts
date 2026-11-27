import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, readVaultFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

// 日時ヘルパーの新しい画面（格子・ON/OFF・長さ・カレンダーのドラッグ・クイック選択・Esc/Enter）を、Obsidian の実機で確かめる（M33・TASK-87）。
// ヘルパーは shadow root の中にあるので、探すのは window.mwq・mwqa。クリック・ドラッグは実マウス（WebDriver の pointer）、キーは WebDriver の keys で押す。
// 試験用の md は固定の日付だけを書く（今日に依存する値を期待にしない）。設定（timeStepMinutes・quickDays）は場面の中で変えて、after で戻す。

const FILE = '日時ヘルパーの確かめ.md'
const SOURCE = '案件/日時元.md'
const MEMO = '会議/日時試験.md'
const VALUE = '2099-12-31T13:00/2100-01-01T15:00'

const LINE_TEXT = (value: string): string => ['# 日時ヘルパーの確かめ', '- [ ] 試験', `  - @実施日時: ${value}`, '', ''].join('\n')
const SOURCE_TEXT = `# 日時元の案件\n## タスク\n- [ ] 日時の差し込み\n  - @実施日時: ${VALUE}\n`
const MEMO_TEXT = '# 日時試験\n\n```include\n[[日時元#日時元の案件#タスク]]\n```\n\n## メモ\n'

const CTRL_SHIFT_SPACE = ['Control', 'Shift', ' ']
const ESC = ['Escape']
const ENTER = ['Enter']

const SEL = {
  startDate: '[data-testid="mw-picker-date"][data-row="start"]',
  endDate: '[data-testid="mw-picker-date"][data-row="end"]',
  startTime: '[data-testid="mw-picker-time"][data-row="start"]',
  endTime: '[data-testid="mw-picker-time"][data-row="end"]',
  length: '[data-testid="mw-picker-length-input"]',
  timeSwitch: '[data-testid="mw-picker-switch"][data-switch="time"]',
  endSwitch: '[data-testid="mw-picker-switch"][data-switch="end"]',
  md: '[data-testid="mw-picker-md"]',
  display: '[data-testid="mw-picker-display"]',
  quick: '[data-testid="mw-picker-quick"]',
  decide: '[data-testid="mw-picker-decide"]',
  cancel: '[data-testid="mw-picker-cancel"]',
  picker: '[data-testid="mw-picker"]',
  error: '[data-testid="mw-picker-error"]',
} as const

/** カレンダーの日のボタン（日付の文字で探す） */
const dayCell = (ymd: string): string => `[data-testid="mw-picker-day"][data-date="${ymd}"]`

/** 開いているヘルパーの数 */
async function pickerCount(): Promise<number> {
  return browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-picker"]').length)
}

/** 要素の今の状態（入力の値・文字・無効・aria-checked・幅）。なければ null */
interface Probe {
  value: string | null
  text: string
  disabled: boolean
  checked: string | null
  width: number
}

async function probe(sel: string): Promise<Probe | null> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLInputElement | null
    if (!el) return null
    return {
      value: el.tagName === 'INPUT' ? el.value : null,
      text: (el.textContent ?? '').trim(),
      disabled: el.disabled === true,
      checked: el.getAttribute('aria-checked'),
      width: el.getBoundingClientRect().width,
    }
  }, sel)
}

async function valueOf(sel: string): Promise<string | null> {
  return (await probe(sel))?.value ?? null
}

async function mdText(): Promise<string> {
  return (await probe(SEL.md))?.text ?? ''
}

/** 要素の中央の位置（ビューポートの座標）。なければ例外 */
async function centerOf(sel: string): Promise<{ x: number; y: number }> {
  const p = await browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  }, sel)
  if (p === null) throw new Error(`ヘルパーの中に見つからない: ${sel}`)
  return p
}

/** 要素を実マウスで押す（押して離す） */
async function pointerClick(sel: string): Promise<void> {
  const p = await centerOf(sel)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

/** カレンダーの日 from を実マウスでつかみ、日 to へ動かす（ドラッグ） */
async function dragCell(from: string, to: string): Promise<void> {
  const a = await centerOf(dayCell(from))
  const b = await centerOf(dayCell(to))
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } })
    .move({ x: a.x, y: a.y })
    .down()
    .move({ x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2), duration: 200 })
    .move({ x: b.x, y: b.y, duration: 200 })
    .up()
    .perform()
}

/** 要素にフォーカスを置き、本当にそこにあることを確かめる（shadow の中の activeElement で見る） */
async function focusSel(sel: string): Promise<boolean> {
  return browser.execute((s: string) => {
    const el = (window as unknown as MwWin).mwq(s) as HTMLElement | null
    if (!el) return false
    el.focus()
    return (el.getRootNode() as ShadowRoot).activeElement === el
  }, sel)
}

/** 長さの欄に文字を入れる（input 事件で渡す。確定は blur）。WebDriver で日本語を打たない */
async function setLengthText(text: string): Promise<void> {
  await browser.execute(
    (s: string, t: string) => {
      const el = (window as unknown as MwWin).mwq(s) as HTMLInputElement
      el.focus()
      el.value = t
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return null
    },
    SEL.length,
    text,
  )
  await browser.execute((s: string) => {
    ;((window as unknown as MwWin).mwq(s) as HTMLElement).blur()
    return null
  }, SEL.length)
}

/** 試験の md を書き、値の途中にカーソルを置いて Ctrl+Shift+Space で日時ヘルパーを開く */
async function openPicker(value: string): Promise<void> {
  await writeVaultFile(FILE, LINE_TEXT(value))
  await openFile(FILE)
  await browser.waitUntil(
    async () => browser.execute((v: string) => ((window as any).app.workspace.activeEditor?.editor?.getValue() ?? '').includes(v), value),
    { timeout: 5000, interval: 100, timeoutMsg: '試験の md の値が読めない' },
  )
  await browser.execute((v: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const lines = editor.getValue().split('\n') as string[]
    const line = lines.findIndex((l) => l.includes('@実施日時'))
    editor.setCursor({ line, ch: lines[line].indexOf(v.slice(0, 4)) + 4 })
    editor.focus()
    return null
  }, value)
  await browser.keys(CTRL_SHIFT_SPACE)
  await browser.waitUntil(async () => (await pickerCount()) === 1, { timeout: 4000, interval: 100, timeoutMsg: 'Ctrl+Shift+Space で日時ヘルパーが開かない' })
}

/** 開いているヘルパーを Esc で閉じる */
async function closePicker(): Promise<void> {
  if ((await pickerCount()) === 0) return
  await browser.keys(ESC)
  await browser.waitUntil(async () => (await pickerCount()) === 0, { timeout: 3000, interval: 100, timeoutMsg: 'Esc で日時ヘルパーが閉じない' })
}

/** md の状態を、期待の文字になるまで待つ（ヘルパーの 1 行目） */
async function waitMd(expected: string, msg: string): Promise<void> {
  await browser.waitUntil(async () => (await mdText()) === expected, { timeout: 4000, interval: 100, timeoutMsg: `${msg}（期待: ${expected}・今: ${await mdText()}）` })
}

/** 要素の値を、期待の文字になるまで待つ */
async function waitValue(sel: string, expected: string, msg: string): Promise<void> {
  await browser.waitUntil(async () => (await valueOf(sel)) === expected, { timeout: 4000, interval: 100, timeoutMsg: `${msg}（期待: ${expected}）` })
}

/** 差し込みの枠の中の文字（見えているもの）。読み込みが要る枠は、読み込む */
async function frameText(): Promise<string> {
  return browser.execute(() => {
    const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    const load = root.querySelector('[data-testid="mw-include-load"]') as HTMLElement | null
    if (load) load.click()
    return (root.querySelector('[data-testid="mw-include-body"]')?.textContent ?? '').trim()
  })
}

/** 枠の中の、text を含む行の、text の最初の文字の中央をクリックして、中のエディタにカーソルを置く（include-mode.e2e.ts と同じ） */
async function clickInFrame(text: string): Promise<void> {
  const p = await browser.execute((t: string) => {
    const body = document.querySelector('.workspace-leaf.mod-active [data-testid="mw-include-body"]') as HTMLElement
    const line = Array.from(body.querySelectorAll('.cm-line')).find((l) => (l.textContent ?? '').includes(t)) as HTMLElement
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const at = (n.textContent ?? '').indexOf(t[0])
      if (at < 0) continue
      const range = document.createRange()
      range.setStart(n, at)
      range.setEnd(n, at + 1)
      const r = range.getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
    }
    throw new Error(`行の中に文字が見つからない: ${t}`)
  }, text)
  await browser.action('pointer', { parameters: { pointerType: 'mouse' } }).move({ x: p.x, y: p.y }).down().up().perform()
}

describe('日時ヘルパーの新しい画面（Obsidian の実機）', () => {
  let stepWas = 15
  let quickWas: string[] = []

  /** 設定（刻み・クイック選択）を書き換える。after で戻す */
  async function setSettings(step: number, quick: string[]): Promise<void> {
    await browser.execute(
      (st: number, qd: string[]) => {
        const s = (window as any).app.plugins.plugins['mywork'].settings
        s.timeStepMinutes = st
        s.quickDays = qd
        return null
      },
      step,
      quick,
    )
  }

  before(async () => {
    await installShadowQuery()
    stepWas = await browser.execute(() => (window as any).app.plugins.plugins['mywork'].settings.timeStepMinutes as number)
    quickWas = await browser.execute(() => [...((window as any).app.plugins.plugins['mywork'].settings.quickDays as string[])])
  })

  after(async () => {
    await closePicker()
    await setSettings(stepWas, quickWas)
    await deleteVaultFile(FILE)
    await deleteVaultFile(SOURCE)
    await deleteVaultFile(MEMO)
  })

  it('AC1 場面 1：画面の形。格子の値・長さ・md の 1 行目・表示の文字・幅 360px', async () => {
    await openPicker(VALUE)
    expect(await valueOf(SEL.startDate)).toBe('2099-12-31(木)')
    expect(await valueOf(SEL.endDate)).toBe('2100-01-01(金)')
    expect(await valueOf(SEL.startTime)).toBe('13:00')
    expect(await valueOf(SEL.endTime)).toBe('15:00')
    expect(await valueOf(SEL.length)).toBe('1日, 2時間')
    expect(await mdText()).toBe(VALUE)
    // 表示の文字（dayLabel は月と日を数で出すので、終了は 2100/1/1）
    expect((await probe(SEL.display))?.text).toBe('2099/12/31(木)13時～ 2100/1/1(金) 15時 (1日2時間)')
    expect((await probe(SEL.picker))?.width).toBe(360)
    await closePicker()
  })

  it('AC2 場面 2：時刻 OFF で時刻の欄が空・無効・md は日付の範囲。ON で値が戻る。終了 OFF で終了の行が無効。ON で値が戻る', async () => {
    await openPicker(VALUE)
    await pointerClick(SEL.timeSwitch)
    await browser.waitUntil(async () => (await probe(SEL.startTime))?.disabled === true, { timeout: 3000, interval: 100, timeoutMsg: '時刻 OFF で開始の時刻が無効にならない' })
    expect(await valueOf(SEL.startTime)).toBe('')
    expect((await probe(SEL.endTime))?.disabled).toBe(true)
    await waitMd('2099-12-31/2100-01-01', '時刻 OFF の md が日付の範囲にならない')

    await pointerClick(SEL.timeSwitch)
    await waitValue(SEL.startTime, '13:00', '時刻 ON で開始の時刻が戻らない')
    await waitMd(VALUE, '時刻 ON で md が戻らない')

    await pointerClick(SEL.endSwitch)
    await browser.waitUntil(async () => (await probe(SEL.endDate))?.disabled === true, { timeout: 3000, interval: 100, timeoutMsg: '終了 OFF で終了の行が無効にならない' })
    expect((await probe(SEL.endSwitch))?.checked).toBe('false')
    expect((await probe(SEL.endTime))?.disabled).toBe(true)
    await waitMd('2099-12-31T13:00', '終了 OFF の md が開始だけにならない')

    await pointerClick(SEL.endSwitch)
    await waitValue(SEL.endDate, '2100-01-01(金)', '終了 ON で終了の日付が戻らない')
    await waitMd(VALUE, '終了 ON で md が戻らない')
    await closePicker()
  })

  it('AC3 場面 3：長さに「3時間」で終了が 16:00。刻み 30 にして長さの欄で ArrowUp → 30 分増える', async () => {
    await setSettings(30, quickWas)
    try {
      await openPicker(VALUE)
      await setLengthText('3時間')
      await waitValue(SEL.endTime, '16:00', '長さ 3 時間で終了が 16:00 にならない')
      await waitMd('2099-12-31T13:00/16:00', '長さ 3 時間の md が同じ日の形にならない')

      expect(await focusSel(SEL.length)).toBe(true)
      await browser.keys(['ArrowUp'])
      await waitValue(SEL.endTime, '16:30', '刻み 30 の ArrowUp で 30 分増えない')
      expect(await valueOf(SEL.length)).toBe('3時間, 30分')
      await waitMd('2099-12-31T13:00/16:30', 'ArrowUp の md が変わらない')
      await closePicker()
    } finally {
      await setSettings(stepWas, quickWas)
    }
  })

  it('AC4 場面 4a：開始のセルをドラッグすると、開始だけが動く', async () => {
    await openPicker('2099-12-10T13:00/2099-12-20T15:00')
    await dragCell('2099-12-10', '2099-12-05')
    await waitMd('2099-12-05T13:00/2099-12-20T15:00', '開始のドラッグで md の開始が動かない')
    expect(await valueOf(SEL.startDate)).toBe('2099-12-05(土)')
    expect(await valueOf(SEL.endDate)).toBe('2099-12-20(日)')
    await closePicker()
  })

  it('AC4 場面 4b：終了の欄にフォーカスして別の日を押すと、終了だけが動く', async () => {
    await openPicker('2099-12-10T13:00/2099-12-20T15:00')
    await pointerClick(SEL.endDate)
    await pointerClick(dayCell('2099-12-25'))
    await waitMd('2099-12-10T13:00/2099-12-25T15:00', 'フォーカスの終了の欄に日が入らない')
    expect(await valueOf(SEL.startDate)).toBe('2099-12-10(木)')
    await closePicker()
  })

  it('AC4 場面 4c：開始と終了が同じ日のセルをドラッグすると、両方が動く', async () => {
    await openPicker('2099-12-15T13:00/2099-12-15T15:00')
    await dragCell('2099-12-15', '2099-12-18')
    await waitMd('2099-12-18T13:00/15:00', '同じ日のドラッグで両方が動かない')
    expect(await valueOf(SEL.startDate)).toBe('2099-12-18(金)')
    expect(await valueOf(SEL.endDate)).toBe('2099-12-18(金)')
    await closePicker()
  })

  it('AC5 場面 5：クイック選択は既定で 4 つ。押すと、フォーカスのある欄（開始）に日付が入る（終了は動かない）', async () => {
    await openPicker(VALUE)
    expect(await browser.execute(() => (window as unknown as MwWin).mwqa('[data-testid="mw-picker-quick"]').length)).toBe(4)
    // ボタンの小さい文字（M/D(曜)）と、md の月・日を比べる（今日の日付に依存しない）
    const btn = (await probe(SEL.quick))?.text ?? ''
    const shown = /(\d{1,2})\/(\d{1,2})\(/.exec(btn)
    expect(shown).not.toBeNull()
    // クイック選択のボタンは、カーソルの下の方に出て画面の外に出ることがあるので、フォーカスして Enter で押す（ボタンの native の click）
    expect(await focusSel(SEL.quick)).toBe(true)
    await browser.keys(ENTER)
    await browser.waitUntil(async () => !(await mdText()).startsWith('2099-12-31'), { timeout: 4000, interval: 100, timeoutMsg: 'クイック選択で開始が動かない' })
    const got = /^\d{4}-(\d{2})-(\d{2})T/.exec(await mdText())
    expect(got).not.toBeNull()
    expect(Number(got?.[1])).toBe(Number(shown?.[1]))
    expect(Number(got?.[2])).toBe(Number(shown?.[2]))
    expect((await mdText()).endsWith('/2100-01-01T15:00')).toBe(true)
    await closePicker()
  })

  it('AC5 場面 5b：設定 quickDays を 2 つにすると、ボタンは 2 つ（設定がヘルパーに効く）', async () => {
    await setSettings(stepWas, ['today', 'tomorrow'])
    try {
      await openPicker(VALUE)
      const presets = await browser.execute(() =>
        (window as unknown as MwWin).mwqa('[data-testid="mw-picker-quick"]').map((e) => e.getAttribute('data-preset')),
      )
      expect(presets).toEqual(['today', 'tomorrow'])
      await closePicker()
    } finally {
      await setSettings(stepWas, quickWas)
    }
  })

  // 場面 6a：どこにフォーカスがあっても、Esc 1 回で閉じ、md は変わらない
  const PLACES: Array<[string, string]> = [
    ['開始の日付の欄', SEL.startDate],
    ['開始の時刻の欄', SEL.startTime],
    ['終了の日付の欄', SEL.endDate],
    ['終了の時刻の欄', SEL.endTime],
    ['長さの欄', SEL.length],
    ['時刻のスイッチ', SEL.timeSwitch],
    ['終了のスイッチ', SEL.endSwitch],
    ['カレンダーの日のボタン', dayCell('2099-12-20')],
    ['クイック選択のボタン', SEL.quick],
    ['決定のボタン', SEL.decide],
    ['取消のボタン', SEL.cancel],
  ]

  for (const [name, sel] of PLACES) {
    it(`AC6 場面 6a：フォーカスが ${name} にあるとき Esc 1 回で閉じ、文書が変わらない`, async () => {
      await openPicker(VALUE)
      expect(await focusSel(sel)).toBe(true)
      await browser.keys(ESC)
      await browser.waitUntil(async () => (await pickerCount()) === 0, { timeout: 3000, interval: 100, timeoutMsg: `${name} にフォーカスがあるとき、Esc で閉じない` })
      expect(await readVaultFile(FILE)).toBe(LINE_TEXT(VALUE))
    })
  }

  it('AC6 場面 6a：フォーカスが body（どの欄にもない）でも Esc 1 回で閉じる', async () => {
    await openPicker(VALUE)
    await browser.execute((s: string) => {
      ;((window as unknown as MwWin).mwq(s) as HTMLElement).blur()
      ;(document.activeElement as HTMLElement | null)?.blur()
      return null
    }, SEL.startDate)
    await browser.keys(ESC)
    await browser.waitUntil(async () => (await pickerCount()) === 0, { timeout: 3000, interval: 100, timeoutMsg: 'フォーカスが body のとき、Esc で閉じない' })
    expect(await readVaultFile(FILE)).toBe(LINE_TEXT(VALUE))
  })

  it('AC6 場面 6b：開始のセルを押して、開始の欄で Enter → 決定し、@実施日時 の値が書き換わる', async () => {
    await openPicker(VALUE)
    await pointerClick(dayCell('2099-12-20'))
    expect(await focusSel(SEL.startDate)).toBe(true)
    await browser.keys(ENTER)
    await browser.waitUntil(async () => (await pickerCount()) === 0, { timeout: 3000, interval: 100, timeoutMsg: 'Enter で決定されない' })
    await browser.waitUntil(async () => ((await readVaultFile(FILE)) ?? '').includes('@実施日時: 2099-12-20T13:00/2100-01-01T15:00'), {
      timeout: 4000,
      interval: 100,
      timeoutMsg: 'Enter で @実施日時 の値が書き換わらない',
    })
  })

  it('AC6 場面 6c：誤り（終了を開始より前）のとき Enter を押しても決定されない', async () => {
    await openPicker('2099-12-10T13:00/2099-12-20T15:00')
    expect(await focusSel(SEL.endDate)).toBe(true)
    await pointerClick(dayCell('2099-12-01'))
    expect(await focusSel(SEL.endDate)).toBe(true)
    await browser.waitUntil(async () => (await probe(SEL.error)) !== null, { timeout: 3000, interval: 100, timeoutMsg: '終了を開始より前にしても誤りが出ない' })
    await browser.keys(ENTER)
    expect(await pickerCount()).toBe(1)
    expect(await readVaultFile(FILE)).toBe(LINE_TEXT('2099-12-10T13:00/2099-12-20T15:00'))
    await closePicker()
  })

  it('AC6 場面 7：差し込みの中のエディタで開いても、画面の形と Esc が動く', async () => {
    await writeVaultFile(SOURCE, SOURCE_TEXT)
    await writeVaultFile(MEMO, MEMO_TEXT)
    // 差し込み元が索引に入ってから、差し込み先を開く（check-cycle.e2e.ts・include-mode.e2e.ts と同じ順）
    await browser.waitUntil(
      async () => browser.execute((p: string) => ((window as any).app.plugins.plugins['mywork'].index.index.doc(p)?.text ?? '').includes('日時の差し込み'), SOURCE),
      { timeout: 5000, interval: 100 },
    )
    await openFile(MEMO)
    await browser.waitUntil(
      async () =>
        browser.execute((p: string) => (window as any).app.workspace.getLeavesOfType('markdown').some((l: any) => l.view.file?.path === p && !!l.view.editor?.getValue), MEMO),
      { timeout: 5000, interval: 100 },
    )
    await browser.execute(() => {
      const e = (window as any).app.workspace.activeEditor.editor
      e.setCursor({ line: 0, ch: 0 })
      e.focus()
      return null
    })
    await browser.waitUntil(async () => (await frameText()).includes('日時の差し込み'), { timeout: 8000, interval: 200, timeoutMsg: '差し込みの枠に中身が出ない' })

    const sourceBefore = (await readVaultFile(SOURCE)) ?? ''
    await clickInFrame('2099-12-31')
    await browser.keys(CTRL_SHIFT_SPACE)
    await browser.waitUntil(async () => (await pickerCount()) === 1, { timeout: 4000, interval: 100, timeoutMsg: '差し込みの中で日時ヘルパーが開かない' })
    expect(await mdText()).toBe(VALUE)
    expect(await valueOf(SEL.startDate)).toBe('2099-12-31(木)')
    expect(await focusSel(SEL.startDate)).toBe(true)
    await browser.keys(ESC)
    await browser.waitUntil(async () => (await pickerCount()) === 0, { timeout: 3000, interval: 100, timeoutMsg: '差し込みの中で Esc が効かない' })
    expect(await readVaultFile(SOURCE)).toBe(sourceBefore)
  })
})
