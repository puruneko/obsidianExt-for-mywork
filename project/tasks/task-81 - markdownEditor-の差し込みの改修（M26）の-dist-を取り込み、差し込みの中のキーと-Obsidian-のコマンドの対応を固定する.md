---
id: TASK-81
title: markdownEditor の差し込みの改修（M26）の dist を取り込み、差し込みの中のキーと Obsidian のコマンドの対応を固定する
status: Done
assignee: []
created_date: '2026-11-26 15:32'
updated_date: '2026-11-26 23:47'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - 'review:approved'
milestone: m-24
dependencies: []
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - >-
    ~/workspace/for-mywork/markdownEditor-for-mywork/project/tasks/task-55 -
    ソースモードでも、差し込みの囲みの下に中身を出す（中はソースモード）.md
  - >-
    ~/workspace/for-mywork/markdownEditor-for-mywork/project/tasks/task-56 -
    差し込みの中のエディタを、外のエディタのモード（ライブプレビュー・ソースモード）に合わせ続ける.md
  - >-
    ~/workspace/for-mywork/markdownEditor-for-mywork/project/tasks/task-57 -
    差し込みの中でも、サジェスト・日時ヘルパー・ショートカットが外と同じに使えることを確かめて足りない所を直し、dist-を作り直す.md
  - src/obsidian/editor-host.ts
  - src/obsidian/nested-keys.ts
  - src/obsidian/editor-commands.ts
  - tests/unit/nested-keys.test.ts
  - tests/unit/editor-host.test.ts
priority: high
ordinal: 81000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-26）「エディタで include したときに、include 内の表示も include した側のモードに合わせて表示するようにして…サジェストなども同様に使えるようにし、あたかも include した側内に書かれているような振る舞いができるようにして」。markdownEditor の M26（TASK-55〜57）で、差し込みの中のエディタが外のモードを追い、ソースモードでも枠が出るようになる。この task は、Obsidian 側で、その `dist/` を取り込んでビルドと単体が通り、**差し込みの中のキーが、Obsidian のエディタのコマンドと 1 対 1 に対応している**ことを単体で固定する。実機の E2E は TASK-82。

**着手の前に確かめること**: markdownEditor-for-mywork の TASK-55・56・57 が Done で、`~/workspace/for-mywork/markdownEditor-for-mywork/dist/index.d.ts` が TASK-57 のビルド後のもの（`ls -l` の時刻が TASK-57 の完了のあと）。なければ止まって、指揮 AI に知らせる（markdownEditor をビルドするのは、この task の仕事ではない）。ほかの AI が markdownEditor の `dist/` を作り直している間は読まない（指揮 AI が止める）。

**今の状態（2026-11-27 に確かめた）**:
- `src/obsidian/editor-host.ts` 45〜48 行目 `readSourceMode(state)`: `editorInfoField` が `MarkdownView` でない state（差し込みの中のエディタ）は false。52 行目 `isSourceMode(state?)` は `state` がないと false。**M26 のあとは、差し込みの中のエディタは、markdownEditor の `childHostOf`（外のエディタのモードを読む `readSourceMode`）を使うので、この 2 つは中のエディタでは呼ばれない**（外のエディタだけ）。
- `src/obsidian/nested-keys.ts` 33〜41 行目 `nestedBindings()`: `COMMAND_DEFS`（`src/bridge/commands.ts`）の `scope === 'editor'` で `hotkey` があり `EDITOR_COMMANDS`（`src/obsidian/editor-commands.ts`）にあるものを、中のエディタのキー（`nestedKeymap()`）にする。`toggle-source-mode` は `EDITOR_COMMANDS` にないので入らない（Obsidian の画面のモードを切り替えるため）。`commandTarget(outer)`（50〜54 行目）は、フォーカスが中のエディタ（`.mw-nested`）にあれば、コマンドの相手を中のエディタにする。
- `tests/unit/nested-keys.test.ts` 6〜38 行目が、中のキーの一覧（11 個）と CodeMirror の書き方を固定している。

