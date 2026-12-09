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

/** nestedEditorExtensions に入れる拡張（キーの割り当て） */
export function nestedKeymap(): Extension {
  return keymap.of(nestedBindings().map((b) => ({ key: b.key, run: b.run, preventDefault: true })))
}
