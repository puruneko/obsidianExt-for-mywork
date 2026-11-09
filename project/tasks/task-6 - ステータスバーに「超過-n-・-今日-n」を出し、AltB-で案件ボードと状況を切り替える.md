---
id: TASK-6
title: ステータスバーに「超過 n ・ 今日 n」を出し、Alt+B で案件ボードと状況を切り替える
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - statusbar
milestone: m-1
dependencies:
  - TASK-5
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-7-light.png
priority: high
type: task
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 期限・超過・次の区切りを、探しに行かなくても目に入る場所（ステータスバー）に出す（元の spec の S1 の 19・P1）。見逃したリマインドは、ステータスバーに出続ける（A2）。

**今の状態**: TASK-5 まで。

**変える場所**:
- `src/features/statusbar.ts`（新規）・`src/obsidian/statusbar.ts`（新規。`addStatusBarItem`。1 分ごとと索引が変わったときに作り直す）・`src/obsidian/commands.ts`（Alt+B の中身）。
- テスト（新規）：`tests/unit/statusbar.test.ts`・`tests/obs-e2e/statusbar.e2e.ts`。

**範囲の外**: 通知（TASK-9）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `statusText(index, clock)`（純粋。`src/features/statusbar.ts`）が、fixture の索引・今日 11/10 で `{ main: '超過 1 ・ 今日 1', reminders: 0 }`、いま 15:10 で `reminders: 1`（部長に予算を確認）を返す（単体 `tests/unit/statusbar.test.ts`）
- [ ] #2 Obsidian のステータスバーに「超過 n ・ 今日 n」が出て、押すとダッシュボードの案件タブが開く。過ぎたリマインドがあると、その左に「リマインド n」が `--mw-remind` の文字で出て、押すとそのタスクの行へ移る（Obsidian 実機 `tests/obs-e2e/statusbar.e2e.ts`）
- [ ] #3 Alt+B で案件タブが開き、もう一度 Alt+B で「状況」に切り替わり、もう一度で「タスク」に戻る（Obsidian 実機）
- [ ] #4 md を書き換えると（タスクを完了にすると）、1 秒以内にステータスバーの数が変わる（Obsidian 実機）
<!-- AC:END -->
