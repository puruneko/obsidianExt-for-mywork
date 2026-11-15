---
id: TASK-8
title: カレンダーのドラッグ・チェック・題を押す・表示の切り替えを md と Obsidian につなぐ
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 10:46'
labels:
  - calendar
  - 'review:approved'
milestone: m-2
dependencies:
  - TASK-7
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-6-light.png
priority: high
type: task
ordinal: 8000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 今日やる → 時間の欄へドラッグで時刻が入る。時間の欄 → 今日やるで時刻を外す（元の spec の A1 の 3）。今日やるのチェックで完了（A1 の 4）。カレンダーは md を知らないので、ここで md に書く。

**今の状態**: TASK-7 で、見るだけのカレンダーがある（`CalendarItem` の id は doc-21 の 3.4 の決まり）。

**変える場所**:
- `src/bridge/calendar.ts`（新しく `calendarMoveToChanges` を足す。純粋）：doc-21 の 3.4。id から項目を探し（doc-21 の 3.4 の「行がずれたとき」の決まり）、`MoveTarget` を時間の値の文字にして（`fromMoveTarget` → markdownParser の `formatTime`）、markdownParser の `setProperty` の変更を返す。
- `src/obsidian/views/CalendarView.ts`：`onMove`（`calendarMoveToChanges` → 結果が null なら Notice（表の文）、あれば `applyToFile`）・`onToggleDone`（今の状態が完了なら `setState(todo)`、ほかは `setState(done)`）・`onOpen`（ファイルを開いて行へ移る）・`onNavigate`（表示と日付を `memory` の `cal.view`・`cal.anchor` に残して、予定を作り直す）。
- テスト（新規）：`tests/unit/bridge-calendar-move.test.ts`・`tests/obs-e2e/calendar-ops.e2e.ts`。

**場合分けの表**（`calendarMoveToChanges(index, id, to)`。今日 11/10）:

| # | id（もの） | to | 結果 |
|---|---|---|---|
| 1 | Aさんにお礼を言う（todo） | `{ type: 'range', date: '2026-11-10', start: '15:00', end: '15:15' }` | そのタスクの `@実施日時` を `2026-11-10T15:00/15:15` に書き換える変更 |
| 2 | 画面一覧の作成（block） | `{ type: 'date', date: '2026-11-10' }` | `@実施日時` を `2026-11-10` に書き換える変更 |
| 3 | 部長に予算を確認（line） | `{ type: 'instant', date: '2026-11-10', time: '16:00' }` | `@実施日時` を `2026-11-10T16:00` に書き換える変更 |
| 4 | 端末の見積を取るの期限（id の末尾 `#due`） | `{ type: 'instant', date: '2026-11-12', time: '17:00' }` | `@期限` を `2026-11-12T17:00` に書き換える変更 |
| 5 | 会議メモ `11/12 仕様すり合わせ`（見出し 1 の予定） | `{ type: 'range', date: '2026-11-12', start: '13:00', end: '14:30' }` | 見出しの直下の `@実施日時` を `2026-11-12T13:00/14:30` に書き換える変更（`setProperty({ heading })`） |
| 6 | 毎朝の確認の 11/11 の回（id の末尾 `#2026-11-11`） | どれでも | null と知らせ「繰り返しの回は動かせません。元の行の @実施日時 を直してください」 |
| 7 | 行がずれて、同じ題のタスクもない id | どれでも | null と知らせ「タスクが見つかりませんでした」 |

