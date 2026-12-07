---
id: TASK-119
title: 未読の一覧を索引から計算する inboxOf（今日は既読・これからも全部・昨日以前は未読だけ・14 日）を作る
status: Done
assignee: []
created_date: '2026-12-01 06:05'
updated_date: '2026-12-07 02:37'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
  - obsidian
  - notify
  - 'review:approved'
milestone: m-39
dependencies:
  - TASK-118
references:
  - doc-32
priority: high
ordinal: 119000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望「通知の未読一覧を表示するボードを作成して。また、今日の分については、既読でも表示するようにして」。一覧の中身（どの通知を、どの状態で出すか）を、索引・時計・既読の記録から**計算する純粋な関数 `inboxOf`** を作る。保存した一覧ではなく**索引から毎回計算する**ので、行がずれても嘘にならない（質問-618）。画面は dashboard の「通知」タブ（dashboard M69）、配線は TASK-125。

**着手の前に確かめること**:
- TASK-117（`DueReminder` に `path`・`line`）・TASK-118（`src/features/inbox.ts` の `INBOX_DAYS`・`pruneRead` 等）が Done。`grep -n "INBOX_DAYS" src/features/inbox.ts` が 1 行。
- `grep -n "export function dueReminders" src/features/reminders.ts` が 1 行。`grep -n "const seen = new Map" src/features/reminders.ts` が 1 行（通知の id の数え）。
- `tests/unit/reminders.test.ts` の既存の件（`dueReminders` の 20 件ほど）が今は通る（`npx vitest run tests/unit/reminders.test.ts`）。この task はこの関数を**組み替える**ので、先に通ることを確かめる。

**今の状態**: `dueReminders(index, clock, notified)`（`reminders.ts` 29 行あたり）は、`index.tasks()` を回し、①通知（`notifiesOf(item)` の各 `@通知`。id は `<パス>|<題>|<時刻>`・同じ id の 2 つ目から `#2`・`#3`）②リマインド（種類が remind で `@実施日時` が一瞬。`@繰り返し` があれば今日の回の id `<パス>#<行>#<日付>`）を、「今日」「時刻が今以前」「notified に無い」で選ぶ。終わった・中止・空のタスクは飛ばす。

**すること**:
1. `reminders.ts` に、選ぶ前の全部を作る関数を抜く: `export function collectReminders(index: VaultIndex, clock: Clock, fromDate: string): DueReminder[]` — 今の `dueReminders` の中身から、**「今日」「時刻が今以前」「notified」の条件を外した**もの。日付が `fromDate` 以上・今日以下のものを全部返す（時刻が未来の今日の分も含む。明日以降は含まない）。通知の id の数え（`seen`）は、**窓の外の通知も数えてから**日付で選ぶ（今の書き方のまま。数え方を変えると `#2` がずれる）。リマインドは、`@繰り返し` が無ければ日付が窓の中のものを返し、`@繰り返し` があれば**今日の回だけ**（`expandOccurrences` の from・to を今日。今の書き方。昨日以前の回は出さない＝毎日のリマインドが 14 行並ばない。仮定）。
2. `dueReminders` を `collectReminders(index, clock, clock.today).filter((r) => r.at <= clock.now && notified[r.id] !== r.at)` を今の並び（at → id の文字コード）に整えたものにする。**既存の単体の期待は 1 つも変えない**（これが組み替えの正しさの確かめ）。
3. `src/features/inbox.ts`（TASK-118 のファイル）に型と `inboxOf` を足す:
   ```ts
   export interface InboxEntry { id: string; kind: 'remind' | 'notify'; title: string; at: string; path: string; line: number; project?: string; status: 'unread' | 'read' | 'upcoming' }
   export interface InboxData { today: InboxEntry[]; older: InboxEntry[]; unreadCount: number }
   export function inboxOf(index: VaultIndex, clock: Clock, read: Record<string, string>): InboxData
   ```
   - 窓の始まり `from = addDays(clock.today, -INBOX_DAYS)`。`collectReminders(index, clock, from)` を回す。
   - 既読か: `read[r.id] === r.at`（日時を変えたら未読に戻る）。
   - 日付が今日: `r.at > clock.now` なら `upcoming`、そうでなくて既読なら `read`、そうでなければ `unread` → `today`。
   - 日付が昨日以前: 既読なら出さない。未読なら `unread` → `older`。
   - `project`: `index.tasks()` から `Map<string, string | undefined>`（キーは path + '#' + line、値は `t.project?.name`）を作って引く。案件に属さないとき・見つからないときは `project` の項目ごと作らない（`undefined` を入れない）。
   - 並び: `today` は at の昇順 → id の文字コード。`older` は日付の新しい順（`at.slice(0,10)` の降順）→ 同じ日の中は at の昇順 → id。
   - `unreadCount = today の unread の数 + older の数`。
