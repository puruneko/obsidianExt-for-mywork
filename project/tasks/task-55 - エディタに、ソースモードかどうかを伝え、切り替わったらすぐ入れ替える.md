---
id: TASK-55
title: エディタに、ソースモードかどうかを伝え、切り替わったらすぐ入れ替える
status: Implemented
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 10:47'
labels:
  - 'review:unreviewed'
  - editor
milestone: m-14
dependencies: []
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/obsidian/editor-host.ts
  - src/main.ts
  - ~/workspace/for-mywork/markdownEditor-for-mywork/src/state/source-mode.ts
priority: high
ordinal: 55000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指摘（2026-11-15）: 「ソースモードの時は、色の装飾はするが、文字列自体は md のそのまま表示し、そのまま編集できるようにして」（E3）。markdownEditor の M13 で、ソースモードの形（文字を置き換えない・色だけ・Ctrl+クリックで補助）ができた。Obsidian のどのエディタがソースモードかは、このリポジトリが伝える。改修プラン（版 2）の 5 章 E3 の「作り方」と、表「Ctrl+クリックは、ほかの機能とぶつからないか」。

**今の状態（2026-11-16 に確かめた）**: `src/obsidian/editor-host.ts` の `ObsidianEditorHost`（`EditorHost` の実装）に、モードを答える関数はない。markdownEditor の M13 で、約束 `EditorHost.isSourceMode?(state?: EditorState): boolean` と、`setSourceMode(view: EditorView, on: boolean)`（`mywork-md-editor` の入口）ができた。Obsidian のエディタの state からは、`state.field(editorInfoField, false)` で、そのエディタの持ち主（`MarkdownView` など）が引ける（今の `getPath()` が、同じ方法でファイルを引いている）。

**呼ぶ相手の確認事項（Obsidian。確かめた事実と、推測）**:
- Obsidian の Markdown のビューには、3 つの見え方がある: 読むビュー（プレビュー）・ライブプレビュー・ソースモード。エディタ（CodeMirror）が働くのは、ライブプレビューとソースモード。
- `MarkdownView.getState()` は、`{ mode: 'source' | 'preview', source: boolean, … }` を返す。**`source === true` がソースモード**、`mode === 'source'` で `source === false` がライブプレビュー（Obsidian の公開の API の文書と、`obsidian.d.ts` の `MarkdownView.getState` で確かめること。推測: この issue を書いた AI は、実機で確かめていない）。
- モードを切り替えると、`app.workspace.on('layout-change', …)` が呼ばれる（推測。実機の E2E で確かめる。呼ばれなければ、`active-leaf-change` と、コマンド `editor:toggle-source` の後を足す）。
- エディタの `EditorView` は、`MarkdownView.editor` の中の、型にない項目 `cm`（`(view.editor as unknown as { cm: EditorView }).cm`）で引ける（今のコードの、ほかの所で使っている方法があれば、それに合わせる。`grep -rn "\.cm\b" src` で探す）。

**足すもの**:
1. `ObsidianEditorHost.isSourceMode(state?: EditorState): boolean`: `state?.field(editorInfoField, false)` の持ち主が `MarkdownView` で、`getState().source === true` なら true。state がない・持ち主が引けない・読めないときは false。判定は、Obsidian に触れない小さな関数 `isSourceState(viewState: unknown): boolean`（`src/features/source-mode.ts`）に分け、単体テストする。
2. 切り替わりの受け取り（`src/main.ts` か、新しい `src/obsidian/source-mode.ts`）: `this.registerEvent(this.app.workspace.on('layout-change', () => syncSourceMode()))`。`syncSourceMode()` は、`app.workspace.getLeavesOfType('markdown')` の全部の `MarkdownView` について、その `EditorView` に `setSourceMode(cm, <そのビューがソースモードか>)` を呼ぶ（同じ値なら、markdownEditor の側が何もしない）。プラグインを読んだ直後（`onLayoutReady`）にも、1 回呼ぶ。
3. 差し込みの中の小さなエディタ: 親のエディタと同じ host を使うので、`isSourceMode` は親の state からは引けない（持ち主が違う）。小さなエディタは、いつも false（ライブプレビューの形）でよい。

**場合分け**:
- ライブプレビューで md を開く: 今と同じ（箱・ラベル・チップ）。
- コマンド「ソースモードを切り替え」でソースモードにする: すぐ、箱・ラベル・チップ・たたみが消え、色だけになる。スクロールの位置は変わらない。
- 2 つのタブで、片方がソースモード・片方がライブプレビュー: それぞれの形になる（タブごと）。
- 読むビュー（プレビュー）: エディタが出ていないので、何もしない。
- Obsidian の設定「既定の編集モード」がソースモード: 新しく開いた md は、初めからソースモードの形（`isSourceMode` が、作ったときに true を返す）。

