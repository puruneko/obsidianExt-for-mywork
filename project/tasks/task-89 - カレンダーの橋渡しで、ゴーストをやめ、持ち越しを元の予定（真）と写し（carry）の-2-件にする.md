---
id: TASK-89
title: カレンダーの橋渡しで、ゴーストをやめ、持ち越しを元の予定（真）と写し（#carry）の 2 件にする
status: To Do
assignee: []
created_date: '2026-11-28 00:14'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - obsidian
  - nemotron
milestone: m-28
dependencies: []
references:
  - doc-29
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-31 -
    plan-005_all-request-20261128.md
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261128/改修プランレポート_20261128.html
  - src/bridge/calendar.ts
  - tests/unit/bridge-calendar.test.ts
  - tests/unit/bridge-calendar-move.test.ts
  - project/docs/specs/doc-20 - spec-001_obsidian-integration.md
priority: high
ordinal: 89000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-28）「カレンダーのゴーストイベントは廃止し、申し送りのイベント表示をダミー、実施できなかったイベントを真として扱って」。申し送り＝持ち越し（`todayEntries` の `carriedDays`）。今の `toCalendarItems` は、持ち越しのとき、元の id の予定を「今日の todo」に**置き換え**、時刻のあった予定だけ元の時刻に `ghost` を足す。これを、**元の予定は元の id・元の時刻のまま（真）、今日の todo は別の id `<id>#carry`（写し）**にする。純粋な関数と単体テストだけの task（30 分以内の想定。nemotron 向き）。質問-305・306・307 A（会話の指示で推奨案に決定）。

**着手の前に確かめること**: calendar の M36（TASK-46〜48）が Done で、`dist/` ができていること: `grep -c dummyOf ../calendar-for-mywork/dist/types.d.ts` が 1 以上、`grep -c ghost ../calendar-for-mywork/dist/types.d.ts` が 0。そうでなければ着手せず、指揮 AI に知らせる。

**今の状態（2026-11-28 に確かめた）**:
- `src/bridge/calendar.ts` 160〜166 行目: `else if (carried.has(id)) { items.push(make(id, "todo", { type: "date", date: clock.today, tentative: false }, { carriedDays: carried.get(id) })); const role = scheduleRole(...); if ((role === "block" || role === "line" || role === "quickSlot") && overlaps(schedule, range)) items.push(make(`${id}#ghost`, role, schedule, { ghost: true })) }`（実物は一重引用符）。持ち越しの元の予定は、時刻つき以外（日付だけ・日の範囲）は、元の日に出ない。
- 86 行目のコメント（「持ち越し：…元の時刻の block／line を ghost で足す」）。
- 274〜279 行目: `type MoveSuffix = "due" | "plan" | "ghost" | null`・`isMovableSuffix`。`planMove`（308〜321 行目）は `suffix` が `due`・`plan` 以外のとき `@実施日時` を書く（`ghost` のときも同じ）。
- `tests/unit/bridge-calendar.test.ts` 148〜166 行目（持ち越し 2 件）、`tests/unit/bridge-calendar-move.test.ts` 169〜226 行目（`TASK-70：持ち越しの元（#ghost）の移動`。`GHOST_MD`・`isMovableSuffix("ghost")`・`${id}#ghost`）。

