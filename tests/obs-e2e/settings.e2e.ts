import { browser, expect } from '@wdio/globals'
import { openFile, writeVaultFile } from './helpers/obsidian-helpers'

/** プラグインを切って入れ直す（保存したデータを読み直させる） */
async function reloadPlugin(): Promise<void> {
  await browser.execute(async () => {
    const app = (window as any).app
    await app.plugins.disablePlugin('mywork')
    await app.plugins.enablePlugin('mywork')
    return null
  })
}

describe('設定と覚えておく値の保存', () => {
  it('設定を変えて保存し、プラグインを読み直すと、変えた値が残っている', async () => {
    await browser.execute(async () => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      plugin.settings.shelfOpenLimit = 7
      plugin.settings.parser.workdayStart = '08:30'
      await plugin.saveAll()
      return null
    })
    await reloadPlugin()
    const loaded = await browser.execute(() => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      return {
        limit: plugin.settings.shelfOpenLimit as number,
        start: plugin.settings.parser.workdayStart as string,
        end: plugin.settings.parser.workdayEnd as string,
      }
    })
    expect(loaded).toEqual({ limit: 7, start: '08:30', end: '19:00' })
  })

  it('覚えておく値（memory.set）も、読み直したあとに残っている', async () => {
    await browser.execute(async () => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      plugin.memory.set('test.key', { a: 1 })
      await plugin.saveAll()
      return null
    })
    await reloadPlugin()
    const value = await browser.execute(() => {
      const plugin = (window as any).app.plugins.plugins['mywork']
      return plugin.memory.get('test.key')
    })
    expect(value).toEqual({ a: 1 })
  })
})

const TAG_FILE = '設定のタグ試験.md'

/*
 * 設定画面の中身は、テストのブラウザの document とは別の Document にある（app.setting.activeTab.containerEl の ownerDocument）。
 * そのため、設定画面の要素は、いつも activeTab.containerEl の中から探す（browser.execute の中の ROOT）。
 */

async function openSettings(): Promise<void> {
  await browser.execute(() => {
    const s = (window as any).app.setting
    s.open()
    s.openTabById('mywork')
    return null
  })
  await browser.waitUntil(
    async () => browser.execute(() => !!(window as any).app.setting.activeTab?.containerEl?.querySelector('[data-testid="mw-set-section-place"]')),
    { timeout: 5000, interval: 100, timeoutMsg: '設定画面が出ない' },
  )
}

async function closeSettings(): Promise<void> {
  await browser.execute(() => {
    ;(window as any).app.setting.close()
    return null
  })
}

/** 欄に値を入れて、入力が終わった（change）ことにする */
async function setField(testid: string, value: string): Promise<void> {
  await browser.execute(
    (id: string, v: string) => {
      const root = (window as any).app.setting.activeTab.containerEl as HTMLElement
      const el = root.querySelector(`[data-testid="${id}"]`) as HTMLInputElement
      el.value = v
      el.dispatchEvent(new Event('change', { bubbles: true }))
      return null
    },
    testid,
    value,
  )
}

async function fieldValue(testid: string): Promise<string> {
  return browser.execute((id: string) => ((window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="${id}"]`) as HTMLInputElement).value, testid)
}

async function textOf(testid: string): Promise<string> {
  return browser.execute((id: string) => ((window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="${id}"]`)?.textContent ?? '').trim(), testid)
}

