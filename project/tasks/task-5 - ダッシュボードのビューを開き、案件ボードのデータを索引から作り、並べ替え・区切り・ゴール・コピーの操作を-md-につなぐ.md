---
id: TASK-5
title: ダッシュボードのビューを開き、案件ボードのデータを索引から作り、並べ替え・区切り・ゴール・コピーの操作を md につなぐ
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 10:21'
labels:
  - dashboard
  - 'review:approved'
milestone: m-1
dependencies:
  - TASK-4
  - TASK-25
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-1-light.png
  - project/docs/specs/mocks/mock-2-light.png
priority: high
type: task
ordinal: 5000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 案件ボード（元の spec の S1）は、ダッシュボードのライブラリ（md を知らない）が描き、データと操作はここでつなぐ。

**今の状態**: TASK-4 まで。dashboard（`svelte-dashboard-lib`）の M2 までが合格し、`dist/` がある前提。

**変える場所**:
- `src/bridge/dashboard.ts`（新規。この task では `toBoardVM` と、`conditionsFromVM` 以外）：doc-21 の 3.4。TaskVM の `hint` は `boardHint`、`hintTone` は上から最初に当たるもの：期限が過ぎていれば `due`・種類が依頼なら `req`・種類がリマインドなら `remind`・ほかは `normal`、`contentMd` はメモの行（`noteLines`）とわからない の行の文字（字下げを除く）、`context` は `contextRows` の project より下の行。
- `src/obsidian/views/DashboardView.ts`（新規）：`ItemView`（view type `mywork-dashboard`）に `DashboardView` を `mount`。索引が変わったら（`IndexService.onChange`）VM を作り直して渡す。`renderMarkdown` は Obsidian の `MarkdownRenderer.render`。`memory` は `settings/memory.ts`。出来事：`onTabChange`（今のタブを `memory` の `db.tab` に残し、VM を渡し直す）・`onJump`（ファイルを開き、行へ移る）・`onReorder`（`renumberPriorities` → ファイルごとに `applyToFile`）・`onSortModeChange`（設定の `dashboard.sortMode` に残す）・`onAddMilestone`（小さな画面で名前と日付を聞き、日付は `parseDateInput` で読む（読めなければ画面に「日付を読めません」）→ markdownParser の `addMilestone` → `applyToFile`）・`onWriteGoal`（案件の見出し 1 を開き、markdownEditor の `openPropertyPanel(view, 行)`）・`onCopy`（`navigator.clipboard.writeText` → Notice「コピーしました」2 秒）・`onResolveUnknown`（`resolveUnknown`）・`onToggleTask`（完了なら `setState(todo)`、ほかは `setState(done)`）・`onShowClosed`（閉じた案件の一覧の小さな画面。押すとその案件へ移る）。ほかの出来事（マイビュー・週次）は、この task では何もしない関数を渡す（TASK-17・TASK-18 で中身を作る）。
- `src/obsidian/modals/milestone.ts`（新規）。
- テスト（新規）：`tests/unit/bridge-dashboard.test.ts`・`tests/obs-e2e/dashboard.e2e.ts`。

