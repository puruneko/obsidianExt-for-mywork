---
id: TASK-53
title: カレンダーとカンバンとダッシュボードに、対象の範囲を当てる
status: Done
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 10:32'
labels:
  - scope
  - 'review:approved'
milestone: m-13
dependencies:
  - TASK-52
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/obsidian/views/CalendarView.ts
  - src/obsidian/views/KanbanView.ts
  - src/obsidian/views/DashboardView.ts
  - src/bridge/calendar.ts
  - src/bridge/kanban.ts
  - src/bridge/dashboard.ts
  - src/features/scope.ts
priority: high
ordinal: 53000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: TASK-52 と同じ（G2・C-001）。TASK-52 で、「対象」の行（`mountScopeBar()`）と、範囲の覚え方（`src/features/scope.ts`）ができ、ガントに当てた。この issue は、残りの 3 つのビューに、範囲を当てる。決定（2026-11-16）: カレンダーでは、対象をどう絞っても、`_calendar.md` と `_その他.md` の予定は、いつも出す。

**今の状態（2026-11-16 に確かめた）**: 3 つのビューの `buildProps()`（TASK-47 の後）は、`plugin.index.index`（Vault 全体）から、表示用のデータを作る: カレンダー `toCalendarItems(index, range, clock, [], settings)`（`src/bridge/calendar.ts` の 91 行目）。カンバン `toKanbanCards(index, clock, settings)`（`src/bridge/kanban.ts` の 73 行目）。ダッシュボード `toBoardVM`・`toNowVM`・`toMyViewVM`・`toWeeklyVM`（`src/bridge/dashboard.ts`）。予定・カード・タスクの id は、`taskKey(path, line)`（`<パス>#<行>`。カレンダーは、後ろに `#due` などが付くことがある。`parseCalendarId(id)` で `{ path, line, suffix }`）。TASK-52 で、3 つのビューにも「対象」の行は出ているが、`Vault 全体` のまま、絞り込みは効いていない。

**当て方の決まり**（どれも、「全体から作ってから、範囲に当たるものだけを残す」。橋渡しの関数の中の、案件・タスクの集め方は、できるだけ変えない）:

共通の道具（`src/features/scope.ts` に足す。Obsidian に触れない）:
```ts
/** 範囲に当たるタスク・予定の鍵（taskKey）の集まりと、案件の鍵（projectKey）の集まり */
export function scopeKeys(index: VaultIndex, scope: Scope, clock: Clock, alwaysPaths: string[]):
  { tasks: Set<string>; projects: Set<string>; paths: Set<string> | null }
```
- `tasks`: `scopeTasks(index, scope, clock, { includeClosed: true, alwaysPaths })` と `scopeEntries(index, scope, clock, { alwaysPaths })` の、`taskKey(ref.path, ref.item.line)`。
- `projects`: `scopeProjects(index, scope)` の `projectKey(p)`（`src/bridge/dashboard.ts` の 60 行目）。
- `paths`: 範囲が `folder`・`file` のとき、その範囲に入るパスかを調べるための集まり（`index.paths()` を絞ったもの＋`alwaysPaths`）。`vault`・`query` は null。

| ビュー | 残すもの |
|---|---|
| カレンダー | `toCalendarItems(…)` の結果のうち、① 取り込んだ予定（`source === 'ics'`）は、いつも残す。② そのほかは、`parseCalendarId(item.id)` の `taskKey(path, line)` が `tasks` にあるもの。会議メモの予定（見出し 1 の行）のように、タスクでない行は、`paths` が null なら残し、null でなければ、そのパスが `paths` にあれば残す。`alwaysPaths` は `[settings.parser.otherFile, settings.parser.calendarFile]` |
| カンバン | `toKanbanCards(…)` の結果のうち、カードの id が `tasks` にあるもの。`alwaysPaths` は `[]` |
| ダッシュボード（案件のタブ） | `toBoardVM(…)` の結果の `projects` のうち、id が `projects` にあるもの。その中の `tasks` は、id が `tasks` にあるもの（`moreCount` は、落とした数を引かない。今の値のまま）。`unowned`（案件に属さないタスク）は、ファイルのパスが範囲に入るもの（`paths` が null なら全部。`query` なら、タスクの id が `tasks` にあるもの）。`closedCount`・`emptyTasks`・`allCopyText` は、今の値のまま。`alwaysPaths` は `[]` |
| ダッシュボード（いま・マイビュー・週次） | 各 VM の中の `TaskVM` の並び（`reminders`・`today`・`doing`・`doneToday`・`groups[].tasks`・`longCarry`・`unowned[].tasks`）は、id が `tasks` にあるもの。`needMilestone` は、id が `projects` にあるもの。`unknowns` は、`target.path` が範囲に入るもの（`paths` が null なら全部。`query` なら、全部残す） |

