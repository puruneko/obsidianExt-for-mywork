import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mergeSettings } from '../../src/settings/settings'

// TASK-83 AC3：カレンダー・ダッシュボード・かんばんのチェックが setState に渡す第 5 引数（{ addDone }）を確かめる。
// setState は呼び出しだけを記録し、ファイルへの書き込み（applyToFile）と場所の特定（locateTask）は代わりを置く。

const { setStateSpy, locateSpy, applySpy } = vi.hoisted(() => ({
  setStateSpy: vi.fn((..._args: unknown[]) => []),
  locateSpy: vi.fn(),
  applySpy: vi.fn(async () => undefined),
}))

// ビューが読む Obsidian の値のうち、ここで使わないもの（モーダルの基底など）は、何もしない class に代える。
// 読み込みの時点で継承されるため、名前が足りないと import が失敗する
vi.mock('obsidian', async (importOriginal) => {
  const base = await importOriginal<Record<string, unknown>>()
  class StubClass {
    constructor(..._args: unknown[]) {}
  }
  // 読み込みで継承される名前（モーダル・ビューの基底など）を、何もしない class にそろえる
  const names = ['FuzzySuggestModal', 'ItemView', 'KeymapEventHandler', 'MarkdownRenderChild', 'MarkdownRenderer', 'Menu', 'MenuItem', 'Modal', 'PluginSettingTab', 'Scope', 'Setting', 'SuggestModal', 'TFolder', 'ToggleComponent']
  const out: Record<string, unknown> = { ...base }
  for (const n of names) if (!(n in out)) out[n] = StubClass
  return out
})
vi.mock('mywork-md-parser', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  setState: setStateSpy,
}))
vi.mock('../../src/obsidian/apply', () => ({ applyToFile: applySpy, readCurrentText: vi.fn() }))
vi.mock('../../src/obsidian/task-locate', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  locateTask: locateSpy,
}))

import { MyworkKanbanView } from '../../src/obsidian/views/KanbanView'
import { MyworkCalendarView } from '../../src/obsidian/views/CalendarView'
import { MyworkDashboardView } from '../../src/obsidian/views/DashboardView'

/** プラグインの代わり（ビューがチェックで使う分だけ） */
function fakePlugin(addDoneOnCheck: boolean) {
  const settings = mergeSettings(undefined).settings
  settings.parser.addDoneOnCheck = addDoneOnCheck
  return {
    settings,
    host: { getClock: () => ({ today: '2026-11-27', now: '2026-11-27T09:00' }) },
    index: { index: {} },
    memory: { get: () => undefined, set: () => undefined },
  }
}

/** locateTask が返す、todo の 1 件 */
const FOUND = { path: 'a.md', doc: { tag: 'doc' }, item: { id: 3, state: 'todo' } }

/** setState の最後の呼び出しの第 5 引数（opts） */
function lastOpts(): unknown {
  const call = setStateSpy.mock.calls.at(-1)
  expect(call).toBeDefined()
  return call?.[4]
}

type Private = Record<string, (id: string, state?: string) => Promise<void>>

beforeEach(() => {
  setStateSpy.mockClear()
  applySpy.mockClear()
  locateSpy.mockReset()
  locateSpy.mockResolvedValue(FOUND)
})

describe('TASK-83 AC3: チェックの setState に、設定の addDoneOnCheck を渡す', () => {
  it('AC3: かんばんのカードを完了へ動かすとき、設定 OFF なら addDone は false', async () => {
    const view = new MyworkKanbanView({} as never, fakePlugin(false) as never) as unknown as Private
    await view.moveState('a.md#3', 'done')
    expect(setStateSpy).toHaveBeenCalledTimes(1)
    expect(lastOpts()).toEqual({ addDone: false })
  })

  it('AC3: かんばんのカードを完了へ動かすとき、設定 ON なら addDone は true', async () => {
    const view = new MyworkKanbanView({} as never, fakePlugin(true) as never) as unknown as Private
    await view.moveState('a.md#3', 'done')
    expect(lastOpts()).toEqual({ addDone: true })
  })

  it('AC3: カレンダーのチェックで完了にするとき、設定 OFF なら addDone は false、ON なら true', async () => {
    const off = new MyworkCalendarView({} as never, fakePlugin(false) as never) as unknown as Private
    await off.toggleDone('a.md#3')
    expect(lastOpts()).toEqual({ addDone: false })

    const on = new MyworkCalendarView({} as never, fakePlugin(true) as never) as unknown as Private
    await on.toggleDone('a.md#3')
    expect(lastOpts()).toEqual({ addDone: true })
    expect(applySpy).toHaveBeenCalledTimes(2)
  })

  it('AC3: ダッシュボードのチェックで完了にするとき、設定 OFF なら addDone は false、ON なら true', async () => {
    const off = new MyworkDashboardView({} as never, fakePlugin(false) as never) as unknown as Private
    await off.toggleTask('a.md#3')
    expect(lastOpts()).toEqual({ addDone: false })

    const on = new MyworkDashboardView({} as never, fakePlugin(true) as never) as unknown as Private
    await on.toggleTask('a.md#3')
    expect(lastOpts()).toEqual({ addDone: true })
  })
})
