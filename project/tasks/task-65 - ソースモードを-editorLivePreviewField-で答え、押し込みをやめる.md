---
id: TASK-65
title: ソースモードを editorLivePreviewField で答え、押し込みをやめる
status: Done
assignee: []
created_date: '2026-11-19 11:17'
updated_date: '2026-11-19 14:57'
labels:
  - source-mode
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - 'review:approved'
milestone: m-18
dependencies:
  - TASK-63
references:
  - doc-26
  - project/docs/plans/obsidian-check-plan-report_20261119.html
  - src/obsidian/source-mode.ts
  - src/obsidian/editor-host.ts
  - src/features/source-mode.ts
  - tests/obs-e2e/source-mode.e2e.ts
  - >-
    /home/progp/workspace/for-mywork/markdownEditor-for-mywork/project/tasks/task-41
    - ソースモードを、ホストが答える値で取引のたびに読む.md
priority: high
ordinal: 65000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 実機確認（2026-11-19）で、ソースモードなのにタスクの箱が出て、小さくした文字が戻らなかった（改修プラン `project/docs/plans/obsidian-check-plan-report_20261119.html` の 3 章・モック 3）。開き直すと直った（オーナーの確認 C-007）ので直接の原因は「6 個ずつ出る」の残った部品だが、今の作りは、拡張がレイアウトの変更・タブの切り替えのたびに、ソースモードかどうかを各エディタに押し込む（`setSourceMode`）。押し込みが届かない道（残った部品・新しいタブ・分割・Obsidian の設定の既定のモード）がある。オーナーの答え（2026-11-19）で、押し込みをやめ、エディタの部品が Obsidian の値を取引のたびに読む作りにする。部品の側は markdownEditor の M17（TASK-41。`EditorHost.readSourceMode`）で作る。

**今の状態（2026-11-19 に確かめた）**:
- `src/obsidian/source-mode.ts`: `syncSourceMode` が全部の Markdown の葉に `setSourceMode(cm, isSourceState(view.getState()))` を呼ぶ。`registerSourceMode` が `layout-change`・`active-leaf-change`・`onLayoutReady` で呼ぶ。`src/main.ts` の 90 行が `registerSourceMode(this)` を呼ぶ。
- `src/obsidian/editor-host.ts` の 34〜37 行: `isSourceMode(state)` は、`state.field(editorInfoField)` の持ち主が `MarkdownView` のとき `isSourceState(owner.getState())`（`src/features/source-mode.ts`）。
- Obsidian の公開の API に `editorLivePreviewField`（`obsidian.d.ts` の 3943 行。ライブプレビューのとき true の StateField）がある。推測: Obsidian はモードを変えるとき、この値を同じ取引で変える（本体の `updateOptions` が reconfigure と一緒に値を送っている。2026-11-19 に `app.js` で読んだ）。
- `tests/obs-e2e/source-mode.e2e.ts` が、ソースモードで箱・ラベル・チップが消え、戻すと元に戻ることを確かめている（AC2・AC3）。

**着手の前に確かめること**: markdownEditor の `dist/` に `readSourceMode` があること（`grep -c "readSourceMode" node_modules/mywork-md-editor/dist/*.d.ts`）。0 なら markdownEditor の直下で `npm run build` だけを動かしてよい。それでも 0 なら止まって `お知らせ` を書く（markdownEditor の M17 が終わっていない）。

**変える場所と、変える前と後**:
1. `src/obsidian/editor-host.ts` に `readSourceMode(state: EditorState): boolean` を足す。中身: エディタの持ち主（`state.field(editorInfoField, false)`）が `MarkdownView` でない（差し込みの中の小さなエディタなど）→ false。そうでないとき → `!(state.field(editorLivePreviewField, false) ?? true)`（ライブプレビューの値が false ならソースモード。値がない state はライブプレビューとして扱う）。`editorLivePreviewField` は `obsidian` から import する。
2. `isSourceMode(state)` は、`readSourceMode(state)` を返すように直す（初めの値も同じ値にする）。`isSourceState` を使う所がほかになければ、`src/features/source-mode.ts` の `isSourceState` とその単体テストを消す（`grep -rn isSourceState src tests` で確かめる）。
3. `src/obsidian/source-mode.ts`（押し込み）を消し、`src/main.ts` の `registerSourceMode(this)` の呼び出しと import を消す。
4. `project/docs/development/doc-21 - development-001_architecture.md` の、ソースモードの伝え方の説明（`grep -n "registerSourceMode\|syncSourceMode\|setSourceMode" project/docs/development/*.md` で探す）を、「部品が `host.readSourceMode` で `editorLivePreviewField` を読む」に直す。

