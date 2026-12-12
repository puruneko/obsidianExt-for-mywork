import { EditorView, keymap } from '@codemirror/view'
import type { Extension } from '@codemirror/state'
import type { Command } from 'mywork-md-editor'
import { COMMAND_DEFS, type HotkeySpec } from '../bridge/commands'
import { EDITOR_COMMANDS } from './editor-commands'

/**
 * 差し込みの中の小さなエディタは Obsidian のエディタではないので、Obsidian のホットキー・コマンドが届かない。
 * そこで、doc-20 の 1.3 の表の「エディタの中のコマンド」の既定のキーを、CodeMirror のキーの割り当てにして、
 * markdownEditor の nestedEditorExtensions（外のエディタに入れると、中のエディタにも渡る）に入れる。
 * 既定のキーだけ（オーナーが Obsidian のホットキーで変えたキーには追従しない）。
 */
export interface NestedBinding {
  /** コマンドの id（bridge/commands.ts） */
  id: string
  /** CodeMirror のキーの書き方（例 `Alt-p`・`Alt-Shift-c`・`Ctrl-Shift-m`） */
  key: string
  run: Command
}

/**
 * 既定のキー（Obsidian の書き方）を、CodeMirror のキーの書き方にする。Mod はそのまま（Ctrl か Cmd）。
 * 空白の文字（' '）は CodeMirror の書き方で Space（TASK-66。CodeMirror は Space を空白として読む）。
 */
export function cmKeyOf(h: HotkeySpec): string {
  const order = ['Ctrl', 'Alt', 'Shift', 'Mod'] as const
  const mods = order.filter((m) => h.modifiers.includes(m))
  const key = h.key === ' ' ? 'Space' : h.key
  return [...mods, key].join('-')
}

/** 中のエディタに入れるキーの表：エディタの中のコマンドのうち、既定のキーがあるものすべて（表の順） */
export function nestedBindings(): NestedBinding[] {
  const out: NestedBinding[] = []
  for (const def of COMMAND_DEFS) {
    if (def.scope === 'editor' && def.hotkey && def.id in EDITOR_COMMANDS) {
      out.push({ id: def.id, key: cmKeyOf(def.hotkey), run: EDITOR_COMMANDS[def.id] })
    }
  }
  return out
}

/**
 * 外のエディタで動かすコマンドの、本当の相手のエディタ。
 * Obsidian は、既定のキー（Alt+C など）を自分のホットキーとして先に受け取り、外のエディタに対して動かす（中のエディタにはキーが届かない）。
 * そこで、フォーカスが差し込みの中の小さなエディタ（.mw-nested）にあれば、そちらを相手にする。
 */
export function commandTarget(outer: EditorView): EditorView {
  const active = document.activeElement
  if (!(active instanceof HTMLElement) || !outer.dom.contains(active)) return outer
  const inner = active.closest('.mw-nested')
  return (inner && EditorView.findFromDOM(inner as HTMLElement)) || outer
}

/** ホットキーの 1 つの組（Obsidian の書き方。Hotkey）。 */
export interface HotkeyLike {
  modifiers: string[]
  key: string
}

/**
 * 押されたキーが、ホットキーの 1 つの組と同じか。Mod は Ctrl（Mac は Cmd）のどちらでもよい。
 * 修飾キーは過不足なく一致させる。キーは大文字・小文字を区別しない（Space は ' '）。
 */
export function matchesHotkey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>, h: HotkeyLike): boolean {
  const mods = new Set(h.modifiers)
  if (mods.has('Mod')) {
    // Mod は Ctrl か Cmd のどちらか 1 つ
    if (e.ctrlKey === e.metaKey) return false
  } else if (e.ctrlKey !== mods.has('Ctrl') || e.metaKey !== mods.has('Meta')) return false
  if (e.altKey !== mods.has('Alt') || e.shiftKey !== mods.has('Shift')) return false
  const key = h.key === 'Space' ? ' ' : h.key
  return e.key.toLowerCase() === key.toLowerCase()
}

/**
 * 差し込みの中のエディタ用のキー。resolve を渡すと、押すたびに Obsidian の今のホットキー設定（利用者が変えたキー・iPad などで
 * 変えたキー）を引く。resolve がなければ既定のキーだけ（CodeMirror のキーの割り当て）。
 * resolve は、コマンドの id → 今のホットキーの組の一覧を返す（なければ既定のキー）。
 */
export function nestedKeymap(resolve?: (id: string) => HotkeyLike[] | null): Extension {
  if (!resolve) return keymap.of(nestedBindings().map((b) => ({ key: b.key, run: b.run, preventDefault: true })))
  const bindings = nestedBindings()
  return EditorView.domEventHandlers({
    keydown(e, view) {
      for (const b of bindings) {
        const hotkeys = resolve(b.id)
        if (hotkeys === null || !hotkeys.some((h) => matchesHotkey(e, h))) continue
        if (!b.run(view)) continue
        e.preventDefault()
        return true
      }
      return false
    },
  })
}
