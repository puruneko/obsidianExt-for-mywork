---
id: TASK-118
title: >-
  通知の既読の記録 notifyRead（id → 日時）を PluginData に足し、読み書き・14
  日で捨てる関数・開いているダッシュボードの描き直しを作る
status: Done
assignee: []
created_date: '2026-12-01 06:05'
updated_date: '2026-12-07 02:37'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:3'
  - obsidian
  - notify
  - 'review:approved'
milestone: m-39
dependencies:
  - TASK-117
references:
  - doc-32
priority: high
ordinal: 118000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-01）「通知の未読一覧」のため、「どの通知を読んだか」を覚える場所が要る。今ある `notified`（`types.ts` 9 行・`main.ts` 53・98・230〜243 行）は「知らせた」の記録で、`pruneNotified` が今日より前を捨てるので、昨日以前は残らない。「読んだ（既読）」は別の記録 `notifyRead`（id → at）にし、**14 日より前は捨てる**（質問-617・618）。この task は**保存の層**（型・読み書き・14 日で捨てる純粋な関数）。未読の計算は TASK-119、クリックの処理は TASK-120。

**着手の前に確かめること**:
- TASK-117 が Done（`grep -n "path: string" src/features/reminders.ts` が 1 行）。
- `grep -n "notified" src/types.ts src/main.ts` が `types.ts` 9 行・`main.ts` の 53・98・230〜243 行あたり（目印: `private notified: Record<string, string> = {}`・`this.notified = isRecord(saved.notified)`・`async setNotified`・`async saveAll`）。
- `grep -n "addDays" ../markdownParser-for-mywork/src/time/calendar.ts` が 33 行 `export function addDays(ymd: string, n: number): string`（`import { addDays } from 'mywork-md-parser'` で使える。前例: `src/bridge/calendar.ts` 4 行）。
- `ls src/features/inbox.ts tests/unit/inbox.test.ts` が無い（この task が作る）。

**今の状態**: `PluginData`（`types.ts` 4〜10 行）は `settings`・`remember`・`notified`。`main.ts` は `notified` を `loadData` の `saved.notified` から読み（`isRecord` の形）、`saveAll()`（241〜244 行）が `{ settings, remember, notified }` を `saveData` する。ダッシュボードの再描画は `index.onChange` 経由で、**既読を付けても自動では描き直されない**（`applySettings`（256 行あたり）が開いているビューの `refresh()` を呼ぶ形が前例）。

**すること**:
1. `src/types.ts` の `PluginData` に `/** 読んだ通知の記録（id → 通知の日時 'YYYY-MM-DDTHH:MM'）。14 日より前は保存のたびに捨てる。notified（知らせた記録）とは別 */ notifyRead: Record<string, string>` を足す。
2. 新しい `src/features/inbox.ts`（Obsidian に触れない。TASK-119 が同じファイルに `inboxOf` を足す）に、純粋な関数を 4 つ:
   - `export const INBOX_DAYS = 14`
   - `export function sanitizeRead(raw: unknown): Record<string, string>` — オブジェクトでなければ `{}`。値が文字列のものだけ残す（壊れた data.json に強くする）。
   - `export function withRead(read: Record<string, string>, id: string, at: string): Record<string, string>` — 新しいオブジェクトを返し、元は変えない（`read[id] = at`）。
   - `export function withAllRead(read: Record<string, string>, list: { id: string; at: string }[]): Record<string, string>` — 同上。
   - `export function pruneRead(read: Record<string, string>, today: string): Record<string, string>` — `at.slice(0, 10) < addDays(today, -INBOX_DAYS)` のものを捨てる（**14 日前の日は残る**。15 日前から捨てる）。
