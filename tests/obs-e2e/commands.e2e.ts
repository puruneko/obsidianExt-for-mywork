import { browser, expect } from '@wdio/globals'
import { COMMAND_DEFS, hotkeyId } from '../../src/bridge/commands'
import { deleteVaultFile, openFile, writeVaultFile } from './helpers/obsidian-helpers'
import { installShadowQuery, type MwWin } from './helpers/shadow-query'

before(async () => {
  await installShadowQuery()
})

/** アクティブなエディタで、text を含む行にカーソルを置き、エディタにフォーカスする（行の番号を返す） */
async function cursorTo(text: string): Promise<number> {
  return browser.execute((t: string) => {
    const editor = (window as any).app.workspace.activeEditor.editor
    const lines = editor.getValue().split('\n') as string[]
    const line = lines.findIndex((l) => l.includes(t))
    editor.setCursor({ line, ch: 0 })
    editor.focus()
    return line
  }, text)
}

/** アクティブなエディタの、その行の文字 */
async function lineText(line: number): Promise<string> {
  return browser.execute((n: number) => (window as any).app.workspace.activeEditor.editor.getLine(n) as string, line)
}

/** その行を右クリックして（contextmenu の発火）、出たメニューの項目の言葉の一覧を返す。メニューは開いたままにする */
async function openContextMenu(text: string): Promise<string[]> {
  await cursorTo(text)
  await browser.execute((t: string) => {
    const root = document.querySelector('.workspace-leaf.mod-active') as HTMLElement
    // 行の文字は画面の文字で探す。「：」「:」は、ラベルの区切り（mw-lt-sep）の装飾で画面に出ないので、両方から外して比べる
    const plain = (s: string): string => s.replace(/[：:]/g, '')
    const el = Array.from(root.querySelectorAll('.cm-line')).find((l) => plain(l.textContent ?? '').includes(plain(t))) as HTMLElement
    const r = el.getBoundingClientRect()
    el.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 40, clientY: r.top + r.height / 2 }),
    )
    return null
  }, text)
  await browser.waitUntil(async () => (await menuTitles()).length > 0, { timeout: 3000, interval: 100 })
  return menuTitles()
}

async function menuTitles(): Promise<string[]> {
  return browser.execute(() =>
    Array.from(document.querySelectorAll('.menu .menu-item-title')).map((e) => (e.textContent ?? '').trim()),
  )
}

/** 開いているメニューの項目を、言葉で選ぶ（クリック） */
async function clickMenuItem(title: string): Promise<void> {
  await browser.execute((t: string) => {
    const item = Array.from(document.querySelectorAll('.menu .menu-item')).find(
      (e) => (e.querySelector('.menu-item-title')?.textContent ?? '').trim() === t,
    ) as HTMLElement
    item.click()
    return null
  }, title)
}

describe('コマンドの一覧', () => {
  it('doc-20 の 1.3 の表のコマンドが、「mywork: 名前」ですべて出る（エディタを開いているとき）', async () => {
    // エディタの中だけのコマンドは、エディタが開いているときだけ一覧に出る（Obsidian の決まり）
    await openFile('案件/社内システム.md')
    const names = await browser.execute(() =>
      ((window as any).app.commands.listCommands() as { name: string }[]).map((c) => c.name),
    )
    const missing = COMMAND_DEFS.map((d) => `mywork: ${d.name}`).filter((n) => !names.includes(n))
    expect(missing).toEqual([])
  })

  it('表の既定のキーが付いている（コマンドの既定のキー）', async () => {
    const keys = await browser.execute(() => {
      const cmds = (window as any).app.commands.commands as Record<string, { hotkeys?: { modifiers: string[]; key: string }[] }>
      const out: Record<string, { modifiers: string[]; key: string }[] | undefined> = {}
      for (const id of Object.keys(cmds)) if (id.startsWith('mywork:')) out[id] = cmds[id].hotkeys
      return out
    })
    for (const def of COMMAND_DEFS) {
      const got = keys[`mywork:${def.id}`]
      if (!def.hotkey) {
        expect(got ?? []).toEqual([])
      } else {
        expect(got?.map((h) => hotkeyId(h as never))).toEqual([hotkeyId(def.hotkey)])
      }
    }
  })

  it('中身のないコマンド（ICS を今すぐ読む。TASK-22 で作る）は「準備中です」を出す', async () => {
    await browser.execute(() => {
      ;(window as any).app.commands.executeCommandById('mywork:import-ics-now')
      return null
    })
    await browser.waitUntil(
      async () =>
        browser.execute(() =>
          Array.from(document.querySelectorAll('.notice')).some((n) => (n.textContent ?? '').includes('準備中です')),
        ),
      { timeout: 3000, interval: 100 },
    )
  })
})