**Ctrl+クリックの確かめ（この issue で行う）**: テスト用の Vault の md に、`[[リンク]]`・`https://example.com`・`#タグ`・`##依頼` のタスク・`@実施日時` のメタ行を置き、ソースモードで、それぞれを Ctrl+クリックしたときに起きることを、実機の E2E で記録する。
- 期待: リンク → Obsidian がリンク先を開く（こちらのパネル・ピッカーは出ない）。`#タグ` → Obsidian の動き（こちらは出ない）。`@実施日時` の値 → 日付ピッカー。タスクの題 → プロパティパネル。
- 期待と違ったら（例: リンクの上で、こちらのパネルも出る・Obsidian がカーソルを増やす）、直さずに、起きたことを最終要約と `## コミュニケーション` の `お知らせ` に書く（代わりの案 Ctrl+Shift+クリックへの切り替えは、別の issue）。

**守ること**: ライブプレビューの見た目・動きを変えない。Obsidian の型にない項目（`cm`）を使う所は、1 か所にまとめ、コメントに「公開の型にない」と書く。

**範囲の外**: ソースモードの形そのもの（markdownEditor の M13）。

**テストの例**（`tests/unit/source-mode.test.ts`）: `isSourceState({ mode: 'source', source: true })` → true。`{ mode: 'source', source: false }` → false。`{ mode: 'preview', source: false }` → false。`undefined`・`null`・`{}` → false。

**E2E の場面**（`tests/obs-e2e/source-mode.e2e.ts`）:
1. タスクとメタ行のある md を、ライブプレビューで開く。状態の箱（今の class）が 1 つ以上ある。
2. コマンド `editor:toggle-source` を実行する。状態の箱が 0 個。エディタの根に `mw-source` の class。`[ ]` の文字が、そのまま見える。
3. もう 1 回実行する → 状態の箱が戻る。
4. 2 の状態で、`@実施日時` の値を Ctrl+クリック → 日付ピッカーが出る。ふつうのクリックでは、出ない。
5. 上の「Ctrl+クリックの確かめ」の 4 つ（リンク・URL・タグ・タスクの題）の結果を、テストの中で確かめるか、記録する。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `isSourceState` が、説明の「テストの例」の値を返す（単体）
- [x] #2 実機で、ソースモードに切り替えると、すぐ、状態の箱・ラベル・チップが消え、エディタの根に `mw-source` が付く（実機の E2E）
- [x] #3 ライブプレビューに戻すと、すぐ、元の形に戻る（実機の E2E）
- [x] #4 2 つのタブで、モードが別々に効く（実機の E2E）
- [x] #5 ソースモードで、`@実施日時` の値の Ctrl+クリックで日付ピッカーが出て、ふつうのクリックでは出ない（実機の E2E）
- [x] #6 リンク・URL・タグ・タスクの題の Ctrl+クリックで起きたことが、最終要約に書いてある。期待と違うものがあれば、`## コミュニケーション` の `お知らせ` に書いてある
- [ ] #7 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツールだけ。sed -i・cat >・python のヒアドキュメントで書かない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 実装を始めるとき date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない（git diff --stat・grep -l・grep -c を使う）。

目安 90 分（開始 19:42）

