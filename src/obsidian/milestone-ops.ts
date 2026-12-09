import { addMilestone, listProjects, parseDateInput, parseDocument } from 'mywork-md-parser'
import { milestoneHeadingOf } from '../features/project-owner'
import { applyToFile, readCurrentText } from './apply'
import { MilestoneModal } from './modals/milestone'
import type MyworkPlugin from '../main'

/**
 * 区切りを置く小さな画面を開く（案件ボードの「置く」と、ガントの「次の区切りがありません ・ 置く」で同じもの）。
 * 名前と日付（日付だけ）を聞き、案件の「タスク」の見出しの下に区切りを足す。
 */
export function openMilestoneModal(plugin: MyworkPlugin, project: { path: string; name: string }): void {
  new MilestoneModal(plugin.app, project.name, async (title, dateText) => {
    if (title === '') return '名前を入れてください'
    const settings = plugin.settings
    const value = parseDateInput(dateText, { clock: plugin.host.getClock(), base: null, settings: settings.parser })
    if (!value) return '日付を読めません'
    if (value.type !== 'date') return '日付だけを入れてください（例：11/30）'
    // 書き換えの位置は、いまの文字から作る（索引より新しいことがあるため）
    const text = await readCurrentText(plugin.app, project.path)
    if (text === null) return 'ファイルが見つかりません'
    const doc = parseDocument(text, project.path)
    const current = listProjects(doc, settings.parser).find((p) => p.name === project.name)
    if (!current) return '案件が見つかりません'
    // ファイル名の案件（H1 のないファイル）は見出しがなく、区切りを足す先（見出し 1 の「タスク」の下）がない（仮定-X5）
    const target = milestoneHeadingOf(current)
    if (!target.ok) return target.message
    await applyToFile(plugin.app, project.path, addMilestone(doc, target.heading, title, value.date, settings.parser))
    return null
  }).open()
}
