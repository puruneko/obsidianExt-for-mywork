// エディタがソースモードかどうかを、Obsidian の MarkdownView の state の値から決める（Obsidian に触れない。単体テストする）。
// 実際に state を読んで部品へ渡すのは src/obsidian/editor-host.ts と src/obsidian/source-mode.ts。

/**
 * MarkdownView.getState() の値が、ソースモードを表すか。
 * Obsidian の state は { mode: 'source' | 'preview', source: boolean }。source が true のときだけ、ソースモード。
 * mode が 'source' でも source が false なら、ライブプレビュー（mode の読み方は確かめていないため、source だけを見る）。
 * state がない・形が違うときは、ライブプレビュー（false）として扱う。
 */
export function isSourceState(viewState: unknown): boolean {
  if (typeof viewState !== 'object' || viewState === null) return false
  return (viewState as { source?: unknown }).source === true
}
