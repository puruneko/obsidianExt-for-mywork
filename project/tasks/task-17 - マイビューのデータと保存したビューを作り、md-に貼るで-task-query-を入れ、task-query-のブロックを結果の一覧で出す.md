---
id: TASK-17
title: マイビューのデータと保存したビューを作り、md に貼るで task-query を入れ、task-query のブロックを結果の一覧で出す
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-12 01:17'
labels:
  - myview
  - 'review:approved'
milestone: m-5
dependencies:
  - TASK-16
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-14-light.png
priority: high
type: task
ordinal: 17000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: マイビューは、条件のチップで絞り込み、名前を付けて保存し、「md に貼る」で task-query のブロックとして書き出せる（元の spec の B4）。

**今の状態**: M5 まで。dashboard（M4）が合格している前提。

**変える場所**:
- `src/bridge/dashboard.ts`（`toMyViewVM`・`conditionsFromVM`）・`src/obsidian/views/DashboardView.ts`（マイビューの出来事：`onSelectView`・`onReorderViews`・`onConditionsChange`・`onSaveView`・`onPasteAsBlock`）・`src/obsidian/task-query.ts`（新規。`registerMarkdownCodeBlockProcessor('task-query', …)`。一覧は dashboard の `buildTree` で行を作り、簡単な HTML で出す）。
- テスト（新規）：`tests/unit/bridge-myview.test.ts`・`tests/obs-e2e/myview.e2e.ts`。

**場合分け**:
- 保存：名前が空なら保存しない。同じ名前のビューがあれば「同じ名前のビューがあります（上書きしますか）」を出し、はいで上書き（最初からあるビューの名前は上書きできない：「最初からあるビューの名前です」）。ビューが 8 つあるときは dashboard が「保存」を使えなくするので、ここでも 9 つ目を足さない。
- 消す：自分で足したビューは、設定画面の「保存したビュー」の一覧の「消す」ボタンで消す（ボタンは TASK-19 で置く。この task では、設定の `dashboard.views` から名前で除く関数 `removeView(name)` を作る。最初からあるビューは除かない）。
- 「md に貼る」：アクティブな Markdown のエディタがあれば、カーソルの行（空でなければ次の行）に囲みを入れる。なければ、クリップボードに写して Notice「エディタがないのでコピーしました」。
- task-query の囲みの結果は、`runQuery` の結果を `buildTree`（dashboard の関数。`buildTree(tasks: TaskVM[], { baseDepth: 0, maxDepth: 'task', limit: null })`。`baseDepth` は必須。`tasks` は `runQuery` の `TaskRef[]` を、マイビューと同じ橋渡しで `TaskVM[]` にしたもの。戻り値の `TreeLine` は `type` が `context`・`task`・`more` の 3 つで、どれも `depth` を持つ）で行にし、`<div class="mw-task-query">` の中に `<div data-depth="n">` の行で出す。タスクの行を押すと、そのファイルのその行へ移る。結果が 0 件なら「当てはまるタスクはありません」。

**範囲の外**: 小タスクのビューの完了（TASK-20 で小タスク一覧をカレンダーから開くときに確かめる）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.11 マイビュー・task-query・週次」**

- 保存したビュー：プラグインのデータ（名前・条件・深さ・表示）。最初からあるビュー（パーサーの `DEFAULT_VIEWS`）は、消せない。
- 「md に貼る」：開いているエディタのカーソルの行に、パーサーの `formatQueryBlock` の文字を ```` ```task-query ```` の囲みで入れる。エディタがなければクリップボードに写す。
- ```` ```task-query ```` の囲みは、閲覧の表示とライブプレビューで、結果の一覧（所属の行＋字下げ。ダッシュボードの `buildTree`）に置き換えて出す（`registerMarkdownCodeBlockProcessor`）。読めない行は、一覧の上に灰色で「読めない行：<行>」。
- 週報を書き出す：今週（月曜〜日曜）の `weeklyReport` を `<週報のフォルダ>/<月曜の日付> 週報.md` に書き、開く（あれば上書きするか聞く）。

**写し：dashboard の doc-20（spec） の「1.5 マイビュータブ（元の spec の B4・モック 14）」**

