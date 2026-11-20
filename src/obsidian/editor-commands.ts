import {
  cycleStateCommand,
  openHelperAtCursor,
  openKeywordSuggest,
  openPropertyPanel,
  openSuggestAtCursor,
  setLens,
  toggleListTaskCommand,
  toggleMetaLines,
  type Command,
} from 'mywork-md-editor'

/**
 * エディタの中だけで動くコマンド（doc-20 の 1.3 の表）の、markdownEditor の関数への対応。
 * Obsidian のコマンド（src/obsidian/commands.ts）と、差し込みの中の小さなエディタのキー（nested-keys.ts）で同じものを使う。
 */
export const EDITOR_COMMANDS: Record<string, Command> = {
  'open-property-panel': (view) => openPropertyPanel(view),
  'toggle-list-task': toggleListTaskCommand,
  'lens-all': setLens('all'),
  'lens-headings': setLens('headings'),
  'lens-tasks': setLens('tasks'),
  'lens-focus': setLens('focus'),
  'state-next': cycleStateCommand(1),
  'state-prev': cycleStateCommand(-1),
  'keyword-suggest': openKeywordSuggest,
  'toggle-meta-lines': toggleMetaLines,
  // カーソルの場所の補助・候補（部品の関数。false を返したら、何もしない）
  'open-helper': openHelperAtCursor,
  'open-suggest': openSuggestAtCursor,
}
