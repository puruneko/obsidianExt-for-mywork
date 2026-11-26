---
id: TASK-83
title: 完了で @DONE を足す設定（既定 OFF）を設定画面に出し、カレンダー・ダッシュボード・かんばんのチェックにも効かせる
status: To Do
assignee: []
created_date: '2026-11-26 15:32'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - obsidian
milestone: m-25
dependencies: []
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - >-
    ~/workspace/for-mywork/markdownParser-for-mywork/project/tasks/task-32 -
    タスクの完了で-DONE-を足すかを、設定（既定-OFF）で決められるようにする.md
  - src/settings/settings.ts
  - src/obsidian/setting-tab.ts
  - src/obsidian/views/KanbanView.ts
  - src/obsidian/views/CalendarView.ts
  - src/obsidian/views/DashboardView.ts
  - tests/unit/settings.test.ts
priority: high
ordinal: 83000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-26）「エディタでタスクにチェック入れたら done を追加する機能を設定で ON/OFF できるようにして。既定値は OFF」。markdownParser の `ParserSettings.addDoneOnCheck`（既定 false。TASK-32）と、markdownEditor の通し（TASK-58。エディタの Alt+S・箱・右クリックのメニューは `host.getSettings().parser` ＝ `plugin.settings.parser` を読む）はできている。この task は、設定の画面のスイッチと、エディタ以外（カレンダー・ダッシュボード・かんばんのチェック・ドラッグ）の `setState` の呼び出しへの通しを作る（質問-206 A・質問-207 A。オーナーの答えは会話の指示で推奨案に決定: 全部の経路に効かせる。OFF でも完了から戻すと `@DONE` は消す）。

**着手の前に確かめること**: markdownParser-for-mywork の TASK-32・33 が Done で、`~/workspace/for-mywork/markdownParser-for-mywork/dist/settings.d.ts` の `ParserSettings` に `addDoneOnCheck` があり、`dist/patch/state.d.ts` の `setState` の第 5 引数に `opts` がある。markdownEditor-for-mywork の TASK-58〜60 が Done で、`dist/index.d.ts` に `cycleCheckCommand` がある（M27 のあとのビルド。なければ止まって指揮 AI に知らせる）。**重要な影響**: 週報（markdownParser `src/views/weekly.ts` 59〜74 行目）は `@DONE` の日付があるタスクだけを数える。OFF のあいだに完了したタスクは、週報・「今日の完了」に出ない（質問-209。オーナーの答えは会話の指示で推奨案 A: 今のまま・設定の説明に注意を書く）。

**今の状態（2026-11-27 に確かめた）**:
- `src/settings/settings.ts`: `settings.parser = withDefaults()`（`mergeSettings` 167 行目）。`parser` は `mergeInto` で保存値を重ねる（型が boolean の項目はそのまま受ける）ので、`addDoneOnCheck` は、markdownParser の `dist/` が新しければ自動で入る。
- `src/obsidian/setting-tab.ts` 297〜353 行目 `stateSection`（見出し「状態」・状態の回る順）。スイッチの行は `switchRow(el, { id, name, desc?, value, apply })`（118〜136 行目。`data-testid` は `mw-set-<id>`・ON/OFF の文字は `mw-onoff-<id>`）。
- `setState` の呼び出し（エディタ以外）: `src/obsidian/views/KanbanView.ts` 114 行目・`CalendarView.ts` 251 行目・`DashboardView.ts` 305 行目（どれも `setState(found.doc, found.item.id, <状態>, this.plugin.host.getClock())`）。

**変えること**:
1. `stateSection` の末尾に `this.switchRow(el, { id: 'addDoneOnCheck', name: '完了にしたとき @DONE を足す', desc: '完了（チェック）にしたタスクに「@DONE: 今日の日付」を書きます。OFF のあいだに完了したタスクは、週報と「今日の完了」に出ません。完了から戻したときは、OFF でも @DONE を消します。', value: this.s.parser.addDoneOnCheck, apply: (on) => (this.s.parser.addDoneOnCheck = on) })` を足す。
2. 上の 3 つの `setState(...)` に、第 5 引数 `{ addDone: this.plugin.settings.parser.addDoneOnCheck }` を足す（`grep -rn "setState(" src` で、ほかに呼び出しがないことも確かめる。あれば同じに直す）。
3. 設定の保存・読み直し: `tests/unit/settings.test.ts` に、既定 false・保存した true が読まれる・型が違う値（`'yes'`）は既定のまま errors に入る、の場面を足す。

**場合分け**: 既存の保存済み設定（`addDoneOnCheck` がない）は、既定の false になる（これまでの「必ず足す」から変わる。オーナーの指示どおり）。

**範囲の外**: 実機の E2E（TASK-86）。時刻の刻みの設定（TASK-84）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `mergeSettings(undefined).settings.parser.addDoneOnCheck` が false、`mergeSettings({ parser: { addDoneOnCheck: true } }).settings.parser.addDoneOnCheck` が true、`mergeSettings({ parser: { addDoneOnCheck: 'yes' } })` は false のまま `errors` に 1 件入る（単体。`tests/unit/settings.test.ts`）
- [ ] #2 設定画面の「状態」の節に、スイッチ（`data-testid="mw-set-addDoneOnCheck"`）があり、既定は OFF（`mw-onoff-addDoneOnCheck` の文字が `OFF`）。切り替えると `plugin.settings.parser.addDoneOnCheck` が変わり、保存される（`tests/obs-e2e/settings.e2e.ts` に 1 場面足す。Obsidian 実機の E2E）
- [ ] #3 カレンダー・ダッシュボード・かんばんの `setState` が、設定が OFF のとき `@DONE` を足さず、ON のとき足す（`tests/unit/views-mount.test.ts` か新しい単体で、`setState` に渡る第 5 引数を確かめる。または、`tests/obs-e2e/` の既存の確かめ（`views.e2e.ts` のチェックの場面）で `@DONE` の有無を確かめる。どちらか 1 つ）
- [ ] #4 `npm run check`・`npm run test:unit` が終了コード 0（前の結果より失敗を増やさない）。`tests/obs-e2e/settings.e2e.ts` が通る（1 ファイルだけ動かす）。`doc-20`（`project/docs/specs/doc-20 - spec-001_obsidian-integration.md`）の 1.2（29 行目。設定の表）に `parser.addDoneOnCheck` を足した（レビュー）
<!-- AC:END -->