- 上に保存したビューのボタン（8 つまで。ドラッグで並べ替え → `onReorderViews(names)`）。押すと `onSelectView(name)`。最初からあるビュー（期限が近い・相手待ち・わからない・小タスク）も同じ並びに入る（消せない。名前は変えられない）。
- その下に条件のチップ（「状態：作業中 または 待ち」の形）。× で外し、「＋条件を足す」で項目（状態・種類・期限・案件・タグ・関係者・文字・わからない）を選び、値を選ぶ（値の候補は使う側が VM で渡す）。変えるたびに `onConditionsChange(conditions)`（結果を作るのは使う側）。
- 右に「保存」（名前を聞いて `onSaveView(name, conditions)`）・「md に貼る」（`onPasteAsBlock(conditions)`）。
- 結果は、案件ごとにまとめ、案件ボードと同じ行の形（所属の行＋字下げ・ひとこと・▸ 中身）。深さと表示 ▾ はビューごとに覚える。
- **小タスクのビュー**（元の spec の C2 の 4・モック 16）：並びは「今日やる → 期限が近い → 日付なし」（使う側が並べる）。チェックで完了（`onToggleTask`）。カレンダーの小タスク枠を押したときは、使う側がこのビューを選んで開く。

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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 17 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `toMyViewVM`（fixture・期限が近い）が、groups を 新基幹システム導入（帳票レイアウト確認）・勤怠システムの更新（端末の見積を取る）・案件の外（健康診断の予約）の順で返し、views に 4 つの最初からあるビューが builtin で入る（単体 `tests/unit/bridge-myview.test.ts`）
- [x] #2 `conditionsFromVM` と、`toMyViewVM` の conditions が往復して同じ条件になる（単体）
- [x] #3 Obsidian のマイビュータブで、条件を足して「保存」で名前を付けると、プラグインのデータの `dashboard.views` に残り、読み直しても出る。最初からあるビューは消せない（Obsidian 実機 `tests/obs-e2e/myview.e2e.ts`）
- [x] #4 「md に貼る」で、開いているエディタのカーソルの行に ```` ```task-query ```` の囲みが入り、閲覧の表示とライブプレビューで、結果の一覧（所属の行＋字下げ）に置き換わる。読めない行があると、一覧の上に灰色で「読めない行：ほげ」が出る（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 00:24）

絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけを読む。見えなかった部分を見るためにテストをもう一度動かさない。
2. ファイルの編集は編集ツール（edit / write）だけ。python3 - <<…・sed -i・cat > ファイルで書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。変えずに同じコマンドをもう一度動かさない。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 実装を始めるとき date を確かめ、目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。会話には「したこと → 次にすること」の 1 行だけ。

## 計画
1. src/bridge/dashboard.ts：toMyViewVM（groups・views・conditions・candidates）・conditionsFromVM・views の入れ物の関数（addView・removeView・viewsOf）と tests/unit/bridge-myview.test.ts
2. DashboardView.ts：onSelectView・onReorderViews・onConditionsChange・onSaveView・onPasteAsBlock。上書きの確かめの画面
3. src/obsidian/task-query.ts：registerMarkdownCodeBlockProcessor（buildTree で一覧）。main.ts で登録
4. tests/obs-e2e/myview.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 保存したビューの一覧の操作（viewsOf・saveView・removeView・reorderViews・taskQueryBlock・sortOfView）は src/features/myview.ts に置いた（Obsidian に触れない）。設定の dashboard.views は、最初からある 4 つも含めた並び順つきの一覧として保存する（並べ替えで、最初からあるビューも動かせるため）。最初からあるビューの条件は、保存した一覧にあっても組み込み（DEFAULT_VIEWS）のものにそろえ、消せない・上書きできない。
- 判断: removeView(saved, name) は、説明の removeView(name) を、保存した一覧を渡す純粋な関数にした（設定画面の「消す」ボタンは TASK-19）。
- 判断: 条件のチップの値の言葉（状態・種類は designTokens のラベル、期限は 超過・今日・今週・7日以内）は、task-query の囲みと同じ。値の候補のうち 文字 は候補なし（自由入力のため。dashboard の「＋条件を足す」は候補から選ぶ形なので、文字の条件は、保存したビューと task-query の囲みの文字では読めるが、画面からは足せない）。
- 判断: 結果は案件ごとにまとめ（案件の順は結果に最初に出た順・案件の外は最後）、案件の行は context に入れず group.project に入れる（toTaskVM の context に案件の行がないため）。task-query の囲みも同じ groupByProject と buildTree で作る（案件の行を深さ 0、所属の行・タスクを深さ 1 以降）。
- 判断: 「md に貼る」の相手は、最後にカーソルのあった Markdown のエディタ（plugin.cursor）。ダッシュボードのタブがアクティブなので、getActiveViewOfType では取れないため。Markdown のタブが 1 つもなければ、クリップボードに写す。
- 判断: 上書きの確かめの画面は、名前の入力の Enter の続きで「上書きする」がそのまま押されることが実機で分かったので、100ms 待ってから開く。
- 気づいたこと（直していない）: 小タスクのビューの並び（今日やる → 期限が近い → 日付なし）は、単体では 今日やるの 1 件だけを確かめた（fixture に期限つきの小タスクがない）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/features/myview.ts（純粋）：viewsOf・saveView・removeView・reorderViews・taskQueryBlock・sortOfView。最初からある 4 つのビューは、消せない・上書きできない。ビューは 8 つまで。
- src/bridge/dashboard.ts：toMyViewVM・conditionsToVM・conditionsFromVM・groupByProject・toTaskQueryVM。
- src/obsidian/views/DashboardView.ts：onSelectView・onReorderViews・onConditionsChange・onSaveView（同じ名前は「上書きしますか」）・onPasteAsBlock（最後にカーソルのあった Markdown のエディタのカーソルの行に task-query の囲み。なければクリップボード）。
- src/obsidian/task-query.ts：registerMarkdownCodeBlockProcessor('task-query')。結果は buildTree で案件ごとの一覧（所属の行＋字下げ）。読めない行は灰色で「読めない行：<行>」。索引が変わったら出し直す。styles.css に一覧の形。

