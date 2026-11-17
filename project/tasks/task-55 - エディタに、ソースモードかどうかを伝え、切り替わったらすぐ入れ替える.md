---
id: TASK-55
title: エディタに、ソースモードかどうかを伝え、切り替わったらすぐ入れ替える
status: Done
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 11:37'
labels:
  - editor
  - 'review:approved'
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
- [x] #7 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
レビュー-001 の直し（7 か条は governance-001 と同じ。テストに | をつながない・編集は編集ツールだけ・1 回に 1 つ・2 回で止まる・別プログラムは直接動かす・目安を書く・長い出力を取らない）

目安 60 分（開始 20:16）

直すこと:
1. AC6（必須 001）: 各対象の前に .mw-panel が 0 個であることを確かめ、1 個以上なら閉じてから Ctrl+クリックする。取り直した結果で、最終要約とお知らせ-001 を書き直す。
2. AC2（必須 002）: ソースモードの E2E で、mw-lt-label と .mw-chips が 0 件であることを assert する。AC3 でライブプレビューに戻ったら、どちらも 1 つ以上に戻ることも assert する。
3. 任意 003: リンクも「パネルが出ない」を判定に含める（continue を外す）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（2026-11-17・初回）:
- 変えたもの: src/features/source-mode.ts（isSourceState）、src/obsidian/editor-host.ts（isSourceMode）、src/obsidian/source-mode.ts（layout-change・active-leaf-change・起動直後に setSourceMode）、src/main.ts（registerSourceMode）。
- 判断: モードは getState().source だけを見る。editorInfoField（MarkdownFileInfo 型）の持ち主は instanceof MarkdownView で判定。
- テスト: 単体 source-mode.test.ts 4 件・editor-host.test.ts。実機 source-mode.e2e.ts。

レビュー-001 の直し（2026-11-17・2 回目）:
- AC6（必須 001）: 対象ごとに、押す前に .mw-panel とピッカーが 0 個であることを確かめる（closeHelpers。開いていれば、タスクより上の見出しを普通にクリックして閉じ、閉じたことを確かめる）。対象ごとに md のタブを前に出す（activateMdLeaf）。
- 原因の訂正: 前の版の「リンクでパネルが出る」は、タスクの題で開いたパネルを閉じずに次の対象を押したため。製品のコードは変えていない。取り直した結果: リンクはパネルもピッカーも出ず、Obsidian がリンク先を開いた（期待どおり）。
- 途中の失敗（記録）: タグの Ctrl+クリックで Obsidian の検索などの欄が前に出て md が前から外れ、タスクの題の位置が取れなかった（Escape を外したため戻らなかった）。activateMdLeaf で直した。
- AC2（必須 002）: ラベル（mw-lt-label）とチップ（.mw-chips）が 0 件であることを、ソースモードで assert。切り替え前には、ラベルが 1 つ以上あることを確かめる（確認メモ: の行を spec の本文に 1 行足した）。AC3 で、ライブプレビューに戻したらラベルが 1 つ以上に戻ることを assert。チップは、既定の表示ではライブでも出ないことがあるので、ライブの確かめは入れていない。
- 任意 003: リンクも、パネルもピッカーも出ないことを assert する（continue を外した）。
- 確かめ: source-mode.e2e.ts を 3 回通した（5 件）。npm run check 終了コード 0。
- 残り: 全件 E2E（レビュー-001 の直しのあと、最後に 1 回）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
最終要約（TASK-55・レビュー-001 の直しのあと・2026-11-17）:
- したこと: エディタに、Obsidian のエディタがソースモードかを伝え、切り替わったら開いている md のエディタすべてに伝え直す（layout-change・active-leaf-change・起動直後）。
- レビュー-001 の直し: AC6 は、対象ごとにパネル・ピッカーが 0 個であることを確かめてから押すように直した（閉じる・md のタブを前に出す helper を足した）。取り直した結果、リンクは期待どおり（パネルもピッカーも出ず、Obsidian がリンク先を開く）。前の版の『リンクでパネルが出る』は、前の対象のパネルを閉じずに押した手順の誤り。製品のコードは変えていない。AC2 は、ラベル（mw-lt-label）とチップ（.mw-chips）が 0 件を assert。任意 003（リンクの判定）も入れた。
- 確かめ方（コマンドと結果）: npm run test:unit 34 ファイル・433 件通過。npm run check 終了コード 0。npm run build 終了コード 0。実機の全件（npm run test:obs）30 spec・30 件すべて通過。source-mode.e2e.ts は 3 回通した。
- 基準とテストの対応: AC1 → source-mode.test.ts。AC2 → source-mode.e2e.ts の AC2（箱・ラベル・チップ・mw-source・[ ]）。AC3 → AC3（戻り・ラベルが 1 つ以上に戻る）。AC4 → 2 つのタブの it。AC5 → 日付ピッカーの it。AC6 → 対象ごとの記録（console の『ソースモードの Ctrl+クリックの記録』）と、お知らせ-001（訂正済み）。AC7 → 上の全件。
- 残っていること: なし（TASK-57 のレビュー-001 の 002 は任意で、最終要約に書いた）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 20:15・M15）

