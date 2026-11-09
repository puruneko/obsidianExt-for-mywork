---
id: TASK-7
title: カレンダーとかんばんのビューを開き、索引から予定とカードを作って出す（見るだけ）
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - views
milestone: m-1
dependencies:
  - TASK-6
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-6-light.png
priority: high
type: task
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 種類が全画面で同じ見た目になる（元の spec の S4）。カレンダー・かんばんは md を知らないので、ここで予定とカードを作って渡す（doc-20 の 1.4）。

**今の状態**: TASK-6 まで。calendar（M2）・kanban（M2）が合格し、`dist/` がある前提。

**変える場所**:
- `src/bridge/time.ts`・`src/bridge/calendar.ts`（この task では `toCalendarItems` だけ）・`src/bridge/kanban.ts`（新規）：doc-21 の 3.4。決まりは doc-20 の 1.4。
- `src/obsidian/views/CalendarView.ts`・`KanbanView.ts`（新規）：`ItemView` に mount。カレンダーの休日は markdownParser の `japaneseHolidays` と設定の会社の休み。かんばんの `onMoveState` は `setState` → `applyToFile`。
- テスト（新規）：`tests/unit/bridge-calendar.test.ts`・`tests/unit/bridge-kanban.test.ts`・`tests/obs-e2e/views.e2e.ts`。

**範囲の外**: カレンダーの操作（TASK-8）。ICS（TASK-22）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `toCalendarItems`（fixture の 4 つの索引・11/09〜11/15・今日 11/10）が、Aさんにお礼を言う → `todo`（11/10）、画面一覧の作成 → `block`（11/10 10:30–12:00）、Bさんに見積を依頼 → `line`（11/12 10:00・person Bさん）、部長に予算を確認 → `line`（11/10 15:00・remind）、小タスクの実施 → `quickSlot`（11/11 16:00–16:30）、帳票レイアウト確認の期限 → 範囲の外（11/06）なので出さない、端末の見積を取るの期限 → `deadlineChip`（11/12）、締め日を経理に確認（他人の作業）→ 出さない、会議メモ `11/12 仕様すり合わせ` の見出し → `block`（11/12 10:00–11:30・meeting）を返す（単体 `tests/unit/bridge-calendar.test.ts`）
- [ ] #2 繰り返し（`@繰り返し: FREQ=DAILY` のある 11/09 の作業）が 11/09〜11/15 の 7 回に展開され、id が `<path>#<line>#<日付>` になる（単体）
- [ ] #3 `toKanbanCards` が、終わっていないタスクと今週の完了をカードにし、帳票レイアウト確認のチップが `4 日超過`・所属の行が `新基幹システム導入 › 設計フェーズ` になる（単体 `tests/unit/bridge-kanban.test.ts`）
- [ ] #4 Obsidian で「カレンダーを開く」で週の表示が出て、Aさんにお礼を言うが今日やるに出る。「かんばんを開く」でレーンが出て、カードを作業中のレーンへ動かすと md の状態が `[>]` になる（Obsidian 実機 `tests/obs-e2e/views.e2e.ts`）
<!-- AC:END -->