3. `src/main.ts`: `private notifyRead: Record<string, string> = {}`（`notified` の次）・`loadData` の読み込みに `this.notifyRead = sanitizeRead(saved.notifyRead)`（98 行の `notified` の次）・`getRead(): Record<string, string>`・`async markRead(id: string, at: string): Promise<void>`・`async markAllRead(list: { id: string; at: string }[]): Promise<void>`。`markRead` は `this.notifyRead = pruneRead(withRead(this.notifyRead, id, at), this.host.getClock().today)` → `await this.saveAll()` → `this.refreshDashboards()`。`markAllRead` も同じ形（`withAllRead`）。`saveAll()` の `data` に `notifyRead: this.notifyRead` を足す。
4. `main.ts` に `private refreshDashboards(): void`（`applySettings` の `for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_DASHBOARD))` と同じ形で `(leaf.view as { refresh?: () => void }).refresh?.()`）。**開いているダッシュボードだけ**を描き直す（ほかの 3 つのビューは触らない）。
5. 単体 `tests/unit/inbox.test.ts`（新）。下の例。
6. `npm run check`・`npx vitest run tests/unit/inbox.test.ts`、最後に `npm run test:unit` を 1 回。

**データの流れ**: 通知の行を押す／「既読」／「すべて既読」（TASK-125）または通知の Notice のクリック（TASK-120）→ `plugin.markRead(id, at)` → `notifyRead` を新しく作り直して 14 日で捨てる → `data.json` に保存 → 開いているダッシュボードが `refresh()`（TASK-125 の `inboxOf(…, plugin.getRead())` が既読を反映）。

**場合分け**: `saved.notifyRead` が無い（古い data.json）→ `{}`。文字列でない値（`{ a: 1 }`）→ その項目を捨てる。同じ id を同じ at で 2 回 → 1 つのまま。id が同じで at が違う（通知の日時を変えた）→ 後の at で上書き（日時が違えば `inboxOf` は未読として扱う。TASK-119）。`list` が空 → 変更なしで保存（呼び出し側は空で呼ばない）。

**守ること**: `notified`（知らせた記録）と `setNotified`・`pruneNotified` を変えない。`saveAll` の `settings`・`remember`・`notified` の保存を変えない。設定（`MyworkSettings`）に保持日数を足さない（14 日は定数。仮定）。`npm run build` を動かさない。

**範囲の外**: 未読の計算（TASK-119）・クリック（TASK-120）・通知タブの配線（TASK-125）。

**テストの例**（`tests/unit/inbox.test.ts`。今日 `2026-12-01`）:
- `sanitizeRead(undefined)`・`sanitizeRead(null)`・`sanitizeRead([1])` → `{}`。`sanitizeRead({ a: '2026-12-01T09:00', b: 1 })` → `{ a: '2026-12-01T09:00' }`。
- `withRead({ x: '2026-12-01T09:00' }, 'y', '2026-12-01T10:00')` → `{ x: …, y: … }` で、元は `{ x: … }` のまま。
- `withAllRead({}, [{ id: 'a', at: '2026-12-01T09:00' }, { id: 'b', at: '2026-12-01T10:00' }])` → 2 つ。
- `pruneRead({ keep: '2026-11-17T09:00', drop: '2026-11-16T23:59', fresh: '2026-12-01T00:00' }, '2026-12-01')` → `keep` と `fresh` が残り `drop` が消える（14 日前＝11/17 は残る）。年またぎ: 今日 `2027-01-05` で `'2026-12-22T09:00'`（14 日前）は残り `'2026-12-21T09:00'` は消える。

**読むカード**: governance-005 の T0・T2。

**参照**: doc-32 の 1 章・2 章（質問-617・618）・M75。survey-1201 の 5.5（R12 の保存）。

**計画 AI の仮定**: 保持日数 14 は設定にしない。既読の保存は `PluginData.notifyRead`（`remember` ではなく）。

