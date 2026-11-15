import { browser } from '@wdio/globals'

/** ブラウザ側の探し方の型（browser.execute の中で window を読むときに使う。型だけで、実行時には消える） */
export type MwWin = {
  mwqa(sel: string): Element[]
  mwq(sel: string): Element | null
}

/**
 * ブラウザ（Obsidian）側に、要素の探し方を 1 つ入れる（TASK-32）。
 * - window.mwqa(sel)：今のカレンダーの Shadow DOM の中を先に探し、なければ document を探す（配列で返す）
 * - window.mwq(sel)：mwqa の最初の 1 つ（なければ null）
 * 「.workspace-leaf.mod-active 」で始まる selector は、その中（Shadow DOM の中）を探す。
 * 「.mw-gantt-host 」など、ビューの入れ物の名前で始まる selector は、そのビューの Shadow DOM の中を探す（アクティブでなくてよい）。
 * どこにもなければ、ページの中のすべての Shadow DOM（エディタの浮く部品の .mw-overlay など）を探す。
 * 部品は Shadow DOM の中にあるので document.querySelector では見えない。モーダル・通知は document にある。
 */
export async function installShadowQuery(): Promise<void> {
  await browser.execute(() => {
    const w = window as any
    w.mwqa = (sel: string): Element[] => {
      // 先頭の入れ物の名前（葉・ビューの入れ物）は、Shadow DOM の中では付けない
      const inner = sel.replace(/^(\.workspace-leaf\.mod-active |\.mw-(gantt|kanban|dashboard|calendar)-host )/, '')
      // ビューの入れ物の名前で始まるときは、そのビューの Shadow DOM を探す（アクティブな葉が md のときも見つける。TASK-33）
      const view = /^\.mw-(gantt|kanban|dashboard|calendar)-host /.exec(sel)?.[1]
      const hostSel = view ? `.mw-${view}-host .mw-shadow-host` : '.workspace-leaf.mod-active .mw-shadow-host'
      const host = document.querySelector(hostSel) as HTMLElement | null
      const root = host?.shadowRoot
      if (root) {
        const found = Array.from(root.querySelectorAll(inner))
        if (found.length > 0) return found
      }
      const inDocument = Array.from(document.querySelectorAll(sel))
      if (inDocument.length > 0) return inDocument
      // エディタの浮く部品（プロパティのパネル・候補など）は、markdownEditor の M12（TASK-27）から
      // .mw-overlay などの Shadow DOM の中にある。見つからなければ、ページの中の Shadow DOM を全部探す
      const out: Element[] = []
      const walk = (scope: Document | ShadowRoot): void => {
        for (const el of Array.from(scope.querySelectorAll('*'))) {
          const sr = (el as HTMLElement).shadowRoot
          if (!sr) continue
          out.push(...Array.from(sr.querySelectorAll(inner)))
          walk(sr)
        }
      }
      walk(document)
      return out
    }
    w.mwq = (sel: string): Element | null => w.mwqa(sel)[0] ?? null
    return null
  })
}
