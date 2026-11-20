import { FuzzySuggestModal, Notice, TFile, type App } from 'obsidian'
import type { EditorView } from '@codemirror/view'
import { classifyFile } from 'mywork-md-parser'
import { docField, insertTemplateText, nextEmptyField } from 'mywork-md-editor'
import {
  appendBlock,
  demoteHeadings,
  newShelfPath,
  projectTemplate,
  pushRecentShelf,
  shelfChoices,
  templateEntries,
  validateProjectName,
  type TemplateEntry,
} from '../features/templates'
import { FOLDER_KEYS } from '../features/folders'
import { rememberedFolder, rememberFolder } from './modals/folder-field'
import { NewProjectModal, type ShelfPick } from './modals/new-project'
import { askChoice } from './modals/choice'
import { applyToFile, readCurrentText } from './apply'
import { openAtLine } from './navigate'
import type MyworkPlugin from '../main'

/** 設定のテンプレートのファイルの中身（案件のテンプレート）。設定がない・ファイルがなければ undefined（既定の形になる） */
async function readProjectTemplateFile(plugin: MyworkPlugin): Promise<string | undefined> {
  const path = plugin.settings.projectTemplateFile.trim()
  if (path === '') return undefined
  const file = plugin.app.vault.getAbstractFileByPath(path)
  return file instanceof TFile ? plugin.app.vault.read(file) : undefined
}

/** 案件ファイルのパスの上のフォルダを、なければ作る（`案件/部署/イベント.md` なら `案件`・`案件/部署`） */
export async function ensureFolders(app: App, path: string): Promise<void> {
  const parts = path.split('/').slice(0, -1)
  let acc = ''
  for (const p of parts) {
    acc = acc === '' ? p : `${acc}/${p}`
    if (!app.vault.getAbstractFileByPath(acc)) await app.vault.createFolder(acc)
  }
}

/** 開いた案件ファイルのエディタで、案件の見出しの行から最初の空欄へカーソルを移す（エディタの準備ができるまで少し待つ） */
async function focusFirstEmptyField(plugin: MyworkPlugin, path: string, line: number): Promise<void> {
  const view = await openAtLine(plugin.app, path, line)
  const cm = (view?.editor as unknown as { cm?: EditorView } | undefined)?.cm
  if (!cm) return
  for (let i = 0; i < 40; i++) {
    if (cm.state.field(docField, false)) {
      const head = cm.state.doc.line(Math.min(line + 1, cm.state.doc.lines))
      cm.dispatch({ selection: { anchor: head.from } })
      if (nextEmptyField(cm)) return
    }
    await new Promise((r) => setTimeout(r, 50))
  }
}

/**
 * 「新しい案件を作成」：名前と入れる案件ファイルを聞き、案件ファイルの最後に案件を足して、そのファイルを開いて最初の空欄へカーソルを置く。
 * 同じ名前の案件が Vault にあれば作らない。「新しい案件ファイル…」なら、案件ファイルを作る。
 */
export function runNewProject(plugin: MyworkPlugin): void {
  const { app, settings } = plugin
  const active = app.workspace.getActiveFile()
  const current = active && classifyFile(active.path, settings.parser) === 'shelf' ? active.path : null
  const recent = settings.recentShelves.filter((p) => app.vault.getAbstractFileByPath(p) instanceof TFile)
  // 案件が 1 つ以上ある md の全部（重なりなし）。最近使ったものが先、残りはパスの順
  const all = [...new Set(plugin.index.index.projects().map((p) => p.path))]
  const choices = shelfChoices(current, recent, all)
  const initialFolder = rememberedFolder(plugin, FOLDER_KEYS.project) ?? ''
  new NewProjectModal(app, { title: '新しい案件を作成', okLabel: '作る', choices, initialFolder }, (name, shelf) =>
    createProject(plugin, name, shelf),
  ).open()
}

