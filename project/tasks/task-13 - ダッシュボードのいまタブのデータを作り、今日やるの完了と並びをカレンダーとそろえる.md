---
id: TASK-13
title: ダッシュボードのいまタブのデータを作り、今日やるの完了と並びをカレンダーとそろえる
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - dashboard
milestone: m-3
dependencies:
  - TASK-12
references:
  - doc-20
  - doc-21
priority: medium
type: task
ordinal: 13000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 今日やるは、ダッシュボード「いま」の先頭にも同じ並びで出る（元の spec の A1 の 9）。リマインドは最上段（A2）。いまタブの中身は dashboard の spec の 1.4。

**今の状態**: TASK-12 まで。dashboard（M3）が合格している前提。

**変える場所**:
- `src/bridge/dashboard.ts`（`toNowVM`）・`src/obsidian/views/DashboardView.ts`（いまタブの VM を渡す）。
- テスト（新規）：`tests/unit/bridge-now.test.ts`・`tests/obs-e2e/now.e2e.ts`。

**範囲の外**: マイビュー・週次（M6）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `toNowVM`（fixture・今日 11/10・いま 15:10）が、reminders [部長に予算を確認]・today [Aさんにお礼を言う]・doing [画面一覧の作成]・doneToday []（今日の @DONE なし）を返す（単体 `tests/unit/bridge-now.test.ts`）
- [ ] #2 today の並びが、カレンダーの今日やると同じ（`todayEntries` の順。単体で 2 つの関数の結果の id の並びを比べる）
- [ ] #3 Obsidian のダッシュボードのいまタブで、今日やるのチェックを押すと md が `[x]` になり、今日の完了に移る（Obsidian 実機 `tests/obs-e2e/now.e2e.ts`）
<!-- AC:END -->
