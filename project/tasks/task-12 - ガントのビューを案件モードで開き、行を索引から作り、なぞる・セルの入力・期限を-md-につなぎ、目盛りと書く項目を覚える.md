---
id: TASK-12
title: ガントのビューを案件モードで開き、行を索引から作り、なぞる・セルの入力・期限を md につなぎ、目盛りと書く項目を覚える
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 12:47'
labels:
  - gantt
  - 'review:approved'
milestone: m-3
dependencies:
  - TASK-11
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-10-light.png
priority: high
type: task
ordinal: 12000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 「タスクを書いてから予定を立てる」順番に合わせる（元の spec の A5）。書く項目は拡張全体で覚える（A5 の 7）。

**今の状態**: TASK-11 まで。ganttchart（M3）が合格し、`dist/` がある前提。

**変える場所**:
- `src/bridge/gantt.ts`（新規）：doc-21 の 3.4。
- `src/obsidian/views/GanttView.ts`（新規）：案件モード（カーソルのある案件。`active-leaf-change` とカーソルの移動で切り替え）・この棚の全案件の切り替え・`onSetSpan`・`onScaleChange`・`onWriteTargetChange`（設定の `gantt` に残す）・`contextMenu`（ここを期限にする）・`onAddMilestone`（TASK-5 の小さな画面）・`parseInput`（`parseDateInput`）。
- テスト（新規）：`tests/unit/bridge-gantt.test.ts`・`tests/obs-e2e/gantt.e2e.ts`。

**場合分け**:
- どの案件を出すか：アクティブな Markdown のエディタのカーソルの行が、棚の案件の範囲の中なら、その案件（`projectOfLine`）。そうでなければ、最後に出した案件（`memory` の `gantt.lastProject` に path と案件名を残す）。どちらもなければ、ガントの中に「案件の中にカーソルを置いてから開いてください」とだけ出す。
- 「この棚の全案件」は、出している案件の棚のファイルの案件をすべて（閉じた案件を除く）。
- 書く項目・目盛りは設定の `gantt` から渡し、変わったら設定に残す（プラグイン全体で 1 つ。案件ごとに覚えない）。
- `ganttSpanToChanges` で、行が見つからない（行がずれて同じ題もない）ときは Notice「タスクが見つかりませんでした」。会議（`lockSchedule`）はライブラリが出来事を出さないので、ここでは扱わない。
- 「ここを期限にする」は、押した日（`date`）を `@期限: <date>` で書く（時刻なし）。

**範囲の外**: 見た目（ganttchart）。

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

**写し：ganttchart の doc-21（構成） の「3.1 types.ts」**

