---
id: TASK-90
title: カレンダー画面で、写し（#carry）の操作（チェック・日を選ぶ・予定から外す・まとめて動かす）を元の予定に書く
status: To Do
assignee: []
created_date: '2026-11-28 00:14'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
milestone: m-28
dependencies:
  - TASK-89
references:
  - doc-29
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-31 -
    plan-005_all-request-20261128.md
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261128/改修プランレポート_20261128.html
  - src/obsidian/views/CalendarView.ts
  - src/bridge/calendar.ts
  - src/obsidian/carry-ops.ts
  - src/obsidian/task-locate.ts
  - src/bridge/scope-apply.ts
  - tests/unit/bridge-calendar.test.ts
priority: high
ordinal: 90000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: TASK-89 で、持ち越しの今日の行の id が `<パス>#<行>#carry` になった。`parseTaskKey`（`src/bridge/dashboard.ts` 53〜58 行目）は最後の `#` の後ろを行番号として読むので、`#carry` の id を `locateTask` に渡すと見つからない（「タスクが見つかりませんでした」）。写しの操作が、**元の予定（真）に書かれる**ようにする（写しはデータを持たない）。質問-305 A。

**着手の前に確かめること**: TASK-89 が Done。`grep -n "isMovableSuffix(" src/bridge/calendar.ts` に `carry` が含まれること。

**今の状態（2026-11-28 に確かめた）**:
- `src/obsidian/views/CalendarView.ts`: `toggleDone`（243〜253 行目。`parseCalendarId` → `taskKey(key.path, key.line)` で探すので `#carry` でも動く）。右クリックのメニュー（287〜321 行目）: 307 行目 `if (item.role === "todo" && (item.carriedDays ?? 0) >= 1)` で「日を選ぶ…」（`this.pickDay(item.id)`）・「予定から外す」（`this.clearSchedules([item.id])`）を出す。**`item.id` をそのまま `pickDayFor`・`clearSchedules`（`carry-ops.ts` 10・25 行目）に渡す**→ 内部で `locateTask(…, id)`（`task-locate.ts` 21 行目）が `parseTaskKey` を使う。
- `moveMany`（217〜240 行目）: 選んだ予定を 1 件ずつ `planMove` し、ファイルごとにまとめて書く。同じ行の `@実施日時` を 2 回書く変更が混ざると壊れる（真と写しが両方選ばれたとき）。
- `src/bridge/scope-apply.ts` 30 行目 `parseCalendarId(item.id)` → `taskKey(id.path, id.line)`（`#carry` でも同じ鍵になるので、真と写しは一緒に絞られる）。

**すること**:
1. `src/bridge/calendar.ts` に、純粋な関数を足す（export・単体で確かめる）: (a) `lineIdOf(id: string): string | null` — カレンダーの id から `<パス>#<行>`（`taskKey` の形）を返す。`parseCalendarId` が null（ICS など）なら null。`#carry`・`#due`・`#plan` の印を落とす。(b) `dropShadowedMoves(moves: { id: string; to: MoveTarget }[]): { id: string; to: MoveTarget }[]` — 同じ `<パス>#<行>` を指す動きが複数あるとき、**印のないもの（真）を残し、`#carry` を落とす**（真がなく `#carry` だけなら残す）。元の順序を保つ。
2. `CalendarView.ts` の `menuItems`（307 行目）の条件を `item.dummyOf !== undefined` に変え、「日を選ぶ…」「予定から外す」には `lineIdOf(item.id)` を渡す（null なら出さない）。メニューの並びは今のまま（`md の行を開く`・`日を選ぶ…`・`予定から外す`・`ロックする`）。真の予定（`dummyOf` なし）には出さない（前は `carriedDays` で出ていた）。
3. `moveMany`（217 行目）の先頭（`moves.length === 1` の判定の前）で `moves = dropShadowedMoves(moves)` にする。
4. `toggleDone`・`onOpen`・`toggleLock` は変えない（`parseCalendarId` が行を取る）。動くことを TASK-91 の実機 E2E で確かめる。
5. 単体: `lineIdOf`・`dropShadowedMoves`・`narrowCalendarItems` の 3 つ（`tests/unit/bridge-calendar.test.ts` と、`scope-apply` の単体があればそこ）。

**計画 AI の仮定**: 写しだけが選ばれて動かされたときは、元の予定の `@実施日時` を書き換える（今までの「今日やるを時間の欄へ」と同じ。写しは消え、元の予定が新しい時刻に出る）。

**範囲の外**: 実機 E2E の置き換え（TASK-91）。ダッシュボード（`DashboardView.ts` 174・175 行目は `t.id`＝`<パス>#<行>` なので変えない）。

**読むカード**: governance-005 の T0・T2・T5・T6。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 単体: `lineIdOf("案件/a.md#3#carry")`・`lineIdOf("案件/a.md#3#due")`・`lineIdOf("案件/a.md#3#plan")`・`lineIdOf("案件/a.md#3")` がすべて `案件/a.md#3`。`lineIdOf("ics:abc#2026-11-10T10:00")` が null。パスに `#` を含む `x#y.md#3#carry` が `x#y.md#3`
- [ ] #2 単体: `dropShadowedMoves([真, 写し])`（同じ行）→ 真だけ。`[写し]` だけ → そのまま。別の行の真と写しは両方残る。順序は元のまま。3 件（真・写し・別の行）→ 2 件
- [ ] #3 単体: `narrowCalendarItems` で、範囲に入るタスクの真と写し（`#carry`）が両方残り、範囲外のタスクの両方が落ちる
- [ ] #4 `CalendarView.ts` の `menuItems` に `item.dummyOf` があり、`carriedDays ?? 0) >= 1` の判定がない（`grep -n "carriedDays" src/obsidian/views/CalendarView.ts` が `carriedEntries` の 1 箇所だけ）。`pickDay`・`clearSchedules` に渡す id が `lineIdOf` の結果（レビューが差分で見る）
- [ ] #5 `npm run check`・`npm run test:unit` が終了コード 0（件数は前より減らない）。実機 E2E は TASK-91 で動かす
<!-- AC:END -->