/** 画面の入力から案件を作る。使えない・足りないときはエラーの文（画面に出す）、できたら null */
async function createProject(plugin: MyworkPlugin, rawName: string, shelf: ShelfPick | null): Promise<string | null> {
  const { app, settings } = plugin
  const valid = validateProjectName(rawName)
  if (!valid.ok) return valid.message
  if (!shelf) return '入れる案件ファイルを選んでください'
  if (plugin.index.index.projectsByName(valid.name).length > 0) return '同じ名前の案件があります'

  const text = projectTemplate(valid.name, await readProjectTemplateFile(plugin))
  let path: string
  let line = 0
  if (shelf.type === 'new') {
    const made = newShelfPath(shelf.name, shelf.folder)
    if (!made.ok) return made.message
    if (app.vault.getAbstractFileByPath(made.path)) return '同じ名前のファイルがあります'
    path = made.path
    rememberFolder(plugin, FOLDER_KEYS.project, shelf.folder)
    await ensureFolders(app, path)
    await app.vault.create(path, text)
  } else {
    path = shelf.path
    const now = await readCurrentText(app, path)
    if (now === null) return `ファイルが見つかりません: ${path}`
    const add = appendBlock(now, text)
    line = add.blockLine
    if (!(await applyToFile(app, path, [{ from: now.length, to: now.length, insert: add.insert }]))) return `${path} を書き換えられませんでした`
  }
  settings.recentShelves = pushRecentShelf(settings.recentShelves, path)
  await plugin.saveAll()
  await focusFirstEmptyField(plugin, path, line)
  return null
}

/** そのカーソルの行が、見出し 1（案件）の中か */
function insideProject(cm: EditorView): boolean {
  const doc = cm.state.field(docField, false)
  if (!doc) return false
  const line = cm.state.doc.lineAt(cm.state.selection.main.head).number - 1
  return doc.headings.some((h) => h.level === 1 && h.line <= line)
}

/**
 * テンプレートを、カーソルの行に入れる（markdownEditor の insertTemplateText。入れたあと最初の空欄へ）。
 * 「案件」は、名前を聞いて {{案件名}} を置き換える。見出し 1 の中に入れるときは、見出しの段を 1 つ下げるか聞く。
 */
export async function insertTemplate(plugin: MyworkPlugin, cm: EditorView, entry: TemplateEntry): Promise<void> {
  if (entry.name !== '案件') {
    insertTemplateText(cm, entry.text)
    return
  }
  const name = await new Promise<string | null>((resolve) => {
    let chosen: string | null = null
    new NewProjectModal(
      plugin.app,
      { title: '案件のテンプレートを入れる', okLabel: '入れる', choices: null, onClosed: () => resolve(chosen) },
      (raw) => {
        const v = validateProjectName(raw)
        if (!v.ok) return v.message
        chosen = v.name
        return null
      },
    ).open()
  })
  if (name === null) return
  let text = projectTemplate(name, entry.text)
  if (insideProject(cm)) {
    const pick = await askChoice(plugin.app, 'いまの案件の中に入れます。見出しの段を 1 つ下げますか？', ['下げる', 'そのまま'])
    if (pick === null) return
    if (pick === 0) text = demoteHeadings(text)
  }
  insertTemplateText(cm, text)
}

/** 「テンプレート：<名前>を入れる」を選ぶ一覧（コマンド「テンプレート：<名前>を入れる」の本体） */
class TemplatePicker extends FuzzySuggestModal<TemplateEntry> {
  constructor(
    app: App,
    private readonly items: TemplateEntry[],
    private readonly onPick: (e: TemplateEntry) => void,
  ) {
    super(app)
    this.setPlaceholder('入れるテンプレートを選ぶ')
  }
  getItems(): TemplateEntry[] {
    return this.items
  }
  getItemText(e: TemplateEntry): string {
    return e.name
  }
  onChooseItem(e: TemplateEntry): void {
    this.onPick(e)
  }
}

