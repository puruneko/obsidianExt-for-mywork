---
id: TASK-83
title: 完了で @DONE を足す設定（既定 OFF）を設定画面に出し、カレンダー・ダッシュボード・かんばんのチェックにも効かせる
status: Done
assignee: []
created_date: '2026-11-26 15:32'
updated_date: '2026-11-27 00:09'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - obsidian
  - 'review:approved'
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
- [x] #1 `mergeSettings(undefined).settings.parser.addDoneOnCheck` が false、`mergeSettings({ parser: { addDoneOnCheck: true } }).settings.parser.addDoneOnCheck` が true、`mergeSettings({ parser: { addDoneOnCheck: 'yes' } })` は false のまま `errors` に 1 件入る（単体。`tests/unit/settings.test.ts`）
- [x] #2 設定画面の「状態」の節に、スイッチ（`data-testid="mw-set-addDoneOnCheck"`）があり、既定は OFF（`mw-onoff-addDoneOnCheck` の文字が `OFF`）。切り替えると `plugin.settings.parser.addDoneOnCheck` が変わり、保存される（`tests/obs-e2e/settings.e2e.ts` に 1 場面足す。Obsidian 実機の E2E）
- [x] #3 カレンダー・ダッシュボード・かんばんの `setState` が、設定が OFF のとき `@DONE` を足さず、ON のとき足す（`tests/unit/views-mount.test.ts` か新しい単体で、`setState` に渡る第 5 引数を確かめる。または、`tests/obs-e2e/` の既存の確かめ（`views.e2e.ts` のチェックの場面）で `@DONE` の有無を確かめる。どちらか 1 つ）
- [x] #4 `npm run check`・`npm run test:unit` が終了コード 0（前の結果より失敗を増やさない）。`tests/obs-e2e/settings.e2e.ts` が通る（1 ファイルだけ動かす）。`doc-20`（`project/docs/specs/doc-20 - spec-001_obsidian-integration.md`）の 1.2（29 行目。設定の表）に `parser.addDoneOnCheck` を足した（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 08:49）
絶対守る 7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行を読む。
2. ファイルの編集は Edit・Write だけ。sed -i・>>・ヒアドキュメントで書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告を書いて止まる。
7. 長い出力を取り込まない（git status --short | head -20・git diff --stat・grep -c）。

計画:
1. 着手時の全件 test:unit の結果を実装メモに書く。
2. src/settings/settings.ts: 既定（parser は withDefaults のまま。addDoneOnCheck は自動で入る）を確かめる。単体テスト tests/unit/settings.test.ts に AC1 の 3 場面を足す。
3. src/obsidian/setting-tab.ts の stateSection の末尾に switchRow（id addDoneOnCheck・既定 OFF・説明に週報への影響）を足す。settings.e2e.ts に 1 場面（後で）。
4. KanbanView.ts・CalendarView.ts・DashboardView.ts の setState（3 か所）に第 5 引数 { addDone: this.plugin.settings.parser.addDoneOnCheck } を足す。grep で ほかの setState がないことを確かめる。
5. AC3 は単体で満たす: views-mount.test.ts か新しい単体で、setState に渡る opts を確かめる（既存の mock の形を見て決める）。
6. doc-20（project/docs/specs/doc-20 - spec-001_obsidian-integration.md）の 1.2 の設定の表に parser.addDoneOnCheck を足す（1.3 は TASK-85 の担当なので触らない）。
7. npm run check・npm run test:unit（ログのファイルに出す）。E2E は settings.e2e.ts・calendar-ops.e2e.ts・now.e2e.ts を 1 本ずつ（calendar-ops・now は spec に addDoneOnCheck を ON にして期待は変えない。お知らせ-002 の対応 A）。
8. コミットは自分の変えたファイルだけ名前で。件名 TASK-83: ...。署名は Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 着手前の全件（test:unit）: 35 ファイル・499 件すべて通過（前の結果）。
- 変えたもの: src/obsidian/setting-tab.ts（状態の節の末尾に switchRow addDoneOnCheck・既定 OFF）、KanbanView.ts・CalendarView.ts・DashboardView.ts（setState の第 5 引数 { addDone: parser.addDoneOnCheck }）、tests/unit/settings.test.ts（AC1）、tests/unit/views-add-done.test.ts（新規。AC3。setState の opts を確かめる）、tests/obs-e2e/settings.e2e.ts（AC2 の 1 場面・まとまりの一覧に 1 項目）、tests/obs-e2e/calendar-ops.e2e.ts・now.e2e.ts（before で addDoneOnCheck を ON、after で元に戻す。期待は変えず。お知らせ-002 の対応 A）、project/docs/specs/doc-20 - spec-001_obsidian-integration.md（1.2 の表に 1 行）。
- 単体の AC3 の判断: views.e2e.ts に DONE の場面がない（xcheck）ため、AC3 は「どちらか」の単体で満たした。views の基底（ItemView・Modal 等）は tests/unit/stubs/obsidian.ts に無いので、views-add-done.test.ts の vi.mock("obsidian") で、読み込みで継承される名前を何もしない class にそろえた（stub は変えていない）。
- 確かめ: npm run check 終了コード 0。npm run test:unit 36 ファイル・504 件すべて通過（前は 35・499。増えたのは AC1 の 1 件・views-add-done の 4 件）。npm run build 終了コード 0（main.js は作り直し、コミットしない）。
- E2E（1 本ずつ・ログは scratchpad）: settings.e2e.ts 15 passing（AC2 の場面を含む）・calendar-ops.e2e.ts 9 passing・now.e2e.ts 3 passing。
- 判断: calendar-ops・now の ON は、設定を保存せずメモリの値だけを before で ON・after で元に戻す（保存された設定を変えないため）。setState は呼ぶたびに plugin.settings を読むので効く。

