// 単体テスト用の obsidian の代わり。実機の Obsidian だけが持つ値を、テストが使う分だけ置く。
// 本物は Obsidian が提供する（esbuild では external）。ここで確かめるのは、こちら側の変換だけ。
export class TFile {
  path = ''
  extension = 'md'
}
export class MarkdownView {}
export class Notice {
  constructor(public message: string, public timeout?: number) {}
}
export class Plugin {}
export const editorInfoField = { __stub: 'editorInfoField' }
// Obsidian の公開の値。ライブプレビューのとき true、ソースモードのとき false（editor-host の readSourceMode が読む）
export const editorLivePreviewField = { __stub: 'editorLivePreviewField' }
