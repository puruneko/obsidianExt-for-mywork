---
id: TASK-81
title: markdownEditor の差し込みの改修（M26）の dist を取り込み、差し込みの中のキーと Obsidian のコマンドの対応を固定する
status: To Do
assignee: []
created_date: '2026-11-26 15:32'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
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
- [ ] #1 `npm run check`・`npm run test:unit`・`npm run build` が終了コード 0（`npm run test:unit` の失敗は、前から失敗している `nested-keys` の 1 件の件数より増えない。前の結果を最初に控える）
- [ ] #2 `tests/unit/nested-keys.test.ts` に、`COMMAND_DEFS` から導いた「中のキーの id の集合 = エディタのコマンドで既定のキーがあり `EDITOR_COMMANDS` にあるもの」の場面がある（単体）
- [ ] #3 `tests/unit/editor-host.test.ts` に `readSourceMode` の 3 場面（ふつうの state・ライブプレビュー・ソースモード）がある（単体）
- [ ] #4 `src/obsidian/editor-host.ts` の `readSourceMode`・`isSourceMode` のコメントに「差し込みの中のエディタは markdownEditor の `childHostOf` が追う」がある（レビュー）
<!-- AC:END -->
