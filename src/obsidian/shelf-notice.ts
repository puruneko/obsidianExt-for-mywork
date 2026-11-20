import { StateField, type EditorState, type Extension } from '@codemirror/state'
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view'
import { listProjects } from 'mywork-md-parser'
import { docField } from 'mywork-md-editor'
import { shelfNoticeText } from '../features/shelf'
import { openSplit } from './shelf-ops'
import type MyworkPlugin from '../main'

/** 案件ファイルの最初の行の上に出す灰色の知らせ「開いている案件 12 件 ・ 分ける」（「分ける」を押すと、分ける画面） */
class ShelfNoticeWidget extends WidgetType {
  constructor(
    private readonly text: string,
    private readonly path: string,
    private readonly plugin: MyworkPlugin,
  ) {
    super()
  }

  eq(other: ShelfNoticeWidget): boolean {
    return other.text === this.text && other.path === this.path
  }

  toDOM(): HTMLElement {
    const el = document.createElement('div')
    el.className = 'mw-shelf-notice'
    el.dataset.testid = 'mw-shelf-notice'
    // 「… ・ 分ける」の「分ける」だけを押せる部分にする
    const at = this.text.lastIndexOf('分ける')
    el.append(document.createTextNode(this.text.slice(0, at)))
    const link = document.createElement('span')
    link.className = 'mw-shelf-split'
    link.dataset.testid = 'mw-shelf-split'
    link.textContent = this.text.slice(at)
    link.addEventListener('mousedown', (e) => e.preventDefault())
    link.addEventListener('click', () => openSplit(this.plugin, this.path))
    el.append(link)
    return el
  }

  // クリックは自分で処理する（エディタにカーソルを動かさせない）
  ignoreEvent(): boolean {
    return true
  }
}

/**
 * 案件ファイルのとき、開いている（閉じていない）案件が目安（settings.shelfOpenLimit）を超えていれば、
 * 最初の行の上に知らせのブロックを出す。案件ファイルでないファイルでは何も出さない。
 */
export function shelfNotice(plugin: MyworkPlugin): Extension {
  const build = (state: EditorState): DecorationSet => {
    const doc = state.field(docField, false)
    if (!doc) return Decoration.none
    const text = shelfNoticeText(listProjects(doc, plugin.settings.parser), plugin.settings.shelfOpenLimit)
    if (!text) return Decoration.none
    const widget = new ShelfNoticeWidget(text, plugin.host.getPath(state), plugin)
    return Decoration.set([Decoration.widget({ widget, block: true, side: -1 }).range(0)])
  }
  return StateField.define<DecorationSet>({
    create: build,
    update: (value, tr) => (tr.docChanged ? build(tr.state) : value),
    provide: (field) => EditorView.decorations.from(field),
  })
}
