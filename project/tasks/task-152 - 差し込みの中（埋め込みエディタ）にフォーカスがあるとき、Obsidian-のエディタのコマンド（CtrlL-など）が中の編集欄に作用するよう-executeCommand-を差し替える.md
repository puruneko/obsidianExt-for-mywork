---
id: TASK-152
title: >-
  差し込みの中（埋め込みエディタ）にフォーカスがあるとき、Obsidian のエディタのコマンド（Ctrl+L など）が中の編集欄に作用するよう
  executeCommand を差し替える
status: Done
assignee: []
created_date: '2026-12-09 04:20'
updated_date: '2026-12-09 14:07'
labels:
  - obsidian
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:4'
  - 'model:sonnet-medium'
  - 'review:approved'
milestone: m-51
dependencies: []
references:
  - doc-36
priority: medium
ordinal: 152000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 差し込みの中（埋め込みエディタ）にカーソルがあるときに Ctrl+L（リスト化・チェックの切り替え）を押すと、**外の元のカーソル行**が変わる（NG）。要望は「中でも外と同じ編集ができ、内外を意識しない」。**推奨モデル**: Sonnet 5.5（medium）。**ビルド**: しない。

**実機で測った事実（2026-12-09。使い捨ての spec で測り、消した。値は全部実測）**:
1. 原因: Obsidian のエディタのコマンド（`editor:toggle-checklist-status`＝既定の Ctrl+L、`editor:toggle-bullet-list` など。`editorCheckCallback` を持つ）は、押されると **`app.workspace.activeEditor`（外のメモの葉）のエディタ**に作用する。M94 の `guardActiveEditor`（`src/obsidian/embedded-editor.ts` 47 行）が、埋め込みに activeEditor を取らせないので、**中にフォーカスがあっても外が相手**になる。測定: 外のカーソルを 3 行目「前の行」に置き、中の「元のタスク」の行をクリック（フォーカスは中の `DIV.cm-content`）→ Ctrl+L → **外の 3 行目が `- [ ] 前の行` になり、元のファイル（差し込み元）は変わらない**。Ctrl+L を `editor:toggle-bullet-list` に割り当てても同じ（外が `- 前の行`）。外にフォーカスがあるとき（対照）は外が正しく変わる。
2. ホットキーは `app.commands.executeCommand(cmd, event)` を通る（`executeCommand` を差し替えて確かめた。呼ばれた id は `editor:toggle-checklist-status`）。→ **ここを差し替えれば、押された時点でフォーカスが中なら、相手を中にできる**。
3. 案 A（`activeEditor` を、中にフォーカスがあるあいだ中の埋め込みにする＝ガードを外す）: Ctrl+L は中に効く（元のファイルが `- 普通の文` になり、外は変わらない）。しかし `getActiveFile()` と `activeEditor.file` が**差し込み元のファイル**になる（外のメモを開いているのに、コマンド・ジャンプ・保存が元のファイルへ向く。M94 でガードを入れた理由そのもの）。**採らない**。
4. 案 B（コマンドの `editorCheckCallback(false, 中の Editor, 中の editMode)` を直接呼ぶ）: 中に効く（元のファイルが `- 普通の文`、`getActiveFile()` は外のメモのまま）。**これを採る**。

**決めたこと（推奨）**: 案 B を、`app.commands.executeCommand` の差し替えで行う。**押された時点で `document.activeElement` が埋め込みエディタの中なら、Obsidian のエディタのコマンド（`editorCheckCallback` か `editorCallback` を持つもの）を、中の Editor と editMode を相手にして呼ぶ**。それ以外はそのまま元の `executeCommand`。`mywork:` で始まる id（このプラグインのコマンド。すでに `commandTarget` で中を相手にする）は**差し替えの対象にしない**（二重に動かさない）。

**着手の前に確かめること**:
- `grep -n "guardActiveEditor\|embeddedOwners\|export function createEmbeddedEditor" src/obsidian/embedded-editor.ts`（47・33・113 行あたり）。`grep -n "releaseActiveEditorGuard" src/main.ts` が 7・155 行（onunload）。`grep -n "registerCommands(" src/main.ts`。
- `grep -n "editMode.editor\|embeddedOwners.add" src/obsidian/embedded-editor.ts`（中の Editor は `embed.editMode.editor`、`embeddedOwners` に入る）。