4. 単体 `tests/unit/inbox.test.ts`（TASK-118 のファイルに足す）。下の表。
5. `npm run check`・`npx vitest run tests/unit/reminders.test.ts`（全部今のまま通る）・`npx vitest run tests/unit/inbox.test.ts`、最後に `npm run test:unit` を 1 回。

**データの流れ**: `index.tasks()`・`clock`・`plugin.getRead()` → `inboxOf` → `InboxData`（TASK-125 の `toInboxVM` が dashboard の `InboxVM` に変える）。`Clock` は `{ today: 'YYYY-MM-DD', now: 'YYYY-MM-DDTHH:MM' }`（テストでは `at('2026-11-17T10:00')` の書き方。`reminders.test.ts` 8 行）。

**場合分け（0 件・境界）**: 通知もリマインドも無い → `{ today: [], older: [], unreadCount: 0 }`。終わった・中止・空のタスク → 出ない。14 日より前 → 出ない（14 日前は出る）。明日以降 → 出ない。日をまたぐ（今 00:01 で昨日 23:59 の通知）→ `older` の未読。同じ題・同じ時刻の通知が 2 つ → id が `…` と `…#2` の別の行。リマインドの繰り返し → 今日の回だけ（id は `<パス>#<行>#<日付>`）。

**守ること**: `dueReminders` の戻り・id の規則・並びを変えない（`notifier.ts`・`bridge/dashboard.ts` の `toNowVM` が使う）。`index.tasks()` を 2 回以上回すのはよい（件数は小さい）。`npm run build` を動かさない。

**範囲の外**: `InboxVM` への変換・配線（TASK-125）・既読の保存（TASK-118）・画面（dashboard M69）・クリック（TASK-120）。

**テストの例**（`inbox.test.ts`。`indexOf(md)` は `reminders.test.ts` の同名の補助と同じ形で `a.md` に入れる。`at(now)` は `{ today: now.slice(0,10), now }`）:

| # | md | 今 | 既読 | 期待 |
|---|---|---|---|---|
| ① | `- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n` | 11-17T10:00 | `{}` | `today` が 1 件（id `a.md\|作業A\|2026-11-17T09:00`・kind notify・status unread・path a.md・line 0）・`older` 空・`unreadCount` 1 |
| ② | 同じ | 同じ | `{ <①の id>: '2026-11-17T09:00' }` | `today` が 1 件 status read・`unreadCount` 0 |
| ③ | `…@通知: 2026-11-17T15:00` | 11-17T10:00 | `{}` | `today` 1 件 status upcoming・`unreadCount` 0 |
| ④ | `…@通知: 2026-11-16T09:00` | 11-17T10:00 | `{}` | `today` 空・`older` 1 件（unread）・`unreadCount` 1 |
| ⑤ | 同じ | 同じ | `{ <id>: '2026-11-16T09:00' }` | `older` 空・`unreadCount` 0 |
| ⑥ | `…@通知: 2026-11-16T09:00` と `…2026-11-17T09:00` の 2 つのタスク | 12-01T10:00 | `{}` | 11-16 は出ない・11-17（14 日前）は `older` に出る |
| ⑦ | `- [x] 終わった\n  - @通知: 2026-11-17T09:00\n` | 11-17T10:00 | `{}` | 空 |
| ⑧ | `- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n  - @通知: 2026-11-17T09:00\n` | 11-17T10:00 | `{}` | `today` 2 件。id が `…` と `…#2`。どちらも line 0 |
| ⑨ | `- [ ] 毎朝 ##リマインド\n  - @実施日時: 2026-11-01T09:00\n  - @繰り返し: FREQ=DAILY\n` | 11-10T09:05 | `{}` | `today` 1 件（id `a.md#0#2026-11-10`・kind remind・unread）・`older` 空 |
| ⑩ | （空の md） | 任意 | `{}` | `{ today: [], older: [], unreadCount: 0 }` |
| ⑪ | `…@通知: 2026-11-17T23:59` | 11-18T00:01 | `{}` | `today` 空・`older` 1 件 |
| ⑫ | `- [ ] 薬 ##リマインド\n  - @実施日時: 2026-11-17T10:00\n` | 11-17T10:00 | `{ 'a.md#0': '2026-11-17T09:00' }`（id は同じで、既読の日時が古い） | status unread（日時を変えたら未読に戻る） |
| ⑬ | 通知が 3 つ: 今日 09:00・今日 08:00・昨日 12:00 と一昨日 18:00 | 11-17T10:00 | `{}` | `today` が 08:00 → 09:00 の順・`older` が 昨日 → 一昨日 の順 |
| ⑭ | fixture（`案件/社内システム.md` の `@通知` を足した md）で案件に属すタスク | — | `{}` | `project` が `ref.project.name` と同じ。案件に属さない ①のタスクは `'project' in entry` が false |

