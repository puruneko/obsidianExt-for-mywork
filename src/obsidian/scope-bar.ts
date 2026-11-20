// 4 つのビューの 1 段上に置く「対象」の行（TASK-52）。ビューの部品（Shadow DOM の入れ物）の外にある、拡張が持つ行。
// 中は common の ScopeButton だけ（ほかの操作を置かない）。拡張が各ビューへ渡すデータを絞る仕組みの入口。
import { unmount } from 'svelte'
import { ScopeButton, cssText as commonCssText } from 'mywork-common/svelte'
import { mountInShadow } from './shadow-mount'

/** ScopeButton に渡すもの（common の ScopeButton の props） */
export interface ScopeBarProps {
  options: { id: string; label: string; sub?: string; changeLabel?: string }[]
  /** 今の範囲の id */
  value: string
  /** ボタンに出す今の範囲の名前（scopeLabel） */
  buttonLabel: string
  /** `・ 案件 n` の `案件 n` */
  count?: string
  /** 絞っているか（Vault 全体でないとき true） */
  narrowed: boolean
  onselect: (id: string) => void
  onchange?: (id: string) => void
}

export interface ScopeBar {
  /** ビューの部品の Shadow DOM の入れ物を入れる先（`.mw-view-body`） */
  body: HTMLElement
  /** 行の中のボタンを、新しい props で描き直す（行は小さくスクロールを持たないので、作り直してよい） */
  update(props: ScopeBarProps): void
  /** 範囲に当たるものがないときの空の文を、body の中に出す（`.mw-view-empty`）。onReset があれば、押せる「Vault 全体に戻す」を付ける */
  showEmpty(text: string, onReset: (() => void) | null): void
  /** 空の文を消す */
  clearEmpty(): void
  /** 行と入れ物を外す（ビューを閉じるとき） */
  destroy(): void
}

/**
 * ビューの contentEl を「対象の行」＋「ビューの入れ物」の縦 2 段にする。
 * ```
 * <div class="view-content mw-…-host mw-view-host">
 *   <div class="mw-scope-bar" data-testid="mw-scope-bar"><div class="mw-scope-bar-slot">（ScopeButton）</div></div>
 *   <div class="mw-view-body">（ビューの部品。createInShadow の container はここ）</div>
 * </div>
 * ```
 * 見た目の値（高さ 34px・背景 --mw-surface-2 など）は src/styles.css。
 */
export function mountScopeBar(contentEl: HTMLElement): ScopeBar {
  contentEl.addClass('mw-view-host')
  const bar = contentEl.createDiv({ cls: 'mw-scope-bar' })
  bar.setAttr('data-testid', 'mw-scope-bar')
  const slot = bar.createDiv({ cls: 'mw-scope-bar-slot' })
  const body = contentEl.createDiv({ cls: 'mw-view-body' })

  let mounted: Record<string, unknown> | null = null
  const clear = (): void => {
    if (mounted) void unmount(mounted)
    mounted = null
    slot.empty()
  }

  let emptyEl: HTMLElement | null = null
  const clearEmpty = (): void => {
    emptyEl?.remove()
    emptyEl = null
  }

  return {
    body,
    showEmpty(text, onReset) {
      clearEmpty()
      const el = body.createDiv({ cls: 'mw-view-empty' })
      el.setAttr('data-testid', 'mw-view-empty')
      el.createSpan({ text })
      if (onReset) {
        el.createSpan({ text: ' ・ ' })
        const reset = el.createEl('button', { text: 'Vault 全体に戻す', cls: 'mw-view-empty-reset' })
        reset.setAttr('data-testid', 'mw-view-empty-reset')
        reset.addEventListener('click', onReset)
      }
      emptyEl = el
    },
    clearEmpty,
    update(props) {
      clear()
      // ビューの部品の入れ物（.mw-shadow-host）と区別するため、別の class（.mw-scope-host）にする
      mounted = mountInShadow(slot, ScopeButton, props as unknown as Record<string, unknown>, commonCssText, 'mw-scope-host')
    },
    destroy() {
      clear()
      bar.remove()
      body.remove()
      contentEl.removeClass('mw-view-host')
    },
  }
}
