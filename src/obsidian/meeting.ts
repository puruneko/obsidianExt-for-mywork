import { MarkdownView, Notice, TFile } from 'obsidian'
import { formatTime, itemAtLine, listProjects, projectOfLine, setProperty, type TimeValue } from 'mywork-md-parser'
import { defaultMeetingSchedule, meetingFileName, meetingNoteText, newEventId, projectLinkOf } from '../features/meeting'
import { FOLDER_KEYS } from '../features/folders'
import { applyToFile } from './apply'
import { folderForCreate } from './modals/folder-field'
import { PromptModal } from './modals/prompt'
import { openAtLine } from './navigate'
import { locateLine } from './task-locate'
import { ensureFolders } from './templates'
import type MyworkPlugin from '../main'

/**
 * 会議メモのファイルを作る（覚えたフォルダ folder.meeting に。同じ名前があれば ` (2)` を付けたパス）。作ったパスを返す。
 * 初めて作るとき（覚えていない・フォルダがもうない）は、フォルダの候補の小窓を先に出す。選ばずに閉じたら何も作らず null。
 */
async function createNote(plugin: MyworkPlugin, date: string, title: string, text: string): Promise<string | null> {
  const { app } = plugin
  const folder = await folderForCreate(plugin, FOLDER_KEYS.meeting)
  if (folder === null) return null
  const path = meetingFileName(date, title, (p) => app.vault.getAbstractFileByPath(p) !== null, folder)
  await ensureFolders(app, path)
  await app.vault.create(path, text)
  return path
}

/** 会議メモを開き、カーソルを `- 聞く：` の行の終わりに置く */
async function openNote(plugin: MyworkPlugin, path: string, text: string): Promise<void> {
  const ask = text.split('\n').findIndex((l) => l.startsWith('- 聞く：'))
  const view = await openAtLine(plugin.app, path, Math.max(0, ask))
  if (view instanceof MarkdownView && ask >= 0) {
    const pos = { line: ask, ch: view.editor.getLine(ask).length }
    view.editor.setCursor(pos)
    view.editor.scrollIntoView({ from: pos, to: pos }, true)
  }
}

/**
 * 会議を始める（Alt+M）：件名を聞き、いまの日時で会議フォルダに会議メモを作って開く。
 * `@実施日時` は、いまを 15 分刻みで切り下げた時刻から 1 時間。`@関係者` は空。もとの会議がないので `@EVENT` は書かない。
 */
export function startMeeting(plugin: MyworkPlugin): void {
  new PromptModal(
    plugin.app,
    { title: '会議を始める', label: '件名', placeholder: '空なら「会議」', okLabel: '作る', testId: 'mw-meeting' },
    async (raw) => {
      const title = raw.trim() === '' ? '会議' : raw.trim()
      const now = plugin.host.getClock().now
      const schedule = defaultMeetingSchedule(now)
      const text = meetingNoteText({ title, schedule, people: [], event: null, projectLink: null })
      const notePath = await createNote(plugin, schedule.slice(0, 10), title, text)
      if (notePath !== null) await openNote(plugin, notePath, text)
    },
  ).open()
}

/**
 * md の会議の行（`##会議` のタスク）から会議メモを作る。
 * 件名は行の題、日時・参加者は行の `@実施日時`・`@関係者`（なければ Alt+M と同じ時刻・空）、
 * 案件のリンクは、その行のある案件。行に `@EVENT` があればその値を使い、なければ新しい ID を、会議の行とメモの両方に書く。
 * メモを作ってから、会議の行に `@EVENT` を書く（メモが作れなかったら、行は変えない）。
 */
export async function createMeetingNote(plugin: MyworkPlugin, path: string, line: number): Promise<void> {
  const { app, settings } = plugin
  const found = await locateLine(app, plugin.index.index, path, line)
  const item = found ? itemAtLine(found.doc, found.line) : null
  if (!found || !item || item.role !== 'task' || item.kind !== 'meeting') return void new Notice('会議の行ではありません')

  const clock = plugin.host.getClock()
  const scheduleMeta = item.props.schedule
  const scheduleValue = scheduleMeta && scheduleMeta.valid && !scheduleMeta.empty ? (scheduleMeta.value as TimeValue) : null
  const schedule = scheduleValue ? formatTime(scheduleValue) : defaultMeetingSchedule(clock.now)
  const peopleValue = item.props.people?.value
  const people = Array.isArray(peopleValue) ? peopleValue.map(String) : []
  const eventMeta = item.props.event
  const existing = eventMeta && eventMeta.valid && !eventMeta.empty && typeof eventMeta.value === 'string' ? eventMeta.value : null
  const event = existing ?? newEventId(clock.now, Math.random)
  const project = projectOfLine(found.doc, listProjects(found.doc, settings.parser), found.line)
  const projectLink = project ? projectLinkOf(path, project.name) : null

  const text = meetingNoteText({ title: item.title, schedule, people, event, projectLink })
  const notePath = await createNote(plugin, schedule.slice(0, 10), item.title, text)
  if (notePath === null) return // フォルダを選ばずに閉じた：何も作らない（会議の行も変えない）
  if (existing === null) {
    // 会議の行にも同じ @EVENT を書く（メモを開く前に。メモが元のタブを置き換えても、書き込みは元のファイルへ）
    const again = await locateLine(app, plugin.index.index, path, line)
    const again2 = again ? itemAtLine(again.doc, again.line) : null
    if (again && again2 && app.vault.getAbstractFileByPath(path) instanceof TFile) {
      await applyToFile(app, path, setProperty(again.doc, { item: again2.id }, 'event', event))
    }
  }
  await openNote(plugin, notePath, text)
}