**読むカード**: governance-005 の T0・T2。

**参照**: doc-32 の 1 章・2 章（質問-617・618）・M75。survey-1201 の 5.5（R12。`inboxOf` の表 ①〜⑪）。dashboard doc-29 の「通知」タブ（`InboxVM`）。

**計画 AI の仮定**: ①窓は 14 日。②繰り返しのリマインドは今日の回だけ（昨日以前の回は一覧に出さない）。③未読は「時刻が今以前・終わっていない・既読でない」（`dueReminders` と同じ「終わっていない」）。④`@通知` の日時を変えたら、また未読になる（`notified` と同じ考え）。

**難易度**: 実装 5 ／ レビュー 5。**推奨モデル**: 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）。**ビルド**: しない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [単体] 今日の通知（時刻が今以前・既読でない）が today に unread で 1 件出て、path・line・id（<パス>|<題>|<時刻>）を持ち、unreadCount が 1（表の①）
- [x] #2 [単体] 今日の既読の通知が today に status read で残り（今日の分は既読でも出る）、unreadCount が 0。時刻がこれからの通知は upcoming で unreadCount に数えない（表の②③）
- [x] #3 [単体] 昨日以前の未読は older に出て、既読は出ない。14 日前（今日 12-01 で 11-17）は出て 15 日前（11-16）は出ない。今 00:01 で昨日 23:59 の通知は older の未読（表の④⑤⑥⑪）
- [x] #4 [単体] 終わった・中止のタスク・空の md は出ない。同じ題・同じ時刻の通知 2 つは id が … と …#2 の別の行（表の⑦⑧⑩）
- [x] #5 [単体] 繰り返しのリマインドは今日の回だけ（id が a.md#0#2026-11-10）。通知の日時を変えると既読でも未読に戻る（表の⑨⑫）
- [x] #6 [単体] today は時刻の昇順、older は新しい日が先で同じ日は時刻の昇順。案件に属すタスクは project に案件の名前が入り、属さないタスクは project の項目が無い（表の⑬⑭）
- [x] #7 [単体] 組み替えた dueReminders の既存の単体（reminders.test.ts の全件）が 1 つも期待を変えずに通り、npm run check と npm run test:unit の全件が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001 と同じ）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行だけを読む。
2. ファイルの編集は Edit・Write だけ。ヒアドキュメント・sed -i を使わない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行書いてから直す。3 周で直らなければ止まりの報告（TASK-120 に進まない）。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 45 分（開始 11:30）。目安の 2 倍（12:30）を過ぎたら止まりの報告。
7. 長い出力を取り込まない。

前提の確認: TASK-117・118 は Implemented（8d4b114・54a9c77）。INBOX_DAYS（inbox.ts 5 行）・dueReminders（reminders.ts 32 行）・seen（35 行）を確認済み。reminders.test.ts は今のまま 26 通過。TaskRef.project は ProjectNode | null（name あり）。