**難易度**: 実装 3 ／ レビュー 3。**推奨モデル**: 実装 Haiku 5.5（medium）／ レビュー Sonnet 5.5（low）。**ビルド**: しない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [単体] sanitizeRead が、undefined・null・配列で {} を返し、文字列でない値の項目を捨てる（inbox.test.ts）
- [x] #2 [単体] withRead・withAllRead が新しいオブジェクトを返し、元のオブジェクトは変わらない
- [x] #3 [単体] pruneRead が、今日 2026-12-01 で 14 日前（11/17）の通知を残し 15 日前（11/16）を捨てる。年またぎ（今日 2027-01-05 で 12/22 は残り 12/21 は消える）も同じ
- [x] #4 [型] PluginData に notifyRead があり、main.ts の loadData が sanitizeRead で読み、saveAll が notifyRead を保存し、getRead・markRead・markAllRead がある。npm run check が終了コード 0
- [x] #5 [挙動] markRead・markAllRead が保存のあと開いているダッシュボードの refresh() だけを呼び、カレンダー・カンバン・ガントを描き直さない（レビューが main.ts の差分で確かめる。実機は TASK-127）
- [x] #6 [静的] notified・setNotified・pruneNotified と設定（MyworkSettings）が変わっておらず、npm run test:unit の全件が終了コード 0（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001 と同じ）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行だけを読む。
2. ファイルの編集は Edit・Write だけ。ヒアドキュメント・sed -i を使わない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 25 分（開始 11:28）。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない。

前提の確認: TASK-117 は Implemented（8d4b114。path・line あり）。notified の位置（types.ts 9 行・main.ts 53・98・231・235・242）・addDays（markdownParser calendar.ts 33 行）を確認済み。inbox.ts は無い。

変えるファイル:
- src/types.ts: PluginData に notifyRead を足す
- src/features/inbox.ts（新）: INBOX_DAYS・sanitizeRead・withRead・withAllRead・pruneRead（純粋）
- src/main.ts: notifyRead のフィールド・loadData の読み込み・getRead・markRead・markAllRead・refreshDashboards（開いているダッシュボードだけ）・saveAll に notifyRead
- tests/unit/inbox.test.ts（新）

確かめ方: npx vitest run tests/unit/inbox.test.ts、npm run check（終了コード）、最後に npm run test:unit。ビルドはしない。notified・setNotified・pruneNotified と設定は変えない。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 14 日は定数 INBOX_DAYS（設定にしない・仮定どおり）。pruneRead は通知の日付（at の先頭 10 字）と、今日から 14 日前の日（addDays）を比べ、14 日前の日は残す。
- 判断: markRead・markAllRead は保存のあと refreshDashboards（開いているダッシュボードだけ）を呼ぶ。ほかのビューは触らない。
- 確かめ: inbox.test.ts 8 通過（新規）・npm run check 終了コード 0・全件単体 572 通過（564＋8）。notified・setNotified・pruneNotified と設定は変えていない（main.ts の差分は saveAll の 1 行の置き換えと追加のみ）。
- 仮定: loadData では pruneRead をかけない（捨てるのは保存のとき。task どおり）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PluginData に notifyRead（id → 通知の日時）を足し、src/features/inbox.ts（新）に sanitizeRead・withRead・withAllRead・pruneRead と INBOX_DAYS（14）を置いた。main.ts は loadData で sanitizeRead、saveAll で保存、getRead・markRead・markAllRead を足し、保存のあと開いているダッシュボードだけを描き直す（refreshDashboards）。確かめ: inbox.test.ts 8 通過・npm run check 終了コード 0・全件単体 572 通過（前 564）。残り: 未読の計算（TASK-119）・クリック（TASK-120）は範囲の外。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-07 11:36・M75）

- 判定: 合格（必須 0 件・任意 0 件）
- 見たもの: 差分 54a9c77（inbox.ts 新規・types.ts・main.ts・inbox.test.ts）。AC #1〜#6 を 1 件ずつ。`npx vitest run tests/unit/inbox.test.ts` 終了コード 0（現在 22 件通過。118 の時点の 8 件に TASK-119 の 14 件が増えた）。`npm run check` 終了コード 0。
- まとめ: pruneRead の境は AC #3 どおり（今日 12-01 で 11-17 は残し、11-16 は捨てる。年またぎも同じ）。markRead・markAllRead は保存のあと refreshDashboards だけを呼び、カレンダー・カンバン・ガントは描き直さない。notified・setNotified・pruneNotified は変わっていない。loadData は sanitizeRead で読む。