**範囲の外**: いま・マイビュー・週次のタブ（TASK-13・TASK-17・TASK-18。この task では空の VM を渡す）。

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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 5 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `toBoardVM`（fixture の 4 つの索引・今日 11/10）が、新基幹システム導入の chips・nextMilestone・tasks（3 件・context [設計フェーズ]）・moreCount（2）・status を markdownParser の `boardRow`・`projectStatus` と同じ値で返し、閉じた案件（古い案件）を projects に入れず closedCount 1 にする（単体 `tests/unit/bridge-dashboard.test.ts`）
- [x] #2 unowned が `_その他.md`・`会議/2026-11-12 仕様すり合わせ.md`・`案件/社内システム.md`（棚のメモ）・`無題.md` の 4 ファイルで、emptyTasks の count が 1（単体）
- [x] #3 Obsidian で「ダッシュボードを開く」で案件タブが出て、案件名を押すとその案件の見出し 1 の行にカーソルが移る（Obsidian 実機 `tests/obs-e2e/dashboard.e2e.ts`）
- [x] #4 勤怠システムの更新の取っ手を新基幹システム導入の上へドラッグすると、md の勤怠システムの更新に `@優先度: 1`、新基幹システム導入に `@優先度: 2` が書かれる（Obsidian 実機）
- [x] #5 「＋区切りを置く」で名前と日付を聞く小さな画面が出て、「設計」「11/30」で、その案件の `## タスク` の最後に `- 設計` と `  - @期限: 2026-11-30` が入る。「ゴール ・ 書く」で、案件の見出しにカーソルが移り、プロパティパネルが開く。「コピー」でクリップボードに状況の文字が入る（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 120 分（開始 19:05）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分はログを読む。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画（実施済みの記録）
1. src/bridge/dashboard.ts（toBoardVM・taskKey・空の VM）と単体テスト
2. navigate・task-locate・milestone・closed-projects の小さな部品
3. src/obsidian/views/DashboardView.ts（ItemView + mount）と main.ts・commands の登録
4. tests/obs-e2e/dashboard.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 部品（DashboardView）の props は Svelte 5 の mount では更新できないので、索引が変わるたびに unmount → mount し直す（今のタブ・並びの設定・開閉は memory/settings に残るので見た目は保たれる）。
- 判断: ダッシュボードからの移動（案件名・ゴール・閉じた案件）は src/obsidian/navigate.ts の openAtLine。ビューの中から workspace.openLinkText を使うとダッシュボード自身のタブが置き換わるため、開いている md のタブがあればそこ、なければ新しいタブに開く。
- 判断: 書き換えの位置は、書き換える直前の「いまの文字」から作り直す（区切りを置く・チェック・解決にする。readCurrentText／locateTask）。並べ替え（renumberPriorities）は索引から作る（索引の複数ファイルにまたがるため。保存前のエディタの編集があるとずれる恐れは TASK-2 のお知らせ-001 のとおり）。
- 判断: ProjectVM.sortable は、閉じていない案件すべて true（取っ手が動くかは、部品が sortMode が priority のときだけ見る）。
- 判断: 「案件ボードを開く」「ダッシュボードを開く」は、どちらも案件タブで開く（Alt+B のもう一度で状況は TASK-6）。
- 確かめられないこと: onToggleTask（チェックで完了）は、案件ボードのタスクにチェックの箱がない（dashboard の TaskRow の checkable は いま タブ用）ので、実機で押して確かめられない。TASK-13 で確かめる。
- テスト用 Vault の案件はどれもゴールがあるので、「ゴール・書く」の E2E は、テストの中でゴールのない案件ファイルを作って確かめた（終わりに消す）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/bridge/dashboard.ts：toBoardVM（案件・閉じた案件の数・案件に属さないタスク・空のタスク・全部のコピーの文字）・toTaskVM・taskKey・projectKey・空の VM（いま・マイビュー・週次）。
- src/obsidian/views/DashboardView.ts：MyworkDashboardView（ItemView。mywork-dashboard）。renderMarkdown・memory・タブ・並び・ジャンプ・並べ替え・区切り・ゴール・コピー・解決にする・チェック・閉じた案件の出来事。
- src/obsidian/navigate.ts・task-locate.ts・modals/milestone.ts・modals/closed-projects.ts。src/main.ts：registerView・openDashboard。src/obsidian/commands.ts：「ダッシュボードを開く」「案件ボードを開く」。

## 確かめ方（結果）
- 単体 tests/unit/bridge-dashboard.test.ts：9 passed（boardRow・projectStatus と同じ値・閉じた案件 1・unowned 4 ファイル・emptyTasks 1）。npm run test:unit 9 ファイル 61 passed／check 終了コード 0／build 終了コード 0
- 実機 tests/obs-e2e/dashboard.e2e.ts：7 passing（案件タブ・案件名でカーソル移動・ドラッグで優先度 1/2・区切り「設計」「11/30」と日付エラー・ゴール 書く でパネル・コピーでクリップボード・閉じた案件の一覧）。npm run test:obs 全件 終了コード 0

## 基準とテストの対応
- AC1・2: bridge-dashboard.test.ts ／ AC3: dashboard.e2e.ts（案件名）／ AC4: dashboard.e2e.ts（ドラッグ）／ AC5: dashboard.e2e.ts（区切り・ゴール・コピー）

## 仕様から外れた判断
- 「ゴール・書く」の確かめに、ゴールのない案件をテストの中で作った（実装メモ）。

## 残っていること
- onToggleTask の実機の確かめ（TASK-13）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 19:21・M2）

- 判定: 合格（指摘なし）
- 見たもの: 実装メモ・最終要約まで。`src/bridge/dashboard.ts`・`src/obsidian/views/DashboardView.ts`・`src/obsidian/navigate.ts`・`src/obsidian/task-locate.ts`・`src/obsidian/modals/milestone.ts`・`closed-projects.ts`。`npx vitest run tests/unit/bridge-dashboard.test.ts`（M2 の単体と一緒に）→ 67 passed。`npm run test:obs -- --spec tests/obs-e2e/dashboard.e2e.ts`（M2 の E2E と一緒に）→ 7 passing。E2E のあと、テスト用 Vault に git の差分なし。
- まとめ: AC1〜AC5 を満たす。判断（索引が変わるたびに mount し直す・ビューのタブを置き換えない openAtLine・書き換えの直前の文字から位置を作る）は理由が書いてあり妥当。並べ替えだけ索引から作る点は、TASK-2 のお知らせ-001 の範囲として受け入れる。「ゴール・書く」の確かめでテストの中に案件を作って消すのは、AC を弱めていない。onToggleTask の実機の確かめは、案件ボードに箱がないため TASK-13 に送ってあり、この task の AC にはない。
