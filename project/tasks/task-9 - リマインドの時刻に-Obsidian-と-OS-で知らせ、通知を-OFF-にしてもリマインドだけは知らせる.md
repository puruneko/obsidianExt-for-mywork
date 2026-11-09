---
id: TASK-9
title: リマインドの時刻に Obsidian と OS で知らせ、通知を OFF にしてもリマインドだけは知らせる
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - notify
milestone: m-2
dependencies:
  - TASK-8
references:
  - doc-20
  - doc-21
priority: high
type: task
ordinal: 9000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: リマインドは「必ず」知らせる（元の spec の 5.3 の属性・A2 のリマインドの扱い）。見逃しを防ぐ。

**今の状態**: TASK-8 まで。

**変える場所**:
- `src/features/reminders.ts`（新規）・`src/obsidian/notifier.ts`（新規。1 分ごとの `registerInterval`。Notice（10 秒）と `new Notification`（`Notification.permission` が `granted` のときだけ））。
- テスト（新規）：`tests/unit/reminders.test.ts`・`tests/obs-e2e/reminders.e2e.ts`。

**範囲の外**: リマインド以外の通知（会議の開始前など。今回は作らない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `dueReminders(index, clock, notified)`（純粋。`src/features/reminders.ts`）が、いま 15:00 で 部長に予算を確認 を返し、`notified` にあれば返さない。実施日時を 16:00 に変えたら、また返す（単体 `tests/unit/reminders.test.ts`）
- [ ] #2 完了したリマインド・実施日時が日付だけのリマインドは返さない（単体）
- [ ] #3 Obsidian で、いまの 1 分後のリマインドを md に書くと、1 分以内に Notice（題と時刻）が出て、プラグインのデータの `notified` に残る（Obsidian 実機 `tests/obs-e2e/reminders.e2e.ts`。待つあいだは 5 秒ごとに見る）
- [ ] #4 設定の通知を OFF にしても、リマインドは Notice が出る（Obsidian 実機）
<!-- AC:END -->