計画:
- 変えるファイル: src/features/source-mode.ts（新規・isSourceState 純粋関数）、tests/unit/source-mode.test.ts（新規）、src/obsidian/editor-host.ts（isSourceMode を足す）、src/obsidian/source-mode.ts（新規・layout-change・onLayoutReady で setSourceMode）、src/main.ts（登録 1 行）、tests/obs-e2e/source-mode.e2e.ts（新規・実機）。
- 順番: (1) isSourceState と単体テスト (2) editor-host の isSourceMode (3) 切り替えの受け取り (4) 実機 E2E を書いて Ctrl+クリックの確かめを記録 (5) 全件。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（2026-11-17）:
- 変えたもの: src/features/source-mode.ts（isSourceState・純粋関数）、src/obsidian/editor-host.ts（isSourceMode を追加。持ち主が MarkdownView のときだけ getState().source を読む。差し込みの小さなエディタは false）、src/obsidian/source-mode.ts（新規。layout-change・active-leaf-change・onLayoutReady で、開いている md の全部の EditorView に setSourceMode）、src/main.ts（registerSourceMode を 1 行）。
- 判断: モードは getState().source だけを見る（task の記述どおり。mode は見ない）。判断: editorInfoField は MarkdownFileInfo 型のため、instanceof MarkdownView で持ち主を判定した。
- 判断: 切り替えの受け取りは、layout-change で足りた（コマンド editor:toggle-source の後の追加の受け取りは不要だった）。
- テスト: 単体 tests/unit/source-mode.test.ts 4 件・editor-host.test.ts 通過。実機 tests/obs-e2e/source-mode.e2e.ts 5 件通過（AC2・AC3・AC4・AC5・AC6）。
- AC6 の記録: お知らせ-001 に書いた（リンクの Ctrl+クリックでパネルが出た。ほかの 3 つは期待どおり）。
- 未了: 全件の E2E と npm run test:unit・check・build は M15 の最後にまとめて実施する（TASK-57 の後）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
最終要約（TASK-55・2026-11-17）:
- したこと: エディタに、Obsidian のエディタがソースモードかを伝え、切り替わったら、開いている md のエディタすべてに伝え直す（layout-change・active-leaf-change・起動直後）。判定は isSourceState（単体）と EditorHost.isSourceMode（editorInfoField の持ち主が MarkdownView のときだけ、getState().source を読む）。
- 確かめ方（コマンドと結果）: npm run test:unit 34 ファイル・413 件通過。npm run check 終了コード 0。npm run build 終了コード 0。tests/obs-e2e/source-mode.e2e.ts（実機）5 件通過（AC2 箱の消え・mw-source・[ ] の表示／AC3 戻り／AC4 2 つのタブ別々／AC5 日付ピッカーの Ctrl+クリック・ふつうのクリックでは出ない／AC6 記録）。
- 基準とテストの対応: AC1 → source-mode.test.ts。AC2〜AC5 → source-mode.e2e.ts の各 it。AC6 → 同 spec の記録（console に出る）と お知らせ-001。
- Ctrl+クリックの実機の記録（直していない）: URL・タグ・タスクの題は期待どおり。リンクでは、プロパティパネルが出て、Obsidian のリンク移動は起きなかった（期待と違う。お知らせ-001 に書いた）。
- 仕様から外れた判断: リンクの判定は E2E で固めていない（記録のみ）。E2E の判定は、記録の後に行う形にした。
- 残っていること: 全件の E2E は、M15 の最後にまとめて 1 回動かす（TASK-57 の後）。リンクの Ctrl+クリックの件は別の issue（お知らせ-001 の選択肢）。
<!-- SECTION:FINAL_SUMMARY:END -->

## コミュニケーション

### お知らせ-001 ソースモードの Ctrl+クリックの実機の結果（期待と違うもの）
- 内容: 実機の E2E（`tests/obs-e2e/source-mode.e2e.ts` の AC6）で、ソースモードの Ctrl+クリックを 4 つの対象で記録した（直していない）。
  - URL（`https://example.com`）: ピッカーもパネルも出ない。期待どおり。
  - タグ（`#タグの例`）: ピッカーもパネルも出ない。期待どおり。
  - タスクの題（`資料を作る`）: プロパティパネルが出る。期待どおり。
  - リンク（`[[ソースモードの確かめ先]]` の文字）: **期待と違う。** プロパティパネルが出て、ピッカーは出ない。前に出ているファイルは元の md のまま（Obsidian のリンク移動は起きていない）。推測: `source-click.ts` の `handle` は、リンクの範囲（`obsidianOwnRanges`）に入ったら何もせず戻る作りなので、範囲の判定が外れている（押した位置の文字が、リンクの範囲の外として読まれた）のが原因らしい。根拠: コードの順番（範囲の判定が先）。確かめ方: 行の中の「リンクの文字の真ん中」と「`]]` の上」で、Ctrl+クリックの結果を比べる（テストの座標は、文字の矩形の真ん中）。
- 対応しなかった理由: task の「期待と違ったら、直さずに書く」（代わりの案は別の issue）に従った。リンクの判定は E2E でしていない（記録のみ）。
- 仮定: リンクの上でパネルが出ても、リンク・URL・タグのふつうのクリックには影響しない（ふつうのクリックはカーソルを置くだけ）。直すなら、markdownEditor の `source-click.ts` の判定の順番（`obsidianOwnRanges` の範囲に入る位置を、タスクの行より先に見る）を見直す別の issue にする。
- 選択肢: A. このまま（パネルが出るのを許す）。B. 別の issue で、リンク・URL・タグの上では何もしないようにする（推奨。Obsidian のリンク移動を優先する E3 の表の対策どおり）。