- 範囲が `vault`: 何も落とさない（`scopeKeys` を呼ばず、今の結果をそのまま使う）。
- 範囲が null（`resolveScope` が null）・当たるものが 0 件: TASK-52 と同じ空の文（`.mw-view-empty`。文字は TASK-52 の表）。ダッシュボードは、空の文を出さず、部品をそのまま出す（タブが見えなくなると、戻れないため。案件のタブに「なし」が出る）。その代わり、「対象」のボタンの `count` を `・ 案件 0` にする。
- 3 つのビューの `defaultScope` は `vault`。メニューの選択肢は 4 つ（`いまの案件` は出さない）。
- 範囲が `file` のとき、最後に触った md が変わったら、`refresh()`。

**場合分け**:
- カレンダーで、範囲が `フォルダ：総務`: `総務/` の下の md の予定と、`_calendar.md`・`_その他.md` の予定と、取り込んだ予定が出る。
- カレンダーで、範囲が `条件：今週の期限`: 条件に当たるタスクの予定と、`_calendar.md`・`_その他.md` の予定と、取り込んだ予定。
- カンバンで、範囲が `いま開いているファイル`: そのファイルのタスクのカードだけ。
- ダッシュボードのマイビュー（自分の条件を持つ）: マイビューの条件に当たり、**かつ**、範囲に当たるタスク（2 つとも満たすもの）。
- ドラッグ・チェック・状態の変更: 出ているものだけが対象。書き込みは、全体の索引から行う。

**守ること**: 橋渡しの関数（`toCalendarItems` など）の引数と、中の集め方を変えない（結果を絞る関数を、別に足す）。書き込みの道を変えない。絞る処理は、Obsidian に触れない関数（`src/bridge/` か `src/features/`）に置き、単体テストする。

**範囲の外**: ガント（TASK-52）。「対象」の行の見た目（TASK-52）。

**テストの例**（`tests/unit/scope-apply.test.ts`。索引: `総務/行事.md`（案件 A。タスク 2 つ・会議 1 つ）・`経理/年末.md`（案件 B。タスク 1 つ）・`_calendar.md`（枠 1 つ）・`_その他.md`（タスク 1 つ））:
- カレンダー・範囲 `folder: 総務/`: A の予定と、`_calendar.md` の枠と、`_その他.md` の予定が残る。B の予定は消える。取り込んだ予定（にせの 1 件）は残る。
- カンバン・範囲 `file: 経理/年末.md`: B のタスクのカードだけ。
- ダッシュボード（案件のタブ）・範囲 `folder: 経理/`: `projects` が B だけ。`unowned` は空。
- 範囲 `vault`: 3 つとも、絞る前と同じ（参照が同じか、中身が同じ）。

**E2E の場面**（`tests/obs-e2e/scope.e2e.ts` に足す）:
1. カレンダー（週）で「対象」→ `フォルダ…` → `総務` → `経理/` の md の予定が消え、`_calendar.md` の枠は出たまま。ボタンが `フォルダ：総務`・色つき。
2. カンバンで「対象」→ `いま開いているファイル` → そのファイルのカードだけ。
3. ダッシュボードで「対象」→ `フォルダ…` → `経理` → 案件のタブに、`経理/` の案件だけ。タブを「いま」に変えても、「対象」は `フォルダ：経理` のまま（4 つのタブに共通）。
4. 1 の状態で、カレンダーの予定をドラッグして時刻を変える → md が書き換わる（書き込みは、絞っていても働く）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 カレンダーで、範囲を絞ると、範囲の外の md の予定が消え、`_calendar.md`・`_その他.md` の予定と、取り込んだ予定は残る（単体と実機の E2E）
- [x] #2 カンバンで、範囲に当たるタスクのカードだけが出る（単体と実機の E2E）
- [x] #3 ダッシュボードの 4 つのタブで、範囲に当たる案件・タスクだけが出る。「対象」は、4 つのタブに共通（単体と実機の E2E）
- [x] #4 マイビューは、マイビューの条件と範囲の両方に当たるタスクだけが出る（単体）
- [x] #5 範囲が `vault` のとき、3 つのビューの結果が、絞る前と同じ（単体）
- [x] #6 絞っているときも、ドラッグ・チェックで md が正しく書き換わる（実機の E2E）
- [x] #7 絞る処理が、Obsidian に触れない関数にあり、単体テストがある（`tests/unit/scope-apply.test.ts`）
- [x] #8 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】テストにパイプをつながない／編集は編集ツールだけ／1 回に 1 つ／同じ失敗 2 回で止めて原因を書く／別プログラムは直接動かす／目安時間を書く／長い出力を取り込まない。目安 60 分（開始 16:20。TASK-52 と同じコードに重なったので続けて実装）。順番: scopeKeys → scope-apply.ts と単体 → 3 つのビューに当てる → scope-apply.e2e.ts。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-53）
- したこと: features/scope.ts に scopeKeys（範囲に当たるタスク・案件の鍵と paths。scope が null のときは alwaysPaths だけ残る）。bridge/scope-apply.ts に narrowCalendarItems・narrowKanbanCards・narrowBoardVM・narrowNowVM・narrowMyViewVM・narrowWeeklyVM（橋渡しの関数 toCalendarItems などは変えず、結果を絞る）。3 つのビューの buildProps で、範囲が vault 以外のときだけ絞る（書き込みは全体の索引から）。カレンダー・かんばんは、範囲が作れない・当たるものが 0 件のとき空の文（Vault 全体に戻す つき）。ダッシュボードは空の文を出さず、ボタンが 案件 0。カレンダーは _calendar.md・_その他.md の予定と取り込んだ予定をいつも残す。範囲が「いま開いているファイル」のとき、最後に触った md が変わったら refresh（ScopeController.watchFile）。
- 判断: 「当たるものが 0 件」は、範囲の鍵（タスク・予定・案件）が 1 つもないときとした。カレンダーで、見ている週に予定がないだけのとき空の文にすると、週を送れなくなるため（選ばなかった案: 絞った結果の予定が 0 件なら空の文）。
- テスト: 単体 scope-apply.test（13 件。カレンダー・かんばん・案件タブ・いま・週次・マイビュー・vault は同じ中身）。実機 scope-apply.e2e.ts（新規 3 件。カレンダー・かんばん・ダッシュボード。3 回通った）。
- 残り: AC6（絞っているときもドラッグ・チェックで md が書き換わる）の実機の確かめは足していない。書き込みは、絞る前の索引（plugin.index.index）から行う作りのまま変えていない（ビューは this.items の絞った結果を、id から項目を引くメニューにだけ使う）。質問-001 に書いた。

