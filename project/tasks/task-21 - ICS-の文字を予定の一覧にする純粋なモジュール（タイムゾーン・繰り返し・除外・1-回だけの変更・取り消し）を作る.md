---
id: TASK-21
title: ICS の文字を予定の一覧にする純粋なモジュール（タイムゾーン・繰り返し・除外・1 回だけの変更・取り消し）を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-12 02:03'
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
- **RRULE を markdownParser に渡す前に直す**（`src/ics/expand.ts` の `normalizeRRule(rrule: string, localZone: string): string`）。markdownParser の `parseRRule` は `UNTIL=YYYYMMDD` だけを読み、知らない項目があると null を返すため：
  - `UNTIL=YYYYMMDDTHHMMSSZ`（UTC）→ その日時を `localZone` の日付にして `UNTIL=YYYYMMDD`（例：`20261124T235959Z` は Asia/Tokyo で 11/25 08:59 なので `UNTIL=20261125`）。`UNTIL=YYYYMMDDTHHMMSS`（Z なし）→ 日付の部分だけ。
  - `WKST=…` は取り除く（週の始まりは展開に使わない）。
  - それでも `parseRRule` が null なら、その予定は events に入れず、problems に `{ title, reason: '繰り返しの書き方「<元の RRULE>」を読めません' }`。
  - 展開の始まり（`start`）は、DTSTART を `localZone` の時刻にした `TimeValue`（終わりがあれば `timeRange`、終日なら `date`）。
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

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-21（構成） の「3.6 ics/（純粋）」**

```ts
export interface IcsEvent { uid: string; title: string; start: string; end: string | null; allDay: boolean; location: string; attendees: string[]; sourceFile: string; sourceTime: number }
//   start・end は 'YYYY-MM-DDTHH:MM'（PC のタイムゾーンの時刻）か、終日なら 'YYYY-MM-DD'（end は含む日）
export interface IcsProblem { title: string; reason: string }
export function parseIcs(text: string, opts: { localZone: string; range: { from: string; to: string }; sourceFile: string; sourceTime: number }): { events: IcsEvent[]; problems: IcsProblem[] }
export function mergeIcs(results: { events: IcsEvent[] }[]): IcsEvent[]   // 同じ uid＋start は sourceTime の新しい方
export const WINDOWS_TO_IANA: Readonly<Record<string, string>>
```

`WINDOWS_TO_IANA`（少なくともこれだけ）：Tokyo Standard Time → Asia/Tokyo／UTC → UTC／GMT Standard Time → Europe/London／W. Europe Standard Time → Europe/Berlin／Romance Standard Time → Europe/Paris／Central Europe Standard Time → Europe/Budapest／Eastern Standard Time → America/New_York／Central Standard Time → America/Chicago／Mountain Standard Time → America/Denver／Pacific Standard Time → America/Los_Angeles／China Standard Time → Asia/Shanghai／Taipei Standard Time → Asia/Taipei／Korea Standard Time → Asia/Seoul／Singapore Standard Time → Asia/Singapore／SE Asia Standard Time → Asia/Bangkok／India Standard Time → Asia/Kolkata／AUS Eastern Standard Time → Australia/Sydney。

- 繰り返し（RRULE）の展開は、markdownParser の `parseRRule`・`expandOccurrences` を使う。渡す前に `normalizeRRule(rrule, localZone)`（`expand.ts`）で、`UNTIL` の日時の形（`YYYYMMDDTHHMMSSZ`）を `localZone` の日付（`YYYYMMDD`）にし、`WKST` を取り除く（parser は `UNTIL=YYYYMMDD` だけを読み、知らない項目で null を返すため）。EXDATE の日時は除き、RECURRENCE-ID のある VEVENT は、その回を置き換える。STATUS:CANCELLED は出さない（problems にも入れない）。
- タイムゾーンの変換は `Intl.DateTimeFormat` だけを使う（ライブラリを足さない）。

**写し：doc-20（spec） の「1.13 Outlook の予定の取り込み（元の spec の A4）」**

