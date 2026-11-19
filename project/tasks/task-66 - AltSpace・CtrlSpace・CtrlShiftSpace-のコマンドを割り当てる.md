---
id: TASK-66
title: Alt+Space・Ctrl+Space・Ctrl+Shift+Space のコマンドを割り当てる
status: To Do
assignee: []
created_date: '2026-11-19 11:17'
labels:
  - keys
  - 'review:unreviewed'
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
milestone: m-18
dependencies: []
references:
  - doc-26
  - project/docs/plans/obsidian-check-plan-report_20261119.html
  - src/bridge/commands.ts
  - src/obsidian/commands.ts
  - src/obsidian/editor-commands.ts
  - src/obsidian/nested-keys.ts
  - >-
    /home/progp/workspace/for-mywork/markdownEditor-for-mywork/project/tasks/task-42
    - カーソルの場所で補助と候補を開くコマンドと、デモのキーを作る.md
priority: medium
ordinal: 66000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの追加の要望（2026-11-19。改修プランのコメント C-009）:「alt+space でヘルパー表示、ctrl+space でサジェスト表示のショートカットを割り当てて。これはプレビューでもソースモードでも同じで」「ctrl+shift+space でプレビューとソースモードを切り替えられるようにして」。改修プラン `project/docs/plans/obsidian-check-plan-report_20261119.html` の 6 章・モック 5。部品の側のコマンド（`openHelperAtCursor`・`openSuggestAtCursor`）は markdownEditor の M17（TASK-42）で作る。この task は、Obsidian のコマンドと既定のキーにする。

**今の状態（2026-11-19 に確かめた）**:
- `src/bridge/commands.ts` の 24〜53 行の `COMMAND_DEFS` が、コマンドの id・名前・既定のキー（`hotkey`）・`scope`（`editor`／`app`）の表。`src/obsidian/commands.ts` の `registerCommands` がこの表から `addCommand` する（エディタのコマンドは `editorCheckCallback`）。`src/obsidian/editor-commands.ts` の `EDITOR_COMMANDS` が、id → markdownEditor のコマンドの対応。
- `src/obsidian/nested-keys.ts`: `EDITOR_COMMANDS` にあって既定のキーがあるコマンドは、差し込みの中の小さなエディタにも、CodeMirror のキーとして自動で入る（`nestedBindings`）。
- Obsidian 1.15.1 の本体には、ソースモードの切り替えのコマンド `editor:toggle-source` があり（既定のキーなし）、中身は `const s = view.getState(); s.source = !s.source; leaf.setViewState({ type: 'markdown', state: s, active: true }); app.workspace.requestSaveLayout()`（2026-11-19 に `app.js` で読んだ）。編集のモード（`view.getMode() === 'source'`。ライブプレビューとソースモードの両方）のときだけ動く。
- 本体の表示の表は、キー `' '`（空白）を「Space」と表示する（`app.js` の `" ":"Space"`）。推測: ホットキーの `key` は `' '` で書く。

**変える場所**:
1. `src/bridge/commands.ts` の `COMMAND_DEFS` に 3 行を足す（`keyword-suggest` の行の後ろ）:
   - `{ id: 'open-helper', name: 'カーソルの場所の補助を開く（日付・プロパティ）', hotkey: alt(' '), scope: 'editor' }`
   - `{ id: 'open-suggest', name: 'カーソルの場所の候補を開く', hotkey: { modifiers: ['Ctrl'], key: ' ' }, scope: 'editor' }`
   - `{ id: 'toggle-source-mode', name: 'ライブプレビューとソースモードを切り替える', hotkey: { modifiers: ['Ctrl', 'Shift'], key: ' ' }, scope: 'editor' }`
   - `alt(' ')` が今の `alt()` の形で書けないときは、`{ modifiers: ['Alt'], key: ' ' }` と書く。
2. `src/obsidian/editor-commands.ts` の `EDITOR_COMMANDS` に `'open-helper': openHelperAtCursor`・`'open-suggest': openSuggestAtCursor` を足す（`mywork-md-editor` から import）。どちらも false を返したときは、何もしない（知らせも出さない。下の質問-001 の仮定）。
3. `src/obsidian/commands.ts` の `EDITOR_PLUGIN_COMMANDS` に `'toggle-source-mode'` を足す。中身: アクティブな `MarkdownView` を `plugin.app.workspace.getActiveViewOfType(MarkdownView)` で取り、ないか `view.getMode() !== 'source'`（読む画面）なら何もしない。あれば Obsidian 本体の `editor:toggle-source` と同じに `const s = view.getState(); s.source = !s.source; void view.leaf.setViewState({ type: 'markdown', state: s, active: true }); plugin.app.workspace.requestSaveLayout()`。`toggle-source-mode` は `EDITOR_COMMANDS` に入れない（差し込みの中の小さなエディタのキーにしない）。
4. `project/docs/specs/doc-20 - spec-001_obsidian-integration.md` の 1.3 の表に 3 行を足す。

**場合分け**:
- ライブプレビューでもソースモードでも、Alt+Space・Ctrl+Space は同じに働く（部品のコマンドが同じ）。
- 読む画面（閲覧）で Ctrl+Shift+Space → 何もしない（下の質問-002 の仮定）。
- 差し込みの中の小さなエディタにフォーカス → Alt+Space・Ctrl+Space は中のエディタに効く（`commandTarget` と `nestedBindings` が今の仕組みで渡す）。Ctrl+Shift+Space は外のノートのモードを切り替える。
- オーナーがホットキーの設定でキーを変えた → Obsidian の決まりどおり、変えたキーで動く（既定のキーは初めの値だけ）。

