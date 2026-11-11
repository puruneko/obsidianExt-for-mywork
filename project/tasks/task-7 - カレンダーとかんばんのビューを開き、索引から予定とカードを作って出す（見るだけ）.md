---
id: TASK-7
title: カレンダーとかんばんのビューを開き、索引から予定とカードを作って出す（見るだけ）
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
labels:
  - 'review:unreviewed'
  - views
milestone: m-1
dependencies:
  - TASK-6
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-6-light.png
priority: high
type: task
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 種類が全画面で同じ見た目になる（元の spec の S4）。カレンダー・かんばんは md を知らないので、ここで予定とカードを作って渡す（doc-20 の 1.4）。

**今の状態**: TASK-6 まで。calendar（M2）・kanban（M2）が合格し、`dist/` がある前提。

**変える場所**:
- `src/bridge/time.ts`・`src/bridge/calendar.ts`（この task では `toCalendarItems` だけ）・`src/bridge/kanban.ts`（新規）：doc-21 の 3.4。決まりは doc-20 の 1.4。
- `src/obsidian/views/CalendarView.ts`・`KanbanView.ts`（新規）：`ItemView` に mount。カレンダーの休日は markdownParser の `japaneseHolidays` と設定の会社の休み。かんばんの `onMoveState` は `setState` → `applyToFile`。
- テスト（新規）：`tests/unit/bridge-calendar.test.ts`・`tests/unit/bridge-kanban.test.ts`・`tests/obs-e2e/views.e2e.ts`。

**8 件の表**（`toCalendarItems` の期待。shape は designTokens の `KINDS[種類]`、id は `<path>#<行の番号>`）:

| 題 | パス | role | 種類 | time |
|---|---|---|---|---|
| 画面一覧の作成 | 案件/社内システム.md | block | work | `{ type: 'range', date: '2026-11-10', start: '10:30', end: '12:00' }`（state doing） |
| Bさんに見積を依頼 | 案件/社内システム.md | line | request | `{ type: 'instant', date: '2026-11-12', time: '10:00' }`・person `Bさん` |
| Aさんにお礼を言う | 案件/社内システム.md | todo | quick | `{ type: 'date', date: '2026-11-10' }`・durationMin 15 |
| 端末の見積を取る（期限） | 案件/社内システム.md | deadlineChip | work（rankKey `due`） | `{ type: 'date', date: '2026-11-12' }` |
| 健康診断の予約（期限） | _その他.md | deadlineChip | work（rankKey `due`） | `{ type: 'date', date: '2026-11-14' }` |
| 小タスクの実施 | _その他.md | quickSlot | quick | `{ type: 'range', date: '2026-11-11', start: '16:00', end: '16:30' }` |
| 部長に予算を確認 | _その他.md | line | remind | `{ type: 'instant', date: '2026-11-10', time: '15:00' }` |
| 11/12 仕様すり合わせ（会議メモの見出し 1） | 会議/2026-11-12 仕様すり合わせ.md | block | meeting | `{ type: 'range', date: '2026-11-12', start: '10:00', end: '11:30' }` |

- 期限の予定の id は `<path>#<行>#due`（同じタスクの実施日時の予定と id が重ならないように）。`durationMin` は作業 30・小タスク 15・ほか 30。
- 小タスク枠の `quickCount`：未完了の小タスクの数（Vault 全体の、種類が小タスクで終わっていないもの。fixture では Aさんにお礼を言う の 1）。

**繰り返しのテストの md**（`案件/繰り返し.md`。行の番号は 0 始まりで、`- [ ] 毎朝の確認` が 2 行目）:

```text
# 繰り返しの確かめ
## タスク
- [ ] 毎朝の確認
  - @実施日時: 2026-11-09
  - @繰り返し: FREQ=DAILY
```

**この task で確かめないもの（別の task で確かめる）**: 持ち越しの `carriedDays` と元の時刻の `ghost`（TASK-8）・`@EVENT` で 1 つにまとめる（TASK-14）・ICS の予定（TASK-22）。ただし、これらを作る関数の形（`toCalendarItems` の引数の `ics`・持ち越しの扱い）は、この task で doc-20 の 1.4 のとおりに作っておく。

**範囲の外**: カレンダーの操作（TASK-8）。ICS の読み込み（TASK-22）。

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

**写し：kanban の doc-21（構成） の「3.4 テストのための目印」**

レーン `kanban-lane`（`data-state`）／レーンの数 `kanban-lane-count`／カード `kanban-card`（`data-id`）／種類のラベル `kanban-kind`／チップ `kanban-chip`／所属の行 `kanban-context`／絞り込みの欄 `kanban-filter-text`・種類のボタン `kanban-filter-kind`（`data-kind`）・案件 `kanban-filter-project`。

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

**写し：kanban の doc-21（構成） の「3.1 types.ts」**

```ts
import type { ShapeSpec, StateId } from 'mywork-design-tokens'
export interface KanbanCard {
  id: string; title: string; state: StateId; shape: ShapeSpec
  person?: string; chip?: { text: string; overdue: boolean }; context?: string; project?: string
  readOnly?: boolean
}
export interface KanbanProps {
  cards: KanbanCard[]
  lanes?: StateId[]                       // 既定 ['planning','todo','doing','waiting','later','done']
  projects?: string[]                     // 絞り込みの案件の一覧
  onMoveState?: (id: string, state: StateId) => void
  onOpen?: (id: string) => void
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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 7 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `toCalendarItems`（fixture の 4 つの索引・範囲 11/09〜11/15・今日 11/10・ics なし）が返す CalendarItem が**ちょうど 8 件**で、その中身（role・種類・日時）が説明の「8 件の表」のとおり（単体 `tests/unit/bridge-calendar.test.ts`。id の順ではなく、id で探して確かめる）
- [ ] #2 返さないもの（単体）：帳票レイアウト確認の期限（11/06。範囲の外）・締め日を経理に確認（他人の作業）・画面一覧の作成の想定期間（実施日時があるため）・設計フェーズの期限（11/20。範囲の外）・時刻のないタスク（棚のメモのタスク・要件の確認・宿題の 2 つ・無題のタスク）
- [ ] #3 説明の「繰り返しのテストの md」（`案件/繰り返し.md`）を索引に足すと、毎朝の確認が 11/09〜11/15 の 7 件の `todo` に展開され、id が `案件/繰り返し.md#2#2026-11-09` 〜 `…#2026-11-15`、`carriedDays` はどれも付かない（繰り返しは持ち越さない）。足した後の合計は 15 件（単体）
- [ ] #4 `toKanbanCards`（fixture・今日 11/10）が、帳票レイアウト確認のチップを `{ text: '期限 11/6 ・ 4 日超過', overdue: true }`、Bさんに見積を依頼のチップを `{ text: '11/12 10:00', overdue: false }`・person を `Bさん`、端末の見積を取るのチップを `{ text: '期限 11/12 ・ あと 2 日', overdue: false }`、締め日を経理に確認のチップを `{ text: '想定 11/11–11/13', overdue: false }`・person を `Cさん`、帳票の所属の行を `新基幹システム導入 › 設計フェーズ` にする（kanban のデモのデータと同じ文字。単体 `tests/unit/bridge-kanban.test.ts`）
- [ ] #5 Obsidian で「カレンダーを開く」で週の表示が出て、Aさんにお礼を言うが今日やるに出る。「かんばんを開く」でレーンが出て、カードを作業中のレーンへ動かすと md の状態が `[>]` になる（Obsidian 実機 `tests/obs-e2e/views.e2e.ts`）
<!-- AC:END -->
