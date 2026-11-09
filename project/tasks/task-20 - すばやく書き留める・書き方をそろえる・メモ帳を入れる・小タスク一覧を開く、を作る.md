---
id: TASK-20
title: すばやく書き留める・書き方をそろえる・メモ帳を入れる・小タスク一覧を開く、を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - commands
milestone: m-6
dependencies:
  - TASK-19
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-16-light.png
priority: medium
type: task
ordinal: 20000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: すばやく書き留める先は `_その他.md`（元の spec の 8 章・9 章）。書き方をそろえるは、直し方が 1 つに決まるものだけを、選んだファイルだけ書き換える（5.4）。メモ帳ブロック（C4）・小タスク枠から一覧へ（C2）。

**今の状態**: TASK-19 まで。

**変える場所**:
- `src/obsidian/modals/capture.ts`・`normalize.ts`（新規）・`src/obsidian/commands.ts`・`src/obsidian/views/CalendarView.ts`（`onOpenQuickSlot`）。
- テスト（新規）：`tests/obs-e2e/capture.e2e.ts`・`tests/obs-e2e/normalize.e2e.ts`。

**範囲の外**: 取込箱（やめた）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Obsidian で「すばやく書き留める」→「牛乳を買う」→ Enter で、`_その他.md` の末尾に `- [ ] 牛乳を買う` が入り、ファイルは開かない。`_その他.md` がなければ作る（Obsidian 実機 `tests/obs-e2e/capture.e2e.ts`）
- [ ] #2 「書き方をそろえる」で、古い書き方のあるファイルの一覧（件数）と、選んだファイルの前と後が出る。1 つのファイルを選んで「書き換える」で、そのファイルだけが変わる。何も選ばずに閉じると何も変わらない（Obsidian 実機。テスト用の Vault に古い書き方の md を足す）
- [ ] #3 「メモ帳を入れる」で、カーソルの行に ```` ```memo ```` の囲みが入り、カーソルが囲みの中に来る（Obsidian 実機）
- [ ] #4 カレンダーの小タスク枠を押すと、ダッシュボードのマイビューの小タスクのビューが開く（Obsidian 実機）
<!-- AC:END -->
