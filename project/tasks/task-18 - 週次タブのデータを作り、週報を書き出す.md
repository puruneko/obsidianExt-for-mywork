---
id: TASK-18
title: 週次タブのデータを作り、週報を書き出す
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - weekly
milestone: m-5
dependencies:
  - TASK-17
references:
  - doc-20
  - doc-21
priority: medium
type: task
ordinal: 18000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 週に 1 回、週次タブで 10 分。今の週報の書き出しは残す（元の spec の 8 章）。

**今の状態**: TASK-17 まで。

**変える場所**:
- `src/bridge/dashboard.ts`（`toWeeklyVM`）・`src/obsidian/views/DashboardView.ts`（週次の出来事）・`src/obsidian/commands.ts`（週報を書き出す）。
- テスト（新規）：`tests/unit/bridge-weekly.test.ts`・`tests/obs-e2e/weekly.e2e.ts`。

**範囲の外**: 週報の形を変えること（markdownParser の `weeklyReport` のまま）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `toWeeklyVM`（fixture・今日 11/10）が、needMilestone [勤怠システムの更新]・unknowns [新基幹システム導入 › 送料の扱い]・longCarry []・unowned（4 ファイル）を返す（単体 `tests/unit/bridge-weekly.test.ts`）
- [ ] #2 Obsidian で「週報を書き出す」（コマンドと週次タブのボタン）を押すと、`週報/<今週の月曜> 週報.md` ができて開き、中身が markdownParser の `weeklyReport` の文字と同じ。もう一度押すと「上書きしますか」が出る（Obsidian 実機 `tests/obs-e2e/weekly.e2e.ts`）
- [ ] #3 週次タブの「＋区切りを置く」・わからないの「解決にする」が md につながる（Obsidian 実機）
<!-- AC:END -->
