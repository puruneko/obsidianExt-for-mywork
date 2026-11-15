---
id: TASK-31
title: ロックの予定の日付を、機能から書き換えない
status: Done
assignee: []
created_date: '2026-11-13 04:46'
updated_date: '2026-11-13 14:39'
labels:
  - calendar
  - 'review:approved'
milestone: m-9
dependencies:
  - TASK-30
references:
  - doc-23
  - >-
    ~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 -
    plan-002_calendar-owner-feedback.md
priority: high
ordinal: 31000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの決定（2026-11-13。calendar-for-mywork の doc-23 の HTML 版 5 章の N3・質問 C）「ロックの予定は、タスク名および日付系プロパティが動かせなくなる」「止めるのは機能からの書き換えだけ。エディタで md を直接書き換えるのは止めない。状態（完了など）とかんばんの移動も止めない」。カレンダーは鍵の予定をつかませないが、ほかの道（右クリックの日を選ぶ・今日やるから選んで入れる・ガント・ダッシュボードの週次）からも書き換えられないように、書く前に止める。

**今の状態**（確かめた事実）。日付を書き換える処理:
- カレンダーのドラッグ: `src/obsidian/views/CalendarView.ts:125-136` の `move()`。
- 今日やるから選んで入れる: `CalendarView.ts:210-220` の `pickToday()`（選んだタスクの `@実施日時`）。
- 日を選ぶ・予定から外す（カレンダーとダッシュボードの週次で共通）: `src/obsidian/carry-ops.ts` の `pickDayFor()`・`clearSchedules()`（持ち越しをまとめて外す、も `clearSchedules()`）。
- ガント: `src/obsidian/views/GanttView.ts:178-193` の `setSpan()`・`setDue()`（どちらも `write()`）。
- markdownParser の M8 で `isEventLocked(node)` ができる（前提）。

**変える場所**: 新規 `src/bridge/lock.ts`・`CalendarView.ts`・`carry-ops.ts`・`GanttView.ts`・新規 `tests/unit/bridge-lock.test.ts`・テスト。

**前と後**:

1. 新規 `src/bridge/lock.ts`（Obsidian に触れない）:

```ts
import { isEventLocked, itemAtLine, type MdDocument } from 'mywork-md-parser'
export const MSG_LOCKED = 'ロックされている予定です。動かすときは、右クリックでロックを外してください'
/** line の項目（なければ、その行の会議メモの見出し 1）がロックか */
export function lockedAt(doc: MdDocument, line: number): boolean {
  const item = itemAtLine(doc, line)
  if (item) return isEventLocked(item)
  const h = doc.headings.find((x) => x.line === line)
  return h ? isEventLocked(h) : false
}
```

2. 書く前に止める（どれも、今の文字の文書を取った直後に `lockedAt(doc, line)` を見る）:
   - `CalendarView.move()`: ロックなら `new Notice(MSG_LOCKED)` で何もしない。
   - `CalendarView.pickToday()` の選んだ後: 選んだタスクがロックなら `Notice(MSG_LOCKED)` で何もしない。
   - `pickDayFor()`: 日を選んだ後、ロックなら `Notice(MSG_LOCKED)` で何もしない。
   - `clearSchedules()`: ロックのタスクは飛ばす。飛ばしたものが 1 件以上なら、最後に `new Notice(\`ロックされている ${n} 件は外しませんでした\`)`。
   - `GanttView.write()`: ロックなら `Notice(MSG_LOCKED)` で何もしない。
3. 止めないもの: 完了のチェック（`toggleDone`）・かんばんの移動（`moveState`）・ダッシュボードの並べ替え・ロックの付け外し（TASK-30）・エディタで打つこと。

**場合分け**: ロックの行が見つからない（行がずれた）: 今の `MSG_NOT_FOUND` のまま。

**守ること**: 止める判定は `lockedAt()` だけ（ほかで `@EVENT_LOCK` を調べない）。

**範囲の外**: カレンダー・ガントの見た目（各ライブラリ）。プロパティのパネル（markdownEditor）。