**場合分け**: ライブプレビュー → false。ソースモード → true。読む画面（閲覧）→ エディタがないので関係しない。差し込みの中の小さなエディタ → false（今と同じ）。新しいタブ・分割で開いた → 開いたときの値（Obsidian の既定のモードの設定に従う）。

**守ること**: ソースモードでの見た目（何を出し、何を出さないか）を変えない。オーナーの Vault を読まない・書かない。

**範囲の外**: ショートカット（同じマイルストーンの次の task）。

**E2E の場面**（`tests/obs-e2e/source-mode.e2e.ts` に足す。今の AC2・AC3 はそのまま通ること）:
1. ソースモードで、`.cm-line.mw-meta-app`・`.cm-line.mw-quote-line`・`.cm-line.mw-raw-line` の行が 0 本（小さい字の行がない）、状態の箱 `[data-testid="mw-state"]` が 0 個。
2. ソースモードのノートを、新しいタブで同じファイルとして開く（`app.workspace.getLeaf('tab').openFile(file, { state: { mode: 'source', source: true } })`）→ その葉でも 1 と同じ。
3. 分割（`app.workspace.getLeaf('split')`）で開いたライブプレビューの葉では、箱が出る（ソースモードの葉と混ざらない）。
4. Obsidian の設定の既定のモードをソースにして（`app.vault.setConfig('livePreview', false)`。テストの最後に元に戻す）新しく開いたノート → 1 と同じ。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 着手のときに、markdownEditor の dist に readSourceMode があることを確かめ、確かめたコマンドと結果が実装メモにある
- [x] #2 ソースモードで .cm-line.mw-meta-app・.cm-line.mw-quote-line・.cm-line.mw-raw-line の行が 0 本、状態の箱が 0 個。新しいタブで同じファイルをソースモードで開いた葉でも同じ（実機の E2E）
- [x] #3 分割で開いたライブプレビューの葉では箱が出て、Obsidian の既定のモードをソースにして開いたノートでは箱が 0 個（実機の E2E。設定はテストの最後に戻す）
- [x] #4 今の source-mode.e2e.ts の AC2・AC3 がそのまま通る（実機の E2E）
- [ ] #5 src/obsidian/source-mode.ts がなく、src/main.ts に registerSourceMode がなく、doc-21 のソースモードの伝え方の説明が readSourceMode に直っている（レビュー）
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

目安 60 分（開始 23:27）

## 着手時の確認（実装メモ）
- markdownEditor の dist（node_modules/mywork-md-editor は markdownEditor の直下へのシンボリックリンク）: grep -c readSourceMode の host.d.ts が 1。openHelperAtCursor・openSuggestAtCursor は commands.d.ts と index.d.ts に 1 ずつ。build は動かさなくてよい（dist は 23:21 のビルドのまま）。
- 単体の全件（前の結果）: 35 files・457 passed・0 failed（終了コード 0）。
- E2E の全件（前の結果）: 217 passing・0 failing（オーナーの指示の値。完了の前に 1 回だけ動かす）。

## 作る順（1 回に 1 つ）
1. src/obsidian/editor-host.ts に readSourceMode(state) を足す。isSourceMode は readSourceMode を返す。E2E の source-mode.e2e.ts の AC2・AC3 で確かめる。
2. src/obsidian/source-mode.ts と src/main.ts の registerSourceMode を消す。isSourceState と単体テストは、ほかで使っていないことを grep で確かめてから消す。
3. source-mode.e2e.ts に場面 1〜4 を足し、この 1 ファイルを 3 回通す。
4. doc-21（development-001_architecture）の伝え方の説明を直す。
5. 単体・check・build・この spec を確かめてから、TASK-65 を 1 件コミットする。

