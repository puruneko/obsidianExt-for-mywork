import { SuggestModal, type App } from 'obsidian'
import type { ProjectNode } from 'mywork-md-parser'

/** 閉じた案件の一覧の小さな画面。選ぶとその案件へ移る（移り方は呼ぶ側） */
export class ClosedProjectsModal extends SuggestModal<ProjectNode> {
  constructor(
    app: App,
    private readonly projects: ProjectNode[],
    private readonly onChoose: (p: ProjectNode) => void,
  ) {
    super(app)
    this.setPlaceholder('閉じた案件')
  }

  getSuggestions(query: string): ProjectNode[] {
    const q = query.trim()
    return this.projects.filter((p) => p.name.includes(q))
  }

  renderSuggestion(p: ProjectNode, el: HTMLElement): void {
    el.setText(p.name)
    el.createDiv({ text: p.path, cls: 'mw-closed-path' })
  }

  onChooseSuggestion(p: ProjectNode): void {
    this.onChoose(p)
  }
}
