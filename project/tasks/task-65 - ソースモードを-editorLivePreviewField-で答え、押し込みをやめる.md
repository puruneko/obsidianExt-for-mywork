---
id: TASK-65
title: ソースモードを editorLivePreviewField で答え、押し込みをやめる
status: To Do
assignee: []
created_date: '2026-11-19 11:17'
labels:
  - source-mode
  - 'review:unreviewed'
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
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
- [ ] #1 着手のときに、markdownEditor の dist に readSourceMode があることを確かめ、確かめたコマンドと結果が実装メモにある
- [ ] #2 ソースモードで .cm-line.mw-meta-app・.cm-line.mw-quote-line・.cm-line.mw-raw-line の行が 0 本、状態の箱が 0 個。新しいタブで同じファイルをソースモードで開いた葉でも同じ（実機の E2E）
- [ ] #3 分割で開いたライブプレビューの葉では箱が出て、Obsidian の既定のモードをソースにして開いたノートでは箱が 0 個（実機の E2E。設定はテストの最後に戻す）
- [ ] #4 今の source-mode.e2e.ts の AC2・AC3 がそのまま通る（実機の E2E）
- [ ] #5 src/obsidian/source-mode.ts がなく、src/main.ts に registerSourceMode がなく、doc-21 のソースモードの伝え方の説明が readSourceMode に直っている（レビュー）
- [ ] #6 npm run test:unit・npm run check・npm run build・実機の E2E の全件が終了コード 0
<!-- AC:END -->