async function clickTestId(testid: string): Promise<void> {
  await browser.execute((id: string) => {
    ;((window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="${id}"]`) as HTMLElement).click()
    return null
  }, testid)
}

async function exists(testid: string): Promise<boolean> {
  return browser.execute((id: string) => !!(window as any).app.setting.activeTab.containerEl.querySelector(`[data-testid="${id}"]`), testid)
}

/** プラグインの設定の今の値（plugin.settings を JSON にして取り出す） */
async function settingsNow(): Promise<any> {
  return browser.execute(() => JSON.parse(JSON.stringify((window as any).app.plugins.plugins['mywork'].settings)))
}

/** 保存した data.json の settings（画面の変更が保存まで届いたか） */
async function savedSettings(): Promise<any> {
  return browser.execute(async () => ((await (window as any).app.plugins.plugins['mywork'].loadData()) as any).settings)
}

async function readText(path: string): Promise<string | null> {
  return browser.execute((p: string) => {
    const app = (window as any).app
    const f = app.vault.getAbstractFileByPath(p)
    return f ? app.vault.read(f) : null
  }, path)
}

describe('設定画面（TASK-19）', () => {
  before(async () => {
    await openSettings()
  })

  after(async () => {
    await closeSettings()
  })

  it('まとまりが 置き場所・時間・入力・状態・案件・テンプレート・見た目・通知・外部予定（・マイビュー）の順に並び、すべての項目が出る', async () => {
    const sections = await browser.execute(() =>
      Array.from((window as any).app.setting.activeTab.containerEl.querySelectorAll('[data-testid^="mw-set-section-"]')).map((e: any) => e.getAttribute('data-testid').replace('mw-set-section-', '')),
    )
    expect(sections).toEqual(['place', 'time', 'input', 'state', 'shelf', 'template', 'look', 'notify', 'external', 'views'])
    const ids = [
      'mw-set-otherFile',
      'mw-set-workday-start', 'mw-set-workday-end', 'mw-set-lunch-start', 'mw-set-lunch-end', 'mw-set-extraHolidays', 'mw-set-defaultDurationMin',
      'mw-set-quickDay-today', 'mw-set-quickDay-bd+10', 'mw-set-timeStepMinutes', 'mw-set-askGoalOnStart',
      'mw-set-state-todo', 'mw-set-state-planning', 'mw-set-addDoneOnCheck',
      'mw-set-shelfOpenLimit', 'mw-set-hiddenHeadings',
      'mw-set-templateFolder', 'mw-set-projectTemplateFile',
      'mw-tag-table', 'mw-tag-add', 'mw-set-calShowTodo', 'mw-set-calShowCarry', 'mw-set-calShowAllday', 'mw-set-refreshDelay', 'mw-css-link', 'mw-advanced',
      'mw-set-notifications', 'mw-os-permission-button',
      'mw-set-icsMode', 'mw-set-icsFolder', 'mw-set-icsUrl',
      'mw-saved-views',
    ]
    const missing: string[] = []
    for (const id of ids) if (!(await exists(id))) missing.push(id)
    expect(missing).toEqual([])
    // TASK-75：「日時らしい入力の候補」の行はない
    expect(await exists('mw-set-dateHintEnabled')).toBe(false)
  })

  it('ON／OFF は「言葉 → スイッチ → ON／OFF の文字」の順で、押すと文字が変わり、保存される', async () => {
    const order = await browser.execute(() => {
      const root = (window as any).app.setting.activeTab.containerEl as HTMLElement
      const toggle = root.querySelector('[data-testid="mw-set-askGoalOnStart"]') as HTMLElement
      const item = toggle.closest('.setting-item') as HTMLElement
      const name = item.querySelector('.setting-item-name') as HTMLElement
      const label = item.querySelector('[data-testid="mw-onoff-askGoalOnStart"]') as HTMLElement
      const before = (a: Node, b: Node) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
      return { nameThenToggle: before(name, toggle), toggleThenLabel: before(toggle, label), text: label.textContent }
    })
    expect(order).toEqual({ nameThenToggle: true, toggleThenLabel: true, text: 'ON' })
    await clickTestId('mw-set-askGoalOnStart')
    await browser.waitUntil(async () => (await textOf('mw-onoff-askGoalOnStart')) === 'OFF', { timeout: 3000, interval: 100 })
    expect((await settingsNow()).askGoalOnStart).toBe(false)
    await browser.waitUntil(async () => (await savedSettings()).askGoalOnStart === false, { timeout: 3000, interval: 100, timeoutMsg: '保存されない' })
    await clickTestId('mw-set-askGoalOnStart')
    await browser.waitUntil(async () => (await settingsNow()).askGoalOnStart === true, { timeout: 3000, interval: 100 })
  })

  it('フォルダは末尾に / を付けて保存する（テンプレートのフォルダ 雛形 → 雛形/）', async () => {
    await setField('mw-set-templateFolder', '雛形')
    await browser.waitUntil(async () => (await settingsNow()).templateFolder === '雛形/', { timeout: 3000, interval: 100 })
    expect(await fieldValue('mw-set-templateFolder')).toBe('雛形/')
    await setField('mw-set-templateFolder', '')
    await browser.waitUntil(async () => (await settingsNow()).templateFolder === '', { timeout: 3000, interval: 100 })
  })

  it('営業時間：始まりが終わり以降なら、欄の下に文を出して保存しない（前の値のまま）。直すと保存する', async () => {
    const before = (await settingsNow()).parser
    await setField('mw-set-workday-end', '19:00')
    await setField('mw-set-workday-start', '19:30')
    expect(await textOf('mw-err-workday')).toBe('始まりは終わりより前にしてください')
    const after = (await settingsNow()).parser
    expect([after.workdayStart, after.workdayEnd]).toEqual([before.workdayStart, before.workdayEnd])
    await setField('mw-set-workday-start', '9:30')
    await browser.waitUntil(async () => (await settingsNow()).parser.workdayStart === '09:30', { timeout: 3000, interval: 100 })
    expect(await textOf('mw-err-workday')).toBe('')
    expect((await settingsNow()).parser.workdayEnd).toBe('19:00')
  })

  it('棚の目安は 1 以上の整数だけ。文字・0 は文を出して保存しない', async () => {
    await setField('mw-set-shelfOpenLimit', '12')
    await browser.waitUntil(async () => (await settingsNow()).shelfOpenLimit === 12, { timeout: 3000, interval: 100 })
    await setField('mw-set-shelfOpenLimit', 'abc')
    expect(await textOf('mw-err-shelfOpenLimit')).toBe('1 以上の整数にしてください')
    await setField('mw-set-shelfOpenLimit', '0')
    expect(await textOf('mw-err-shelfOpenLimit')).toBe('1 以上の整数にしてください')
    expect((await settingsNow()).shelfOpenLimit).toBe(12)
  })

  it('すぐ選べる日は 6 つまで。7 つ目は押してもチェックが戻り、保存しない', async () => {
    await clickTestId('mw-set-quickDay-nextMonday')
    await clickTestId('mw-set-quickDay-thisFriday')
    await browser.waitUntil(async () => (await settingsNow()).quickDays.length === 6, { timeout: 3000, interval: 100 })
    await clickTestId('mw-set-quickDay-endOfMonth')
    expect(await textOf('mw-err-quickDays')).toBe('すぐ選べる日は 6 つまでです')
    expect(await browser.execute(() => ((window as any).app.setting.activeTab.containerEl.querySelector('[data-testid="mw-set-quickDay-endOfMonth"]') as HTMLInputElement).checked)).toBe(false)
    expect((await settingsNow()).quickDays).toHaveLength(6)
  })

  it('TASK-84 AC3: 日時ヘルパーの時刻の刻みは 5・10・15・30・60 分の選択で、既定は 15 分。30 分を選ぶと設定が 30 になり保存される（戻す）', async () => {
    const options = await browser.execute(() =>
      Array.from((window as any).app.setting.activeTab.containerEl.querySelector('[data-testid="mw-set-timeStepMinutes"]').options as HTMLOptionElement[]).map((o) => o.textContent),
    )
    expect(options).toEqual(['5 分', '10 分', '15 分', '30 分', '60 分'])
    expect(await fieldValue('mw-set-timeStepMinutes')).toBe('15')
    expect((await settingsNow()).timeStepMinutes).toBe(15)
    await setField('mw-set-timeStepMinutes', '30')
    await browser.waitUntil(async () => (await settingsNow()).timeStepMinutes === 30, { timeout: 3000, interval: 100, timeoutMsg: '設定が変わらない' })
    await browser.waitUntil(async () => (await savedSettings()).timeStepMinutes === 30, { timeout: 3000, interval: 100, timeoutMsg: '保存されない' })
    await setField('mw-set-timeStepMinutes', '15')
    await browser.waitUntil(async () => (await settingsNow()).timeStepMinutes === 15, { timeout: 3000, interval: 100 })
  })

  it('TASK-96: md の変更をビューに出すまでの待ちは 7 つの選択で、既定は 150。1000 を選ぶと設定が 1000 になり保存される（戻す）', async () => {
    const values = await browser.execute(() =>
      Array.from((window as any).app.setting.activeTab.containerEl.querySelector('[data-testid="mw-set-refreshDelay"]').options as HTMLOptionElement[]).map((o) => o.value),
    )
    expect(values).toEqual(['50', '100', '150', '200', '300', '500', '1000'])
    expect(await fieldValue('mw-set-refreshDelay')).toBe('150')
    expect((await settingsNow()).refreshDelayMs).toBe(150)
    await setField('mw-set-refreshDelay', '1000')
    await browser.waitUntil(async () => (await settingsNow()).refreshDelayMs === 1000, { timeout: 3000, interval: 100, timeoutMsg: '設定が変わらない' })
    await browser.waitUntil(async () => (await savedSettings()).refreshDelayMs === 1000, { timeout: 3000, interval: 100, timeoutMsg: '保存されない' })
    await setField('mw-set-refreshDelay', '150')
    await browser.waitUntil(async () => (await settingsNow()).refreshDelayMs === 150, { timeout: 3000, interval: 100 })
  })

  it('状態を回す順：前へで並びが変わり、OFF で回す順から外れる', async () => {
    await browser.execute(() => {
      const row = (window as any).app.setting.activeTab.containerEl.querySelector('[data-testid="mw-state-doing"]') as HTMLElement
      ;(row.querySelector('.clickable-icon') as HTMLElement).click() // いちばん左のボタン＝前へ
      return null
    })
    await browser.waitUntil(async () => (await settingsNow()).parser.stateCycle[0] === 'doing', { timeout: 3000, interval: 100, timeoutMsg: '並びが変わらない' })
    expect((await settingsNow()).parser.stateCycle.slice(0, 2)).toEqual(['doing', 'todo'])
    await clickTestId('mw-set-state-later')
    await browser.waitUntil(async () => !(await settingsNow()).parser.stateCycle.includes('later'), { timeout: 3000, interval: 100 })
  })

  it('TASK-83 AC2: 完了で @DONE を足すスイッチは既定 OFF。押すと文字と設定が変わり、保存される（戻すと OFF に戻る）', async () => {
    expect(await textOf('mw-onoff-addDoneOnCheck')).toBe('OFF')
    expect((await settingsNow()).parser.addDoneOnCheck).toBe(false)
    await clickTestId('mw-set-addDoneOnCheck')
    await browser.waitUntil(async () => (await textOf('mw-onoff-addDoneOnCheck')) === 'ON', { timeout: 3000, interval: 100 })
    await browser.waitUntil(async () => (await settingsNow()).parser.addDoneOnCheck === true, { timeout: 3000, interval: 100, timeoutMsg: '設定が変わらない' })
    await browser.waitUntil(async () => (await savedSettings()).parser.addDoneOnCheck === true, { timeout: 3000, interval: 100, timeoutMsg: '保存されない' })
    await clickTestId('mw-set-addDoneOnCheck')
    await browser.waitUntil(async () => (await settingsNow()).parser.addDoneOnCheck === false, { timeout: 3000, interval: 100 })
  })

  it('タグの見た目：表に行を足して保存すると、エディタのそのタグの行に面とラベルがすぐ付く', async () => {
    await closeSettings()
    const body = '# 設定のタグ試験案件\n## タスク\n- [ ] タグ付きのタスク #設定タグ\n  - 配下の行\n- [ ] ふつうのタスク\n'
    await writeVaultFile(TAG_FILE, body)
    await openFile(TAG_FILE)
    await browser.waitUntil(async () => browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active .cm-line').length > 3), { timeout: 5000, interval: 200 })
    const labelCount = async () => browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active .mw-tag-label[data-tag="設定タグ"]').length)
    expect(await labelCount()).toBe(0)
    await openSettings()
    await setField('mw-tag-add-name', '#設定タグ')
    await clickTestId('mw-tag-add')
    await browser.waitUntil(async () => browser.execute(() => !!(window as any).app.setting.activeTab.containerEl.querySelector('[data-testid="mw-tag-row"][data-tag="設定タグ"]')), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '表に行が出ない',
    })
    await browser.execute(() => {
      const sel = (window as any).app.setting.activeTab.containerEl.querySelector('[data-testid="mw-tag-color-設定タグ"]') as HTMLSelectElement
      sel.value = 'meeting'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
      return null
    })
    await clickTestId('mw-tag-background-設定タグ')
    await browser.waitUntil(async () => (await savedSettings()).tagStyles.some((s: any) => s.tag === '設定タグ' && s.color === 'meeting' && s.background === true), {
      timeout: 3000,
      interval: 100,
      timeoutMsg: '保存されない',
    })
    // 文書を触らずに、エディタの見た目が変わる
    await browser.waitUntil(async () => (await labelCount()) === 1, { timeout: 5000, interval: 200, timeoutMsg: 'エディタにラベルが出ない' })
    const lines = await browser.execute(() => document.querySelectorAll('.workspace-leaf.mod-active .cm-line.mw-tag-scope').length)
    expect(lines).toBeGreaterThanOrEqual(2)
    // 反映のために入れた「同じ文字での置き換え」で、エディタの文字もファイルの文字も変わらない。
    // Obsidian の保存は少し遅れる（2 秒ほど）ので、待ってから、エディタとファイルの両方を見る
    await browser.pause(2500)
    expect(await browser.execute(() => (window as any).app.workspace.activeEditor.editor.getValue())).toBe(body)
    expect(await readText(TAG_FILE)).toBe(body)
  })

  it('表の下に、スニペットのフォルダを開くリンク・使える属性・見本の 1 行（コピーできる）が出る。リンクでフォルダを作って開く', async () => {
    const attrs = await browser.execute(() => Array.from((window as any).app.setting.activeTab.containerEl.querySelectorAll('.mw-css-attr')).map((e: any) => e.textContent))
    expect(attrs).toEqual(['data-md-tags', 'data-md-scope', 'data-md-kind'])
    expect(await textOf('mw-css-link')).toBe('CSS で細かく決める（スニペットのフォルダを開く）')
    expect(await textOf('mw-css-sample')).toBe('[data-md-scope~="MTGメモ"] { /* ここに書く */ }')
    expect(await exists('mw-css-copy')).toBe(true)
    // OS のファイルの画面は開かず、渡されたフォルダだけ記録する
    await browser.execute(() => {
      ;(window as any).app.openWithDefaultApp = async (p: string) => {
        ;(window as any).__opened = p
      }
      return null
    })
    await clickTestId('mw-css-link')
    await browser.waitUntil(async () => browser.execute(() => (window as any).__opened === `${(window as any).app.vault.configDir}/snippets`), { timeout: 3000, interval: 100, timeoutMsg: 'フォルダを開かない' })
    expect(await browser.execute(async () => (window as any).app.vault.adapter.exists(`${(window as any).app.vault.configDir}/snippets`))).toBe(true)
  })

  it('「上級：表示の決まり」はたたんである。開くと LayoutRules の項目が出て、正しくない値は文を出して保存しない。「既定に戻す」で戻る', async () => {
    expect(await browser.execute(() => ((window as any).app.setting.activeTab.containerEl.querySelector('[data-testid="mw-advanced"]') as HTMLDetailsElement).open)).toBe(false)
    await browser.execute(() => {
      ;((window as any).app.setting.activeTab.containerEl.querySelector('[data-testid="mw-advanced"]') as HTMLDetailsElement).open = true
      return null
    })
    expect(await fieldValue('mw-layout-cal.shortEventPx')).toBe('22')
    expect(await fieldValue('mw-layout-text.widthSteps')).toBe('96, 48, 24')
    await setField('mw-layout-cal.shortEventPx', 'abc')
    expect(await textOf('mw-err-layout-cal.shortEventPx')).toBe('cal.shortEventPx の値が正しくありません: abc')
    expect((await settingsNow()).layoutRules).toEqual({})
    await setField('mw-layout-cal.shortEventPx', '30')
    await browser.waitUntil(async () => (await savedSettings()).layoutRules?.cal?.shortEventPx === 30, { timeout: 3000, interval: 100, timeoutMsg: '保存されない' })
    expect(await textOf('mw-err-layout-cal.shortEventPx')).toBe('')
    await clickTestId('mw-layout-reset')
    await browser.waitUntil(async () => JSON.stringify((await settingsNow()).layoutRules) === '{}', { timeout: 3000, interval: 100 })
    expect(await fieldValue('mw-layout-cal.shortEventPx')).toBe('22')
  })

  it('外部予定の取り込み方を URL にすると「URL からの取り込みは未実装です。手動に戻してください」が出る。手動に戻すと消える', async () => {
    expect(await textOf('mw-err-icsMode')).toBe('')
    const pick = async (v: string) =>
      browser.execute((x: string) => {
        const sel = (window as any).app.setting.activeTab.containerEl.querySelector('[data-testid="mw-set-icsMode"]') as HTMLSelectElement
        sel.value = x
        sel.dispatchEvent(new Event('change', { bubbles: true }))
        return null
      }, v)
    await pick('url')
    expect(await textOf('mw-err-icsMode')).toBe('URL からの取り込みは未実装です。手動に戻してください')
    expect((await settingsNow()).ics.mode).toBe('url')
    await pick('manual')
    expect(await textOf('mw-err-icsMode')).toBe('')
  })

  it('通知：OS の通知の許可の状態が出る。「保存したビュー」の「消す」で自分のビューだけが消える', async () => {
    expect(['許可されています', '許可されていません']).toContain(await textOf('mw-os-permission'))
    await browser.execute(async () => {
      const p = (window as any).app.plugins.plugins['mywork']
      p.settings.dashboard.views = [{ name: '試験ビュー', conditions: { states: ['todo'] }, builtin: false }]
      p.settings.dashboard.currentView = '試験ビュー'
      await p.saveAll()
      return null
    })
    await closeSettings()
    await openSettings()
    const names = async () =>
      browser.execute(() => Array.from((window as any).app.setting.activeTab.containerEl.querySelectorAll('[data-testid="mw-saved-view"]')).map((e: any) => e.getAttribute('data-name')))
    expect(await names()).toEqual(['試験ビュー'])
    await clickTestId('mw-saved-view-remove')
    await browser.waitUntil(async () => (await names()).length === 0, { timeout: 3000, interval: 100, timeoutMsg: '消えない' })
    const s = await settingsNow()
    expect(s.dashboard.views.some((v: any) => v.name === '試験ビュー')).toBe(false)
    expect(s.dashboard.views.some((v: any) => v.builtin && v.name === '期限が近い')).toBe(true)
    expect(s.dashboard.currentView).toBe('')
  })
})