**すること**:
1. `toCalendarItems`（`src/bridge/calendar.ts`）の持ち越しの枝（160〜166 行目）を、次の 2 件を出す形にする: (a) **写し**: `make(`${id}#carry`, "todo", { type: "date", date: clock.today, tentative: false }, { carriedDays: carried.get(id), dummyOf: id, origin: originText(schedule) })`。(b) **真**: `if (overlaps(schedule, range)) items.push(make(id, scheduleRole(schedule, kind, item.quickSlot), schedule))`（役割を問わず。`ghost` を付けない。`carriedDays` を付けない）。コメント（86 行目）を直す。
2. 新しい関数 `originText(v: TimeValue): string`（export）: `date` → `M/D`（先頭の 0 なし）、`instant` → `M/D HH:MM`、`timeRange` → `M/D HH:MM〜HH:MM`、`dateRange` → `M/D〜M/D`、`dateTimeRange` → `M/D HH:MM〜M/D HH:MM`（時刻は値の文字のまま）。例: `{ type: "timeRange", date: "2026-11-09", start: "10:00", end: "11:00" }` → `11/9 10:00〜11:00`。
3. `MoveSuffix` の `ghost` を `carry` に変え、`isMovableSuffix` を直す（`carry` は動かせる。`planMove` は `carry` のとき `@実施日時` を書く）。274・277 行目のコメントを直す。
4. テスト: `bridge-calendar.test.ts` の 159〜166 行目を、「時刻つきの持ち越し: 真（元の id・`range` の 10:00〜11:00・`ghost` なし・`carriedDays` なし）と、写し（`<id>#carry`・`role: "todo"`・`time` は今日・`carriedDays: 1`・`dummyOf` が元の id・`origin: "11/9 10:00〜11:00"`）が両方出る」に置き換える。149〜157 行目（日付だけの持ち越し）は、「真は元の日（11/08）に `todo` で出て、写しは今日（11/10）に `todo`・`carriedDays: 2`」に直す（`items` の件数は 2）。`bridge-calendar-move.test.ts` の `ghost` を `carry` に直す（`#ghost` → `#carry`。AC1 の `isMovableSuffix("carry")`・AC2・AC3 の移動・消えた行の `MSG_NOT_FOUND`。AC4 の `ghost` の語は「`dummyOf`・`immovable`・`lock`・`readOnly` のない block」に直す）。置き換えの対応を実装メモに書く（消して弱めない）。
5. 新しい単体: `originText` の 5 形（上の例と、`date`・`instant`・`dateRange`・`dateTimeRange` の各 1）。
6. spec（`project/docs/specs/doc-20 - spec-001_obsidian-integration.md`）の 107 行目（「持ち越し：…元の時刻の `block`／`line` を `ghost: true` で足す。持ち越しの元の予定（id が `#ghost`）も動かせる…」）を、「持ち越し：元の予定は、真として元の id・元の時刻のまま出す。今日の `todo` を、写し（id が `<元の id>#carry`・`dummyOf`・`origin`・`carriedDays`）として足す。写しを動かすと、元の行の `@実施日時` を書く」に直す。理由と日付（2026-11-28 の要望。ゴーストの廃止）を 1 行書く。

**計画 AI の仮定**: 繰り返しの回は持ち越さない（`todayEntries` が除く。今のまま）。写しの `lock` は、元の行のロックを使う（`make` の `base` の `placeOf` が両方に付く）。真と写しの両方が表示の範囲にあるとき、2 件になる（質問-307 A）。

**範囲の外**: `CalendarView.ts`（TASK-90）。実機 E2E（TASK-91）。

**読むカード**: governance-005 の T0・T2・T5・T6。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 単体: 時刻つき（`@実施日時: 2026-11-09T10:00/11:00`）で今日 11/10 の持ち越し → `items` が 2 件。真は `id` が元の id・`role: "block"`・`time` が range 11/09 10:00〜11:00・`ghost`・`carriedDays`・`dummyOf` が undefined。写しは `id` が `<元の id>#carry`・`role: "todo"`・`time` が `{ type: "date", date: "2026-11-10" }`・`carriedDays: 1`・`dummyOf` が元の id・`origin` が `11/9 10:00〜11:00`
- [ ] #2 単体: 日付だけ（`@実施日時: 2026-11-08`）の持ち越し → 真は `todo`・`time` が 11/08（元の id）、写しは今日の `todo`・`carriedDays: 2`・`dummyOf`。範囲に 11/08 を含まないとき（今日だけの範囲）は、真が出ず、写しだけが出る
- [ ] #3 単体: 日の範囲（`@実施日時: 2026-11-07/2026-11-09`）の持ち越し → 真は `band`（元の id）、写しは今日の `todo`。時刻のない範囲の真も出る（前は出なかった）
- [ ] #4 単体: 完了・中止・繰り返しの予定は写しが出ない。ロックの予定は、真・写しの両方に `lock: "user"` が付く
- [ ] #5 単体: `isMovableSuffix("carry")` が true、`"ghost"` が false、`"2026-11-10"`（繰り返しの回）が false。`resolveMove(index, `${id}#carry`, 先)` が、`${id}`（印なし）と同じ変更になる（`@実施日時` が書き換わる。仮（?）は仮のまま）。元の行が消えた `#carry` は `MSG_NOT_FOUND`
- [ ] #6 単体: `originText` が `date`・`instant`・`timeRange`・`dateRange`・`dateTimeRange` の 5 形で、上の文字になる
- [ ] #7 `grep -rn "ghost" src tests/unit` が 0 件（`AC4` のコメントの言葉も直した）。`npm run check`・`npm run test:unit` が終了コード 0（件数は前より減らない）。実機 E2E は動かさない（TASK-91 で直す）
- [ ] #8 spec（obsidian-integration）の 107 行目から `ghost` の言葉が消え、真と写しの説明に直してある（`grep -n "ghost" "project/docs/specs/doc-20 - spec-001_obsidian-integration.md"` が 0 件。理由と日付つき）
<!-- AC:END -->