**テストの例**（`lockedAt`）: `- [ ] 顧客へのデモ` の下に `  - @EVENT_LOCK:` → 0 行目で true。ない → false。会議メモの見出し 1 の下に `@EVENT_LOCK:` → 見出しの行で true。

**E2E の場面**（Obsidian 実機）:
- ロックのタスクを、カレンダーの右クリックの「日を選ぶ…」で別の日にしようとすると、Notice が出て md が変わらない。
- 「持ち越しをまとめて外す」で、ロックの持ち越しは残り、ほかは外れ、「ロックされている 1 件は外しませんでした」が出る。
- ロックのタスクの完了のチェックは、今のまま `[x]` になる。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 lockedAt が、@EVENT_LOCK: のある項目・会議メモの見出し 1 で true、ない行で false（単体）
- [x] #2 ロックのタスクを「日を選ぶ…」で別の日にしようとすると、Notice が出て md が変わらない（実機の E2E）
- [x] #3 「持ち越しをまとめて外す」で、ロックの持ち越しは残り、「ロックされている 1 件は外しませんでした」が出る（実機の E2E）
- [x] #4 ロックのタスクの完了のチェックは、今のまま [x] になる（実機の E2E）
- [x] #5 カレンダーの move・pickToday・pickDayFor・clearSchedules・ガントの write のすべてで lockedAt を見ている（レビューでコードを確かめる）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 23:40）

## 絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツール（edit / write）だけ。sed -i・python・cat > で書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かす。
6. 目安の 2 倍（120 分＝25:40）を過ぎたら止まりの報告を書いて止まる。
7. 長い出力をそのまま取り込まない。

## 前提
- TASK-30 は Implemented・review:approved（レビュー-001 合格）。

## 変えるファイル（計画）
1. 新規 src/bridge/lock.ts: MSG_LOCKED と lockedAt(doc, line)（Obsidian に触れない）。
2. src/obsidian/views/CalendarView.ts: move()・pickToday() で lockedAt を見て止める。
3. src/obsidian/carry-ops.ts: pickDayFor()・clearSchedules() でロックを止める・飛ばす。
4. src/obsidian/views/GanttView.ts: write() で lockedAt を見て止める。
5. 新規 tests/unit/bridge-lock.test.ts（AC1）。E2E は tests/obs-e2e/ の既存の spec に足す（AC2・AC3・AC4）。

## 順番
1. 読む: carry-ops.ts の pickDayFor・clearSchedules、GanttView.ts の write・setSpan・setDue。
2. src/bridge/lock.ts と単体テストを書き、単体 1 ファイルを動かす。
3. CalendarView.ts・carry-ops.ts・GanttView.ts の順に 1 つずつ止める処理を足す。
4. npm run check（ログ）。
5. 単体の全件と E2E（関係する spec）を完了の前に 1 回ずつ。

## 確かめ方
- AC1: npx vitest run tests/unit/bridge-lock.test.ts（ログ経由）。
- AC2・AC3・AC4: 実機の E2E（npm run test:obs -- --spec ...。ログ経由）。
- AC5: コードで確かめる（5 か所に lockedAt がある）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
訂正: 計画の「開始 23:40」は誤記。実際の開始は 23:32（date で確認）。目安 60 分の 2 倍は 00:32 を過ぎたら止まる。