describe('キー（既定のキーで押す）', () => {
  before(async () => {
    await openFile('案件/社内システム.md')
  })

  it('Alt+S で状態が 1 つ進む（作業中 [>] → 待ち [!]）', async () => {
    const line = await cursorTo('画面一覧の作成')
    expect(await lineText(line)).toContain('- [>] 画面一覧の作成')
    await browser.keys(['Alt', 's'])
    await browser.waitUntil(async () => (await lineText(line)).includes('- [!] 画面一覧の作成'), { timeout: 3000, interval: 100 })
  })

  it('Alt+T でタスクがリストに切り替わる', async () => {
    const line = await cursorTo('帳票レイアウト確認')
    expect(await lineText(line)).toContain('- [ ] 帳票レイアウト確認')
    await browser.keys(['Alt', 't'])
    await browser.waitUntil(async () => !(await lineText(line)).includes('['), { timeout: 3000, interval: 100 })
    expect(await lineText(line)).toContain('- 帳票レイアウト確認')
  })

  it('Alt+P でプロパティパネル（mw-panel）が出る', async () => {
    await cursorTo('Bさんに見積を依頼')
    await browser.keys(['Alt', 'p'])
    // パネルは markdownEditor の M12（TASK-27）から .mw-overlay の Shadow DOM の中に描かれる。mwqa で中まで探す
    await browser.waitUntil(async () => browser.execute(() => (window as unknown as MwWin).mwqa('.mw-panel').length > 0), {
      timeout: 3000,
      interval: 100,
    })
  })
})

describe('エディタの右クリック', () => {
  before(async () => {
    await openFile('案件/社内システム.md')
  })

  afterEach(async () => {
    // 開いたままのメニューを閉じる
    await browser.keys(['Escape'])
  })

  it('タスクの行：「プロパティ」「種類」「状態」が出る', async () => {
    const titles = await openContextMenu('画面一覧の作成')
    for (const t of ['プロパティ', '種類', '状態']) expect(titles).toContain(t)
  })

  it('依頼の行：依頼のボタンは出ず、「通知を追加」「リマインドタスクを追加」が出る（M14 で先に入れた TASK-56 の変えること 1）', async () => {
    const titles = await openContextMenu('Bさんに見積を依頼')
    for (const t of ['依頼した', '催促した', '返事あり', '受け取った']) expect(titles).not.toContain(t)
    for (const t of ['通知を追加', 'リマインドタスクを追加']) expect(titles).toContain(t)
  })

  it('わからない の行：「解決にする」が出て、選ぶと「わかった：」になる', async () => {
    const titles = await openContextMenu('わからない：送料の扱い')
    expect(titles).toContain('解決にする')
    const line = await browser.execute(() => {
      const editor = (window as any).app.workspace.activeEditor.editor
      return (editor.getValue().split('\n') as string[]).findIndex((l) => l.includes('送料の扱い'))
    })
    await clickMenuItem('解決にする')
    await browser.waitUntil(async () => (await lineText(line)).includes('わかった：送料の扱い'), { timeout: 3000, interval: 100 })
  })
})

describe('既定のキーの衝突', () => {
  it('mywork の既定のキーが、Obsidian のほかのコマンドの既定のキーとぶつかっていない', async () => {
    const others = await browser.execute(() => {
      const app = (window as any).app
      const out: { id: string; key: string }[] = []
      const cmds = app.commands.commands as Record<string, { hotkeys?: { modifiers: string[]; key: string }[] }>
      for (const id of Object.keys(cmds)) {
        if (id.startsWith('mywork:')) continue
        const defaults: { modifiers: string[]; key: string }[] =
          app.hotkeyManager?.getDefaultHotkeys?.(id) ?? cmds[id].hotkeys ?? []
        for (const h of defaults) out.push({ id, key: JSON.stringify(h) })
      }
      return out
    })
    // 比べる相手がちゃんと集まっていること（空なら、衝突の確かめが空振りしている）
    expect(others.length).toBeGreaterThan(10)
    const mine = new Map(COMMAND_DEFS.filter((d) => d.hotkey).map((d) => [hotkeyId(d.hotkey!), d.name]))
    const conflicts = others
      .map((o) => ({ id: o.id, hk: hotkeyId(JSON.parse(o.key)) }))
      .filter((o) => mine.has(o.hk))
      .map((o) => `${o.hk}: ${o.id} と ${mine.get(o.hk)}`)
    expect(conflicts).toEqual([])
  })
})

