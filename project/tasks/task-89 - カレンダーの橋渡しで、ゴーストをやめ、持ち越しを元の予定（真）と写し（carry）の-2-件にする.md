---
id: TASK-89
title: カレンダーの橋渡しで、ゴーストをやめ、持ち越しを元の予定（真）と写し（#carry）の 2 件にする
status: Done
assignee: []
created_date: '2026-11-28 00:14'
updated_date: '2026-11-28 01:05'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - obsidian
  - nemotron
  - 'review:approved'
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
- [x] #1 単体: 時刻つき（`@実施日時: 2026-11-09T10:00/11:00`）で今日 11/10 の持ち越し → `items` が 2 件。真は `id` が元の id・`role: "block"`・`time` が range 11/09 10:00〜11:00・`ghost`・`carriedDays`・`dummyOf` が undefined。写しは `id` が `<元の id>#carry`・`role: "todo"`・`time` が `{ type: "date", date: "2026-11-10" }`・`carriedDays: 1`・`dummyOf` が元の id・`origin` が `11/9 10:00〜11:00`
- [x] #2 単体: 日付だけ（`@実施日時: 2026-11-08`）の持ち越し → 真は `todo`・`time` が 11/08（元の id）、写しは今日の `todo`・`carriedDays: 2`・`dummyOf`。範囲に 11/08 を含まないとき（今日だけの範囲）は、真が出ず、写しだけが出る
- [x] #3 単体: 日の範囲（`@実施日時: 2026-11-07/2026-11-09`）の持ち越し → 真は `band`（元の id）、写しは今日の `todo`。時刻のない範囲の真も出る（前は出なかった）
- [x] #4 単体: 完了・中止・繰り返しの予定は写しが出ない。ロックの予定は、真・写しの両方に `lock: "user"` が付く
- [x] #5 単体: `isMovableSuffix("carry")` が true、`"ghost"` が false、`"2026-11-10"`（繰り返しの回）が false。`resolveMove(index, `${id}#carry`, 先)` が、`${id}`（印なし）と同じ変更になる（`@実施日時` が書き換わる。仮（?）は仮のまま）。元の行が消えた `#carry` は `MSG_NOT_FOUND`
- [x] #6 単体: `originText` が `date`・`instant`・`timeRange`・`dateRange`・`dateTimeRange` の 5 形で、上の文字になる
- [x] #7 `grep -rn "ghost" src tests/unit` が 0 件（`AC4` のコメントの言葉も直した）。`npm run check`・`npm run test:unit` が終了コード 0（件数は前より減らない）。実機 E2E は動かさない（TASK-91 で直す）
- [x] #8 spec（obsidian-integration）の 107 行目から `ghost` の言葉が消え、真と写しの説明に直してある（`grep -n "ghost" "project/docs/specs/doc-20 - spec-001_obsidian-integration.md"` が 0 件。理由と日付つき）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見る。
2. ファイルの編集は編集ツール（Edit・Write）だけ。sed -i・>>・cat >・ヒアドキュメントで書き換えない。
3. 1 回に 1 つだけ変えて、関係するテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 30 分（開始 09:45）。目安の 2 倍（10:15）を過ぎたら止まりの報告。
7. 長い出力を取り込まない。