- 判断: 判定は src/bridge/lock.ts の lockedAt(doc, line) 1 つ（項目なら isEventLocked、会議メモの見出し 1 なら見出しの props）。
- 判断: 知らせの文は「ロックされている予定です。動かすときは、右クリックでロックを外してください」（MSG_LOCKED）。
- 判断: 「ロックの予定の完了」は止めない（toggleDone は変えていない）。
- 確かめ: 単体 tests/unit/bridge-lock.test.ts 5 件通過（AC1）。全件の単体 339 件通過（28 ファイル）。
- 確かめ: E2E calendar-menu の「ロックの予定は、機能から書き換えない（TASK-31）」3 件（AC2・AC3・AC4）通過。同 spec 11 件通過・2 件失敗（写す系・TASK-44・45）。
- 確かめ: AC5 は grep で確認（lockedAt の呼び出しが move・pickToday・pickDayFor・clearSchedules・ガントの write の 5 か所）。
- 全件の E2E: 18 spec 通過・5 spec 失敗。失敗は前回と同じ 9 件（TASK-37〜45）で、新しい失敗はない。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- 新規 src/bridge/lock.ts: MSG_LOCKED と lockedAt(doc, line)（Obsidian に触れない）。
- 書き換えの入口 5 か所で lockedAt を見て止める: CalendarView.move（ドラッグ）・CalendarView.pickToday（今日やるから選ぶ）・carry-ops.pickDayFor（日を選ぶ）・carry-ops.clearSchedules（予定から外す・持ち越しをまとめて外すは、ロックを飛ばして件数の Notice）・GanttView.write（ガントの期間・期限）。
- 止めないもの: 完了のチェック（toggleDone）・かんばんの移動。変えていない。

## 確かめ方（コマンドと結果）
- npx vitest run tests/unit/bridge-lock.test.ts: 5 件通過。
- npm run test:unit（全件）: 28 ファイル・339 件通過。
- npm run check: 8 件の型エラー。既存の箇所（gantt・time・テスト）で、このタスクでは新しいエラーはない。
- npm run test:obs -- --spec tests/obs-e2e/calendar-menu.e2e.ts: 11 件通過・2 件失敗（写す系・TASK-44・45。範囲外）。
- npm run test:obs（全件）: 18 spec 通過・5 spec 失敗。失敗は前回と同じ 9 件（TASK-37〜45。範囲外）。

## 基準とテストの対応
- AC1: 単体 tests/unit/bridge-lock.test.ts（項目・会議メモの見出し 1・ロックなし・項目でない行）。
- AC2: E2E「ロックの持ち越しを「日を選ぶ…」で…」（Notice が出て md が変わらない）。
- AC3: E2E「「持ち越しをまとめて外す」は…」（ロックを残し、ほかは外し、件数の Notice）。
- AC4: E2E「ロックの予定の完了のチェックは…」（[x] になり、@EVENT_LOCK は残る）。
- AC5: grep で、lockedAt の呼び出しが 5 か所にあることを確認（レビューでも確かめる）。

## 仕様から外れた判断
- 知らせの文・件数の文は、計画の文のとおり。
- ICS の予定は、このタスクの範囲外（画面に出ないため。TASK-22）。

## 残っていること
- 範囲外の E2E の失敗（TASK-37〜45）と、型チェックの既存の 8 件（TASK-30 のお知らせ-001 と同じ）。
- TASK-30 の AC4（質問-002）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-13 23:40・M10）

- 判定: 合格（OK になっていない必須 0 件・任意 0 件）
- 見たもの: issue・AC・実装メモ、`git diff`（`src/bridge/lock.ts`・`carry-ops.ts`・`CalendarView.ts`・`GanttView.ts`・E2E）、単体 `tests/unit/bridge-lock.test.ts`（5 件通過）、E2E `tests/obs-e2e/calendar-menu.e2e.ts`（11 件通過・2 件失敗。AC2・3・4 は通過。失敗は「写す」系 2 件で範囲外）。日付を書く道を `grep`（`setProperty`・`planMove`・`planSpan`・`pickDayFor`・`clearSchedules`）で洗い出し、`lockedAt` の見落としを確かめた。
- まとめ: AC5 を確かめた。日付を書く入口 5 か所（`move`・`pickToday`・`pickDayFor`・`clearSchedules`・ガントの `write`）すべてで `lockedAt` を見ている。ダッシュボードの週次は `pickDayFor`・`clearSchedules` を使うので同じ道で止まる。`meeting.ts` の `setProperty` は `event`（会議メモのリンク）で日付ではなく対象外。判定は `lockedAt()` 1 つで、ほかで `@EVENT_LOCK` を調べていない。完了のチェック・かんばんの移動は変えていない。AC1〜5 を満たし、テストを弱めた箇所はない。

## コミュニケーション

（なし）
