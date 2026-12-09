import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { DEFAULT_EDITOR_SETTINGS } from 'mywork-md-editor'
import { ObsidianEditorHost, clockFromDate } from '../../src/obsidian/editor-host'
import { embeddedEditorMark } from '../../src/obsidian/embedded-editor'
import { mergeSettings } from '../../src/settings/settings'
import { MarkdownView, editorInfoField, editorLivePreviewField } from 'obsidian'

/** プラグインの代わり（EditorHost が使う分だけ） */
function fakePlugin() {
  const settings = mergeSettings(undefined).settings
  return { settings, index: { index: { tag: 'vault-index' } }, memory: { get: vi.fn(), set: vi.fn() } }
}
const makeHost = () => new ObsidianEditorHost(fakePlugin() as never)

describe('ObsidianEditorHost（時計は 2026-11-10 10:40 に固定）', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // 地方時の 2026-11-10 10:40（月は 0 始まり）
    vi.setSystemTime(new Date(2026, 10, 10, 10, 40, 5))
  })
  afterEach(() => vi.useRealTimers())

  it('getClock() は today と、日付つきの now を返す', () => {
    expect(makeHost().getClock()).toEqual({ today: '2026-11-10', now: '2026-11-10T10:40' })
  })

  it('getSettings().dateHintEnabled は markdownEditor の既定と同じ（TASK-75。使われない）', () => {
    expect(makeHost().getSettings().dateHintEnabled).toBe(DEFAULT_EDITOR_SETTINGS.dateHintEnabled)
  })

  it('getSettings().dateHintPatterns は markdownEditor の既定と同じ', () => {
    expect(makeHost().getSettings().dateHintPatterns).toEqual(DEFAULT_EDITOR_SETTINGS.dateHintPatterns)
  })
})

describe('viewportBottom（TASK-160）', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('ステータスバー（.status-bar）があれば、その上端', () => {
    const bar = document.createElement('div')
    bar.className = 'status-bar'
    document.body.appendChild(bar)
    vi.spyOn(bar, 'getBoundingClientRect').mockReturnValue({ top: 744 } as DOMRect)
    expect(makeHost().viewportBottom()).toBe(744)
  })

  it('ステータスバーが無いときは、窓の高さ（innerHeight）', () => {
    expect(document.querySelector('.status-bar')).toBeNull()
    expect(makeHost().viewportBottom()).toBe(window.innerHeight)
  })
})

describe('clockFromDate', () => {
  it('1 桁の月・日・時・分を 0 で埋める', () => {
    expect(clockFromDate(new Date(2026, 0, 5, 7, 3))).toEqual({ today: '2026-01-05', now: '2026-01-05T07:03' })
  })
})

describe('readSourceMode：外のエディタ（MarkdownView）だけがモードを持つ（M26）', () => {
  /** エディタの state の代わり。持ち主（editorInfoField）と、ライブプレビューの値（editorLivePreviewField）だけを持つ */
  const stateOf = (owner: unknown, livePreview: unknown) => ({
    field: (f: unknown) => (f === editorInfoField ? owner : f === editorLivePreviewField ? livePreview : undefined),
  })

  it('AC3: 持ち主が MarkdownView でない state（差し込みの中の小さなエディタ）は false', () => {
    expect(makeHost().readSourceMode(stateOf(undefined, true) as never)).toBe(false)
    expect(makeHost().readSourceMode(stateOf(undefined, false) as never)).toBe(false)
  })

  it('AC3: MarkdownView のライブプレビューは false（ソースモードではない）', () => {
    expect(makeHost().readSourceMode(stateOf(Object.create(MarkdownView.prototype), true) as never)).toBe(false)
  })

  it('AC3: MarkdownView のソースモードは true', () => {
    expect(makeHost().readSourceMode(stateOf(Object.create(MarkdownView.prototype), false) as never)).toBe(true)
  })

  // TASK-143：埋め込みエディタの編集欄（印の facet つき）は、持ち主が MarkdownView でなくても、ライブプレビューの値で答える
  const embeddedStateOf = (livePreview: unknown) => ({ ...stateOf({}, livePreview), facet: (f: unknown) => f === embeddedEditorMark })
  it('TASK-143 AC2: 埋め込みの編集欄は、ライブプレビュー false で true・true で false', () => {
    expect(makeHost().readSourceMode(embeddedStateOf(false) as never)).toBe(true)
    expect(makeHost().readSourceMode(embeddedStateOf(true) as never)).toBe(false)
  })
  it('TASK-143 AC2: 印のない持ち主なしの state は、ライブプレビュー false でも false のまま（外のエディタの答えは変わらない）', () => {
    expect(makeHost().readSourceMode({ ...stateOf(undefined, false), facet: () => false } as never)).toBe(false)
  })
  it('TASK-143 AC2: 値のない state は false', () => {
    expect(makeHost().readSourceMode({ field: () => undefined, facet: (f: unknown) => f === embeddedEditorMark } as never)).toBe(false)
  })
})

describe('ObsidianEditorHost のほかの項目', () => {
  it('getSettings() は MyworkSettings から EditorSettings を作る', () => {
    const plugin = fakePlugin()
    plugin.settings.quickDays = ['today']
    plugin.settings.askGoalOnStart = false
    const s = new ObsidianEditorHost(plugin as never).getSettings()
    expect(s.parser).toBe(plugin.settings.parser)
    expect(s.quickDays).toEqual(['today'])
    expect(s.askGoalOnStart).toBe(false)
    expect(s.tagStyles).toBe(plugin.settings.tagStyles)
  })

  it('TASK-84 AC2: getSettings().timeStepMinutes は設定の値（既定 15・30 なら 30）。壊れた値（7）は 15 に正規化する', () => {
    const plugin = fakePlugin()
    expect(new ObsidianEditorHost(plugin as never).getSettings().timeStepMinutes).toBe(15)
    plugin.settings.timeStepMinutes = 30
    expect(new ObsidianEditorHost(plugin as never).getSettings().timeStepMinutes).toBe(30)
    plugin.settings.timeStepMinutes = 7
    expect(new ObsidianEditorHost(plugin as never).getSettings().timeStepMinutes).toBe(15)
  })

  it('getPath(state) は、そのエディタの state の file のパスを返し、無ければ空', () => {
    const host = makeHost()
    const withFile = { field: (f: unknown) => (f === editorInfoField ? { file: { path: '案件/社内システム.md' } } : undefined) }
    const noFile = { field: () => undefined }
    expect(host.getPath(withFile as never)).toBe('案件/社内システム.md')
    expect(host.getPath(noFile as never)).toBe('')
    expect(host.getPath()).toBe('')
  })

  it('getIndex() は IndexService の index、remember はプラグインの memory', () => {
    const plugin = fakePlugin()
    const host = new ObsidianEditorHost(plugin as never)
    expect(host.getIndex()).toBe(plugin.index.index)
    expect(host.remember).toBe(plugin.memory)
  })
})
