import { browser, expect } from '@wdio/globals'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery } from './helpers/shadow-query'

// md の反映の速さ（TASK-96・97・99。2026-11-29 の要望 R1）。
// エディタで書いた予定・タスクが、保存（自動保存）を待たずに、設定 refreshDelayMs（既定 150）の待ちのあとで
// カレンダー・ガントに出ることを、Obsidian の中で確かめる。出るまでの時間はブラウザの中で 20ms ごとに見張って測る（固定の待ちは使わない）。
// 配置: カレンダー（またはガント）は左のタブ、md は右の分割（同時に見える。利用者の使い方）。
// 文字の入れ方: 日本語の題は Editor の replaceRange で入れる（WebDriver のキーでは日本語を入れられない）。
// 英字 1 字は browser.keys で打つ（場面 2）。
const FILE = '速さの確かめ.md'
const CAL_HOST = '.mw-calendar-host '
const GANTT_HOST = '.mw-gantt-host '

async function today(): Promise<string> {
  return browser.execute(() => (window as any).app.plugins.plugins['mywork'].host.getClock().today as string)
}

async function runCommand(id: string): Promise<void> {
  await browser.execute((c: string) => {
    ;(window as any).app.commands.executeCommandById(c)
    return null
  }, id)
}

/** カレンダーを週の表示で、今日の週に出す（carry-dummy.e2e.ts と同じ形） */
async function showCalendarWeek(anchor: string): Promise<void> {
  await browser.execute((a: string) => {
    const leaf = (window as any).app.workspace.getLeavesOfType('mywork-calendar')[0]
    leaf.view.view = 'week'
    leaf.view.anchorDate = a
    leaf.view.refresh()
    return null
  }, anchor)
}

/** 配置を作る: カレンダーを左のタブで開き（週）、md を右に分割して開く。カレンダーを前に出して終える */
async function layoutCalendarBesideMd(path: string, anchor: string): Promise<void> {
  await runCommand('mywork:open-calendar')
  await showCalendarWeek(anchor)
  await browser.execute((p: string) => {
    const app = (window as any).app
    const cal = app.workspace.getLeavesOfType('mywork-calendar')[0]
    const file = app.vault.getAbstractFileByPath(p)
    // 上下に分ける（カレンダーを全幅にする。縦に分けると 1 日の列が狭くなり、題が切れる）
    const split = app.workspace.getLeaf('split', 'horizontal')
    void split.openFile(file)
    app.workspace.setActiveLeaf(cal, { focus: true })
    return null
  }, path)
  await browser.waitUntil(
    async () =>
      browser.execute(() => {
        const cal = (window as any).app.workspace.getLeavesOfType('mywork-calendar')[0]
        return cal.containerEl.getBoundingClientRect().width > 0
      }),
    { timeout: 5000, interval: 100, timeoutMsg: 'カレンダーが見えない' },
  )
}

/** 見えている md のタブを前に出し、その葉にカーソルを行の行末に置く（準備。入力の操作ではない） */
async function focusMd(path: string, line?: number): Promise<number | undefined> {
  return browser.execute((p: string, l: number | undefined) => {
    const app = (window as any).app
    const leaf = app.workspace.getLeavesOfType('markdown').find((x: any) =>
      x.view.file?.path === p && x.containerEl.getBoundingClientRect().width > 0)
    app.workspace.setActiveLeaf(leaf, { focus: true })
    if (l !== undefined) {
      const ed = leaf.view.editor
      ed.setCursor({ line: l, ch: ed.getLine(l).length })
      ed.focus()
    }
    return l
  }, path, line)
}

/**
 * md の末尾に、行を足す（Editor の replaceRange）。足す行の番号（row）と、入れた時刻（t0。ブラウザの performance.now()）を返す。
 * 末尾の行が空なら、そこから書く。空でなければ、改行をはさんで次の行から書く。
 */
async function appendLines(path: string, text: string): Promise<{ row: number; t0: number }> {
  return browser.execute((p: string, body: string) => {
    const app = (window as any).app
    const leaf = app.workspace.getLeavesOfType('markdown').find((l: any) =>
      l.view.file?.path === p && l.containerEl.getBoundingClientRect().width > 0)
    const ed = leaf.view.editor
    const last = ed.lastLine()
    const lastText = ed.getLine(last)
    const row = lastText === '' ? last : last + 1
    const lead = lastText === '' ? '' : '\n'
    const t0 = performance.now()
    ed.replaceRange(lead + body, { line: last, ch: lastText.length })
    return { row, t0 }
  }, path, text)
}

/**
 * ブラウザの中で見張る（20ms ごと）。sel の要素が出て（text を含めば、その文字も含んで）から、t0 からの時間（ミリ秒）を返す。
 * 同じ中で、Vault の中のファイルが marker を含むまでの時間（savedMs。保存まで。記録だけ）も測る。出なければ -1。
 */
async function appearMs(sel: string, text: string | null, t0: number, marker: string, limitMs = 5000): Promise<{ ms: number; savedMs: number }> {
  return browser.executeAsync(
    (s: string, want: string | null, start: number, limit: number, path: string, mark: string, done: (r: { ms: number; savedMs: number }) => void) => {
      const app = (window as any).app
      let ms = -1
      let savedMs = -1
      let reading = false
      const look = () => {
        if (ms < 0) {
          const el = (window as any).mwq(s) as Element | null
          if (el && (want === null || (el.textContent ?? '').includes(want))) ms = performance.now() - start
        }
        if (savedMs < 0 && !reading) {
          const f = app.vault.getAbstractFileByPath(path)
          if (f) {
            reading = true
            app.vault.read(f).then((t: string) => {
              reading = false
              if (savedMs < 0 && t.includes(mark)) savedMs = performance.now() - start
            })
          }
        }
        if ((ms >= 0 && savedMs >= 0) || performance.now() - start > limit) return done({ ms, savedMs })
        setTimeout(look, 20)
      }
      look()
    },
    sel,
    text,
    t0,
    limitMs,
    FILE,
    marker,
  ) as Promise<{ ms: number; savedMs: number }>
}