**すること**:
1. `npm run check`・`npm run test:unit`・`npm run build` を動かし、markdownEditor の M26 の公開の変更（`childHostOf` の第 3 引数など。公開の名前が変わっていれば）でビルドが壊れていないことを確かめる。壊れていたら、`src/` の呼び出しを直す（markdownEditor の `dist/` は直さない）。
2. `src/obsidian/editor-host.ts` 38〜52 行目の `readSourceMode`・`isSourceMode` のコメントに、「差し込みの中のエディタは、markdownEditor の `childHostOf` が外のエディタのモードを読むので、この関数は外のエディタだけ（M26）」を足す。コードは変えない。
3. `tests/unit/nested-keys.test.ts` に、**「`COMMAND_DEFS` のエディタのコマンドで既定のキーがあるものは、`toggle-source-mode` 以外すべて中のキーにある」**を、期待の一覧の固定とは別に、定義から導く形で足す（今の 6〜16 行目の 1 つ目の `it` と同じ。重複するなら、その `it` の説明の名前だけ「M26 のあとも」と直す）。
4. `tests/unit/editor-host.test.ts` に、`editorInfoField` のない `EditorState` の `readSourceMode` が false、`MarkdownView` の state でライブプレビューのとき false、ソースモードのとき true を、今ある場面が足りなければ足す（今の場面を確かめてから）。

**範囲の外**: 実機の E2E（TASK-82）。Alt+Q（M32）。

**守ること**: `main.js` は、この task ではコミットしない（`.gitignore` の決まりのまま）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `npm run check`・`npm run test:unit`・`npm run build` が終了コード 0（`npm run test:unit` の失敗は、前から失敗している `nested-keys` の 1 件の件数より増えない。前の結果を最初に控える）
- [x] #2 `tests/unit/nested-keys.test.ts` に、`COMMAND_DEFS` から導いた「中のキーの id の集合 = エディタのコマンドで既定のキーがあり `EDITOR_COMMANDS` にあるもの」の場面がある（単体）
- [x] #3 `tests/unit/editor-host.test.ts` に `readSourceMode` の 3 場面（ふつうの state・ライブプレビュー・ソースモード）がある（単体）
- [x] #4 `src/obsidian/editor-host.ts` の `readSourceMode`・`isSourceMode` のコメントに「差し込みの中のエディタは markdownEditor の `childHostOf` が追う」がある（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログは scratchpad に出し、終了コードと要約の行だけ読む。
2. ファイルの編集は Edit・Write だけ。sed -i・cat >・cat >>・ヒアドキュメントを使わない。
3. 1 回に 1 つ変え、関係するテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書く。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 60 分（開始 01:01）。目安の 2 倍を過ぎたら止まりの報告を書く。
7. 長い出力を取り込まない。

