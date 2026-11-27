import { MarkdownView, type KeymapEventHandler, type Scope } from 'obsidian'
import { cancelOverlays } from 'mywork-md-editor'
import { cmOf } from './commands'
import type MyworkPlugin from '../main'

/**
 * 日時ヘルパー・プロパティパネルを Esc で取り消す、Obsidian 側の入口（TASK-76）。
 * フォーカスが本文・ヘルパーの欄にあるときは markdownEditor の外枠の捕捉が受ける。
 * ヘルパーの文字の所をクリックして欄から外れたときなど、フォーカスが body に落ちると、キーは Obsidian の Scope に行くので、
 * Markdown のビューの Scope に Escape を登録し、開いているエディタの cancelOverlays を呼ぶ。
 * ヘルパー・パネルが開いていない（cancelOverlays が false）ときは何も返さず、Obsidian の Esc（モーダルを閉じるなど）に任せる。
 */
export function registerEscape(plugin: MyworkPlugin): void {
  // Scope ごとに 1 回だけ登録する（登録したものは、無効にするとき全部外す）
  const registered = new Map<Scope, KeymapEventHandler>()

  const attach = (): void => {
    const views = plugin.app.workspace
      .getLeavesOfType('markdown')
      .map((leaf) => leaf.view)
      .filter((v): v is MarkdownView => v instanceof MarkdownView)
    // 閉じたビューの Scope は外して持たない（開いているビューの Scope だけ残す）
    const live = new Set(views.map((v) => v.scope))
    for (const [scope, handler] of registered) {
      if (live.has(scope)) continue
      scope.unregister(handler)
      registered.delete(scope)
    }
    for (const view of views) {
      if (!view.scope || registered.has(view.scope)) continue
      const scope = view.scope
      const handler = scope.register([], 'Escape', () => {
        const cm = cmOf(view.editor)
        // true（取り消した）のときだけ false を返す（Obsidian の Scope では false が「処理した・これ以上渡さない」）
        if (cm && cancelOverlays(cm)) return false
        return undefined
      })
      registered.set(scope, handler)
    }
  }

  plugin.registerEvent(plugin.app.workspace.on('active-leaf-change', attach))
  plugin.registerEvent(plugin.app.workspace.on('layout-change', attach))
  plugin.app.workspace.onLayoutReady(attach)
  plugin.register(() => {
    for (const [scope, handler] of registered) scope.unregister(handler)
    registered.clear()
  })
}