/** コマンド「テンプレート：<名前>を入れる」：一覧から選んで入れる */
export function pickTemplate(plugin: MyworkPlugin, cm: EditorView): void {
  new TemplatePicker(plugin.app, plugin.templates.entries, (e) => void insertTemplate(plugin, cm, e)).open()
}

/**
 * テンプレートの一覧（プリセット 5 つ＋設定のテンプレートのフォルダの md）を持ち、
 * 一覧に合わせて「テンプレート：<名前>を入れる」のコマンドを足し直す（プリセットとコマンドは 1 対 1）。
 * フォルダは、プラグインを読んだときと、そのフォルダのファイルが変わったときに読み直す。
 */
export class Templates {
  entries: TemplateEntry[] = templateEntries([])
  /** いまコマンドとして登録している名前 */
  private registered: string[] = []
  private timer: ReturnType<typeof setTimeout> | null = null

  constructor(private readonly plugin: MyworkPlugin) {}

  /** フォルダの見張りを始める。最初の読み込みは、Obsidian の準備ができてから */
  watch(): void {
    const { app } = this.plugin
    const touch = (path: string, old?: string) => {
      if (this.inFolder(path) || (old !== undefined && this.inFolder(old))) this.schedule()
    }
    this.plugin.registerEvent(app.vault.on('create', (f) => touch(f.path)))
    this.plugin.registerEvent(app.vault.on('modify', (f) => touch(f.path)))
    this.plugin.registerEvent(app.vault.on('delete', (f) => touch(f.path)))
    this.plugin.registerEvent(app.vault.on('rename', (f, old) => touch(f.path, old)))
    app.workspace.onLayoutReady(() => void this.reload())
    this.plugin.register(() => {
      if (this.timer) clearTimeout(this.timer)
    })
  }

  private folder(): string {
    return this.plugin.settings.templateFolder.trim().replace(/\/+$/, '')
  }

  private inFolder(path: string): boolean {
    const folder = this.folder()
    return folder !== '' && path.startsWith(`${folder}/`) && path.endsWith('.md')
  }

  /** 続けて変わったときに 1 回にまとめる */
  private schedule(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.reload(), 200)
  }

  /** テンプレートのフォルダを読み直し、一覧とコマンドを作り直す（設定のフォルダが変わったときも呼ぶ） */
  async reload(): Promise<void> {
    const { app } = this.plugin
    const files = app.vault.getMarkdownFiles().filter((f) => this.inFolder(f.path))
    const loaded = await Promise.all(files.map(async (f) => ({ name: f.basename, text: await app.vault.read(f) })))
    this.entries = templateEntries(loaded)
    this.syncCommands()
  }

  /** 一覧にある名前のコマンドを足し、なくなった名前のコマンドを外す */
  private syncCommands(): void {
    const names = this.entries.map((e) => e.name)
    const commands = (this.plugin.app as unknown as { commands?: { removeCommand?: (id: string) => void } }).commands
    for (const name of this.registered) {
      if (!names.includes(name)) commands?.removeCommand?.(`${this.plugin.manifest.id}:${commandId(name)}`)
    }
    for (const name of names) {
      if (this.registered.includes(name)) continue
      this.plugin.addCommand({
        id: commandId(name),
        name: `テンプレート：${name}を入れる`,
        editorCheckCallback: (checking, editor) => {
          const cm = (editor as unknown as { cm?: EditorView }).cm
          if (!cm) return false
          if (!checking) {
            const entry = this.entries.find((e) => e.name === name)
            if (entry) void insertTemplate(this.plugin, cm, entry)
            else new Notice('テンプレートが見つかりません')
          }
          return true
        },
      })
    }
    this.registered = names
  }
}

/** プリセット・テンプレートのコマンドの id（Obsidian が前に `<プラグインの id>:` を付ける） */
export const commandId = (name: string): string => `insert-template:${name}`