**作るもの**: 新しいファイル `src/obsidian/embedded-commands.ts`（Obsidian の型に依らない形。単体テストできるように、必要な部分だけの型を自分で書く）:
```ts
import type { EditorView } from '@codemirror/view'
interface CmdLike { id: string; editorCheckCallback?: (checking: boolean, editor: unknown, info: unknown) => boolean | void; editorCallback?: (editor: unknown, info: unknown) => void }
interface CommandsLike { executeCommand: (cmd: CmdLike, evt?: unknown) => boolean }
interface Target { editor: unknown; info: unknown }
const targets = new WeakMap<EditorView, Target>()
/** createEmbeddedEditor が、作った中の view と、その Editor・editMode を覚える */
export function rememberEmbeddedTarget(view: EditorView, editor: unknown, info: unknown): void
/** いまフォーカスがある埋め込みエディタの相手。なければ null（document.activeElement から .cm-editor を探し、EditorView.findFromDOM で view を引く） */
export function focusedEmbeddedTarget(active: Element | null): Target | null
/** executeCommand を差し替える。戻す関数を返す。2 回呼んでも二重に差し替えない（同じ commands には 1 回） */
export function installEmbeddedCommandRouter(commands: CommandsLike, getActive: () => Element | null): () => void
```
差し替えの中身（`executeCommand(cmd, evt)`）:
1. `cmd.id.startsWith('mywork:')` なら元を呼ぶ。
2. `focusedEmbeddedTarget(getActive())` が null なら元を呼ぶ。
3. `cmd.editorCheckCallback` があれば: `cmd.editorCheckCallback(true, t.editor, t.info)` が false なら **何もせず true を返す**（中では使えないコマンド。外へ回さない。外の行が変わるのが NG なので）。true なら `cmd.editorCallback` ではなく `cmd.editorCheckCallback(false, t.editor, t.info)` を呼んで true を返す。
4. `cmd.editorCallback` だけがあれば `cmd.editorCallback(t.editor, t.info)` を呼んで true。
5. どちらも無い（エディタのコマンドでない）なら元を呼ぶ。
6. 中の呼び出しが投げたら、握りつぶさず元の `executeCommand` と同じく `console.error` して false を返す。

**つなぐ場所**: ① `createEmbeddedEditor`（`embedded-editor.ts`、`embeddedOwners.add` のループの直後）で `rememberEmbeddedTarget(view, editMode.editor, editMode)`。② `src/main.ts` の onload で `installEmbeddedCommandRouter(this.app.commands, () => document.activeElement)` の戻り値を覚え、onunload（155 行の `releaseActiveEditorGuard` の次）で呼ぶ。`this.app.commands` が無い・`executeCommand` が関数でないときは何もしない（投げない）。

**場合分け**: ① フォーカスが外 → 元のまま（外のカーソル行に効く。今と同じ）。② フォーカスが中の自前エディタ（`mw-nested`・埋め込みでない。M94 のフォールバック）→ `targets` に無いので元のまま（外に作用する。**既知の制限**。自前の中は Obsidian のコマンドを受けない作りで、キーは `nestedKeymap` が受ける。実装メモと開発の手引きに書く）。③ コマンドパレット（Ctrl+P）から選ぶ → フォーカスはパレットの入力欄なので外が相手（**既知の制限**。仮定-C1: ホットキーの操作だけが対象）。④ 中のエディタが片づけられた後 → `WeakMap` なので自動で消える。⑤ 差し替えを 2 回呼ぶ・戻す関数を 2 回呼ぶ → 二重に動かない・2 回目は何もしない。

**テストの例**（`tests/unit/embedded-commands.test.ts`。偽の `commands`・偽の `EditorView`（`findFromDOM` は `EditorView` の静的メソッドなので、`vi.spyOn(EditorView, 'findFromDOM')` で偽の view を返す）・偽の DOM 要素（`document.createElement('div')` に `.cm-editor` を入れる））:
- 中にフォーカス・`editorCheckCallback` つき（`checking=true` で true を返す）→ 元の `executeCommand` は呼ばれず、`editorCheckCallback(false, 中の editor, 中の info)` が 1 回、戻り値 true。
- 中にフォーカス・`checking=true` が false → どちらの callback も（false で）呼ばれず、元も呼ばれず、true。
- 中にフォーカス・`editorCallback` のみ → `editorCallback(editor, info)` が 1 回。
- 外にフォーカス（`active` が `targets` に無い要素）→ 元が 1 回。
- `id` が `mywork:cycle-check` → 中にフォーカスでも元が 1 回。
- 戻す関数を呼ぶと `commands.executeCommand` が元の関数に戻る。2 回インストールしても、戻したあとは元に戻る（二重ラップにならない）。

