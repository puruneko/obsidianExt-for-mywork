---
id: TASK-82
title: Obsidian 実機の E2E で、差し込みの中が外のモード（ソースモード）に合い、サジェスト・ヘルパーが使えることを確かめる
status: To Do
assignee: []
created_date: '2026-11-26 15:32'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
milestone: m-24
dependencies:
  - TASK-81
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - tests/obs-e2e/include.e2e.ts
  - tests/obs-e2e/source-mode.e2e.ts
  - tests/obs-e2e/keys-space.e2e.ts
  - tests/obs-e2e/helpers/obsidian-helpers.ts
  - tests/obs-e2e/helpers/shadow-query.ts
  - src/obsidian/nested-keys.ts
priority: high
ordinal: 82000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 差し込みの中のモード・キー・サジェストは、Obsidian の実機（Obsidian が自分のホットキーとして Ctrl+Space などを先に受け取り、外のエディタに対して動かす。`commandTarget` が中のエディタへ向ける）でしか確かめられない。要望（2026-11-26）の実機の確かめを、E2E で固定する。

**着手の前に確かめること**: TASK-81 が Done。`tests/obs-e2e/include.e2e.ts`（差し込みの枠の確かめ。冒頭 5〜38 行目の `SOURCE`・`MEMO`・`open`・`frameText`）・`source-mode.e2e.ts`（ソースモードの切り替え）・`keys-space.e2e.ts` 73〜146 行目（Ctrl+Space など）を読み、書き方をそろえる。E2E は AGENTS.md の形（`timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1`）で **1 ファイルずつ**動かし、全件は完了の前に 1 回。2 回続けて同じ失敗なら再実行をやめる（7 か条の 4・5）。Obsidian の実機の E2E は時間がかかる。

**すること（新しいファイル `tests/obs-e2e/include-mode.e2e.ts`）**: 試験用の md は `tests/obs-e2e/vault/` に足す（今あるファイルは消さない・書き換えない）: `案件/差し込み元.md`（`include.e2e.ts` が `writeVaultFile` で書く形でよい）と、それを差し込む `会議/差し込み試験.md`。次の場面:
1. ライブプレビューで差し込みの枠の中のエディタ（`.mw-include-body .cm-editor`）に `mw-source` の class がない。Ctrl+Q（Obsidian の「ソースモードの切り替え」。`view.getMode()`・`view.getState().source` で確かめる）でソースモードにすると、外の md の囲みの文字（` ```include `）が見え、その下に枠が出て、中のエディタに `mw-source` が付く。もう一度 Ctrl+Q でライブプレビューに戻ると、枠が囲みの置き換えに戻り、中は `mw-source` がない。
2. 中のエディタのタスクの行の終わりにカーソルを置いて Ctrl+Space（Obsidian の実際のキー送信。`browser.keys`）を押すと、サジェストの一覧（`mw-suggest`）が**中のエディタの位置で**開き、外のエディタの文書は変わらない。`@実施日時` を選ぶと日時ヘルパーが開き、決定すると 0.5 秒後に元のファイル（`案件/差し込み元.md`）に `@実施日時` が入る。
3. 中のエディタで Ctrl+Shift+Space・Alt+P・Alt+S・Alt+T が、外のエディタと同じに動く（4 つとも 1 場面ずつ。元のファイルの文字で確かめる）。
4. ソースモードのときも、中のエディタで Ctrl+Space の一覧が開く。

**見つけたとき**: 落ちる場面があれば、原因を調べる。原因が obsidianExt 側（`nested-keys.ts`・`editor-host.ts`・`styles.css`）なら直す。markdownEditor 側なら、直さず `## コミュニケーション` に `お知らせ` で書き（場面・期待・実際・推測した原因）、その場面は `it.skip` にせず、AC に「未達」と実装メモに書いて止める（指揮 AI が markdownEditor の AI に渡す）。

**範囲の外**: Alt+Q・チェックの循環（TASK-86）。日時ヘルパーの新しい画面（TASK-87）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `tests/obs-e2e/include-mode.e2e.ts` の場面 1（ライブプレビュー ⇄ ソースモードで、枠と中のエディタの `mw-source` が外に合う）が通る（Obsidian 実機の E2E）
- [ ] #2 場面 2（中で Ctrl+Space → 一覧 → `@実施日時` → 日時ヘルパー → 決定 → 元のファイルに入る。外の文書は変わらない）が通る（Obsidian 実機の E2E）
- [ ] #3 場面 3（中で Ctrl+Shift+Space・Alt+P・Alt+S・Alt+T）が通る（Obsidian 実機の E2E）
- [ ] #4 場面 4（ソースモードの中で Ctrl+Space）が通る（Obsidian 実機の E2E）
- [ ] #5 `tests/obs-e2e/include.e2e.ts`・`source-mode.e2e.ts`・`keys-space.e2e.ts` が通る（今の件数を減らさない。1 ファイルずつ）。全件の `npm run test:obs` は M31 の完了の前に 1 回（前から落ちる `meeting`・`context-click`・`source-mode` が、全件の中だけで落ちて単独で通るなら、既知の制限として実装メモに書く）
<!-- AC:END -->