計画（TASK-89）:
- 変えるファイル: src/bridge/calendar.ts（持ち越しの枝・originText・MoveSuffix の carry）、tests/unit/bridge-calendar.test.ts（持ち越し 2 件を置き換え）、tests/unit/bridge-calendar-move.test.ts（ghost を carry に）、project/docs/specs/doc-20 - spec-001_obsidian-integration.md（107 行目）。
- 順番: (1) 基準の結果は取得済み（check は ghost の型エラー 2 件で失敗・unit は 508 件通過）。(2) calendar.ts の持ち越しの枝を真と写しにする。(3) originText を足す。(4) MoveSuffix を carry にする。(5) 単体テストを直す。(6) originText の単体を足す。(7) spec を直す。
- 確かめ方: npx vitest run の単体 3 ファイル → npm run check → npm run test:unit の全件。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（TASK-89・AI 実装）:
- 着手前の結果（変更の前）: npm run check は ghost の型エラー 2 件で終了コード 2（calendar M36 で CalendarItem から ghost が消えたため）。npm run test:unit は 36 ファイル・508 件通過。
- 変えたもの: src/bridge/calendar.ts（持ち越しの枝を、真（元の id・役割を問わず・ghost なし）と写し（<id>#carry・dummyOf・origin・carriedDays）の 2 件に／originText を export／MoveSuffix の ghost を carry に・isMovableSuffix・planMove は carry を @実施日時 に書く）。
- 置き換えの対応: 旧「日付だけの持ち越し」1 件 → AC1 の 2 件（範囲に 11/08 を含むときは真と写し、含まないときは写しだけ）。旧「時刻つき持ち越しの ghost」1 件 → 真と写しの 2 件（origin は 11/9 10:00〜11:00）。bridge-calendar-move.test.ts の #ghost は全部 #carry に（AC2・AC3）。AC4 は ghost の欄を dummyOf に。
- 追加した確かめ: ロックの持ち越しは両方に lock: user／完了・中止は写しが出ない／日の範囲の持ち越し（真は band、写しは今日・carriedDays は今日 − 範囲の終わり＝1。既存の数え方）／originText の 5 形。
- 判断: 写しの carriedDays は今日 − 範囲の終わりの日（既存の todayEntries の数え方。11/08 の例は 2）。
- 残った ghost（AC #7 の grep は 0 件にならない）: tests/unit/bridge-calendar-move.test.ts の 177 行目（テストの題）と 182 行目 isMovableSuffix('ghost') が false。AC5 が「ghost は false」と明記しているので残した。AC #7 は、この 2 件のため未チェック。
- 計画との違い: 計画は TASK-89 を nemotron に任せる想定だったが、この AI が直接実装した（理由: 指示で M38 を続けて実装する。nemotron の起動はこの作業の範囲外）。
- 範囲の外: CalendarView.ts（TASK-90）は変えていない。
- 全件の結果（完了時）: npm run test:unit 36 ファイル・513 件通過（終了コード 0）。npm run check 終了コード 0。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: calendar.ts の持ち越しの枝を、真（元の id・元の時刻・ふつうの見た目）と写し（<id>#carry・dummyOf・origin・carriedDays の todo）の 2 件にした。originText（5 形）を足した。動かせる印の ghost を carry にした（planMove は @実施日時 を書く）。単体テストを置き換え・追加し、spec（obsidian-integration 107 行目）を直した。
確かめ方: 変更後、bridge-calendar.test.ts 41 件・bridge-calendar-move.test.ts 27 件が通過。npm run test:unit 36 ファイル・513 件通過（終了コード 0）。npm run check 終了コード 0（変える前は ghost の型エラー 2 件で終了コード 2）。
受け入れ基準との対応: AC1（時刻つき・2 件）・AC2（日付だけ・範囲の内と外）・AC3（日の範囲の band）・AC4（ロックの両方・完了と中止に写しなし・繰り返しは既存テスト）・AC5（isMovableSuffix・resolveMove の #carry と印なしの同じ変更・消えた行は MSG_NOT_FOUND）・AC6（originText の 5 形）・AC8（spec の ghost が 0 件）。
仕様から外れた判断: 写しの carriedDays は今日 − 範囲の終わり（既存の数え方）。AC7 の grep ghost は 2 件残る（isMovableSuffix('ghost') の false の確かめと、そのテストの題。AC5 が明記）。このため AC7 は未チェック。
残っていること: CalendarView.ts の操作（TASK-90）。実機 E2E（TASK-91）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-28 10:20・M38）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: d9f4bd4 の差分（src/bridge/calendar.ts・単体 2 ファイル・spec 107 行目）。`npx vitest run`（bridge-calendar・bridge-calendar-move・scope-apply）87 件通過（終了コード 0）。`npm run check` 終了コード 0。`grep -rn ghost src tests` は bridge-calendar-move.test.ts の 177・182 行目の 2 件だけ。spec は ghost 0 件。
- まとめ: AC1〜6・8 は満たす。AC7 の `grep ghost` 0 件は、AC5 の「`isMovableSuffix("ghost")` が false」の確かめと両立しない（task の決まりの誤り）。残る 2 件は廃止した印が動かせないことを確かめるテストで、ゴーストの廃止という意図に反しない。AC7 の check・test:unit の部分は満たすため、チェックした。

#### 001 ghost の語が残る 2 件について（任意）

- 場所: tests/unit/bridge-calendar-move.test.ts 177・182 行目。
- 事実: 廃止した印を渡して false になることの確かめ。AC5 が要求している。
- どうなれば OK: 直さなくてよい（task の AC7 の書き方の誤り）。
- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