- 判定: 差し戻し（OK でない必須 2 件）
- 見たもの: 実装メモ・最終要約・お知らせ-001。`git show b77342e`（src/features/source-mode.ts・src/obsidian/source-mode.ts・src/obsidian/editor-host.ts・src/main.ts・tests/unit/source-mode.test.ts・tests/obs-e2e/source-mode.e2e.ts）。markdownEditor の src/source-click/source-click.ts・src/panel/panel.ts・src/overlay/overlay.ts・src/decorate/meta-fold.ts・src/decorate/label-table.ts・src/decorate/chips.ts（同じ内容の dist も確かめた）。`npm run test:unit` 34 ファイル・428 件通過（/tmp/ai-rv15-unit.log）。`npm run check` 終了コード 0・エラー 0（/tmp/ai-rv15-check.log）。実機 `source-mode.e2e.ts` 5 件通過（/tmp/ai-obs-rv15.log）。
- まとめ: AC1・AC3・AC4・AC5 は満たす（単体と実機で確かめた）。AC2 は、ラベルとチップを E2E が見ていない（002）。AC6 の「リンクでパネルが出る」の記録は、前の対象のパネルが残ったまま押した手順が原因の可能性が高く、お知らせ-001 の結論はコードと合わない（001）。AC7 は未チェック（全件 E2E は TASK-57 の記録の 30/30。build はレビューで実行していない）。

#### 001 AC6 の「リンクでパネルが出る」の記録と、お知らせ-001 の原因の推測について（必須）

- 問題（事実）: 実機の記録（/tmp/ai-obs-rv15.log）で、対象「リンク」は パネル 1、前に出ているファイルは元の md のまま。テストは URL → タグ → タスクの題 → リンクの順（tests/obs-e2e/source-mode.e2e.ts:251-256）。タスクの題の Ctrl+クリックでプロパティパネルを開いたまま、Escape（:267）で閉じずに次へ進んでいる。
- 根拠（コード）:
  - Escape ではパネルは閉じない。PropertyPanel.svelte:59 の Escape は入力欄にフォーカスがあるときだけ効く。source-click の `handle` は `place` の後に `view.focus()` を呼ぶので、フォーカスはエディタにある。エディタの keymap から closeOverlays は呼ばれていない（src で呼び出しは panel.ts と picker.ts の内部だけ）。
  - パネルは外側の mousedown で閉じる（panel.ts:123-128、capture。押した位置がパネルの中なら閉じない）。パネルは行の記号（タスクの `- `）の真下に開く（panel.ts の pos、overlay.ts の placeAbove）。タスクの題の行（1 行目）の下には、リンクの行（3 行目。`  - 参照 [[…]]`）が重なる位置がある。その上で Ctrl+クリックすると、押したのはパネルで、エディタの mousedown には届かない。実機の記録（パネル 1・ファイルは変わらない）と一致する。
  - 製品のコードだけでは、リンクの Ctrl+クリックでパネルは開かない。source-click がパネルを開くのは「タスクの行」（branch 4）と「日時の値」（branch 2）だけ。リンク行は `- 参照 …`（チェックのない項目。role は item）なので branch 4 に入らない。お知らせ-001 の「範囲の判定が外れている」（branch 1）が原因なら、それでも branch 4 に流れてパネルが開くことはない。
