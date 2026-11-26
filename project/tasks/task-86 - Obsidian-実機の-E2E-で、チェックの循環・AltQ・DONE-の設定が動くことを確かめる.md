---
id: TASK-86
title: Obsidian 実機の E2E で、チェックの循環・Alt+Q・@DONE の設定が動くことを確かめる
status: To Do
assignee: []
created_date: '2026-11-26 15:32'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
milestone: m-26
dependencies: []
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - tests/obs-e2e/editor.e2e.ts
  - tests/obs-e2e/keys-space.e2e.ts
  - tests/obs-e2e/helpers/obsidian-helpers.ts
  - tests/obs-e2e/helpers/shadow-query.ts
  - src/obsidian/commands.ts
priority: high
ordinal: 86000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-26）の、チェックボックスのクリック（ライブプレビュー）と Alt+Q での WIP → DONE → TODO → WIP の切り替えと、`@DONE` を足す設定（既定 OFF）は、Obsidian 実機（Obsidian の本体のチェックボックスの動き・ホットキー・Alt+Q が Windows の Obsidian と重ならないか）でしか確かめられない。重なるかどうかは確認手順で見る（M34）。ここは Obsidian の E2E で動きを固定する。

**着手の前に確かめること**: M32（TASK-83〜85）が Done。markdownEditor-for-mywork の TASK-59・60 が Done。`tests/obs-e2e/keys-space.e2e.ts`（73〜146 行目。`browser.keys` でキーを送る場面）と `editor.e2e.ts`（状態の箱の場面があれば）を読む。E2E は AGENTS.md の形で **1 ファイルずつ**。2 回続けて同じ失敗なら再実行をやめる。

**すること（新しいファイル `tests/obs-e2e/check-cycle.e2e.ts`）**: 試験用の md は `writeVaultFile` で書く（`tests/obs-e2e/vault/` の今のファイルは触らない）。場面:
1. ライブプレビューで、`- [ ] 試験` の箱（`data-testid="mw-state"`。エディタの部品。Obsidian の本体の箱ではない）を 3 回続けてクリックすると、`[>]` → `[x]` → `[ ]`。設定 `addDoneOnCheck` は既定 OFF なので `@DONE` の行が出ない。
2. 設定を ON（`app.plugins.plugins['mywork'].settings.parser.addDoneOnCheck = true` として、`host.getSettings()` に反映されることを確かめたうえで）にして 3 回クリックすると、2 回目に `@DONE: <今日>` の行が入り、3 回目で消える。
3. カーソルをタスクの行に置いて Alt+Q（`browser.keys(['Alt', 'q'])`）を 3 回押すと、`[>]` → `[x]` → `[ ]`。ソースモードでも同じ。
4. 差し込みの中のエディタ（TASK-82 と同じ試験用の md）で Alt+Q を押すと、中のタスクが切り替わり、0.5 秒後に元のファイルに入る。
5. 待ち（`[!]`）の行の箱をクリックすると `[>]`。タスクでない行で Alt+Q を押しても、文字が変わらない。

**見つけたとき**: 落ちる場面があれば、原因を調べる。原因が obsidianExt 側なら直す。markdownEditor・markdownParser 側なら、直さず `## コミュニケーション` に `お知らせ` で書いて止める（TASK-82 と同じ）。

**範囲の外**: 日時ヘルパーの E2E（TASK-87）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 場面 1（既定 OFF で `[>]` → `[x]` → `[ ]`・`@DONE` なし）が通る（Obsidian 実機の E2E）
- [ ] #2 場面 2（ON で `@DONE` が入り・消える）が通る（Obsidian 実機の E2E）
- [ ] #3 場面 3（Alt+Q。ライブプレビューとソースモード）が通る（Obsidian 実機の E2E）
- [ ] #4 場面 4（差し込みの中の Alt+Q）が通る（Obsidian 実機の E2E）
- [ ] #5 場面 5（待ち → `[>]`・タスクでない行は変わらない）が通る（Obsidian 実機の E2E）
- [ ] #6 `tests/obs-e2e/keys-space.e2e.ts`・`editor.e2e.ts`・`settings.e2e.ts` が通る（今の件数を減らさない。1 ファイルずつ）
<!-- AC:END -->