## 判断
- 読む値は、ライブプレビュー（editorLivePreviewField）が false のときだけソースモード。値がない state はライブプレビューとして扱う（?? true）。
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
確かめたこと: 1) markdownEditor の dist（node_modules の参照先）の host.d.ts に readSourceMode が 1 件。2) 単体 npm run test:unit 453 passed・0 failed。3) npm run check 終了コード 0。4) npm run build 終了コード 0。5) tests/obs-e2e/source-mode.e2e.ts（既存の AC2〜AC6 と、新しい場面 1〜4）を 3 回続けて 9 passing・0 failing。やったこと: editor-host.ts に readSourceMode（editorLivePreviewField を読む）を足し、isSourceMode はそれを返す。押し込み（src/obsidian/source-mode.ts）と main.ts の登録、isSourceState（src/features/source-mode.ts）と単体テストを消す。doc-21 のファイル一覧と ObsidianEditorHost の説明を直す。仕様から外れた判断: なし。残っていること: AC5 のレビュー、AC6 の E2E 全件（マイルストーン完了の前に 1 回。お知らせ-004）、doc-20 の 1.3 の段落（お知らせ-001）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-19 23:56・M19）

- 判定: 合格（必須 0 件・任意 0 件）
- 見たもの: 実装メモの着手時の確認（`node_modules/mywork-md-editor/dist/host.d.ts` に readSourceMode が 1 件）。`git show bbcea1c`（editor-host.ts・main.ts・削除の 2 ファイル・doc-21・source-mode.e2e.ts）。markdownEditor の `src/state/source-mode.ts`（取引のたびに readSourceMode を読む）。`grep` で registerSourceMode・syncSourceMode・setSourceMode・isSourceState が src・tests に残っていないことを確かめた。`npm run test:obs -- --spec tests/obs-e2e/source-mode.e2e.ts` → 終了コード 0、9 passing・0 failing。`npm run check` → 終了コード 0（0 errors）。単体は commands・nested-keys の 2 ファイルで 12 passed（全件の 453 件は実装 AI の記録）。
- まとめ: AC1〜AC4 と AC6 を満たす（AC6 の全件 E2E は、TASK-68 の時点の記録 227 passing・0 failing を確かめた）。AC5 もコードと doc で満たす（src/obsidian/source-mode.ts なし、main.ts に registerSourceMode なし、doc-21 は readSourceMode に直っている）。レビューで見ること（新しいタブ・分割・既定のモード）は、場面 2〜4 の実機の E2E で、ソースモードの葉の状態の箱が 0 個のまま。判断 `?? true` は実装メモにあり妥当。AC5 のチェックは付けていない（レビュー AI は AC のチェックをしない。指揮 AI か実装 AI が `--check-ac`）。

## コミュニケーション

### お知らせ-001 doc-20 の 1.3 の「ソースモード」の段落が、押し込みの説明のまま残っています

- 背景: doc-20（spec-001）の 1.3 の「エディタのソースモード（M15 の TASK-55）」の段落は、`setSourceMode` を呼ぶ押し込みの説明のままです。この task の範囲は doc-21 なので、spec には触っていません（今の作りは、部品が `readSourceMode` で `editorLivePreviewField` を読む）。
- 仮定: spec の段落は、同じ 1.3 の表を直す TASK-66 の中で直します。範囲の外なら、お知らせください。

### お知らせ-002 単体テスト tests/unit/source-mode.test.ts を消しました

- 背景: `isSourceState` は、押し込み（`src/obsidian/source-mode.ts`）と `ObsidianEditorHost` の `isSourceMode` でだけ使っていました。両方をやめたので、`src/features/source-mode.ts` と単体テスト 4 件を消しました（単体は 457 → 453 件。失敗 0）。
- 仮定: 機能がなくなったので、テストも消すのが正しいと判断しました（task の手順 2 のとおり）。

### お知らせ-003 build が main.js と styles.css を書き換えます（オーナーの未コミットの差分）

- 背景: `npm run build`（`npm run test:obs` の前にも動く）が、tracked の main.js・styles.css を書き換えます。着手の時点の未コミットの差分（main.js 138 行・styles.css 4 行）は、scratchpad に退避しました（owner-main.js.bak・owner-styles.css.bak）。コミットには入れていません。
- 仮定: 作業の最後に、退避したオーナーの版を main.js・styles.css に戻します。

### お知らせ-004 実機の E2E の全件は、マイルストーンの完了の前に 1 回だけ動かします

- 背景: オーナーの指示により、全件（前の結果 217 passing・0 failing）は完了の前に 1 回です。この task の AC6 のうち E2E の全件は、TASK-66 のあとの全件の結果で付けます（それまでは未チェック）。
- 仮定: AC6 の単体・check・build は、この task で確かめました。
