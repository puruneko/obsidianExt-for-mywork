---
id: TASK-13
title: ダッシュボードのいまタブのデータを作り、今日やるの完了と並びをカレンダーとそろえる
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 12:47'
labels:
  - dashboard
  - 'review:approved'
milestone: m-3
dependencies:
  - TASK-12
references:
  - doc-20
  - doc-21
priority: medium
type: task
ordinal: 13000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 今日やるは、ダッシュボード「いま」の先頭にも同じ並びで出る（元の spec の A1 の 9）。リマインドは最上段（A2）。いまタブの中身は dashboard の spec の 1.4。

**今の状態**: TASK-12 まで。dashboard（M3）が合格している前提。

**変える場所**:
- `src/bridge/dashboard.ts`（`toNowVM`）・`src/obsidian/views/DashboardView.ts`（いまタブの VM を渡す）。
- テスト（新規）：`tests/unit/bridge-now.test.ts`・`tests/obs-e2e/now.e2e.ts`。

**範囲の外**: マイビュー・週次（M6）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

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

**写し：dashboard の doc-20（spec） の「1.4 いまタブ」**

元の spec は「いま」の中身を細かく決めていないので、ほかの節（A1 の 9・A2 のリマインドの 3）から次のとおりに決めた（`## コミュニケーション` で知らせる）。上から：

1. **リマインド**：時刻を過ぎて終わっていないもの・今日のもの（`--mw-remind` の文字とベル）。いちばん上（A2 のリマインドの扱いの 3）。
2. **今日やる**：カレンダーの終日欄と同じ並び（持ち越し → 期限が近い → 書いた順。A1 の 9）。持ち越しは「持ち越し n 日」。チェックで完了（`onToggleTask(id)`）。
3. **作業中**：作業中のタスク。
4. **今日の完了**：今日 `@DONE` の付いたタスク（数と、題の一覧。閉じた状態が既定）。

各まとまりの中は、所属の行＋字下げ（1.2）。0 件のまとまりは見出しだけ出して「なし」。

**写し：dashboard の doc-21（構成） の「3.1 types.ts」**

