---
id: TASK-93
title: 差し込みの実機 E2E に、矢印キーの行き来・囲みの文字が現れる動き・入れ子の自動読み込みを足す
status: To Do
assignee: []
created_date: '2026-11-28 00:14'
labels:
  - 'implementationDifficulty:6'
  - 'reviewDifficulty:7'
  - obsidian
  - e2e
milestone: m-29
dependencies:
  - TASK-92
references:
  - doc-29
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-31 -
    plan-005_all-request-20261128.md
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261128/改修プランレポート_20261128.html
  - tests/obs-e2e/include-mode.e2e.ts
  - tests/obs-e2e/helpers/obsidian-helpers.ts
  - src/obsidian/nested-keys.ts
  - project/docs/specs/doc-20 - spec-001_obsidian-integration.md
priority: high
ordinal: 93000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownEditor の M37・M39 で作った、(a) 外と中の矢印キーでの行き来、(b) カーソルが来たときだけ現れる囲みの文字、(c) 入れ子の自動読み込みは、デモ（ブラウザ）で確かめた。**Obsidian の実機では、Obsidian 自身のキーの処理が先に動く**ため、同じに動くかは実機でしか分からない。新しいファイル `tests/obs-e2e/include-view.e2e.ts` に足す。

**着手の前に確かめること**: TASK-92 が Done。`ls tests/obs-e2e/vault` に差し込みの確かめ用の md があること（`include-mode.e2e.ts` の `SOURCE`・`MEMO` の作り方を見る。テストの中で `writeVaultFile` で作る形）。

**すること**（どの場面も、利用者の操作 → 見える結果。固定の待ちをしない。`browser.keys` で本物のキーを送る）:
1. 場面 1（矢印で中へ・外へ）: 差し込みの直前の行の行末にカーソルを置いて ↓ → 中のエディタにフォーカスが移り、カーソルが中の先頭。中の先頭で ↑ → 外のカーソルが直前の行の行末。
2. 場面 2: 中の末尾で ↓ → 外のカーソルが直後の行の行頭。直後の行頭で ↑ → 中の末尾。
3. 場面 3（囲みの文字）: 外のカーソルを囲みの開始の行に置くと ` ```include ` の行が見え、中身も見えたまま。外へ動かすと囲みの文字が消える。中のエディタの DOM が作り直されない（印を付けて確かめる）。
4. 場面 4（入れ子）: 差し込み元の中に、さらに別の差し込みの囲みを書いておく。開くと、ボタンなしで、入れ子の中身が見える。
5. 場面 5（中で Alt+Q）: 中のタスクの行で Alt+Q を押すと状態が WIP → DONE → TODO と変わり、元のファイルに書かれる（前回の `check-cycle.e2e.ts` の中の場面と重ならないよう、差し込みの中だけで）。

**不具合を見つけたとき**: 落ちた原因が markdownEditor にあるときは、直さずに `## コミュニケーション` に `お知らせ` を書いて止まる（指揮 AI が markdownEditor の AI に渡す）。実機の Obsidian だけで起きて、デモでは起きないものを、特に書く。

**範囲の外**: コードの変更。

**読むカード**: governance-005 の T0・T4・T5・T6。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 実機: 場面 1〜2 の 4 つの行き来（外→中の先頭・中の先頭→外の直前の行末・中の末尾→外の直後の行頭・外の直後の行頭→中の末尾）が、本物のキーで起きる
- [ ] #2 実機: 場面 3 の、囲みの文字が現れる・消える・中のエディタが作り直されない
- [ ] #3 実機: 場面 4 の、入れ子の中身が、ボタン（`mw-include-load`）なしで見える
- [ ] #4 実機: 場面 5 の、中の Alt+Q の循環と、元のファイルへの書き込み
- [ ] #5 `tests/obs-e2e/include-view.e2e.ts` を 1 ファイルで動かして通る。全件の実機 E2E（AGENTS.md のコマンド）が、既知の制限を除いて通る（失敗した spec の名前と、単独で通ったことを実装メモに書く）
- [ ] #6 `npm run check`・`npm run test:unit` が終了コード 0
<!-- AC:END -->