- doc-20 の 1.2 の addDoneOnCheck の行（この task の変更）は、TASK-85 のコミット 3430faa に同じファイルとして混ざった（両者が同じファイルを編集したため）。内容は正しく、そのままにする。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
AC1〜4 を満たす。設定画面の「状態」の節に「完了にしたとき @DONE を足す」（既定 OFF。説明に週報・今日の完了への影響）を足し、カレンダー・ダッシュボード・かんばんの setState に設定を渡す。単体: settings.test.ts（AC1）・views-add-done.test.ts（AC3。setState の第 5 引数を 3 ビュー・ON/OFF で確かめる）。npm run check 0、test:unit 36 ファイル 504 件すべて通過。E2E（1 本ずつ）: settings.e2e.ts 15 passing（AC2 の場面）、calendar-ops.e2e.ts 9 passing、now.e2e.ts 3 passing（後の 2 本は spec の before で ON にし、期待は変えず）。doc-20 1.2 に 1 行。仕様から外れた点: AC3 は views.e2e.ts でなく単体。残っていること: 全件の obs E2E は指揮 AI が頼む。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-27 09:15・M32）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット 71efe13 の src・tests 全部。`grep -rn "setState(" src` で、エディタ以外の呼び出しは Kanban・Calendar・Dashboard の 3 か所だけ（すべて第 5 引数あり）。`npm run check` 0（0 ERRORS）。`npx vitest run` settings・editor-host・commands・nested-keys・views-add-done → 5 ファイル 48 件通過。`settings.e2e.ts` 16 passing。`calendar-ops.e2e.ts` 1 回目は先頭のドラッグの 1 件が落ち（`@実施日時` が変わらない。チェック・@DONE と無関係の実マウスのドラッグ）、同じ spec の 2 回目は 9 passing。`now.e2e.ts` 3 passing。`npm run build` 0。
- まとめ: AC1（settings.test.ts）・AC2（settings.e2e.ts の場面。既定 OFF・切り替え・保存）・AC3（views-add-done.test.ts。3 ビュー × ON/OFF で第 5 引数を確認。「どちらか」の単体）・AC4（check・単体・settings.e2e・doc-20 1.2 の行 41〜43 付近）を満たす。M31 の条件（TASK-82 レビュー-001）: calendar-ops・now の before で `p.settings.parser.addDoneOnCheck` をメモリ上だけ ON にし、期待は変えていない。after で元の値に戻す（mocha の after は失敗時も動くので戻る。設定を保存する経路は通らず data.json は変わらない）。settings.e2e は別の実行で既定 OFF を確かめて通る。`vi.mock('obsidian')` は `importOriginal` に不足の基底 class だけを足す形で、ファイル内だけに効き、共有の stub は変えていない。
- 注（合否に数えない）: 実装メモにある doc-20 1.2 の行が 3430faa に混ざった件は記録どおり（合否に数えない）。calendar-ops の先頭のドラッグは 1 回だけ落ちた（単独の再実行で通る）ので、既知のぶれとして報告にだけ残す。

## コミュニケーション

- 仮定: 保存された設定に `addDoneOnCheck` がない利用者は、既定の OFF で読む（会話の指示 2026-11-27 の「既定は OFF」どおり。これまでの「必ず足す」から変わる。OFF のあいだに完了したタスクは週報と「今日の完了」に出ない。設定の説明に書いた）。
- お知らせ-001: AC3 は、views.e2e.ts に @DONE を確かめる場面がないため、単体（tests/unit/views-add-done.test.ts）で満たした（TASK-83 の AC3 の「どちらか」）。
- お知らせ-002: 全件の obs E2E で落ちていた calendar-ops・now は、spec の before で設定をメモリ上 ON にして通した（期待は変えていない。M31 の対応 A のとおり）。全件の実行は指揮 AI が頼む（この task では全件を動かしていない）。
