---
id: TASK-21
title: ICS の文字を予定の一覧にする純粋なモジュール（タイムゾーン・繰り返し・除外・1 回だけの変更・取り消し）を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - ics
milestone: m-7
dependencies:
  - TASK-20
references:
  - doc-20
  - doc-21
priority: medium
type: task
ordinal: 21000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: ICS の取り込みは別のモジュールにし、ICS の文字 → 予定の一覧の純粋な関数だけにする（元の spec の A4 の 2）。Windows のタイムゾーン名・除外・1 回だけの変更・取り消しに対応し、読めなかった予定の理由を出す（A4 の 6・7）。作るのはロードマップの最後（作業依頼-001）。

**今の状態**: M7 まで。markdownParser の `parseRRule`・`expandOccurrences` がある。

**変える場所**:
- `src/ics/parse.ts`・`timezones.ts`・`expand.ts`・`index.ts`（新規）：doc-21 の 3.6。行の折り返し（次の行の頭が空白）をつなぐ。`TEXT` のエスケープ（`\,` `\;` `\n`）を戻す。
- `tests/unit/ics.test.ts`（新規）・`tests/fixtures/sample.ics`（新規。下の文字）と、同じ文字を `tests/obs-e2e/vault/外部予定/sample.ics` にも置く。

**テストの ICS**（`tests/fixtures/sample.ics`。改行は `\r\n`）:

```text
BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Microsoft Corporation//Outlook 16.0 MIMEDIR//EN
X-WR-TIMEZONE:Tokyo Standard Time
BEGIN:VTIMEZONE
TZID:Tokyo Standard Time
BEGIN:STANDARD
DTSTART:16010101T000000
TZOFFSETFROM:+0900
TZOFFSETTO:+0900
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:teirei-001
SUMMARY:定例
DTSTART;TZID=Tokyo Standard Time:20261103T093000
DTEND;TZID=Tokyo Standard Time:20261103T103000
RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20261124T235959Z
EXDATE;TZID=Tokyo Standard Time:20261110T093000
END:VEVENT
BEGIN:VEVENT
UID:teirei-001
RECURRENCE-ID;TZID=Tokyo Standard Time:20261110T093000
SUMMARY:定例（時間変更）
DTSTART;TZID=Tokyo Standard Time:20261110T100000
DTEND;TZID=Tokyo Standard Time:20261110T110000
END:VEVENT
BEGIN:VEVENT
UID:cancel-001
SUMMARY:中止になった打合せ
STATUS:CANCELLED
DTSTART;TZID=Tokyo Standard Time:20261112T140000
DTEND;TZID=Tokyo Standard Time:20261112T150000
END:VEVENT
BEGIN:VEVENT
UID:allday-001
SUMMARY:文化の日の行事
DTSTART;VALUE=DATE:20261103
DTEND;VALUE=DATE:20261104
END:VEVENT
END:VCALENDAR
```

（受け入れ基準の 1 つ目の「11/10 は EXDATE で除く」と RECURRENCE-ID は同じ回を指す。両方あるときは、RECURRENCE-ID の予定を出す：計 4 件は 11/03・11/17・11/24 の 3 回と、11/10 の時間変更の 1 回）

**範囲の外**: フォルダを読む・カレンダーに出す（TASK-22）。URL から取る（作らない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `parseIcs` が、下の「テストの ICS」で、uid `teirei-001` の予定を 4 件（11/03・11/17・11/24 の 9:30〜10:30 と、11/10 の 10:00〜11:00（RECURRENCE-ID で変えた回））にし、取り消された予定（STATUS:CANCELLED）は出さず、終日の予定 1 件と合わせて events が 5 件になる（単体 `tests/unit/ics.test.ts`。range は 2026-11-01〜2026-11-30）
- [ ] #2 `TZID=Pacific Standard Time` の 2026-11-10 17:00 の予定が、`localZone: 'Asia/Tokyo'` で `2026-11-11T10:00` になる（単体）
- [ ] #3 知らないタイムゾーン（`TZID=Mars Time`）の予定は events に入らず、problems に `{ title, reason: 'タイムゾーン「Mars Time」を読めません' }` が入る。DTSTART のない予定は `reason: '開始の日時がありません'`（単体）
- [ ] #4 終日の予定（`DTSTART;VALUE=DATE:20261103`・`DTEND;VALUE=DATE:20261104`）が `allDay: true`・start `2026-11-03`・end `2026-11-03`（含む日）になる（単体）
- [ ] #5 `mergeIcs` で、同じ uid と start の予定が 2 つのファイルにあると、sourceTime の新しい方だけが残る（単体）
<!-- AC:END -->
