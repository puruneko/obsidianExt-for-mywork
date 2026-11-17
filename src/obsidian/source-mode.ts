import { MarkdownView } from 'obsidian'
import type { EditorView } from '@codemirror/view'
import { setSourceMode } from 'mywork-md-editor'
import { isSourceState } from '../features/source-mode'
import type MyworkPlugin from '../main'

/**
 * 開いている Markdown のエディタ全部に、そのビューがいまソースモードかを伝える（TASK-55）。
 * 同じ値なら部品が何もしないので、何度呼んでもよい。モードが変わったら、部品がすぐ装飾を入れ替える。
 */
export function syncSourceMode(plugin: MyworkPlugin): void {
  for (const leaf of plugin.app.workspace.getLeavesOfType('markdown')) {
    const view = leaf.view
    if (!(view instanceof MarkdownView)) continue
    // Obsidian の Editor の中の CodeMirror の EditorView（公開された型にはない。main.ts と同じ方法）
    const cm = (view.editor as unknown as { cm?: EditorView }).cm
    if (!cm) continue
    setSourceMode(cm, isSourceState(view.getState()))
  }
}

/**
 * モードの切り替えを受け取る。切り替えの知らせ（layout-change）と、タブの切り替え（active-leaf-change）で合わせる。
 * 起動の直後（レイアウトの準備ができたとき）にも 1 回合わせる。
 */
export function registerSourceMode(plugin: MyworkPlugin): void {
  const workspace = plugin.app.workspace
  plugin.registerEvent(workspace.on('layout-change', () => syncSourceMode(plugin)))
  plugin.registerEvent(workspace.on('active-leaf-change', () => syncSourceMode(plugin)))
  workspace.onLayoutReady(() => syncSourceMode(plugin))
}