- `src/ics/` は純粋な関数（ICS の文字 → 予定の一覧と読めなかったもの）だけ。Obsidian・カレンダーに依存しない（doc-21 の 3.6）。
- 手動：設定の ICS のフォルダの `.ics` を全部読む。同じ UID の予定が 2 つのファイルにあれば、ファイルの更新の時刻が新しい方。
- URL：切り替えと欄だけ。URL に切り替えると、欄の下に「URL からの取り込みは未実装です。手動に戻してください」と出し、何も読まない（外部に送らない）。
- 読むとき：起動の 10 秒後・30 分ごと・カレンダーを開いたとき・「ICS を今すぐ読む」。結果を設定画面に出す：「最終取得 11:00 ・ 予定 42 件 ・ 読めなかった 0 件」と、読めなかった予定の件名と理由の一覧（10 件まで）。
- 取り込んだ予定は、カレンダーに `block`（終日なら `band`）・会議の形・`source: 'ics'`・`readOnly` で出す。持ち時間の計算は今回は作らない（calendar の spec の 1.6）。
- タイムゾーン：`TZID` の Windows の名前を IANA の名前に読み替える（表は doc-21 の 3.6）。予定の時刻は、PC の今のタイムゾーンの時刻に直して出す。

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 21 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `parseIcs` が、下の「テストの ICS」で、uid `teirei-001` の予定を 4 件（11/03・11/17・11/24 の 9:30〜10:30 と、11/10 の 10:00〜11:00（RECURRENCE-ID で変えた回））にし、取り消された予定（STATUS:CANCELLED）は出さず、終日の予定 1 件と合わせて events が 5 件になる（単体 `tests/unit/ics.test.ts`。range は 2026-11-01〜2026-11-30）
- [ ] #2 `TZID=Pacific Standard Time` の 2026-11-10 17:00 の予定が、`localZone: 'Asia/Tokyo'` で `2026-11-11T10:00` になる（単体）
- [ ] #3 知らないタイムゾーン（`TZID=Mars Time`）の予定は events に入らず、problems に `{ title, reason: 'タイムゾーン「Mars Time」を読めません' }` が入る。DTSTART のない予定は `reason: '開始の日時がありません'`（単体）
- [ ] #4 終日の予定（`DTSTART;VALUE=DATE:20261103`・`DTEND;VALUE=DATE:20261104`）が `allDay: true`・start `2026-11-03`・end `2026-11-03`（含む日）になる（単体）
- [ ] #5 `mergeIcs` で、同じ uid と start の予定が 2 つのファイルにあると、sourceTime の新しい方だけが残る（単体）
- [ ] #6 `normalizeRRule('FREQ=WEEKLY;BYDAY=TU;UNTIL=20261124T235959Z;WKST=SU', 'Asia/Tokyo')` が `FREQ=WEEKLY;BYDAY=TU;UNTIL=20261125` を返し、その結果を markdownParser の `parseRRule` が読める（null でない）。`FREQ=HOURLY` の予定は problems に入る（単体）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 50 分（開始 10:56）

絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけを読む。見えなかった部分を見るためにテストをもう一度動かさない。
2. ファイルの編集は編集ツール（edit / write）だけ。python3 - <<…・sed -i・cat > ファイル・printf >> で書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。変えずに同じコマンドをもう一度動かさない。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 実装を始めるとき date を確かめ、目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。会話には「したこと → 次にすること」の 1 行だけ。

## 計画
1. src/ics/timezones.ts（WINDOWS_TO_IANA・Intl での時刻変換）と src/ics/parse.ts（行の折り返し・TEXT のエスケープ・VEVENT の取り出し）
2. src/ics/expand.ts（normalizeRRule・parseRRule/expandOccurrences での展開・EXDATE・RECURRENCE-ID・CANCELLED）と src/ics/index.ts（parseIcs・mergeIcs）
3. tests/fixtures/sample.ics と tests/obs-e2e/vault/外部予定/sample.ics（同じ文字・改行 CRLF）、tests/unit/ics.test.ts（AC1〜6）
<!-- SECTION:PLAN:END -->
