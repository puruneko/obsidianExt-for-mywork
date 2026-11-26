import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseDocument } from 'mywork-md-parser'
import { menuEntriesForLine, notifyTargetAt } from '../../src/bridge/menu'

const path = '案件/社内システム.md'
const text = readFileSync(resolve(__dirname, '../../tests/obs-e2e/vault', path), 'utf8')
const doc = parseDocument(text, path)

/** その文字を含む最初の行の番号（0 始まり） */
const lineOf = (s: string) => {
  const i = doc.lines.findIndex((l) => l.text.includes(s))
  if (i < 0) throw new Error(`${s} の行がない`)
  return i
}
const labels = (line: number) => menuEntriesForLine(doc, line).map((e) => e.label)

describe('notifyTargetAt（通知の 2 つのコマンドの判定。TASK-56 のレビュー-001）', () => {
  it('終わっていないタスクは task（右クリックの項目と同じ条件）', () => {
    const d = parseDocument('# 案件\n- [ ] 資料を作る\n- [!] 幹事に確認 ##依頼\n', 'a.md')
    expect(notifyTargetAt(d, d.lines.findIndex((l) => l.text.includes('資料を作る')))).toBe('task')
    expect(notifyTargetAt(d, d.lines.findIndex((l) => l.text.includes('幹事に確認')))).toBe('task')
  })

  it('完了・中止のタスクは closed（コマンドでも足さない）', () => {
    const d = parseDocument('# 案件\n- [x] 終わったもの\n', 'a.md')
    expect(notifyTargetAt(d, d.lines.findIndex((l) => l.text.includes('終わったもの')))).toBe('closed')
  })

  it('タスクでない行（ふつうの項目・見出し・空白）は none', () => {
    const d = parseDocument('# 案件\n- 普通の項目\n\n', 'a.md')
    expect(notifyTargetAt(d, d.lines.findIndex((l) => l.text.includes('普通の項目')))).toBe('none')
    expect(notifyTargetAt(d, 0)).toBe('none')
    expect(notifyTargetAt(d, 2)).toBe('none')
  })
})

describe('menuEntriesForLine（右クリックの項目）', () => {
  it('タスクの行：プロパティ・種類 ▸・状態 ▸・通知を追加・リマインドタスクを追加', () => {
    expect(labels(lineOf('帳票レイアウト確認'))).toEqual(['候補を開く', 'プロパティ', '種類', '状態', '通知を追加', 'リマインドタスクを追加'])
  })

  it('どの行でも先頭は「候補を開く」（suggest）', () => {
    for (let i = 0; i < doc.lines.length; i++) {
      expect(menuEntriesForLine(doc, i)[0]).toEqual({ label: '候補を開く', action: { type: 'suggest' } })
    }
  })

  it('種類 ▸ は 7 つ、状態 ▸ は 7 つ', () => {
    const entries = menuEntriesForLine(doc, lineOf('帳票レイアウト確認'))
    expect(entries.find((e) => e.label === '種類')!.children).toHaveLength(7)
    const states = entries.find((e) => e.label === '状態')!.children!
    expect(states).toHaveLength(7)
    expect(states.every((s) => s.action?.type === 'setState')).toBe(true)
  })

  it('##依頼 のタスク：依頼のボタンは出ず、通知の 2 つが出る', () => {
    expect(labels(lineOf('Bさんに見積を依頼'))).toEqual(['候補を開く', 'プロパティ', '種類', '状態', '通知を追加', 'リマインドタスクを追加'])
  })

  it('通知の 2 つの動き（addNotify・addReminderTask）', () => {
    const entries = menuEntriesForLine(doc, lineOf('帳票レイアウト確認'))
    expect(entries.find((e) => e.label === '通知を追加')!.action).toEqual({ type: 'addNotify' })
    expect(entries.find((e) => e.label === 'リマインドタスクを追加')!.action).toEqual({ type: 'addReminderTask' })
  })

  it('完了のタスクには、通知の 2 つは出ない', () => {
    const done = parseDocument('# 案件\n- [x] 終わったもの\n', 'a.md')
    const line = done.lines.findIndex((l) => l.text.includes('終わったもの'))
    expect(menuEntriesForLine(done, line).map((e) => e.label)).toEqual(['候補を開く', 'プロパティ', '種類', '状態'])
  })

  it('##会議 のタスク：通知の 2 つの後ろに、会議メモを作る が最後に出る', () => {
    const meeting = parseDocument('# 案件\n- [ ] 定例 ##会議\n', 'a.md')
    const line = meeting.lines.findIndex((l) => l.text.includes('定例'))
    expect(menuEntriesForLine(meeting, line).map((e) => e.label)).toEqual([
      '候補を開く',
      'プロパティ',
      '種類',
      '状態',
      '通知を追加',
      'リマインドタスクを追加',
      '会議メモを作る',
    ])
  })

  it('わからない の行：候補を開く・解決にする', () => {
    const entries = menuEntriesForLine(doc, lineOf('わからない：送料の扱い'))
    expect(entries.map((e) => e.label)).toEqual(['候補を開く', '解決にする'])
    expect(entries[1].action).toEqual({ type: 'resolveUnknown' })
  })

  it('見出し 1：プロパティ・自分のファイルにする', () => {
    expect(labels(lineOf('新基幹システム導入'))).toEqual(['候補を開く', 'プロパティ', '自分のファイルにする'])
  })

  it('空白の行：候補を開く・テンプレートを入れる', () => {
    const blank = doc.lines.findIndex((l) => l.text.trim() === '')
    expect(labels(blank)).toEqual(['候補を開く', 'テンプレートを入れる'])
  })

  it('ふつうの文の行は「候補を開く」だけ・範囲の外の行は項目なし', () => {
    expect(labels(lineOf('棚のメモ：社内システムの案件'))).toEqual(['候補を開く'])
    expect(menuEntriesForLine(doc, 9999)).toEqual([])
  })
})