describe('通知とリマインドタスク（TASK-56）', () => {
  // 案件の fixture は他の spec と共有するので、この spec の中だけで使う md を作る
  const FILE = 'タスク追加テスト.md'
  const TEXT = ['# 通知の確かめ', '- [ ] 資料を作る', '- [!] 幹事に確認 ##依頼', '- 普通の項目', '- [x] 終わった作業', ''].join('\n')

  before(async () => {
    await writeVaultFile(FILE, TEXT)
    await openFile(FILE)
  })

  after(async () => {
    await deleteVaultFile(FILE)
  })

  /** 名前のコマンドを実行する（キーを使わず、コマンドパレットから選んだのと同じ） */
  async function runCommand(id: string): Promise<void> {
    await browser.execute((cmdId: string) => {
      ;(window as any).app.commands.executeCommandById(cmdId)
      return null
    }, id)
  }

  it('AC1・AC3: 作業のタスクの右クリックに「通知を追加」「リマインドタスクを追加」が出て、「通知を追加」で、その下に @通知 の行が入る', async () => {
    const line = await cursorTo('資料を作る')
    const titles = await openContextMenu('資料を作る')
    expect(titles).toEqual(expect.arrayContaining(['通知を追加', 'リマインドタスクを追加']))
    await clickMenuItem('通知を追加')
    // 1 営業日後の始業時刻（日付と時刻の形だけを見る。具体的な日付は今日に依るため）
    await browser.waitUntil(async () => /^\s*- @通知: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(await lineText(line + 1)), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '通知の行が入らない',
    })
  })

  it('AC3: コマンド「リマインドタスクを追加」で、子のリマインドのタスクと @実施日時 が入る', async () => {
    const line = await cursorTo('幹事に確認')
    await runCommand('mywork:add-reminder-task')
    await browser.waitUntil(async () => /^\s*- \[ \] リマインド ##リマインド$/.test(await lineText(line + 1)), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: 'リマインドタスクの行が入らない',
    })
    expect(await lineText(line + 2)).toMatch(/^\s*- @実施日時: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })

  it('AC4: タスクでない行でコマンド「通知を追加」を使うと、「タスクの行で使ってください」が出る', async () => {
    await cursorTo('普通の項目')
    await runCommand('mywork:add-notify')
    await browser.waitUntil(
      async () =>
        browser.execute(() =>
          Array.from(document.querySelectorAll('.notice')).some((n) => (n.textContent ?? '').includes('タスクの行で使ってください')),
        ),
      { timeout: 3000, interval: 100, timeoutMsg: '「タスクの行で使ってください」が出ない' },
    )
  })

  it('AC4・レビュー-001: 終わったタスクでコマンド「通知を追加」を使うと、「終わったタスクには使えません」が出て、md は変わらない', async () => {
    const line = await cursorTo('終わった作業')
    await runCommand('mywork:add-notify')
    await browser.waitUntil(
      async () =>
        browser.execute(() =>
          Array.from(document.querySelectorAll('.notice')).some((n) => (n.textContent ?? '').includes('終わったタスクには使えません')),
        ),
      { timeout: 3000, interval: 100, timeoutMsg: '「終わったタスクには使えません」が出ない' },
    )
    expect(await lineText(line)).toBe('- [x] 終わった作業')
    expect(await lineText(line + 1)).not.toContain('@通知')
  })

  it('AC4: 右クリックの項目（依頼の 4 つの言葉）は、どのタスクにも出ない', async () => {
    const titles = await openContextMenu('幹事に確認')
    for (const t of ['依頼した', '催促した', '返事あり', '受け取った']) expect(titles).not.toContain(t)
  })
})