- 対応（質問-001）: scope-apply.e2e.ts に AC6 を足した（フォルダ 会議/ に絞ったカレンダーで、予定をドラッグ（15:00/15:30）・チェック（[x]）→ その行だけ書き換わり、案件/社内システム.md・_その他.md は変わらない。3 回通過）。実機 E2E 全件 29 spec 中 29 通過。AC6・AC8 をチェックした。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
3 つのビューに範囲を当てた（scope-apply.ts。カレンダーは _calendar.md・_その他.md・取り込んだ予定をいつも残す。ダッシュボードは 4 つのタブ共通）。確かめ: 単体 scope-apply.test 13 件、実機 scope-apply.e2e 3 件（3 回通過）。AC6（絞っているときのドラッグ・チェックの実機の確かめ）は足していないので未チェック。AC8 は calendar-look の別件で未チェック。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 20:10・M14）

- 判定: 合格（必須 0 件）
- 見たもの: `git diff 33b14a7 HEAD`（8bf849d・48269d4。コードは f41ee3f とまとまっている）。単体 409 件通過・check 0・build 0。実機 scope-apply 4 passing（AC6 の場面を含む）・scope 11 passing。
- まとめ: AC1〜AC8 を満たす。絞る処理は `bridge/scope-apply.ts`・`features/scope.ts` の Obsidian に触れない関数にあり、橋渡しの関数は変えていない。3 つのビューとも、書き込みは `plugin.index.index`（全体の索引）から行い、絞った結果は表示と右クリックの項目引きだけに使っている。`scopeKeys`・`scopeProjects`・`scopeTasks` に渡す clock は `plugin.host.getClock()`（呼ぶたびに `new Date()` から作る今日）で正しい。カレンダーは `_calendar.md`・`_その他.md` と取り込んだ予定をいつも残す。AC6 の実機の確かめ（フォルダ 会議/ に絞ったカレンダーで、ドラッグで `T15:00/15:30`・チェックで `[x]`、ほかのファイルは不変）が足されている。

#### 001 AC6 の確かめが「含む」の比較であることについて（任意）

AC6 の E2E は、書き換えたファイルに `@実施日時: <今日>T15:00/15:30` と `- [x] 範囲の試験の作業` が含まれることと、ほかの 2 ファイルが不変なことを見る。書き換えたファイル全体の期待の文（ほかの行が変わっていないこと）までは見ていない。書き込みの道を変えていないので合否には数えない。余裕があれば、ドラッグ後・チェック後のファイル全文を `toBe` で確かめるとよい。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

## コミュニケーション

### 質問-001（絞っているときのドラッグ・チェックの実機の確かめを足していない）
- 問題: AC6（絞っていても、ドラッグ・チェックで md が正しく書き換わる）の実機の E2E を足していない。
- してほしいこと: レビューで、足すか（task の E2E の場面 4）、書き込みの道を変えていないこと（絞った結果を書き込みに使わない）の確認で足りるかを決めてください。
- 背景: 書き込みは、変える前と同じく全体の索引（plugin.index.index）と locateTask・applyToFile で行う。ビューが絞った結果（this.items）を使うのは、右クリックで項目を引く所だけ。
- 仮定: 足りないので、レビューで足すと決まれば足す（今は AC6 を未チェックにした）。

**対応:** 足す（task の E2E の場面 4）。絞っているときに md が書き換わらない・別の行が書き換わる、は要配慮ユーザにとって大きな事故なので、実機で確かめる。（指揮 AI が代わりに回答 2026-11-17 19:45）