```ts
import type { ShapeSpec, StateId } from 'mywork-design-tokens'
export interface JumpTarget { path: string; line: number }
export interface ContextRowVM { key: string; type: 'project' | 'file' | 'heading' | 'group' | 'task'; title: string; target: JumpTarget }
export interface TaskVM {
  id: string; title: string; state: StateId; shape: ShapeSpec
  hint: string; hintTone: 'due' | 'req' | 'remind' | 'normal'
  person?: string; carriedDays?: number
  target: JumpTarget; contentMd: string | null; sourcePath: string
  context: ContextRowVM[]               // 所属の行（案件の行の後の見出し・区切り・親のタスク）。上から順
}
export type ChipType = 'overdue' | 'thisWeek' | 'waiting'
export interface ProjectVM {
  id: string; name: string; target: JumpTarget
  chips: { type: ChipType; count: number }[]
  nextMilestone: { text: string; title: string; overdue: boolean; target: JumpTarget } | null
  goal: string | null; tasks: TaskVM[]; moreCount: number
  status: { now: string; progress: string; unknowns: { text: string; target: JumpTarget }[]; waiting: string }
  copyText: string; sortable: boolean
}
export interface UnownedFileVM { path: string; target: JumpTarget; tasks: TaskVM[]; total: number }   // tasks の context は見出しの行
export interface BoardVM { projects: ProjectVM[]; closedCount: number; unowned: UnownedFileVM[]; emptyTasks: { count: number; first: JumpTarget | null }; allCopyText: string }
export interface NowVM { reminders: TaskVM[]; today: TaskVM[]; doing: TaskVM[]; doneToday: TaskVM[] }
export type ConditionKey = 'state' | 'kind' | 'due' | 'project' | 'tag' | 'person' | 'text' | 'unknown'
export interface ConditionVM { key: ConditionKey; label: string; values: { value: string; label: string }[] }   // label：'状態'
export interface MyViewVM {
  views: { name: string; builtin: boolean }[]; current: string
  conditions: ConditionVM[]
  candidates: Record<ConditionKey, { value: string; label: string }[]>   // 「＋条件を足す」の値の候補
  groups: { project: ContextRowVM | null; tasks: TaskVM[] }[]           // 案件ごと（案件の外は project が null で最後）
  quickMode: boolean                                                    // 小タスクのビュー（チェックで完了できる）
}
export interface WeeklyVM {
  needMilestone: { id: string; name: string; target: JumpTarget }[]
  unknowns: { project: string | null; text: string; target: JumpTarget }[]
  longCarry: TaskVM[]
  unowned: UnownedFileVM[]
}
export type Tab = 'now' | 'board' | 'myview' | 'weekly'
export type Depth = 'project' | 'heading' | 'group' | 'task'
export interface ShowOptions { chips: boolean; nextMilestone: boolean; goal: boolean; hint: boolean; content: boolean }
export interface DashboardProps {
  tab: Tab; board: BoardVM; now: NowVM; myView: MyViewVM; weekly: WeeklyVM
  sortMode: 'priority' | 'nextMilestone' | 'standard'
  memory?: { get(key: string): unknown; set(key: string, value: unknown): void }
  renderMarkdown?: (el: HTMLElement, md: string, sourcePath: string) => void
  contextMenu?: (t: { type: 'task'; id: string } | { type: 'unknown'; target: JumpTarget }) => { label: string; run: () => void }[]
  onTabChange?: (t: Tab) => void; onJump?: (t: JumpTarget) => void
  onSortModeChange?: (m: DashboardProps['sortMode']) => void; onReorder?: (ids: string[]) => void
  onAddMilestone?: (projectId: string) => void; onWriteGoal?: (projectId: string) => void
  onCopy?: (text: string) => void; onResolveUnknown?: (t: JumpTarget) => void
  onToggleTask?: (id: string) => void; onShowClosed?: () => void
  onSelectView?: (name: string) => void; onReorderViews?: (names: string[]) => void
  onConditionsChange?: (c: ConditionVM[]) => void; onSaveView?: (name: string, c: ConditionVM[]) => void
  onPasteAsBlock?: (c: ConditionVM[]) => void; onExportReport?: () => void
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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 13 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `toNowVM`（fixture・今日 11/10・いま 15:10）が、reminders [部長に予算を確認]・today [Aさんにお礼を言う]・doing [画面一覧の作成]・doneToday []（今日の @DONE なし）を返す（単体 `tests/unit/bridge-now.test.ts`）
- [x] #2 today の並びが、カレンダーの今日やると同じ（`todayEntries` の順。単体で 2 つの関数の結果の id の並びを比べる）
- [x] #3 Obsidian のダッシュボードのいまタブで、今日やるのチェックを押すと md が `[x]` になり、今日の完了に移る（Obsidian 実機 `tests/obs-e2e/now.e2e.ts`）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 21:36）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. src/bridge/dashboard.ts に toNowVM（リマインド・今日やる・作業中・今日の完了）と単体テスト tests/unit/bridge-now.test.ts
2. src/obsidian/views/DashboardView.ts でいまタブの VM を渡す
3. tests/obs-e2e/now.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: toNowVM の引数に settings を足した（doc-21 の 3.4 は toNowVM(index, clock)）。所属の行（context）を作る toTaskVM が設定の hiddenHeadings を使うため。案件ボードの toBoardVM と同じ形。
- 判断: リマインドは、features/reminders.ts の dueReminders（TASK-9）を notified を空にして使う。通知で知らせたかどうかに関わらず、時刻を過ぎて終わっていない今日のリマインドを出す（doc-20 の dashboard の 1.4 の「リマインド」）。並びは時刻の早い順 → id の順。繰り返しの回の id（<パス>#<行>#<日付>）は日付を除いて、タスクの VM（id は <パス>#<行>）にする。
- 判断: 今日やるは todayEntries(index, 今日, clock) の順のまま。持ち越しは carriedDays（1 日以上のときだけ）。作業中は index.tasks()（閉じた範囲を除く）の状態が作業中のもの、今日の完了は閉じた案件の中も含めて、@DONE が今日の done のもの。同じタスクが今日やると作業中の両方に出ることがある（それぞれの条件を満たすため）。
- 注意（E2E）: 実機の日付は PC の今日なので、fixture の「Aさんにお礼を言う」（11/10）は、PC の日付が 11/10 でないときは持ち越しとして今日やるに出る。E2E は、PC の今日の日付で作った md（いま試験.md）で確かめた。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/bridge/dashboard.ts：toNowVM（リマインド・今日やる〔todayEntries の順・持ち越しは carriedDays〕・作業中・今日の完了）。src/obsidian/views/DashboardView.ts：いまタブの VM を渡すようにした（空の VM をやめた）。今日やるのチェックは、TASK-5 の onToggleTask（toggleTask）がそのまま動く。

## 確かめ方（結果）
- 単体 tests/unit/bridge-now.test.ts：9 passed。
- 実機 tests/obs-e2e/now.e2e.ts：3 passing（4 つのまとまりの並び・今日やるのチェックで md が [x]＋@DONE になり今日の完了へ移る・md を戻すと画面が追従する）。
- 全件（M4 の最後に 1 回）：npm run test:unit 19 ファイル 217 passed／npm run check 終了コード 0／npm run test:obs（build を含む）終了コード 0・17 ファイルすべて通過（smoke・apply・calendar-ops・calendar-menu・commands・dashboard・editor・gantt・index・new-project・normalize・now・reminders・settings・shelf・statusbar・views）。

## 基準とテストの対応
- AC1・AC2: bridge-now.test.ts ／ AC3: now.e2e.ts

## 仕様から外れた判断
- toNowVM の引数に settings を足した（実装メモ。所属の行を作るため）。

## 残っていること
- マイビュー・週次は M6（TASK-17・18）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 21:46・M4）

- 判定: 合格（指摘なし）
- 見たもの: 実装メモ・最終要約・お知らせ-001 まで。`src/bridge/dashboard.ts` の `toNowVM`・`src/obsidian/views/DashboardView.ts`。`npx vitest run tests/unit/bridge-now.test.ts tests/unit/bridge-dashboard.test.ts`（M4 の単体と一緒に）→ 88 passed。`npm run test:obs -- --spec tests/obs-e2e/now.e2e.ts`（M4 の E2E と一緒に）→ 3 passing。
- まとめ: AC1〜AC3 を満たす。AC2 は、カレンダーと同じ `todayEntries` の id の並びを比べている。リマインドに TASK-9 の `dueReminders` を、チェックに TASK-5 の `onToggleTask` を使い回していて、食い違いはない（TASK-5 の実装メモで TASK-13 に送ったチェックの実機の確かめも、ここで済んだ）。`toNowVM` に settings を足したのは、`toBoardVM` と同じ形にそろえる内部の引数の判断で、実装メモに記録がある。いまタブの中身の決まりは、お知らせ-001 でオーナーに知らせてある。

## コミュニケーション

### お知らせ-001 いまタブの中身は、dashboard の仕様の 1.4 の 4 つのまとまりのとおりに作りました（元の spec は細かく決めていません）

- 背景: 元の spec は「いま」の中身を細かく決めておらず、dashboard の spec の 1.4 が A1 の 9・A2 の 3 から「リマインド → 今日やる → 作業中 → 今日の完了」と決めています（この issue の写しに「コミュニケーションで知らせる」とあります）。
- 仮定: そのとおりに、次の決まりで作りました。違えばお知らせください。
  - リマインド：種類がリマインドで、時刻を過ぎて終わっていない今日のもの。通知で知らせたかどうかは問いません（時刻の早い順）。
  - 今日やる：カレンダーの終日欄と同じ並び（持ち越し → 期限が近い → 書いた順）。持ち越しは「持ち越し n 日」。
  - 作業中：状態が作業中のタスク。今日やると同じタスクが、どちらにも出ることがあります。
  - 今日の完了：今日 `@DONE` が付いたタスク（閉じた案件の中のものも含みます）。