- 結論: 記録のパネルは、この E2E の手順で残ったものの可能性が高い。原因は markdownEditor の判定でも obsidianExt の製品コードでもなく、AC6 の確かめ方にある。推測: 「パネルを閉じてからリンクを押す」形で確かめ直していないので、実機で確かめるまで断定はしない。
- 直し方:
  - AC6 の各対象の前に、`.mw-panel` が 0 個であることを確かめる。1 個以上なら閉じる（Escape は効かないので、エディタの外の何もない所を押す、など）。閉じたことを確かめてから Ctrl+クリックする。
  - リンクを取り直し、最終要約と お知らせ-001 を、取り直した結果に合わせて書き直す（期待どおりなら、お知らせ-001 を「確かめ直したら期待どおりだった」に直す）。
- どうなれば OK: 各対象の前にパネルが 0 個であることが E2E で確かめられ、その手順で取り直したリンクの記録が、最終要約と お知らせ-001 に書かれている。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 002 AC2 の「ラベル・チップが消える」を E2E が確かめていないことについて（必須）

- 問題（場所・事実）: AC2 は「状態の箱・ラベル・チップが消え」と書く。tests/obs-e2e/source-mode.e2e.ts:144-155 は、箱の数（`[data-testid="mw-state"]`）と `.mw-source` と `[ ]` の文字しか見ていない。ラベルとチップは見ていない。
- 根拠: 受け入れ基準ごとにテストがあること（governance-106 の 3 章）。コードでは、ソースモードの guard がある（ラベルは src/decorate/label-table.ts:90、チップは src/decorate/meta-fold.ts:49-60 の source 分岐）ので、実機で消えるはずだが、確かめていない。
- 直し方: AC2 の it で、ソースモードに切り替えたあと、`[data-testid="mw-lt-label"]` と `.mw-chips` の数が 0 であることを確かめる。AC3 の it で、ライブプレビューに戻したあと、どちらも 1 つ以上に戻ることも確かめると、より確かになる。
- どうなれば OK: AC2 のテストが、箱・ラベル・チップ・mw-source の 4 つを見ていて、通る。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 003 AC6 の「リンク」の判定を `continue` で飛ばしていることについて（任意）

- 問題（場所）: tests/obs-e2e/source-mode.e2e.ts:277 の `if (r['対象'] === 'リンク') continue` で、リンクの期待（パネルなし）を判定していない。
- 直し方（任意）: 001 の直しのあと、リンクも「パネルなし」を判定に含める。取り直した結果が期待と違えば、その時点でお知らせに書く。
- 見送ってよい理由: AC6 は記録と お知らせ を求めるだけで、判定は必須ではない。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

### レビュー-002（2026-11-17 21:00・M15）

- 判定: 合格
- 見たもの: 6515fe2（E2E の確かめ直し）と cb58058（お知らせ-001 の訂正）。tests/obs-e2e/source-mode.e2e.ts の `closeHelpers`・`activateMdLeaf`・対象ごとの「押す前に 0 個」の確かめ、AC2 の labels・chips の数。`npm run test:unit` 34 ファイル・433 件通過（/tmp/ai-rv15b-unit.log）。`npm run check` 終了コード 0（/tmp/ai-rv15b-check.log）。実機 `source-mode.e2e.ts` 5 件通過（/tmp/ai-obs-rv15b-source.log）。
- まとめ: 前回の 001（AC6 の手順）・002（AC2 のラベル・チップ）・003（リンクの判定）を、直したところで確かめて OK。記録は取り直され、リンクはパネル 0・ファイルが「ソースモードの確かめ先.md」に変わった（Obsidian がリンク先を開いた）。前回の原因の推測（前の対象のパネルが残った）と合う。お知らせ-001 の訂正も、取り直した記録と合う。AC7 の build は、レビューでは実行していない（実装 AI の記録に頼る）。任意 2 件。

#### 001 AC6 の手順（前回の必須）について（OK）

- 確かめた: 対象ごとに、押す前に `closeHelpers` で閉じて、`expect({ パネル: before.panel }).toEqual({ パネル: 0 })` と、ピッカーの 0 も assert している。押す前の 0 個が確かめられるので、前の対象のパネルが残ったままの押下は起きない。
- 記録（/tmp/ai-obs-rv15b-source.log）: URL・タグはパネル 0・ピッカー 0。タスクの題はパネル 1。リンクはパネル 0・ファイルが変わった。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 6515fe2。対象ごとに、押す前にパネル・ピッカーを閉じて 0 個を確かめる。
- 確認: レビュー-002 で OK。

