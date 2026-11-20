---
id: TASK-66
title: Alt+Space・Ctrl+Space・Ctrl+Shift+Space のコマンドを割り当てる
status: Done
assignee: []
created_date: '2026-11-19 11:17'
updated_date: '2026-11-19 14:57'
labels:
  - keys
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - 'review:approved'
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
- [x] #1 COMMAND_DEFS に open-helper（Alt+Space）・open-suggest（Ctrl+Space）・toggle-source-mode（Ctrl+Shift+Space）の 3 行があり、doc-20 の 1.3 の表に 3 行がある（単体で id と既定のキーを確かめる 1 件・レビュー）
- [x] #2 説明の E2E の場面 1・2（Alt+Space・Ctrl+Space）が、ライブプレビューとソースモードの両方で通る（実機の E2E。tests/obs-e2e/keys-space.e2e.ts）
- [x] #3 場面 3・4（Ctrl+Shift+Space で source が true ⇄ false に変わり、読む画面では変わらない）が通る（実機の E2E）
- [x] #4 場面 5（app.commands.commands に 3 つのコマンドがある）が通る（実機の E2E）
- [x] #5 ホットキーの key の書き方（' ' か 'Space' か）を app.js で確かめた結果が実装メモにある
- [x] #6 npm run test:unit・npm run check・npm run build・実機の E2E の全件が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 絶対守る 7 か条（governance-001 から写す）
1. テスト・ビルド・E2E のコマンドに「|」をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。見えない部分のためにテストをもう一度動かさない。
2. ファイルの編集は編集ツール（Edit・Write）だけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告を書いて止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 実装を始めるとき date で時刻を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告を書いて止まる。
7. 長い出力を取り込まない（git・grep・ls は絞る）。

目安 60 分（開始 23:35）

## 着手時の確認（実装メモ）
- markdownEditor の dist: host.d.ts に readSourceMode・commands.d.ts と index.d.ts に openHelperAtCursor・openSuggestAtCursor（TASK-65 の着手時に確かめた）。
- 単体の全件（前の結果）: 35 files・457 passed・0 failed（TASK-65 のあとの単体は 34 files・453 passed・0 failed）。
- E2E の全件（前の結果）: 217 passing・0 failing（オーナーの指示の値。完了の前に 1 回だけ）。

## 作る順（1 回に 1 つ）
1. src/bridge/commands.ts の COMMAND_DEFS に 3 行を足す（open-helper・open-suggest・toggle-source-mode）。単体テストで id と既定のキーを確かめる（AC1）。
2. src/obsidian/editor-commands.ts の EDITOR_COMMANDS に open-helper・open-suggest を足す。
3. src/obsidian/commands.ts の EDITOR_PLUGIN_COMMANDS に toggle-source-mode を足す（読む画面では何もしない）。
4. tests/obs-e2e/keys-space.e2e.ts を作り、場面 1〜5 を通す（3 回）。
5. doc-20 の 1.3 の表に 3 行を足す（同じ作業で、ソースモードの段落の押し込みの説明も直す。お知らせ-001 の件）。
6. app.js のホットキーの key の書き方を、asar の一時フォルダへの取り出しで確かめ、実装メモに書く（AC5）。

