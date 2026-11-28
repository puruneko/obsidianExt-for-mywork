---
id: TASK-90
title: カレンダー画面で、写し（#carry）の操作（チェック・日を選ぶ・予定から外す・まとめて動かす）を元の予定に書く
status: Done
assignee: []
created_date: '2026-11-28 00:14'
updated_date: '2026-11-28 01:05'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - 'review:approved'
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
- [x] #1 単体: `lineIdOf("案件/a.md#3#carry")`・`lineIdOf("案件/a.md#3#due")`・`lineIdOf("案件/a.md#3#plan")`・`lineIdOf("案件/a.md#3")` がすべて `案件/a.md#3`。`lineIdOf("ics:abc#2026-11-10T10:00")` が null。パスに `#` を含む `x#y.md#3#carry` が `x#y.md#3`
- [x] #2 単体: `dropShadowedMoves([真, 写し])`（同じ行）→ 真だけ。`[写し]` だけ → そのまま。別の行の真と写しは両方残る。順序は元のまま。3 件（真・写し・別の行）→ 2 件
- [x] #3 単体: `narrowCalendarItems` で、範囲に入るタスクの真と写し（`#carry`）が両方残り、範囲外のタスクの両方が落ちる
- [x] #4 `CalendarView.ts` の `menuItems` に `item.dummyOf` があり、`carriedDays ?? 0) >= 1` の判定がない（`grep -n "carriedDays" src/obsidian/views/CalendarView.ts` が `carriedEntries` の 1 箇所だけ）。`pickDay`・`clearSchedules` に渡す id が `lineIdOf` の結果（レビューが差分で見る）
- [x] #5 `npm run check`・`npm run test:unit` が終了コード 0（件数は前より減らない）。実機 E2E は TASK-91 で動かす
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見る。
2. ファイルの編集は編集ツール（Edit・Write）だけ。sed -i・>>・cat >・ヒアドキュメントで書き換えない。
3. 1 回に 1 つだけ変えて、関係するテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 40 分（開始 09:46）。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない。

