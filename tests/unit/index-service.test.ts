import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { TFile } from 'obsidian'
import { IndexService } from '../../src/obsidian/index-service'
import { createEmbeddedEditor } from '../../src/obsidian/embedded-editor'
import { mergeSettings, type MyworkSettings } from '../../src/settings/settings'

type Ref = { owner: 'vault' | 'workspace'; name: string; cb: (...args: unknown[]) => void }

const tfile = (path: string, extension = 'md'): TFile => Object.assign(new TFile(), { path, extension })

/**
 * Obsidian の代わり（索引が使う分だけ）。disk は Vault の中の文字（cachedRead が返す）。
 * emit は、その名前で登録された見張りだけを呼ぶ（offref で外したものは呼ばない）。
 */
function fakeApp(disk: Record<string, string>) {
  let refs: Ref[] = []
  const on = (owner: Ref['owner']) => (name: string, cb: Ref['cb']) => {
    const ref: Ref = { owner, name, cb }
    refs.push(ref)
    return ref
  }
  const offref = (ref: Ref) => {
    refs = refs.filter((r) => r !== ref)
  }
  const cachedRead = vi.fn(async (f: TFile) => disk[f.path] ?? '')
  const vault = {
    on: vi.fn(on('vault')),
    offref: vi.fn(offref),
    getMarkdownFiles: () => [] as TFile[],
    cachedRead,
    getAbstractFileByPath: (p: string) => (p in disk ? tfile(p) : null),
  }
  const workspace = { on: vi.fn(on('workspace')), offref: vi.fn(offref) }
  const emit = (owner: Ref['owner'], name: string, ...args: unknown[]) => {
    for (const r of [...refs]) if (r.owner === owner && r.name === name) r.cb(...args)
  }
  return { app: { vault, workspace } as never, vault, workspace, cachedRead, emit }
}

/** エディタの Editor の代わり（editor-change で getValue だけ使う） */
const editorWith = (text: string) => ({ getValue: () => text }) as never

