---
id: TASK-17
title: マイビューのデータと保存したビューを作り、md に貼るで task-query を入れ、task-query のブロックを結果の一覧で出す
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - myview
milestone: m-5
dependencies:
  - TASK-16
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-14-light.png
priority: high
type: task
ordinal: 17000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: マイビューは、条件のチップで絞り込み、名前を付けて保存し、「md に貼る」で task-query のブロックとして書き出せる（元の spec の B4）。

**今の状態**: M5 まで。dashboard（M4）が合格している前提。

**変える場所**:
- `src/bridge/dashboard.ts`（`toMyViewVM`・`conditionsFromVM`）・`src/obsidian/views/DashboardView.ts`（マイビューの出来事：`onSelectView`・`onReorderViews`・`onConditionsChange`・`onSaveView`・`onPasteAsBlock`）・`src/obsidian/task-query.ts`（新規。`registerMarkdownCodeBlockProcessor('task-query', …)`。一覧は dashboard の `buildTree` で行を作り、簡単な HTML で出す）。
- テスト（新規）：`tests/unit/bridge-myview.test.ts`・`tests/obs-e2e/myview.e2e.ts`。

**範囲の外**: 小タスクのビューの完了（TASK-20 で小タスク一覧をカレンダーから開くときに確かめる）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `toMyViewVM`（fixture・期限が近い）が、groups を 新基幹システム導入（帳票レイアウト確認）・勤怠システムの更新（端末の見積を取る）・案件の外（健康診断の予約）の順で返し、views に 4 つの最初からあるビューが builtin で入る（単体 `tests/unit/bridge-myview.test.ts`）
- [ ] #2 `conditionsFromVM` と、`toMyViewVM` の conditions が往復して同じ条件になる（単体）
- [ ] #3 Obsidian のマイビュータブで、条件を足して「保存」で名前を付けると、プラグインのデータの `dashboard.views` に残り、読み直しても出る。最初からあるビューは消せない（Obsidian 実機 `tests/obs-e2e/myview.e2e.ts`）
- [ ] #4 「md に貼る」で、開いているエディタのカーソルの行に ```` ```task-query ```` の囲みが入り、閲覧の表示とライブプレビューで、結果の一覧（所属の行＋字下げ）に置き換わる。読めない行があると、一覧の上に灰色で「読めない行：ほげ」が出る（Obsidian 実機）
<!-- AC:END -->
