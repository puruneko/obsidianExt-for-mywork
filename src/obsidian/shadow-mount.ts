// 部品を Shadow DOM の入れ物に描く（TASK-32・doc-21 の 3 章）。Obsidian・テーマの CSS を、部品の中に入れない。
import { mount } from 'svelte'

/** 入れ物の基本の見た目。文字の大きさ・色は Obsidian の変数から受け継ぐ（テーマに合わせる） */
const HOST_CSS = ':host { all: initial; display: block; height: 100%; font-family: var(--font-interface); font-size: 12px; color: var(--mw-ink); }'

/**
 * container の中に Shadow DOM の入れ物を作り、CSS（cssText）を入れて、部品を描く。
 * 外（Obsidian・テーマ・スニペット）の CSS は中に入らない。--mw-… などの変数は document から受け継がれる。
 * 返す値は mount の結果（unmount に渡す）。描き直すときは、unmount してから container を empty() にする。
 */
export function mountInShadow(
  container: HTMLElement,
  component: unknown,
  props: Record<string, unknown>,
  cssText: string,
  /** 入れ物の class。ビューの部品の入れ物（.mw-shadow-host）と区別したいもの（「対象」の行）は、別の名前にする */
  hostClass = 'mw-shadow-host',
): Record<string, unknown> {
  const { target } = buildShadowHost(container, cssText, hostClass)
  return mount(component as never, { target, props }) as Record<string, unknown>
}

/** 各ライブラリの create*（createGantt など）が返す、差し替えと片付けの取っ手 */
export interface ViewHandle<P> {
  update(next: Partial<P>): void
  destroy(): void
}

/**
 * Shadow DOM の入れ物を作り、create（各ライブラリの create* の入口）で部品を 1 回だけ作る（TASK-47）。
 * 返す値の update で中身だけを差し替えるので、md が変わっても入れ物と部品は作り直さず、スクロール・ズーム・開いた小窓が動かない。
 * destroy は、部品を外してから入れ物の要素（.mw-shadow-host）も消す。
 */
export function createInShadow<P>(
  container: HTMLElement,
  create: (target: HTMLElement, props: P) => ViewHandle<P>,
  props: P,
  cssText: string,
): ViewHandle<P> {
  const { host, target } = buildShadowHost(container, cssText)
  const handle = create(target, props)
  return {
    update: (next) => handle.update(next),
    destroy: () => {
      handle.destroy()
      host.remove()
    },
  }
}

/** 入れ物（.mw-shadow-host）を作り、CSS を入れ、部品を描く先（target）を返す。mountInShadow と createInShadow の共通の部分 */
function buildShadowHost(container: HTMLElement, cssText: string, hostClass = 'mw-shadow-host'): { host: HTMLElement; target: HTMLElement } {
  const doc = container.ownerDocument
  const host = doc.createElement('div')
  host.className = hostClass
  host.style.height = '100%'
  container.appendChild(host)
  const root = host.attachShadow({ mode: 'open' })
  // 別のウインドウに出したときは、そのウインドウの CSSStyleSheet で作る（別の document の CSS は使えない）
  const Sheet = doc.defaultView?.CSSStyleSheet ?? CSSStyleSheet
  const sheet = new Sheet()
  sheet.replaceSync(`${HOST_CSS}\n${cssText}`)
  root.adoptedStyleSheets = [sheet]
  // 中の入力欄で打ったキーを、Obsidian のショートカットに渡さない
  host.addEventListener('keydown', (e) => {
    const t = e.composedPath()[0]
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) e.stopPropagation()
  })
  const target = doc.createElement('div')
  target.style.height = '100%'
  root.appendChild(target)
  return { host, target }
}