**範囲の外**: 実機 E2E・手引き（次の task）。`guardActiveEditor` の変更（そのまま残す）。`mywork:` コマンドの対象の見直し。中の自前エディタ（フォールバック）への対応。Ctrl+P からの実行。

**推奨モデル**: 実装 Sonnet 5.5（medium）／レビュー Sonnet 5.5（low）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [単体] `installEmbeddedCommandRouter`: 中にフォーカスで `editorCheckCallback` つきのコマンド → 元の `executeCommand` を呼ばず、`editorCheckCallback(true…)` が true のとき `editorCheckCallback(false, 中の editor, 中の info)` が 1 回・戻り値 true（`tests/unit/embedded-commands.test.ts`）
- [x] #2 [単体] 中にフォーカスで `checking=true` が false → どの callback も実行されず元も呼ばれない。`editorCallback` のみ → `editorCallback(editor, info)` が 1 回
- [x] #3 [単体] 外にフォーカス・`mywork:` で始まる id・エディタのコマンドでないコマンド → 元の `executeCommand` が 1 回だけ呼ばれる
- [x] #4 [単体] 戻す関数で元に戻る。2 回インストールしても二重にならない。2 回戻しても投げない。`commands` が無い・`executeCommand` が関数でないとき投げない
- [x] #5 [単体] `createEmbeddedEditor` が作った中の view で `focusedEmbeddedTarget` が答える（`tests/unit/embedded-editor.test.ts` に 1 件。偽の環境で `rememberEmbeddedTarget` が呼ばれ、`editMode.editor` と `editMode` が相手になる）
- [x] #6 [静的] `npm run check`・`npm run test:unit` が終了コード 0。`src/main.ts` の onload でインストール、onunload で戻している（`grep -n "installEmbeddedCommandRouter" src/main.ts` が 2 件以上）
- [x] #7 [確認] 実装メモに、既知の制限（自前の中のエディタ・Ctrl+P）が 2 行で書かれている
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 40 分（開始 18:08）
1. embedded-commands.ts → 2. createEmbeddedEditor に rememberEmbeddedTarget → 3. main.ts の onload・onunload → 4. 単体
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: guardActiveEditor 47・releaseActiveEditorGuard は main.ts 155 行。単体 embedded-commands.test.ts 8 件・embedded-editor.test.ts に 1 件（AC5）。
単体全体: 639 通る・15 失敗。15 失敗は parser dist 更新（M97）の影響（bridge-dashboard 3・bridge-gantt 5・bridge-myview 1・bridge-weekly 2・inbox 2・jump 2。この task のファイルではない。M99 で直す）。check の型エラー 6 件も同じ原因で、embedded 関連は 0。AC#6 の「check・単体が 0」は M99 のあとに満たす。
- 既知の制限（AC#7）: (1) 自前の中のエディタ（埋め込みでないフォールバック）は targets に無いので、Obsidian のエディタのコマンドは外に作用する。キーは nestedKeymap が受ける。(2) コマンドパレット（Ctrl+P）から選ぶとフォーカスがパレットの入力欄なので外が相手（仮定-C1: ホットキーの操作だけが対象）。
- 仮定: callback が投げたら console.error して false。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
src/obsidian/embedded-commands.ts を足し、app.commands.executeCommand を差し替えて、フォーカスが埋め込みエディタの中のとき、Obsidian のエディタのコマンドを中の Editor・editMode に作用させる（mywork: は対象外・使えないコマンドは外へ回さない）。createEmbeddedEditor が相手を覚え、main.ts が onload で入れ onunload で戻す。単体 9 件。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-09 23:06・obsidianExt 12/09）

- 判定: 合格（必須の指摘なし）
- 見たもの: コミット d409c84（署名 Co-Authored-By: Claude Opus 5.5 を確認）。src/obsidian/embedded-commands.ts・src/main.ts・tests/unit/embedded-commands.test.ts（8 件合格・一件で動かした）。`npm run check` 0、`npm run test:unit` 667 件合格。`installEmbeddedCommandRouter` は main.ts に 2 件（onload・onunload）。
- 壊して確かめ: editorCheckCallback(false…) の呼び出しを外すと、AC1 が落ちた。元に戻し、src/obsidian の差分 0 行。
- 仮定: 「Ctrl+P からの実行は外のまま」は、範囲の外・既知の制限に記録あり。getActiveFile() は外のまま。
- まとめ: AC#1〜#7 を満たす。既知の制限 2 つ（自前の中のエディタ・Ctrl+P）は実装メモに 2 行で書いてある。