```ts
import type { ShapeSpec, StateId, LayoutRules } from 'mywork-design-tokens'
export type GanttScale = 'day' | 'halfDay' | 'threeHours' | 'hour'
export type WriteTarget = 'plan' | 'schedule'
export type GanttSpan =
  | { type: 'date'; date: string }
  | { type: 'dateRange'; start: string; end: string }                                   // end を含む
  | { type: 'instant'; date: string; time: string }
  | { type: 'timeRange'; date: string; start: string; end: string }
  | { type: 'dateTimeRange'; start: { date: string; time: string }; end: { date: string; time: string } }
export interface GanttRow {
  id: string; parentId: string | null; depth: number
  kind: 'group' | 'task' | 'entry'          // entry：チェックのない予定の行（枠など）
  title: string
  shape: ShapeSpec | null                   // group は null
  state: StateId | null                     // entry・group は null
  person?: string
  plan: GanttSpan | null; schedule: GanttSpan | null; due: GanttSpan | null
  isMilestone?: boolean                     // 期限のあるまとまり
  lockSchedule?: boolean                    // 会議（実施日時を動かさない）
  dueOverdueText?: string                   // 使う側が作る「期限 4 日超過」などの文字（ここで日付の文字を作らないため）
}
export type GanttMenuTarget = { type: 'row'; id: string; date: string } | { type: 'empty'; date: string }
export interface GanttProps {
  rows: GanttRow[]; scale: GanttScale; writeTarget: WriteTarget
  today: string; now: string          // today は 'YYYY-MM-DD'、now は 'HH:MM'（時刻だけ。Clock の now は日付つきなので clock.now.slice(11, 16) を渡す。2026-11-11 に足した）
  range?: { from: string; to: string }      // なければ doc-20 の 1.2 の既定
  rules?: LayoutRules
  businessHours?: { start: string; end: string }; lunch?: { start: string; end: string } | null
  holidays?: string[]
  parseInput?: (text: string, base: GanttSpan | null, scale: GanttScale) => GanttSpan | null
  contextMenu?: (t: GanttMenuTarget) => { label: string; run: () => void }[]
  memory?: { get(key: string): unknown; set(key: string, value: unknown): void }   // ツリーの列の幅（gantt.treeWidth）・開閉（gantt.collapsed:<id>）
  onSetSpan?: (id: string, target: WriteTarget, span: GanttSpan) => void
  onScaleChange?: (s: GanttScale) => void
  onWriteTargetChange?: (t: WriteTarget) => void
  onOpen?: (id: string) => void
  onAddMilestone?: () => void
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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 12 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `toGanttRows`（fixture・新基幹システム導入）が、設計フェーズ（group・isMilestone・due 11/20）と 6 つのタスクの行を、md の上からの順・depth 付きで返し、見出し「タスク」と「メモ」の行は返さない（単体 `tests/unit/bridge-gantt.test.ts`）
- [x] #2 `ganttSpanToChanges` が、`plan` に `{ type: 'dateRange', start: '2026-11-13', end: '2026-11-19' }` で `@想定期間: 2026-11-13/2026-11-19` を書く変更、`schedule` に `timeRange` で `@実施日時: 2026-11-10T09:30/11:00` を書く変更を返す（単体）
- [x] #3 Obsidian で、新基幹システム導入の中にカーソルを置いて「ガントを開く」で、その案件の行が出る。日付のない行をなぞると md に `@想定期間` が書かれる。書く項目を実施日時に変えてから閉じて開き直すと、実施日時のまま（Obsidian 実機 `tests/obs-e2e/gantt.e2e.ts`）
- [x] #4 行の右クリック「ここを期限にする」で、その行のタスクの `@期限` が押した日になる。「次の区切りがありません ・ 置く」で区切りを置く小さな画面が出る（Obsidian 実機）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 見出し「メモ」も、どの案件にもある見出しとして行にしない（設定の hiddenHeadings の既定は「タスク」だけだが、AC1 が「タスク」「メモ」を返さないとしている）。hiddenHeadings に「メモ」を足した集合で見出しの行を除く。
  - 理由: AC1 を正とした。設定の hiddenHeadings を変えても「メモ」は除かれたまま。
- 判断: 案件の中の「タスク」「メモ」以外の見出し（## 準備 など）は、まとまりの行（group）にして、その下の項目の親にする。区切り（子に @期限 を持つ項目）は group・isMilestone。チェックのない予定の行（小タスク枠など）は kind が entry。
- 判断: dueOverdueText は、期限が過ぎていて、終わっていない行にだけ、パーサーの dueChip の文字を付ける。会議の task は lockSchedule（ライブラリが出来事を出さないので、ここでは動かさない）。
- 判断: 棚モード（この棚の全案件）は、Obsidian の ItemView の右上のアクション（addAction。「この棚の全案件」）にした。押すたびに 案件モード ⇄ 棚の全案件。ライブラリの props に切り替えがないため。閉じた案件は出さない。
- 判断: カーソルのある案件は、プラグインが覚えた最後のカーソルの場所（plugin.cursor。エディタの更新の見張りと active-leaf-change で更新）から決める。ガントのタブを前に出してもカーソルの場所は残る。カーソルが案件の外（棚のメモなど）なら、最後に出した案件（memory の gantt.lastProject。パスと案件名）。どちらもなければ「案件の中にカーソルを置いてから開いてください」。
- 判断: 書く項目・目盛りを変えたら、設定の gantt に保存して、ビューを作り直す（ライブラリは props で受けるため）。
- 判断: 区切りを置く画面（MilestoneModal）は、案件ボードと共通にするため、src/obsidian/milestone-ops.ts の openMilestoneModal に移した（DashboardView からもこれを呼ぶ）。parseTaskKey は、id を作る taskKey と同じ bridge/dashboard.ts へ移し、task-locate.ts から再公開した。
- 注意（E2E）: Obsidian は、ガントのタブにフォーカスがあるときに Escape を押すと、ほかのタブ（md）を前に出すことがある。E2E の「ガントの操作」では Escape を使わない。ガントを閉じた直後に開くと、閉じたあとの「前のタブへ戻す」が遅れて、ガントが隠れることがあるので、openGantt は見えるまで確かめ、隠れていたらもう一度コマンドを実行する。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/bridge/gantt.ts（純粋）：toGanttRows（案件モード・棚モード）・planSpan・ganttSpanToChanges・ganttDueToChanges。src/bridge/time.ts：toGanttSpan・fromGanttSpan。
- src/obsidian/views/GanttView.ts：ガントのビュー（カーソルのある案件／最後に出した案件・右上の「この棚の全案件」・onSetSpan・onScaleChange・onWriteTargetChange（設定の gantt に保存）・contextMenu「ここを期限にする」・onAddMilestone・parseInput）。src/main.ts：registerView・plugin.cursor（カーソルの場所の見張り）・onCursor。src/obsidian/commands.ts：コマンド「ガントを開く」。
- src/obsidian/milestone-ops.ts：区切りを置く画面の呼び出しを案件ボードと共通にした（DashboardView も使う）。parseTaskKey を bridge/dashboard.ts へ移した。

## 確かめ方（結果）
- 単体 tests/unit/bridge-gantt.test.ts：24 passed。npm run test:unit 18 ファイル 208 passed／npm run check 終了コード 0。
- 実機 tests/obs-e2e/gantt.e2e.ts：10 passing（案件がないときの文・案件の行の出方・棚のメモでは前の案件・カーソルの移動で案件が変わる・棚の全案件・なぞって @想定期間・書く項目を実施日時にして開き直しても保つ・@実施日時を書く・ここを期限にする・区切りを置く）。
- 全件（M4 の最後に 1 回）：npm run test:unit 19 ファイル 217 passed／npm run check 終了コード 0／npm run test:obs（build を含む）終了コード 0・17 ファイルすべて通過。

## 基準とテストの対応
- AC1・AC2: bridge-gantt.test.ts ／ AC3・AC4: gantt.e2e.ts（行の出方は新基幹システム導入。なぞる・期限・区切りは、日付が PC の今日から決まるため、ガント専用の案件 案件/ガント試験.md で確かめた）

## 仕様から外れた判断
- 見出し「メモ」も行にしない（実装メモ。AC1 のとおり）。

## 残っていること
- 会議（lockSchedule）の出来事はここでは扱わない（issue のとおり）。設定画面での目盛り・書く項目の変更は TASK-19。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 21:46・M4）

- 判定: 合格（指摘なし）
- 見たもの: 実装メモ・最終要約・お知らせ-001・002 まで。`src/bridge/gantt.ts`・`src/bridge/time.ts`・`src/obsidian/views/GanttView.ts`・`src/obsidian/milestone-ops.ts`・`src/main.ts` の `cursor`。`npx vitest run tests/unit/bridge-gantt.test.ts`（M4 の単体と一緒に）→ 88 passed。`npm run test:obs -- --spec tests/obs-e2e/gantt.e2e.ts --spec tests/obs-e2e/dashboard.e2e.ts`（M4 の E2E と一緒に）→ 10 passing・7 passing。
- まとめ: AC1〜AC4 を満たす。plan の「レビューで見ること」の書く項目は、`GanttView.ts:152` で設定の `gantt.writeTarget` に入れて `saveAll` しており、プラグイン全体で 1 つ（案件ごとではない）。E2E は、閉じて開き直しても実施日時のままであることを確かめている。区切りを置く画面を `milestone-ops.ts` に移して案件ボードと共通にしたのは TASK-5 のコードの変更だが、同じ部品の使い回しで、M2 の dashboard.e2e.ts を動かし直して 7 passing を確かめた。「メモ」を行にしない判断（AC1 を正とする）と、棚の全案件の切り替えを右上のボタンにした判断は、お知らせ-001・002 でオーナーに知らせてある。

## コミュニケーション

### お知らせ-001 ガントでは、見出し「メモ」も「どの案件にもある見出し」として行にしません

- 背景: 説明は「どの案件にもある見出しは出さない」とし、パーサーの設定 `hiddenHeadings` の既定は「タスク」だけです。一方、AC1 は「見出し『タスク』と『メモ』の行は返さない」としています。新基幹システム導入には `## メモ` があり、そのままだと「メモ」の行が出ます。
- 仮定: AC1 を正として、設定の `hiddenHeadings` に「メモ」を足した集合の見出しを、まとまりの行にしません（設定を変えても「メモ」は除かれたままです）。「メモ」の行も出したいときはお知らせください。

### お知らせ-002 「この棚の全案件」の切り替えは、ビューの右上のボタンにしました

- 背景: 説明に「この棚の全案件の切り替え」とありますが、ガントのライブラリの props には切り替えがありません。
- 仮定: Obsidian のビューの右上のアクション（アイコンのボタン「この棚の全案件」）にしました。押すたびに、案件モード ⇄ 棚の全案件になります。ガントの画面の中に置きたいときは、ライブラリ側の対応が要るため、お知らせください。