describe('IndexService（Vault の変化とエディタの変更を、設定の待ちのあとで索引へ入れる）', () => {
  let s: MyworkSettings
  beforeEach(() => {
    vi.useFakeTimers()
    s = mergeSettings(undefined).settings
  })
  afterEach(() => vi.useRealTimers())

  it('TASK-97 AC1: editor-change のあと、refreshDelayMs（既定 150）の 149ms では知らせず、150ms で 1 回だけ知らせ、索引にエディタの文字が入る', async () => {
    const fake = fakeApp({})
    const index = new IndexService(fake.app, () => s)
    index.watch()
    const cb = vi.fn()
    index.onChange(cb)
    fake.emit('workspace', 'editor-change', editorWith('# A\n- [ ] t\n'), { file: tfile('a.md') })
    await vi.advanceTimersByTimeAsync(149)
    expect(cb).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(cb).toHaveBeenCalledTimes(1)
    expect(cb).toHaveBeenCalledWith(['a.md'])
    expect(index.index.doc('a.md')?.text).toBe('# A\n- [ ] t\n')
  })

  it('TASK-97 AC2: エディタの文字を入れたあと、同じ文字の modify が来ても知らせない（二重にしない）。違う文字なら 2 回目を知らせ、文書がその文字になる', async () => {
    const disk: Record<string, string> = { 'a.md': '# A\n' }
    const fake = fakeApp(disk)
    const index = new IndexService(fake.app, () => s)
    index.watch()
    const cb = vi.fn()
    index.onChange(cb)
    fake.emit('workspace', 'editor-change', editorWith('# A\n'), { file: tfile('a.md') })
    await vi.advanceTimersByTimeAsync(150)
    expect(cb).toHaveBeenCalledTimes(1)
    fake.emit('vault', 'modify', tfile('a.md'))
    await vi.advanceTimersByTimeAsync(150)
    expect(cb).toHaveBeenCalledTimes(1)
    disk['a.md'] = '# B\n'
    fake.emit('vault', 'modify', tfile('a.md'))
    await vi.advanceTimersByTimeAsync(150)
    expect(cb).toHaveBeenCalledTimes(2)
    expect(cb).toHaveBeenLastCalledWith(['a.md'])
    expect(index.index.doc('a.md')?.text).toBe('# B\n')
  })

  it('TASK-97 AC3a: 同じ待ちの中で「エディタの文字 → modify」の順に来たら、cachedRead は呼ばれず、文書はエディタの文字', async () => {
    const fake = fakeApp({ 'a.md': '保存された文字\n' })
    const index = new IndexService(fake.app, () => s)
    index.watch()
    fake.emit('workspace', 'editor-change', editorWith('エディタの文字\n'), { file: tfile('a.md') })
    fake.emit('vault', 'modify', tfile('a.md'))
    await vi.advanceTimersByTimeAsync(150)
    expect(fake.cachedRead).not.toHaveBeenCalled()
    expect(index.index.doc('a.md')?.text).toBe('エディタの文字\n')
  })

  it('TASK-144: 差し込みの中の埋め込みエディタの editor-change は、ファイルの全文でなく範囲の文字だけなので、索引に入れない', async () => {
    const fake = fakeApp({ 'a.md': '# A\n## B\n- [ ] 中\n' })
    const index = new IndexService(fake.app, () => s)
    index.watch()
    const cb = vi.fn()
    index.onChange(cb)
    // 埋め込みエディタを 1 つ作る（editMode.editor が見分けの印になる）
    const editor = { cm: { dispatch: vi.fn(), destroy: vi.fn(), dom: document.createElement('div') }, getValue: () => '- [ ] 中\n' }
    const editMode = { set: vi.fn(), editor }
    const embed = { editable: false, requestSave: () => {}, save: async () => {}, loadFile: async () => {}, showEditor() { (this as never as { editMode: unknown }).editMode = editMode } }
    const host = { embedRegistry: { embedByExtension: { md: () => embed } }, vault: { getAbstractFileByPath: () => tfile('a.md') } }
    expect(createEmbeddedEditor(host as never, document.createElement('div'), { path: 'a.md', text: '- [ ] 中\n', sourceMode: false })).not.toBeNull()
    fake.emit('workspace', 'editor-change', editor, { file: tfile('a.md') })
    await vi.advanceTimersByTimeAsync(200)
    expect(cb).not.toHaveBeenCalled()
    expect(index.index.doc('a.md')?.text ?? '').not.toBe('- [ ] 中\n')
  })

  it('TASK-97 AC3b: 同じ待ちの中で「エディタの文字 → delete」の順に来たら、delete が勝って文書は null', async () => {
    const fake = fakeApp({ 'a.md': '# A\n' })
    const index = new IndexService(fake.app, () => s)
    index.watch()
    fake.emit('workspace', 'editor-change', editorWith('# A 変更\n'), { file: tfile('a.md') })
    fake.emit('vault', 'delete', tfile('a.md'))
    await vi.advanceTimersByTimeAsync(150)
    expect(index.index.doc('a.md')).toBeNull()
  })

  it('TASK-97 AC4: info.file が null・md でないファイルの editor-change では、知らせも索引の変更も起きない', async () => {
    const fake = fakeApp({})
    const index = new IndexService(fake.app, () => s)
    index.watch()
    const cb = vi.fn()
    index.onChange(cb)
    fake.emit('workspace', 'editor-change', editorWith('# 無いファイル\n'), { file: null })
    fake.emit('workspace', 'editor-change', editorWith('テキスト\n'), { file: tfile('memo.txt', 'txt') })
    await vi.advanceTimersByTimeAsync(1000)
    expect(cb).not.toHaveBeenCalled()
    expect(index.index.doc('memo.txt')).toBeNull()
  })

  it('TASK-97 AC5: refreshDelayMs を 1000 にすると、999ms では知らせず、1000ms で知らせる（待ちを設定から毎回読む）', async () => {
    s.refreshDelayMs = 1000
    const fake = fakeApp({})
    const index = new IndexService(fake.app, () => s)
    index.watch()
    const cb = vi.fn()
    index.onChange(cb)
    fake.emit('workspace', 'editor-change', editorWith('# A\n'), { file: tfile('a.md') })
    await vi.advanceTimersByTimeAsync(999)
    expect(cb).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('TASK-97 AC6: unwatch で workspace.offref が 1 回・vault.offref が 4 回呼ばれ、そのあとの editor-change では何も起きない', async () => {
    const fake = fakeApp({})
    const index = new IndexService(fake.app, () => s)
    index.watch()
    const cb = vi.fn()
    index.onChange(cb)
    index.unwatch()
    expect(fake.workspace.offref).toHaveBeenCalledTimes(1)
    expect(fake.vault.offref).toHaveBeenCalledTimes(4)
    fake.emit('workspace', 'editor-change', editorWith('# A\n'), { file: tfile('a.md') })
    await vi.advanceTimersByTimeAsync(1000)
    expect(cb).not.toHaveBeenCalled()
    expect(index.index.doc('a.md')).toBeNull()
  })
})
