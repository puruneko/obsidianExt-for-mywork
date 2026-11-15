import { MarkdownRenderChild } from 'obsidian'
import { toTaskQueryVM } from '../bridge/dashboard'
import { openAtLine } from './navigate'
import type MyworkPlugin from '../main'

/**
 * ```task-query の囲みを、結果の一覧（所属の行＋字下げ）に置き換えて出す（閲覧の表示とライブプレビュー。doc-20 の 1.11）。
 * 一覧は dashboard の buildTree で作り、案件ごとにまとめて、簡単な HTML で出す。索引が変わったら出し直す。
 * 読めない行は、一覧の上に灰色で「読めない行：<行>」。当てはまるタスクがなければ「当てはまるタスクはありません」。
 */
export function registerTaskQuery(plugin: MyworkPlugin): void {
  plugin.registerMarkdownCodeBlockProcessor('task-query', (source, el, ctx) => {
    ctx.addChild(new TaskQueryRenderChild(el, source, plugin))
  })
}

class TaskQueryRenderChild extends MarkdownRenderChild {
  constructor(
    containerEl: HTMLElement,
    private readonly source: string,
    private readonly plugin: MyworkPlugin,
  ) {
    super(containerEl)
  }

  onload(): void {
    this.render()
    this.register(this.plugin.index.onChange(() => this.render()))
  }

  private render(): void {
    const { plugin } = this
    const vm = toTaskQueryVM(this.source, plugin.index.index, plugin.host.getClock(), plugin.settings)
    const root = this.containerEl
    root.empty()
    const box = root.createDiv({ cls: 'mw-task-query' })
    box.setAttr('data-testid', 'mw-task-query')

    for (const e of vm.errors) {
      box.createDiv({ cls: 'mw-task-query-error', text: `読めない行：${e.text}` }).setAttr('title', e.message)
    }
    if (vm.count === 0) {
      box.createDiv({ cls: 'mw-task-query-empty', text: '当てはまるタスクはありません' })
      return
    }

    const link = (row: HTMLElement, text: string, path: string, line: number) => {
      const a = row.createEl('a', { cls: 'mw-task-query-link', text })
      a.addEventListener('click', (ev) => {
        ev.preventDefault()
        void openAtLine(plugin.app, path, line)
      })
      return a
    }
    for (const g of vm.groups) {
      if (g.project) {
        const row = box.createDiv({ cls: 'mw-task-query-line' })
        row.setAttr('data-depth', '0')
        row.setAttr('data-type', 'project')
        link(row, g.project.title, g.project.target.path, g.project.target.line)
      }
      for (const line of g.lines) {
        const row = box.createDiv({ cls: 'mw-task-query-line' })
        row.setAttr('data-depth', String(line.depth))
        if (line.type === 'context') {
          row.setAttr('data-type', 'context')
          link(row, line.row.title, line.row.target.path, line.row.target.line)
        } else if (line.type === 'task') {
          row.setAttr('data-type', 'task')
          row.setAttr('data-state', line.task.state)
          row.setAttr('data-id', line.task.id)
          link(row, line.task.title, line.task.target.path, line.task.target.line)
          if (line.task.hint) row.createSpan({ cls: 'mw-task-query-hint', text: line.task.hint })
        }
      }
    }
  }
}