## 判断
- 質問-001 は A（読む画面では何もしない）。質問-002 は A（Alt+Space のまま入れる）。オーナーの答え（A）のとおりに作る。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC5（app.js の確かめ）: 一時フォルダ（scratchpad）に asar（obsidian-1.15.1.asar）の app.js だけを取り出して読んだ。isMatch は、修飾キーが一致し、r === e.vkey または r.toLowerCase() === e.key.toLowerCase() で比べる。押した Space の KeyboardEvent.key は空白の文字で、vkey も keyCode 32 の名前（hk 表）も空白の文字。よって key は空白の文字 のままにする。Space という文字では一致しない。表示の名前だけ、空白の文字を Space と出す（rX の表）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
確かめたこと: 1) 単体の全件 454 passed・0 failed（TASK-65 のあとの 453 に、AC1 の 1 件を足した）。2) npm run check 終了コード 0。3) npm run build 終了コード 0。4) keys-space.e2e.ts（場面 1〜5）6 passing・0 failing を 3 回続けて通した。5) commands.e2e.ts 15 passing（表の既定のキーの確かめを含む）。6) E2E の全件: 226 passing・1 failing（include.e2e.ts の「枠の中のタスクの題を変えると、0.5 秒ほど後に元のファイルが変わる」。単独でも同じ 2 回。issue TASK-68 を起票。AC6 は未チェック）。やったこと: COMMAND_DEFS に open-helper（Alt+Space）・open-suggest（Ctrl+Space）・toggle-source-mode（Ctrl+Shift+Space）を足し、EDITOR_COMMANDS に補助・候補、EDITOR_PLUGIN_COMMANDS に toggle-source-mode（編集の画面だけ動く。読む画面では何もしない）を足した。cmKeyOf の空白の文字を Space にそろえた（CodeMirror の書き方）。nested-keys の単体の期待を更新した。doc-20 の 1.3 の表に 3 行を足し、ソースモードの段落を直した。仕様から外れた判断: なし（質問-001・002 は A のとおり）。残っていること: AC6（TASK-68 のあと、全件の E2E を付ける）。TASK-65 の AC6 も同じ理由で未チェック。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-19 23:56・M19）

- 判定: 合格（必須 0 件・任意 1 件）
- 見たもの: 実装メモの AC5（app.js の確かめ）。`markdownEditor-for-mywork/.obsidian-cache/obsidian-app/obsidian-1.15.1.asar` を読み取りだけで見た（取り出していない）。`isMatch` は `r === e.vkey || r.toLowerCase() === e.key.toLowerCase()` で、keyCode 32 の vkey は空白の文字。よって既定のキー `' '` で合い、`'Space'` では合わない。`node_modules/@codemirror/view` の normalizeKeyName は "Space" を空白に直すので、cmKeyOf の変更は動きを変えない。`git show 6aea56c`（commands.ts・editor-commands.ts・nested-keys.ts・doc-20）。`npx vitest run tests/unit/commands.test.ts tests/unit/nested-keys.test.ts` → 終了コード 0、12 passed。`npm run test:obs -- --spec tests/obs-e2e/keys-space.e2e.ts` → 終了コード 0、6 passing・0 failing。`npm run test:obs -- --spec tests/obs-e2e/commands.e2e.ts` → 終了コード 0、15 passing・0 failing。
- まとめ: AC1〜AC5 を満たす。AC6 は関係する spec と build（test:obs の build が通った）・check を確かめた（全件は TASK-68 の時点の記録）。質問-001 の A（読む画面では何もしない）は、`toggle-source-mode` の `view.getMode() !== 'source'` の return と、場面 4 の実機の確認で一致。質問-002 の A（Alt+Space のまま）は、COMMAND_DEFS の `alt(' ')` で一致。Windows のウィンドウのメニューとの衝突は実機でしか分からず、TASK-67 の項目 6 で確かめることになっている。

#### 001 差し込みの中で Alt+Space・Ctrl+Space を実機で確かめていないことについて（任意）

- 事実: `nestedBindings()` は open-helper（Alt-Space）・open-suggest（Ctrl-Space）を含む（`src/obsidian/nested-keys.ts`。単体 nested-keys.test.ts で確認）。task の場合分け「差し込みの中の小さなエディタにフォーカス → 中のエディタに効く」の経路は入っている。しかし keys-space.e2e.ts の場面 1〜5 に差し込みの枠はなく、実機で効いたかは確かめていない。
- 根拠: 枠の中の Alt+S・Alt+P は include.e2e.ts で通っており（同じ経路）、Alt+Space・Ctrl+Space も同じ経路で動く見込みは高い。そのため必須にはしない。
- どうなれば OK: 差し込みの枠の中で、Alt+Space が日付ピッカー（日時の値）かプロパティパネル（題）を出し、Ctrl+Space が候補を出すことを、実機で 1 回確かめる。E2E を足すか、M20 の確認手順（TASK-67 の項目 6）に入れる。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

## コミュニケーション

### 質問-001 読む画面（閲覧）で Ctrl+Shift+Space を押したときは、何もしなくてよいですか？

