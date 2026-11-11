---
id: TASK-22
title: ICS のフォルダを読み、カレンダーに取り込んだ予定を出し、設定画面に結果を出し、予定から会議メモを作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
labels:
  - 'review:unreviewed'
  - ics
milestone: m-7
dependencies:
  - TASK-21
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-9-light.png
priority: medium
type: task
ordinal: 22000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: Outlook の予定を、指定のフォルダの ICS から一方向で取り込む（元の spec の A4）。読めなかった予定の数と理由を出す（今は黙って捨てている）。

**今の状態**: TASK-21 で ICS のモジュールがある。

**変える場所**:
- `src/obsidian/ics-import.ts`（新規）：設定のフォルダの `.ics` を全部読み（`vault.adapter.read`。`stat` の `mtime` を sourceTime）、`parseIcs` → `mergeIcs`。起動の 10 秒後・30 分ごと（`registerInterval`）・カレンダーを開いたとき・コマンド「ICS を今すぐ読む」で読む。結果（時刻・件数・problems）をプラグインの中に持つ。
- `src/bridge/calendar.ts`（`toCalendarItems` の `ics` の引数で、取り込んだ予定を `block`／`band`・`source: 'ics'`・`readOnly` にする。`@EVENT` が同じ会議メモがあれば、その回を出さない）・`src/obsidian/setting-tab.ts`（結果の表示と「今すぐ読む」）・`src/obsidian/meeting.ts`（ICS の予定から会議メモ）。
- テスト（新規）：`tests/obs-e2e/ics.e2e.ts`。`tests/unit/bridge-calendar.test.ts` に ICS の場合を足す。

**範囲の外**: URL からの取り込み（未実装のまま）。持ち時間の計算。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.13 Outlook の予定の取り込み（元の spec の A4）」**

- `src/ics/` は純粋な関数（ICS の文字 → 予定の一覧と読めなかったもの）だけ。Obsidian・カレンダーに依存しない（doc-21 の 3.6）。
- 手動：設定の ICS のフォルダの `.ics` を全部読む。同じ UID の予定が 2 つのファイルにあれば、ファイルの更新の時刻が新しい方。
- URL：切り替えと欄だけ。URL に切り替えると、欄の下に「URL からの取り込みは未実装です。手動に戻してください」と出し、何も読まない（外部に送らない）。
- 読むとき：起動の 10 秒後・30 分ごと・カレンダーを開いたとき・「ICS を今すぐ読む」。結果を設定画面に出す：「最終取得 11:00 ・ 予定 42 件 ・ 読めなかった 0 件」と、読めなかった予定の件名と理由の一覧（10 件まで）。
- 取り込んだ予定は、カレンダーに `block`（終日なら `band`）・会議の形・`source: 'ics'`・`readOnly` で出す。持ち時間の計算は今回は作らない（calendar の spec の 1.6）。
- タイムゾーン：`TZID` の Windows の名前を IANA の名前に読み替える（表は doc-21 の 3.6）。予定の時刻は、PC の今のタイムゾーンの時刻に直して出す。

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

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 22 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Obsidian で、テスト用の Vault の `外部予定/sample.ics` が読まれ、カレンダーの 11/03 の週に「定例」が会議の形・右上にメールの印で出て、ドラッグできない（Obsidian 実機 `tests/obs-e2e/ics.e2e.ts`）
- [ ] #2 設定画面の外部予定に「最終取得 HH:MM ・ 予定 n 件 ・ 読めなかった 0 件」が出て、「今すぐ読む」で時刻が変わる（Obsidian 実機）
- [ ] #3 取り込み方を URL にすると、予定を読まない（`外部予定/` を読み直しても予定の数が変わらない）（Obsidian 実機）
- [ ] #4 取り込んだ予定の右クリック「会議メモを作る」で、件名・日時・参加者が入り `@EVENT: teirei-001` の会議メモができ、カレンダーのその回は会議メモの方だけが出る（Obsidian 実機）
- [ ] #5 オーナーが、自分の Outlook から書き出した ICS をテスト用の Vault（または自分の Vault のコピー）の `外部予定/` に置いて読み、予定が正しく出たこと・読めなかった予定の理由を確かめたことが、この issue のコメントに記録されている（オーナーの確認。元の spec の A4 の 5：実物の ICS で確かめる）
<!-- AC:END -->