**範囲の外**: 右クリックのメニュー・写す md・貼ったときの字下げ・持ち越しの操作（TASK-23）。会議メモを作る（TASK-14）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-21（構成） の「3.4 bridge/*.ts（純粋）」**

```ts
// calendar.ts
export function toCalendarItems(index: VaultIndex, range: { from: string; to: string }, clock: Clock, ics: IcsEvent[], settings: MyworkSettings): CalendarItem[]
export function calendarMoveToChanges(index: VaultIndex, id: string, to: MoveTarget): { path: string; changes: TextChange[] } | null
// gantt.ts
export function toGanttRows(index: VaultIndex, mode: { type: 'project'; project: ProjectNode } | { type: 'shelf'; path: string }, clock: Clock): GanttRow[]
export function ganttSpanToChanges(index: VaultIndex, id: string, target: 'plan' | 'schedule', span: GanttSpan): { path: string; changes: TextChange[] } | null
// kanban.ts
export function toKanbanCards(index: VaultIndex, clock: Clock): KanbanCard[]
// dashboard.ts
export function toBoardVM(index: VaultIndex, clock: Clock, settings: MyworkSettings): BoardVM
export function toNowVM(index: VaultIndex, clock: Clock): NowVM
export function toMyViewVM(index: VaultIndex, clock: Clock, settings: MyworkSettings, current: string, conditions: QueryConditions): MyViewVM
export function toWeeklyVM(index: VaultIndex, clock: Clock): WeeklyVM
export function conditionsFromVM(c: ConditionVM[]): QueryConditions
// clip.ts
export type ClipKind = 'work' | 'meeting' | 'block' | 'remind' | 'quickSlot'
export function clipText(kind: ClipKind, slot: { date: string; start: string; end: string }): string   // doc-20 の 1.6 の表
export function pasteAdjust(pasted: string, lastClip: string | null, lineIndent: string): { text: string; cursorOffset: number } | null
// time.ts
export function toCalTime(v: TimeValue, role: CalRole): CalTime
export function fromMoveTarget(t: MoveTarget): TimeValue
export function toGanttSpan(v: TimeValue): GanttSpan
export function fromGanttSpan(s: GanttSpan): TimeValue
```

- id の決め方：`CalendarItem.id`・`GanttRow.id`・`KanbanCard.id`・`TaskVM.id` は `taskKey`（`<path>#<line>`）。期限の予定（`deadline`・`deadlineChip`）は `<path>#<line>#due`。繰り返しの回は `<path>#<line>#<日付>`。会議メモの見出し 1 の予定は、見出しの行の番号で `<path>#<line>`。ICS の予定は `ics:<UID>#<始まり>`。`line` はいつも 0 始まり。
- 書き換えるときは、id のパスと行で項目を探し、その行の題が `TaskId.title` と違えば（行がずれた）、同じファイルの中で同じ題のタスクを探し直す（なければ「タスクが見つかりませんでした」を出して何もしない）。

**写し：doc-20（spec） の「1.4 ビューの橋渡し（パーサーの結果 → 各ビューの形）」**

橋渡しは純粋な関数（`src/bridge/`）にして、単体テストで確かめる（Obsidian に触れない）。

- **カレンダー**（`CalendarItem` の役割の決め方。元の spec の A1・5.2）：
  - 予定の行（パーサーの `entries()`）の実施日時：日付だけ → 作業・小タスク・依頼・リマインドは `todo`、会議・枠は `band`。一瞬 → `line`。時刻の範囲 → `block`（小タスク枠は `quickSlot`）。日の範囲・日をまたぐ範囲 → `band`（日をまたぐ範囲は `label` に始まりの時刻）。
  - 会議メモ（見出し 1 に `##会議`）の見出しの直下の `@実施日時` も、会議の予定として同じ決まりで出す（元の spec の B1 の 10）。
  - 想定期間（実施日時がないとき）：日の範囲 → `band`（薄く）。時刻の範囲 → 出さない（ガントの仕事）。
  - 期限：日付だけ → `deadlineChip`、時刻つき → `deadline`。
  - 他人の作業はカレンダーに出さない（元の spec の 6.1）。完了・中止は出す（薄く）。
  - 持ち越し：今日の `todayEntries` の `carriedDays` を `todo` に付け、元の時刻の `block`／`line` を `ghost: true` で足す。
  - 繰り返し：表示の範囲で `expandOccurrences` し、各回を別の id（`<元の id>#<日付>`）で出す。繰り返しの回は持ち越さない。
  - 同じ会議を 1 つにまとめる：`@EVENT` の同じ会議メモがあれば、元の会議（ICS の予定・md の会議の行）を出さず、会議メモの方を出す（B1 の 10）。
  - 日の範囲の「終わりの日を含む」は、カレンダーにもそのまま渡す（カレンダーの `dateRange` も終わりを含む）。
- **ガント**：カーソルのある案件（なければ最後に見た案件）の「タスク」の見出しの下のまとまりとタスクを `GanttRow` にする（どの案件にもある見出しは出さない）。右上の「この棚の全案件」で、棚の全部の案件を、案件をまとまりの行として出す。`dueOverdueText` はパーサーの `dueChip`。`parseInput` はパーサーの `parseDateInput`。
- **かんばん**：終わっていないタスクと、今週の完了（`@DONE` が今週）を `KanbanCard` にする（kanban の spec の 1.2 の形に合わせる）。
  - チップ（日時のチップ 1 つ）：期限があれば `dueChip`（`{ text, overdue }` をそのまま）、なければ実施日時の `scheduleChip`、なければ想定期間の `planChip`（この 2 つは `overdue: false`）、どれもなければチップなし。完了のカードは `doneChip`（`overdue: false`）。
  - 相手の名前（`person`）：種類が依頼・他人の作業のとき、`@関係者` の最初の名前。
  - 所属の行（`context`）：`contextRows` の題を ` › ` でつないだもの（タスク自身は入れない）。
- **ダッシュボード**：パーサーの `boardRow`・`sortBoardRows`・`projectStatus`・`statusCopyText`・`unownedTasks`・`todayEntries`・`runQuery`・`weeklyMaterials`・`contextRows` の結果を、ダッシュボードの VM にする。

**写し：calendar の doc-21（構成） の「3.1 types.ts」**

```ts
import type { ShapeSpec, StateId, LayoutRules, RankKey } from 'mywork-design-tokens'

export type CalRole = 'todo' | 'block' | 'line' | 'deadline' | 'deadlineChip' | 'band' | 'quickSlot'
export type CalTime =
  | { type: 'date'; date: string }                                        // todo・deadlineChip・1 日の band
  | { type: 'dateRange'; start: string; end: string; label?: string }     // band（終わりの日を含む）。label は時刻を添えるとき（'9:00〜'）
  | { type: 'range'; date: string; start: string; end: string }           // block・quickSlot（同じ日の時刻の範囲）
  | { type: 'instant'; date: string; time: string }                       // line・deadline
export interface CalendarItem {
  id: string
  role: CalRole
  title: string
  time: CalTime
  shape: ShapeSpec            // designTokens の KINDS[kind]
  rankKey: RankKey            // 期限は 'due'。ほかは shape.rankKey
  state: StateId
  person?: string             // 相手の名前（依頼・他人の作業）
  project?: string            // 案件名（吹き出しに出す。狭いと先に消す）
  carriedDays?: number        // 持ち越しの日数（todo）
  ghost?: boolean             // 持ち越しの元の時刻に薄く残すもの
  readOnly?: boolean
  source?: 'ics'
  tentative?: boolean
  durationMin?: number        // 今日やる → 時間の欄へ置いたときの長さ
  quickCount?: number         // 小タスク枠の「未完了 n 件」
}
export type MoveTarget = { type: 'date'; date: string } | { type: 'range'; date: string; start: string; end: string } | { type: 'instant'; date: string; time: string }
export type MenuTarget = { type: 'slot'; date: string; start: string; end: string } | { type: 'item'; id: string } | { type: 'todoHeader'; date: string } | { type: 'allday'; date: string }
export interface MenuItem { label: string; run: () => void; disabled?: boolean; separatorBefore?: boolean }
export interface CalendarMemory { get(key: string): unknown; set(key: string, value: unknown): void }
export interface CalendarProps {
  items: CalendarItem[]
  view: 'week' | 'day' | 'month'
  anchorDate: string                  // 表示する週・日・月を決める日
  today: string; now: string          // now は 'HH:MM'
  rules?: LayoutRules                 // 既定 DEFAULT_LAYOUT_RULES
  businessHours?: { start: string; end: string }   // 既定 { start: '09:00', end: '19:00' }
  holidays?: string[]                 // 休日（列の面を変える）
  dayWidths?: number[]                // デモ・テストだけ。日の列の幅（px）
  memory?: CalendarMemory
  contextMenu?: (t: MenuTarget) => MenuItem[]
  onMove?: (id: string, to: MoveTarget) => void
  onToggleDone?: (id: string) => void
  onOpen?: (id: string) => void
  onOpenQuickSlot?: (id: string) => void
  onNavigate?: (view: 'week' | 'day' | 'month', anchorDate: string) => void
}
```

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 8 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `calendarMoveToChanges` が、説明の「場合分けの表」の 7 行すべてで、表のとおりの結果（書き換えるメタ行と値、または null と知らせの文）を返す（単体 `tests/unit/bridge-calendar-move.test.ts`。fixture と TASK-7 の繰り返しのテストの md）
- [x] #2 Obsidian のカレンダーで、今日やるの Aさんにお礼を言うを今日の 15:00 へドラッグすると、md の `@実施日時` が `<今日>TASK-15:00/15:15` になり、Ctrl+Z ではなくもう一度ドラッグで戻せる（md はエディタで開いていれば、そのエディタの取り消しでも戻る）（Obsidian 実機 `tests/obs-e2e/calendar-ops.e2e.ts`）
- [x] #3 今日やるのチェックを押すと `[x]` と `@DONE: <今日>` になり、もう一度押すと `[ ]` に戻り `@DONE` が消える。題を押すと、そのファイルが開いてカーソルがその行に来る（Obsidian 実機）
- [x] #4 カレンダーの「‹ 前」「次 ›」「週」「日」「月」で表示が変わり（`onNavigate`）、閉じて開き直すと同じ表示（週・日・月）で開く（`memory` の `cal.view`）（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 19:27）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. time.ts に fromMoveTarget、calendar.ts に planMove（doc 単位）・resolveMove・calendarMoveToChanges と 7 行の単体テスト
2. CalendarView に onMove・onToggleDone・onOpen・onNavigate（memory の cal.view・cal.anchor）
3. tests/obs-e2e/calendar-ops.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: calendarMoveToChanges は doc-21 の形（変更か null）のままにし、知らせの文が要るので、同じ中身の resolveMove（{ ok, message }）と、文書 1 つで動かす planMove を足した。ビューは、書き換え直前に locateLine でいまの文字から行を探し直し（行がずれたら同じ題を探す）、planMove で変更を作る。
- 判断: 期限の予定（#due）に時刻の範囲が渡されたら、始まりの時刻の一瞬にする（期限は一瞬か日付だけのため）。
- 判断: 開き直したときの表示は、memory の cal.view（週・日・月）を戻す。cal.anchor は残すが、開いた日（今日）から始める（前に見ていた週を何日も後に開いても、今日の週が見えるように）。
- 判断: ICS の予定・繰り返しの回の移動と、繰り返しの回のチェックは、Notice を出して何もしない。
- 注意: AC2 の「<今日>TASK-15:00/15:15」は「<今日>T15:00/15:15」の誤記と読んだ（コミュニケーション お知らせ-001）。
- 実機の注意: カレンダーの E2E は PC の今日で動く。時間の欄が画面の外にあるので、テストで時間の欄をスクロールして 15:00 の位置を出している。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/bridge/time.ts：fromMoveTarget。src/bridge/calendar.ts：parseCalendarId・planMove・resolveMove・calendarMoveToChanges と知らせの文。src/obsidian/task-locate.ts：locateLine。
- src/obsidian/views/CalendarView.ts：onMove・onToggleDone・onOpen・onNavigate（memory の cal.view・cal.anchor）。

## 確かめ方（結果）
- 単体 tests/unit/bridge-calendar-move.test.ts：12 passed（場合分けの表 7 行・ICS・期限の範囲・空の変更・id の分解）。npm run test:unit 13 ファイル 113 passed／check 終了コード 0／build 終了コード 0
- 実機 tests/obs-e2e/calendar-ops.e2e.ts：6 passing（15:00 へドラッグ→ T15:00/15:15・エディタの取り消しで戻る／終日欄へ戻せる／チェックで [x] と @DONE・戻すと消える／題で行へ／前・次・週・日・月／開き直すと月）。npm run test:obs 全件 終了コード 0

## 基準とテストの対応
- AC1: bridge-calendar-move.test.ts ／ AC2〜4: calendar-ops.e2e.ts

## 仕様から外れた判断
- なし（実装メモ）。

## 残っていること
- 右クリック・写す md・貼ったときの字下げ・持ち越しの操作（TASK-23）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 19:46・M3）

- 判定: 合格（指摘なし）
- 見たもの: 実装メモ・最終要約・お知らせ-001 まで。`git diff 8ec5450..34d9505`（M3 の 3 件）。`src/bridge/calendar.ts`・`src/bridge/time.ts`・`src/obsidian/task-locate.ts`・`src/obsidian/views/CalendarView.ts`。`npm run build` → 終了コード 0。`npx vitest run tests/unit/bridge-calendar-move.test.ts`（M3 の単体 3 ファイルと一緒に）→ 37 passed。`npm run check` → 終了コード 0。`npm run test:obs -- --spec tests/obs-e2e/calendar-ops.e2e.ts`（M3 の E2E と一緒に）→ 6 passing。E2E のあと、テスト用 Vault に git の差分なし。
- まとめ: AC1〜AC4 を満たす。場合分けの表の 7 行はテストにある。AC2 の値の誤記はお知らせ-001 でオーナーに知らせてあり、表の 1 行目と合う読み方で妥当。判断（`calendarMoveToChanges` の形を保って `resolveMove`・`planMove` を足す・書き換え直前に行を探し直す・開き直しは今日の週から）は理由があり妥当。カレンダーから md に書くのはドラッグとチェックだけで、plan の実装の注意に沿う。


## コミュニケーション

### お知らせ-001 受け入れ基準 #2 の「<今日>TASK-15:00/15:15」は「<今日>T15:00/15:15」の誤記と読みました

- 背景: AC2 の `@実施日時` の値が `<今日>TASK-15:00/15:15` と書かれていますが、場合分けの表の 1 行目（`2026-11-10T15:00/15:15`）と、時刻の範囲の書き方から、`T` の後ろに TASK が混ざった誤記と読みました。
- 仮定: `<今日>T15:00/15:15` で実装し、確かめました。違えばお知らせください。