## 確かめ方（結果）
- 単体 tests/unit/bridge-myview.test.ts：29 passed（AC1 の groups の順・views・往復・保存・上書き・8 つまで・消す・並べ替え・task-query の材料）。
- 実機 tests/obs-e2e/myview.e2e.ts：8 passing（4 つのビュー・条件を足して保存→dashboard.views と data.json・最初からあるビューの名前・上書きの確かめ・Alt+← の並べ替え・md に貼る・閲覧の表示とライブプレビューの一覧と「読めない行：ほげ」・エディタがないときのコピー）。
- 全件：npm run test:unit 25 ファイル 299 passed／npm run check 終了コード 0／npm run test:obs（build を含む）22 ファイル全部通過。

## 基準とテストの対応
- AC1・AC2: bridge-myview.test.ts ／ AC3・AC4: myview.e2e.ts

## 仕様から外れた判断
- 説明の removeView(name) は、保存した一覧を渡す純粋な関数 removeView(saved, name) にした（設定画面の「消す」は TASK-19）。
- 実装メモの判断を参照（dashboard.views に最初からある 4 つも入れた並び順つきの一覧を保存する・md に貼るの相手は plugin.cursor・上書きの確かめは 100ms 後に開く）。

## 残っていること
- 文字の条件は、画面の「＋条件を足す」からは足せない（dashboard の部品が候補から選ぶ形のため。保存したビューと task-query の囲みの文字では使える）。
- 小タスクのビューの並び（今日やる → 期限が近い → 日付なし）の単体は、今日やるだけ確かめた。設定画面の「保存したビュー」の消すボタンは TASK-19。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-12 10:16・M6）

- 判定: 合格（必須 0 件・任意 1 件）
- 見たもの: 最終要約まで。`git diff 4ccbfcf..4be857a`。読んだファイル: `src/features/myview.ts`・`src/bridge/dashboard.ts`（toMyViewVM・conditionsToVM・conditionsFromVM・groupByProject）・`src/obsidian/views/DashboardView.ts`（マイビューの出来事）・`src/obsidian/task-query.ts`・`src/main.ts`。`npm run build` → 終了コード 0。`npm run check` → 終了コード 0。`npx vitest run tests/unit/bridge-myview.test.ts tests/unit/bridge-weekly.test.ts` → 36 passed。`npm run test:obs -- --spec tests/obs-e2e/myview.e2e.ts` → 8 passing。E2E のあと、テスト用 Vault に差分はない。
- まとめ: AC1〜AC4 を満たす。plan の「レビューで見ること」（最初からあるビューが消せないか）も確かめた。`removeView` は builtin を除かない。`viewsOf` は、保存した一覧から最初からあるビューが抜けていても足し直し、条件も組み込みのものにそろえる。最初からあるビューの名前では保存できない（単体と実機で確かめてある）。保存したビューは設定の `dashboard.views` だけに置いている（plan の実装の注意のとおり）。最初からある 4 つも並び順つきで保存する判断と、上書きの確かめを 100ms 後に開く判断は、理由が実装メモにあり妥当。task-query の行を押すと `openAtLine` でその行へ移り、0 件のときの文言も説明のとおり。任意の指摘を 001 に 1 件書いた。

#### 001 この issue の最終要約と Implemented が、TASK-18 のコミットに入っていることについて（任意）

この issue のコミット `7cc3d52` の後に、最終要約と `status: Implemented` への変更が、TASK-18 のコミット `4be857a`（件名「…（TASK-18・TASK-17）」）に入っている。governance-102 の 13 章は「issue 1 件ごとに 1 コミット」と決めている。また、件名が `feat: …` の形のまま（M1 のレビューの TASK-1 の任意 001 と同じ）。履歴は書き換えない決まりなので、今のコミットは直さなくてよい。次からは、issue ごとに最終要約まで含めてコミットし、件名を `TASK-n: …` の形にしてほしい。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