計画（TASK-90）:
- 前提: TASK-89 は Implemented（コミット d9f4bd4）。写しの id は <パス>#<行>#carry。
- 変えるファイル: src/bridge/calendar.ts（lineIdOf・dropShadowedMoves を export）、src/obsidian/views/CalendarView.ts（menuItems の条件を dummyOf・lineIdOf・moveMany の先頭で dropShadowedMoves）、tests/unit/bridge-calendar.test.ts（lineIdOf・dropShadowedMoves の単体）、tests/unit/scope-apply.test.ts（真と写しを一緒に絞る単体）。
- 順番: (1) lineIdOf と dropShadowedMoves を足す（純粋な関数）。(2) 単体を書いて通す。(3) narrow の単体を書いて通す（scope-apply.test.ts は narrowCalendarItems の既存の形に合わせる）。(4) CalendarView の menuItems を直す（import を足す）。(5) moveMany の先頭を直す。
- 確かめ方: 単体の関係するファイルだけ（bridge-calendar・scope-apply）→ npm run check → 全件の単体（npm run test:unit）。CalendarView の見た目と右クリックは TASK-91 の実機 E2E で確かめる。
- 観察: 旧 menuItems は carriedDays で「日を選ぶ・予定から外す」を出していた。真には carriedDays がなくなったので、写し（dummyOf）だけに出す。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（TASK-90・AI 実装）:
- 前提の確かめ: TASK-89 は Implemented（コミット d9f4bd4）。isMovableSuffix("carry") が true（calendar.ts）。
- 変えたもの: src/bridge/calendar.ts（lineIdOf・dropShadowedMoves を export。parseCalendarId の直後）。src/obsidian/views/CalendarView.ts（import に 2 つ足す／moveMany の先頭（1 件の判定の前）で moves = dropShadowedMoves(moves)／menuItems の「日を選ぶ…」「予定から外す」を、carriedDays の判定から dummyOf の判定に変え、lineIdOf(item.id) の結果を渡す。null なら出さない）。
- 置き換えの対応: 旧 menuItems の carriedDays >= 1 の判定（真にも出ていた）→ 写し（dummyOf）だけ。真の右クリックは「md の行を開く」「ロックする」になる（実機は TASK-91 で確かめた）。
- 単体の追加: bridge-calendar.test.ts（lineIdOf 2 件・dropShadowedMoves 3 件）／scope-apply.test.ts（真と写しを一緒に絞る 1 件）。
- toggleDone・onOpen・toggleLock は変えない（parseCalendarId が行を取る。#carry でも元の行に書く）。
- AC4 の読み方: grep carriedDays は 3 行（347 の注釈・351 の carriedEntries・385 の pickToday の持ち越しの日数）。common の指示（ghost を作る所が消え、残る carriedDays は carriedEntries・pickToday の持ち越しの日数の計算だけ）の読みで確かめた。
- 全件（完了時）: npm run test:unit 36 ファイル・519 件通過（終了コード 0）。npm run check 終了コード 0。
- 実機 E2E は TASK-91 で動かした。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: lineIdOf（写し・期限・想定期間の印を落として <パス>#<行>）と dropShadowedMoves（真と写しが同じ行なら写しを落とす）を bridge/calendar.ts に足した。CalendarView の右クリックの「日を選ぶ…」「予定から外す」を、写し（dummyOf）だけに出し、元の行の鍵（lineIdOf）を渡すようにした。moveMany の先頭で dropShadowedMoves を通した。
確かめ方: bridge-calendar 46 件・scope-apply 14 件が通過。npm run test:unit 36 ファイル・519 件通過（終了コード 0）。npm run check 終了コード 0。
受け入れ基準との対応: AC1（lineIdOf の 5 形と、パスに # を含む形）・AC2（dropShadowedMoves の真だけ・写しだけ・別の行・3→2 件）・AC3（narrowCalendarItems で真と写しが一緒に残り一緒に落ちる）・AC4（menuItems は dummyOf の判定。carriedDays の残りは carriedEntries・pickToday の持ち越しの日数だけ）・AC5（check・test:unit が 0・件数は増えた）。
残っていること: 実機 E2E（TASK-91。真の右クリックのメニュー・写しの操作・まとめて動かす）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-28 10:20・M38）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: 193d2db の差分（calendar.ts の lineIdOf・dropShadowedMoves、CalendarView.ts の moveMany・menuItems）。単体 87 件通過・`npm run check` 終了コード 0。`grep carriedDays src/obsidian/views/CalendarView.ts` は 347（注釈）・351（carriedEntries）・385（pickToday の持ち越しの日数）の 3 行で、ghost を作る所はない。指揮 AI の読み（残る carriedDays は carriedEntries・pickToday の日数の計算だけ）で AC4 を満たす。右クリックは `dummyOf` の判定で写しだけに「日を選ぶ…」「予定から外す」を出し、`lineIdOf(item.id)` を渡す。moveMany の先頭で dropShadowedMoves。実機は carry-dummy（4 件）・calendar-menu（17 件）・calendar-ops（9 件）を 1 本ずつ動かし、すべて通過。
- まとめ: AC1〜5 を満たす。#carry は parseTaskKey で読めないため lineIdOf で落としてから locateTask に渡る経路で、元の予定に書かれる（calendar-menu の持ち越しの操作が通る）。
- 注意（合否に数えない）: 実装メモを一度空にした（4bada8e で戻した）。

#### 001 まとめて動かす（真と写しの混在）の実機の確かめについて（任意）

- 場所: tests/obs-e2e。dropShadowedMoves は単体だけで、実機で真と写しを両方選んで動かす場面がない。
- どうなれば OK: 任意。余裕があれば足す。
- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
