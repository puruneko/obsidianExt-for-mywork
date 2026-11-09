---
id: TASK-12
title: ガントのビューを案件モードで開き、行を索引から作り、なぞる・セルの入力・期限を md につなぎ、目盛りと書く項目を覚える
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - gantt
milestone: m-3
dependencies:
  - TASK-11
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-10-light.png
priority: high
type: task
ordinal: 12000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 「タスクを書いてから予定を立てる」順番に合わせる（元の spec の A5）。書く項目は拡張全体で覚える（A5 の 7）。

**今の状態**: TASK-11 まで。ganttchart（M3）が合格し、`dist/` がある前提。

**変える場所**:
- `src/bridge/gantt.ts`（新規）：doc-21 の 3.4。
- `src/obsidian/views/GanttView.ts`（新規）：案件モード（カーソルのある案件。`active-leaf-change` とカーソルの移動で切り替え）・この棚の全案件の切り替え・`onSetSpan`・`onScaleChange`・`onWriteTargetChange`（設定の `gantt` に残す）・`contextMenu`（ここを期限にする）・`onAddMilestone`（TASK-5 の小さな画面）・`parseInput`（`parseDateInput`）。
- テスト（新規）：`tests/unit/bridge-gantt.test.ts`・`tests/obs-e2e/gantt.e2e.ts`。

**範囲の外**: 見た目（ganttchart）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `toGanttRows`（fixture・新基幹システム導入）が、設計フェーズ（group・isMilestone・due 11/20）と 6 つのタスクの行を、md の上からの順・depth 付きで返し、見出し「タスク」と「メモ」の行は返さない（単体 `tests/unit/bridge-gantt.test.ts`）
- [ ] #2 `ganttSpanToChanges` が、`plan` に `{ type: 'dateRange', start: '2026-11-13', end: '2026-11-19' }` で `@想定期間: 2026-11-13/2026-11-19` を書く変更、`schedule` に `timeRange` で `@実施日時: 2026-11-10T09:30/11:00` を書く変更を返す（単体）
- [ ] #3 Obsidian で、新基幹システム導入の中にカーソルを置いて「ガントを開く」で、その案件の行が出る。日付のない行をなぞると md に `@想定期間` が書かれる。書く項目を実施日時に変えてから閉じて開き直すと、実施日時のまま（Obsidian 実機 `tests/obs-e2e/gantt.e2e.ts`）
- [ ] #4 行の右クリック「ここを期限にする」で、その行のタスクの `@期限` が押した日になる。「次の区切りがありません ・ 置く」で区切りを置く小さな画面が出る（Obsidian 実機）
<!-- AC:END -->
