import { SuggestModal, type App } from 'obsidian'
import type { BoardRow } from 'mywork-md-parser'
import { chipTexts, searchProjects, type HeadingChoice } from '../../features/jump'

/** 案件の一覧で選んだあとにすること */
export type JumpAction = 'open' | 'split' | 'insert'

/**
 * 案件ジャンプ（Alt+J）の一覧：案件をボードの並びで出し、名前の一部とゴールの文字で探す。
 * 各行に、案件の名前・気にすることのチップ・次の区切り・ゴール。
 * Enter：今のタブで開く。Ctrl+Enter：横に開く。Alt+Enter：差し込む。
 * mode が insert のとき（コマンド「案件を差し込む」）は、Enter でも差し込む。
 */
export class ProjectJumpModal extends SuggestModal<BoardRow> {
  constructor(
    app: App,
    private readonly rows: BoardRow[],
    private readonly mode: 'jump' | 'insert',
    private readonly onAct: (row: BoardRow, action: JumpAction) => void,
  ) {
    super(app)
    this.setPlaceholder('案件の名前かゴールの一部')
    this.emptyStateText = rows.length === 0 ? '案件がありません' : '一致する案件がありません'
    this.setInstructions(
      mode === 'insert'
        ? [{ command: '↵', purpose: '差し込む' }]
        : [
            { command: '↵', purpose: '開く' },
            { command: 'ctrl ↵', purpose: '横に開く' },
            { command: 'alt ↵', purpose: '差し込む' },
          ],
    )
    if (mode === 'jump') {
      this.scope.register(['Ctrl'], 'Enter', (e) => this.act(e, 'split'))
      this.scope.register(['Alt'], 'Enter', (e) => this.act(e, 'insert'))
    }
  }

  /** いま選ばれている行（SuggestModal の内部の選択） */
  private selected(): BoardRow | null {
    const chooser = (this as unknown as { chooser?: { values: BoardRow[] | null; selectedItem: number } }).chooser
    return chooser?.values?.[chooser.selectedItem] ?? null
  }

  private act(e: KeyboardEvent, action: JumpAction): boolean {
    const row = this.selected()
    if (!row) return false
    e.preventDefault()
    this.close()
    this.onAct(row, action)
    return false
  }

  getSuggestions(query: string): BoardRow[] {
    return searchProjects(this.rows, query)
  }

  renderSuggestion(row: BoardRow, el: HTMLElement): void {
    el.addClass('mw-jump-item')
    el.setAttr('data-testid', 'mw-jump-item')
    const head = el.createDiv({ cls: 'mw-jump-head' })
    head.createSpan({ text: row.project.name, cls: 'mw-jump-name' }).setAttr('data-testid', 'mw-jump-name')
    for (const text of chipTexts(row.chips)) head.createSpan({ text, cls: 'mw-jump-chip' }).setAttr('data-testid', 'mw-jump-chip')
    if (row.nextMilestone) {
      const m = head.createSpan({ text: `次の区切り ${row.nextMilestone.text}`, cls: 'mw-jump-milestone' })
      m.setAttr('data-testid', 'mw-jump-milestone')
      m.toggleClass('is-overdue', row.nextMilestone.overdue)
    }
    if (row.goal) el.createDiv({ text: row.goal, cls: 'mw-jump-goal' }).setAttr('data-testid', 'mw-jump-goal')
  }

  onChooseSuggestion(row: BoardRow): void {
    this.onAct(row, this.mode === 'insert' ? 'insert' : 'open')
  }
}

/** 差し込む見出しを選ぶ一覧（案件そのもの・その中の見出し） */
export class HeadingPickModal extends SuggestModal<HeadingChoice> {
  constructor(
    app: App,
    private readonly projectName: string,
    private readonly choices: HeadingChoice[],
    private readonly onPick: (c: HeadingChoice) => void,
  ) {
    super(app)
    this.setPlaceholder(`${projectName}：差し込む見出し`)
    this.emptyStateText = '見出しがありません'
  }

  getSuggestions(query: string): HeadingChoice[] {
    const q = query.trim().normalize('NFKC').toLowerCase()
    return this.choices.filter((c) => c.label.normalize('NFKC').toLowerCase().includes(q))
  }

  renderSuggestion(c: HeadingChoice, el: HTMLElement): void {
    el.addClass('mw-heading-item')
    el.setAttr('data-testid', 'mw-heading-item')
    el.createSpan({ text: c.label })
  }

  onChooseSuggestion(c: HeadingChoice): void {
    this.onPick(c)
  }
}