変えるもの（順番）:
a. 全件 test:unit を 1 回。前の結果を実装メモに控える（前から失敗する nested-keys の件数）。
b. npm run check を 1 回（markdownEditor M26 の公開の変更で壊れていないか）。
c. src/obsidian/editor-host.ts の readSourceMode・isSourceMode のコメントに、差し込みの中は markdownEditor の childHostOf が追う、を足す（コードは変えない）。
d. tests/unit/stubs/obsidian.ts に editorLivePreviewField を足す（テスト用の stub。実機の値の代わり）。
e. tests/unit/nested-keys.test.ts に、COMMAND_DEFS から導く it（scope editor かつ hotkey かつ EDITOR_COMMANDS にあるもの = nestedBindings の id）を足す。既存の 8〜26 行目の it は残す（xcheck の行の食い違いは実装メモに書く）。
f. tests/unit/editor-host.test.ts に readSourceMode の 3 場面（ふつうの state＝false、MarkdownView でライブプレビュー＝false、MarkdownView でソースモード＝true）を足す。
g. 単体 1 ファイルずつ確かめる。npm run build を 1 回（ログ）。全件 test:unit を 1 回。コミット（件名 TASK-81: ..., 署名 Opus 5.5）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（2026-11-27 01:0x〜）:
- 着手の前: TASK-55・56・57 が Done。markdownEditor の dist/index.d.ts は 00:57（TASK-57 のビルドのあと）。確認した。
- 着手時の全件（前）: test:unit 35 ファイル・495 件すべて通過（終了コード 0）。npm run check は 0 エラー・警告 1 件（前から）。
- 参照先の食い違い（xcheck.md）: nested-keys.test.ts の期待の一覧は 6〜16 行目ではなく 8〜26 行目（期待の 11 個は 13〜25 行目）。task 本文は直していない。
- 判断: 読み方の確かめ（markdownEditor の src/include/nested.ts 54〜63 行目の childHostOf が、外のエディタの state のモードを読む）と、dist/include/nested.d.ts に childHostOf があることを確かめた。readSourceMode・isSourceMode のコメントに、外のエディタだけであることを足した（コードは変えない）。
- 判断: 単体の stub に editorLivePreviewField を足した（tests/unit/stubs/obsidian.ts）。MarkdownView のテストは Object.create(MarkdownView.prototype) で作った（実際の型はコンストラクタに引数 1 つ。tsc で見つけて直した）。
- 追加した単体: nested-keys.test.ts の AC2（COMMAND_DEFS から導く it。既存の期待の一覧の it は残した）。editor-host.test.ts の AC3（readSourceMode の 3 場面）。
- 後: npm run check 0 エラー・npm run build 終了コード 0・test:unit 35 ファイル・499 件すべて通過（+4 は追加分）。
- 範囲の外: 実機の E2E（TASK-82）。main.js は build の出力のため、コミットに入れない。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
変えたもの: src/obsidian/editor-host.ts（コメントのみ。readSourceMode・isSourceMode は外のエディタだけ、と書いた）、tests/unit/stubs/obsidian.ts（editorLivePreviewField を足した）、tests/unit/nested-keys.test.ts（COMMAND_DEFS から導く AC2 の it を 1 つ足した。既存の it は残した）、tests/unit/editor-host.test.ts（readSourceMode の AC3 の 3 場面を足した）。
確かめ方: npm run check 終了コード 0（0 エラー）。npm run build 終了コード 0。npm run test:unit 終了コード 0（35 ファイル・499 件）。個別: nested-keys.test.ts 6 件・editor-host.test.ts 10 件（どちらも通過）。
基準とテストの対応: AC1 = check・build・test:unit の終了コード 0。AC2 = nested-keys.test.ts の「AC2: ...」。AC3 = editor-host.test.ts の「readSourceMode：...」の 3 場面。AC4 = editor-host.ts の readSourceMode・isSourceMode のコメント（レビューで確認）。
仕様から外れた判断: テストの MarkdownView は Object.create で作った（コンストラクタの引数の型のため）。
残っていること: 実機の E2E（TASK-82）。main.js は build の出力（コミットしない）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-27 08:50・M31）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット 1dcf6c1（`git show --stat`・`editor-host.ts`・`nested-keys.test.ts`・`editor-host.test.ts`・stub）。`npm run build` 終了コード 0・`npm run check` 終了コード 0・`npx vitest run tests/unit/nested-keys.test.ts tests/unit/editor-host.test.ts` → 2 ファイル 16 件通過。markdownEditor の `dist/index.d.ts` は 08:35（TASK-57・69 のあと）。
- まとめ: AC1〜4 を満たす。`editor-host.ts` の変更はコメントのみ（コードは不変）。AC2 は `COMMAND_DEFS` から導いた id 列と `nestedBindings()` の一致、`toggle-source-mode` を含まないことを固定している。AC3 は 3 場面（持ち主が MarkdownView でない・ライブプレビュー・ソースモード）がある。指摘なし。