**守ること**: 今あるコマンドとキーを変えない。オーナーの Vault を読まない・書かない。

**範囲の外**: Windows で Alt+Space がウィンドウのメニュー（元に戻す・移動・最小化…）とぶつかるかの確かめ（M20 の確認手順でオーナーが確かめる。下の作業依頼-001）。部品の中身（markdownEditor の TASK-42）。

**呼ぶ相手の確認事項**: ① ホットキーの `key` の書き方（`' '` か `'Space'` か）は、推測。実装の AI は、`~/workspace/for-mywork/markdownEditor-for-mywork/.obsidian-cache/obsidian-app/obsidian-1.15.1.asar` を一時フォルダに取り出し、`app.js` でホットキーと押したキーを比べる処理（`Keymap` の `matchModifiers` の近く。`.key` を読む所）を grep して確かめ、実装メモに書く。② `app.js` に `@codemirror/autocomplete` のキー（`{key:"Ctrl-Space",run:…}`）が入っている。Markdown のエディタに入っているかは確かめていない（推測: 入っていない）。下の E2E の場面 2 で、Ctrl+Space で mywork の候補が開くことを確かめる。

**E2E の場面**（`tests/obs-e2e/keys-space.e2e.ts` を新しく作る。テスト用の md はテストの中で作って消す。キーは WebDriver の `browser.keys`）:
1. ライブプレビューで、`@期限:` の値の中にカーソル → Alt+Space → 日付ピッカーが出る。ソースモードでも同じ。
2. タスクの題の終わりにカーソル → Ctrl+Space → `##` の候補が出る。ソースモードでも同じ。
3. ライブプレビューで Ctrl+Shift+Space → `view.getState().source` が true（ソースモード）。もう一度 → false。
4. 読む画面で Ctrl+Shift+Space → モードが変わらない。
5. `app.commands.commands` に `mywork:open-helper`・`mywork:open-suggest`・`mywork:toggle-source-mode` がある。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 COMMAND_DEFS に open-helper（Alt+Space）・open-suggest（Ctrl+Space）・toggle-source-mode（Ctrl+Shift+Space）の 3 行があり、doc-20 の 1.3 の表に 3 行がある（単体で id と既定のキーを確かめる 1 件・レビュー）
- [ ] #2 説明の E2E の場面 1・2（Alt+Space・Ctrl+Space）が、ライブプレビューとソースモードの両方で通る（実機の E2E。tests/obs-e2e/keys-space.e2e.ts）
- [ ] #3 場面 3・4（Ctrl+Shift+Space で source が true ⇄ false に変わり、読む画面では変わらない）が通る（実機の E2E）
- [ ] #4 場面 5（app.commands.commands に 3 つのコマンドがある）が通る（実機の E2E）
- [ ] #5 ホットキーの key の書き方（' ' か 'Space' か）を app.js で確かめた結果が実装メモにある
- [ ] #6 npm run test:unit・npm run check・npm run build・実機の E2E の全件が終了コード 0
<!-- AC:END -->

## コミュニケーション

### 質問-001 読む画面（閲覧）で Ctrl+Shift+Space を押したときは、何もしなくてよいですか？

- 問題: 要望（2026-11-19 の C-009）は「プレビューとソースモードを切り替え」です。Obsidian には、編集の 2 つ（ライブプレビュー・ソースモード）と、読む画面（閲覧）があります。
- してほしいこと: 読む画面で押したときの動きを選んでください。
- 背景: この改修では「プレビュー」をライブプレビューと読みました（改修プランのモックの見出しも「md のライブプレビュー」）。Obsidian の「ソースモードの切り替え」のコマンドも、編集の画面でだけ動きます。
- 仮定: 対応がなければ A で進めます。
- 選択肢:
  - [ ] A. 読む画面では何もしない（推奨: Obsidian の「ソースモードの切り替え」と同じ動き）
  - [ ] B. 読む画面からは、ライブプレビューの編集に戻す

**対応:**

### 質問-002 Windows で Alt+Space がウィンドウのメニューとぶつかったら、どのキーに変えますか？

- 問題: Windows では、Alt+Space がウィンドウのメニュー（元に戻す・移動・最小化…）を開くキーです。PowerToys Run などのアプリも Alt+Space を使います。Obsidian の中で先にこのキーを受け取れるかは、実機で押さないと分かりません（推測: ぶつかるおそれがある）。
- してほしいこと: ぶつかったときの扱いを選んでください。
- 背景: 既定のキーは初めの値で、オーナーが Obsidian の設定のホットキーで変えられます。実機の確かめは、TASK-67 の確認手順の項目 6 で頼みます。
- 仮定: 対応がなければ A で進めます（既定のキーは Alt+Space のまま入れます）。
- 選択肢:
  - [ ] A. Alt+Space のまま入れる。ぶつかったら、オーナーが確認手順の結果で知らせ、そのとき別のキーを決める（推奨: 実機でしか分からない。ぶつかってもホットキーの設定で変えられる）
  - [ ] B. 初めから別のキー（例 Alt+H）にする

**対応:**