#### 002 AC2 のラベル・チップについて（OK）

- 確かめた: 箱・ラベル・チップ・mw-source・`[ ]` を、ソースモードの後で見ている（`labels`・`chips` が 0）。ライブプレビューに戻したあとは、ラベルが 1 つ以上に戻ることを見ている（AC3）。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 6515fe2。AC2 に mw-lt-label と .mw-chips の 0 件を assert。
- 確認: レビュー-002 で OK。

#### 003 リンクの判定（前回の任意）について（OK）

- 確かめた: 「リンク」の `continue` を外し、リンク・URL・タグはパネル 0・ピッカー 0 を判定している。取り直した記録で、リンクはパネル 0 だった。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 6515fe2。リンクもパネル・ピッカーなしを判定。
- 確認: レビュー-002 で OK。

#### 004 ライブでのチップが 1 つ以上あることを、先に確かめていないことについて（任意）

- 問題（場所）: tests/obs-e2e/source-mode.e2e.ts の AC2 は、ライブでラベルが 1 つ以上あることを確かめてから、ソースモードで `chips` が 0 件を見ている。しかし、ライブでチップが 1 つ以上あることは確かめていない。チップが最初から出ていないと、0 件の確かめは空振りになる。
- 直し方（任意）: ライブのときに `chips` が 1 つ以上あることも、ソースモードの前に確かめる。
- 見送ってよい理由: ラベルの確かめは効いていて、チップの 0 件はコードの guard（src/decorate/meta-fold.ts）でも担保される。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 005 フィクスチャの「確認メモ」の行の理由が書かれていないことについて（任意）

- 問題（場所）: tests/obs-e2e/source-mode.e2e.ts の TEXT に `  - 確認メモ: 来週までに返事をもらう` が増えた。6515fe2 のコミットに理由がない。
- 直し方（任意）: 理由（例: チップ・ラベルの確かめのため）を実装メモか最終要約に 1 行書く。書かないなら、消してよい。
- 見送ってよい理由: 合否に影響しない。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

## コミュニケーション

### お知らせ-001 ソースモードの Ctrl+クリックの実機の結果（レビュー-001 の直しで訂正・2026-11-17）
- 内容: 実機の E2E（`tests/obs-e2e/source-mode.e2e.ts` の AC6）で、ソースモードの Ctrl+クリックを 4 つの対象で記録した。各対象の前に、開いているプロパティパネルとピッカーが 0 個であることを確かめてから押す。
  - URL（`https://example.com`）: ピッカーもパネルも出ない。期待どおり。
  - タグ（`#タグの例`）: ピッカーもパネルも出ない。期待どおり。
  - タスクの題（`資料を作る`）: プロパティパネルが出る。期待どおり。
  - リンク（`[[ソースモードの確かめ先]]` の文字）: ピッカーもパネルも出ない。Obsidian がリンク先（`ソースモードの確かめ先.md`）を開く。期待どおり。
- 訂正（前の版の記録は取り消す）: 前の版で「リンクでパネルが出る」と書いたのは、この E2E の手順の誤り。タスクの題の Ctrl+クリックで開いたパネルを閉じずに、次の対象（リンク）を押していたため、残っていたパネルが押し先に重なった。製品のコードのずれではない（source-click.ts の判定の順番は、リンク・URL・タグを先に見る形のまま。製品の変更はしていない）。
- 直したこと: 各対象の前に、パネル（`.mw-panel`）とピッカーが 0 個であることを確かめる（開いていれば、タスクより上の見出しを普通にクリックして閉じ、閉じたことを確かめる）。タグの Ctrl+クリックで Obsidian の検索などの欄が前に出て、md のタブが前から外れたので、対象ごとに md のタブを前に出し直す。リンクの判定を E2E で外さず、「パネルもピッカーも出ない」を assert する（任意 003）。
- 対応しなかった理由: なし（製品の動きは期待どおりで、直す対象はない）。
- 仮定: 実機の確かめは、この E2E の手順（対象ごとに閉じてから押す）で行った。ふつうのクリック（カーソルを置くだけ）は、この E2E では見ていない（AC5 で、ピッカーが出ないことを確かめている）。