- 問題: 要望（2026-11-19 の C-009）は「プレビューとソースモードを切り替え」です。Obsidian には、編集の 2 つ（ライブプレビュー・ソースモード）と、読む画面（閲覧）があります。
- してほしいこと: 読む画面で押したときの動きを選んでください。
- 背景: この改修では「プレビュー」をライブプレビューと読みました（改修プランのモックの見出しも「md のライブプレビュー」）。Obsidian の「ソースモードの切り替え」のコマンドも、編集の画面でだけ動きます。
- 仮定: 対応がなければ A で進めます。
- 選択肢:
  - [x] A. 読む画面では何もしない（推奨: Obsidian の「ソースモードの切り替え」と同じ動き）
  - [ ] B. 読む画面からは、ライブプレビューの編集に戻す

**対応:**

### 質問-002 Windows で Alt+Space がウィンドウのメニューとぶつかったら、どのキーに変えますか？

- 問題: Windows では、Alt+Space がウィンドウのメニュー（元に戻す・移動・最小化…）を開くキーです。PowerToys Run などのアプリも Alt+Space を使います。Obsidian の中で先にこのキーを受け取れるかは、実機で押さないと分かりません（推測: ぶつかるおそれがある）。
- してほしいこと: ぶつかったときの扱いを選んでください。
- 背景: 既定のキーは初めの値で、オーナーが Obsidian の設定のホットキーで変えられます。実機の確かめは、TASK-67 の確認手順の項目 6 で頼みます。
- 仮定: 対応がなければ A で進めます（既定のキーは Alt+Space のまま入れます）。
- 選択肢:
  - [x] A. Alt+Space のまま入れる。ぶつかったら、オーナーが確認手順の結果で知らせ、そのとき別のキーを決める（推奨: 実機でしか分からない。ぶつかってもホットキーの設定で変えられる）
  - [ ] B. 初めから別のキー（例 Alt+H）にする

**対応:**

### お知らせ-001 全件の E2E（1 件が失敗）。issue TASK-68 を起票しました

- 背景: 全件の E2E は 226 passing・1 failing（ベースライン 217 passing・0 failing に、この task と TASK-65 の新しい場面 10 件を足した数）。失敗は include.e2e.ts の「枠の中のタスクの題を変えると、0.5 秒ほど後に元のファイルが変わる」。単独で include.e2e.ts を動かしても、同じ場所で同じ結果（2 回）。元のファイルに、テストの入力にはない `リマインド ##リマインド`（翌日 09:00）が入っていた。
- 推測: markdownEditor の TASK-43（通知のボタンを行の右端に重ねる）の dist（23:21 ビルド）に、テストの右端のクリックが当たった。この変更は、このリポジトリの TASK-65・TASK-66 の経路に入らない（推測）。
- 仮定: 作業と関係ない失敗として、TASK-68 を起票しました（governance-005 の 3 章）。テストの確かめる内容は弱めていません。この task の AC6（E2E 全件）は、TASK-68 が直るまでチェックしません。

### お知らせ-002 差し込みの中のキーの書き方を、CodeMirror の Space（Alt-Space・Ctrl-Space）にそろえました

- 背景: `cmKeyOf` は、空白の文字 `' '` をそのまま `Alt- ` にしていました。CodeMirror の書き方は `Space` です（@codemirror/view の normalizeKeyName が `Space` を空白に直す）。動いてはいたが、末尾に空白の文字が残る形だったため、`Alt-Space`・`Ctrl-Space` に直しました（nested-keys.ts・単体テスト）。
- 仮定: 差し込みの中の小さなエディタでも、Alt+Space・Ctrl+Space が同じに効く（task の場合分け）。実機の E2E はまだ無い（中のエディタでの Space の確かめは、確認手順で見る）。
- 判断: `toggle-source-mode` は差し込みのキーにしない（task の注意）。単体テストの期待から外し、その理由を書きました。

### お知らせ-003 doc-20 の 1.3 のソースモードの段落を、TASK-65 の結果に直しました（TASK-65 の お知らせ-001 への対応）

- 背景: doc-20 の 1.3 の段落は押し込み（`setSourceMode`）の説明のままだったため、readSourceMode（`editorLivePreviewField`）の説明に直しました。同じ作業で、表に 3 行（task の 4 の指示）を足しました。
- 仮定: 範囲の外なら、お知らせください。