変えるファイル:
- src/features/reminders.ts: collectReminders（窓の日付で選ぶ・notified と時刻は見ない）を抜く。dueReminders は collectReminders の結果を今日・今以前・未通知で絞って今の並びにする。並びの比較を byAtThenId として export する。
- src/features/inbox.ts: InboxEntry・InboxData の型と inboxOf（今日は既読でも出す・昨日以前は未読だけ・14 日・project は案件の名前）。
- tests/unit/inbox.test.ts: 表の ①〜⑭ を追加（既存の 8 件は変えない）。

確かめ方: 組み替えの後すぐ reminders.test.ts（26 通過のまま）、inbox.test.ts、npm run check（終了コード）、最後に npm run test:unit（前 572）。ビルドはしない。dueReminders の戻り・id・並びは変えない。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: dueReminders を collectReminders（日付の窓・時刻と notified は見ない）＋絞り込み＋byAtThenId に組み替えた。通知の id の数え（seen）は窓の外も含めて上から数える（元のまま）。
- 判断: inboxOf の窓は addDays(今日, -14)。繰り返しのリマインドは今日の回だけ（collectReminders の expandOccurrences は今日のまま）。project は path#line で ProjectNode.name を引き、属さないときは項目を作らない。
- 確かめ: reminders.test.ts は 1 件も変えず 26 通過（組み替えの確かめ）。inbox.test.ts 22 通過（既存 8＋表の ①〜⑭ の 14）。npm run check 終了コード 0。全件単体 586 通過（前 572＋14）。
- 仮定: 表の ⑭ は案件の見出し「# 社内案件」を使い、案件外のタスクは見出しの前に置いた。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
collectReminders（日付の窓で選ぶ・時刻と notified は見ない）を reminders.ts に抜き、dueReminders はその結果を今日・今以前・未通知で絞って byAtThenId の並びにした（戻り・id・並びは変えない）。inbox.ts に InboxEntry・InboxData・inboxOf を足した（今日は既読でも出す・昨日以前は未読だけ・14 日・案件の名前）。確かめ: reminders.test.ts は変えずに 26 通過・inbox.test.ts 22 通過（新規 14）・npm run check 終了コード 0・全件単体 586 通過（前 572）。範囲の外: InboxVM への変換・配線（TASK-125）・クリック（TASK-120）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-07 11:36・M75）

- 判定: 合格（必須 0 件・任意 2 件）
- 見たもの: 差分 98af395（inbox.ts の inboxOf・reminders.ts の collectReminders と byAtThenId・dueReminders の組み替え・inbox.test.ts）。reminders.test.ts はこの commit で変わっていない（既存の期待は無変更）。`npx vitest run tests/unit/inbox.test.ts` 22 件・`npx vitest run tests/unit/reminders.test.ts` 28 件とも通過（終了コード 0）。`npm run check` 終了コード 0。task の表 ①〜⑭ を単体と照らした（⑥ 14 日の境・⑩ 空・⑧ 同じ id の #2・⑪ 日またぎ・⑫ 日時の変更・⑬ 並び・⑭ 案件）。
- まとめ: 表どおり。判定は task の例と一致する（今日は既読でも出す・時刻がこれからは upcoming で数えない・昨日以前は未読だけ・窓の始まりは今日の 14 日前・未来の日は窓の外）。dueReminders は collectReminders(clock.today) を「今以前・未通知」で絞っただけで、旧条件と同じ。

#### 001 明日以降が出ない単体が無いについて（任意）

- 問題（場所と事実）: task-119 の場合分け「明日以降 → 出ない」に対応する単体が inbox.test.ts に無い。実装は collectReminders の `day <= clock.today` で正しく除いている（確かめた）。
- 直し方の案: `at('2026-11-17T10:00')` の索引に 11-18 09:00 の通知を置き、today・older のどちらにも出ないことを 1 件足す。
- どうなれば OK: 1 件足されていれば OK。足さなくても合否は変わらない。
- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 002 時刻がちょうど今の通知の単体が無いについて（任意）

- 問題（場所と事実）: 「時刻が今以前」の境（通知の時刻が now と同じ）の単体が無い。実装は `r.at > clock.now` だけを upcoming にするので、ちょうど今は unread になる（コードは正しい）。
- 直し方の案: now が 10:00 のとき、10:00 の通知が today に unread で出る単体を 1 件足す。
- どうなれば OK: 1 件足されていれば OK。足さなくても合否は変わらない。
- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