/** 場面の結果を記録する（測った値。受け入れ基準にはしない） */
function record(name: string, r: { ms: number; savedMs: number }): void {
  console.log(`[速さ] ${name}: 出るまで ${Math.round(r.ms)} ms・保存まで ${Math.round(r.savedMs)} ms`)
}

describe('md の反映の速さ（TASK-96・97・99）', function () {
  this.timeout(180_000)

  const row2 = 2
  let t = ''

  before(async () => {
    await installShadowQuery()
    t = await today()
    await writeVaultFile(
      FILE,
      `# 速さの案件\n## タスク\n- [ ] 速さの元\n  - @実施日時: ${t}T09:00/10:00\n  - @想定期間: ${t}/${t}\n`,
    )
    await browser.waitUntil(
      async () => browser.execute((p: string) => !!(window as any).app.plugins.plugins['mywork'].index.index.doc(p), FILE),
      { timeout: 5000, interval: 100, timeoutMsg: '索引に入らない' },
    )
    await openFile(FILE)
    await layoutCalendarBesideMd(FILE, t)
  })

  after(async () => {
    // 設定を戻す（場面 4 の 1000 を残さない）
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.refreshDelayMs = 150
      await p.applySettings()
      return null
    })
    await browser.execute(() => {
      const app = (window as any).app
      app.workspace.detachLeavesOfType('mywork-calendar')
      app.workspace.detachLeavesOfType('mywork-gantt')
      return null
    })
    await deleteVaultFile(FILE)
  })

  it('場面 1: カレンダーを開いたまま、md のエディタに今日 11:00〜12:00 の予定を入れると、1000ms 以内にカレンダーに出る（replaceRange）', async () => {
    await focusMd(FILE)
    const { row, t0 } = await appendLines(FILE, `- [ ] 速さの予定\n  - @実施日時: ${t}T11:00/12:00`)
    const sel = `${CAL_HOST}[data-testid="cal-block"][data-id="${FILE}#${row}"]`
    const r = await appearMs(sel, null, t0, '速さの予定')
    record('場面 1（カレンダー・replaceRange）', r)
    expect(r.ms).toBeGreaterThanOrEqual(0)
    expect(r.ms).toBeLessThanOrEqual(1000)
  })

  it('場面 2: md のタブで、タスクの題の行末に英字の X をキーで打つと、1000ms 以内にカレンダーの予定の文字が「速さの元X」を含む', async () => {
    await focusMd(FILE, row2)
    const t0 = await browser.execute(() => performance.now())
    await browser.keys(['X'])
    const sel = `${CAL_HOST}[data-testid="cal-block"][data-id="${FILE}#${row2}"]`
    const r = await appearMs(sel, '速さの元X', t0, '速さの元X')
    record('場面 2（カレンダー・キーで X）', r)
    expect(r.ms).toBeGreaterThanOrEqual(0)
    expect(r.ms).toBeLessThanOrEqual(1000)
  })

  it('場面 3: ガント（いまの案件）を開いたまま、エディタに想定期間つきのタスクを入れると、1000ms 以内にガントのツリーにその行が出る', async () => {
    // ガントは、カレンダーのタブと同じ左のまとまりに開く（md は右のまま見える）
    // ガントは、カレンダーのタブと同じ左のまとまりに開く（md の葉があるまとまりに開くと、md が隠れる）
    await browser.execute(() => {
      const app = (window as any).app
      app.workspace.setActiveLeaf(app.workspace.getLeavesOfType('mywork-calendar')[0], { focus: true })
      return null
    })
    await runCommand('mywork:open-gantt')
    await focusMd(FILE, row2)
    const { row, t0 } = await appendLines(FILE, `- [ ] 速さのガント\n  - @想定期間: ${t}/${t}`)
    const sel = `${GANTT_HOST}[data-testid="gantt-tree-row"][data-id="${FILE}#${row}"]`
    const r = await appearMs(sel, null, t0, '速さのガント')
    record('場面 3（ガント・replaceRange）', r)
    expect(r.ms).toBeGreaterThanOrEqual(0)
    expect(r.ms).toBeLessThanOrEqual(1000)
  })

  it('場面 4: 設定 refreshDelayMs を 1000 にすると、予定をカレンダーに入れてから出るまでが 900ms 以上 3000ms 以下', async () => {
    // カレンダーを前に出す（場面 3 のガントが同じ場所に開いているため）
    await browser.execute(() => {
      const app = (window as any).app
      app.workspace.setActiveLeaf(app.workspace.getLeavesOfType('mywork-calendar')[0], { focus: true })
      return null
    })
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.refreshDelayMs = 1000
      await p.applySettings()
      return null
    })
    await focusMd(FILE)
    const { row, t0 } = await appendLines(FILE, `- [ ] 遅い予定\n  - @実施日時: ${t}T13:00/14:00`)
    const sel = `${CAL_HOST}[data-testid="cal-block"][data-id="${FILE}#${row}"]`
    const r = await appearMs(sel, null, t0, '遅い予定')
    record('場面 4（待ち 1000）', r)
    expect(r.ms).toBeGreaterThanOrEqual(900)
    expect(r.ms).toBeLessThanOrEqual(3000)
  })
})
