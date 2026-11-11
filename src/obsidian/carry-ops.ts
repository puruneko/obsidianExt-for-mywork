import { formatTime, setProperty, type TextChange } from 'mywork-md-parser'
import { applyToFile } from './apply'
import { PickDayModal } from './modals/pick-day'
import { locateTask } from './task-locate'
import type MyworkPlugin from '../main'

/** 日を選ぶ：持ち越しのタスクの @実施日時 を、選んだ日（日付だけ）に書き換える（カレンダーと週次タブで同じ） */
export function pickDayFor(plugin: MyworkPlugin, id: string): void {
  new PickDayModal(plugin.app, '日を選ぶ', plugin.host.getClock().today, async (date) => {
    const found = await locateTask(plugin.app, plugin.index.index, id)
    if (!found) return
    const value = formatTime({ type: 'date', date, tentative: false })
    await applyToFile(plugin.app, found.path, setProperty(found.doc, { item: found.item.id }, 'schedule', value))
  }).open()
}

/** タスクの @実施日時 の行を消す（タスクは残る）。ファイルごとに 1 回の変更にまとめる */
export async function clearSchedules(plugin: MyworkPlugin, ids: string[]): Promise<void> {
  const byPath = new Map<string, TextChange[]>()
  for (const id of ids) {
    const found = await locateTask(plugin.app, plugin.index.index, id)
    if (!found) continue
    const list = byPath.get(found.path) ?? []
    list.push(...setProperty(found.doc, { item: found.item.id }, 'schedule', null))
    byPath.set(found.path, list)
  }
  for (const [path, changes] of byPath) await applyToFile(plugin.app, path, changes)
}
