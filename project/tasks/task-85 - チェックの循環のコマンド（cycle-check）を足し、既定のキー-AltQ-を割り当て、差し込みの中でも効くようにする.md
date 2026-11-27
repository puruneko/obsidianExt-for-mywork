---
id: TASK-85
title: チェックの循環のコマンド（cycle-check）を足し、既定のキー Alt+Q を割り当て、差し込みの中でも効くようにする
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
dependencies:
  - TASK-84
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - >-
    ~/workspace/for-mywork/markdownEditor-for-mywork/project/tasks/task-60 -
    チェックの循環のコマンド-cycleCheckCommand-を作り、既定のキー-AltQ-を割り当てる.md
  - src/bridge/commands.ts
  - src/obsidian/editor-commands.ts
  - src/obsidian/nested-keys.ts
  - tests/unit/commands.test.ts
  - tests/unit/nested-keys.test.ts
priority: high
ordinal: 85000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-26）「このショートカット（WIP → DONE → TODO → WIP の切り替え）を既定値 alt+q に割り当てて」。markdownEditor の `cycleCheckCommand`（TASK-60）を、Obsidian のコマンド `cycle-check`（名前「チェックを次の状態へ（作業中 → 完了 → まだ）」）にし、既定のキー Alt+Q を付ける。差し込みの中のエディタにも、既存の仕組み（`nestedBindings` が `COMMAND_DEFS`・`EDITOR_COMMANDS` から作る）で入る。

**着手の前に確かめること**: markdownEditor の TASK-60 が Done で、`dist/index.d.ts` に `cycleCheckCommand` がある。TASK-83・84 が Done（M32 の中の順）。`src/bridge/commands.ts` 36〜60 行目（`COMMAND_DEFS`。`state-next`（Alt+S）・`state-prev`（Alt+Shift+S））と、`src/obsidian/editor-commands.ts` 全体（27 行）を読む。

**変えること**:
1. `src/bridge/commands.ts` の `COMMAND_DEFS` の `state-prev` の次の行に `{ id: 'cycle-check', name: 'チェックを次の状態へ（作業中 → 完了 → まだ）', hotkey: alt('q'), scope: 'editor' }` を足す。
2. `src/obsidian/editor-commands.ts`: `import` に `cycleCheckCommand` を足し、`EDITOR_COMMANDS` に `'cycle-check': cycleCheckCommand()` を足す（`state-prev` の次）。
3. テスト: `tests/unit/commands.test.ts` 15〜27 行目の「表のキー（…）が付いている」に `cycle-check` が `Alt+q` を足す。`tests/unit/nested-keys.test.ts` の期待の一覧（11 個・CodeMirror の書き方 `Alt-q`）に `cycle-check` を足す（`state-prev` の次）。「既定のキーが、mywork のコマンドの間でぶつかっていない」（10〜14 行目）が通る。

**場合分け**: タスクのない行で押したときは、何も起きない（`cycleCheckCommand` が false を返す）。Obsidian の既定のキーと Alt+Q がぶつかるかは、実機でしか分からない（確認手順の項目で確かめる。M34）。ぶつかったときの直し方は、このタスクでは決めない。

**範囲の外**: 実機の E2E（TASK-86）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `COMMAND_DEFS` に `cycle-check`（scope `editor`・キー Alt+q）が 1 つあり、`hotkeyId` で、ほかのコマンドと重ならない（単体。`tests/unit/commands.test.ts`）
- [x] #2 `EDITOR_COMMANDS['cycle-check']` があり、関数（単体）
- [x] #3 `nestedBindings()` に `cycle-check`（キー `Alt-q`）があり、`COMMAND_DEFS` の順（`state-prev` の次）。`nestedKeymap()` が作れる（単体。`tests/unit/nested-keys.test.ts`）
- [x] #4 登録されたコマンド（`registerCommands`）の `editorCheckCallback` が、`commandTarget(cm)` に対して `cycle-check` を動かす（`tests/unit/commands.test.ts` の既存の形で 1 場面。または `tests/obs-e2e/commands.e2e.ts` に、`app.commands.commands['mywork:cycle-check']` があり、`hotkeys` が Alt+Q であることを 1 場面）
- [x] #5 `npm run check`・`npm run test:unit` が終了コード 0（前の結果より失敗を増やさない）。`doc-20`（`project/docs/specs/doc-20 - spec-001_obsidian-integration.md`）の 1.3（57 行目。コマンドの表）に `cycle-check`・Alt+Q を足した（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 25 分（開始 08:48）

1. src/bridge/commands.ts: COMMAND_DEFS に cycle-check を追加（state-prev の次、scope: 'editor', hotkey: Alt+q）
2. src/obsidian/editor-commands.ts: cycleCheckCommand を import し、EDITOR_COMMANDS に 'cycle-check': cycleCheckCommand() を追加（state-prev の次）
3. tests/unit/commands.test.ts: 表のキーのテストに cycle-check の Alt+q を追加
4. tests/unit/nested-keys.test.ts: 期待の一覧（11個）に cycle-check を追加（state-prev の次、CodeMirror の書き方 Alt-q）
5. 単体テストを動かして確認（npm run test:unit）
6. npm run check で型チェック確認
7. doc-20 の 1.3（コマンドの表）に cycle-check・Alt+Q を追加
8. task を Implemented に更新
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手時: 500 tests passed（記録の数。この時点の内訳は未確認）。完了時の 504 は TASK-83 の分（499 → 504 の 5 件）を含む。TASK-85 のコミット 3430faa で増えた it() は 0 件（tests/unit/commands.test.ts に 1 行、tests/unit/nested-keys.test.ts に 2 箇所の期待を足しただけ）。「4 件追加」は誤り。
- 指揮 AI の依頼で後から足したもの（AC2・AC4 の確かめ）: tests/unit/commands.test.ts に、EDITOR_COMMANDS["cycle-check"] が関数である 1 件（AC2）と、registerCommands の editorCheckCallback が、押したとき commandTarget(cm) に対して cycleCheckCommand を動かし、checking では動かさない 1 件（AC4。既定のキー Alt+q も確かめる）。cycleCheckCommand と commandTarget は差し替えて、対象だけを確かめる。
- 確かめ: npm run test:unit 36 ファイル・508 件すべて通過（前は 506）。
- doc-20 の 1.2 の addDoneOnCheck の行は、TASK-83 の作業で足したもの。3430faa（この task のコミット）に同じファイルとして混ざった。内容は正しく、そのままにする（task-83 の実装メモにも同じ 1 行を書いた）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
cycle-check コマンドを COMMAND_DEFS と EDITOR_COMMANDS に追加し、既定キー Alt+Q を割り当て。差し込みの中のエディタ（nestedBindings）にも自動で入る。単体テスト 504 件通過、型チェック 0 エラー。doc-20 の 1.3 コマンド表に追加。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-27 09:15・M32）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット 3430faa（src・テスト）・3bf45d3（commands.test.ts）。`npm run check` 0。`npx vitest run` の commands・nested-keys ほか 5 ファイル 48 件通過。AC を 1 つずつ確認。
- AC1: `COMMAND_DEFS` に `cycle-check`（scope `editor`・`alt('q')`）が 1 件。commands.test.ts の `byId['cycle-check']` は `Alt+q`、重なりの確認の既存の場面が通る。
- AC2: commands.test.ts の「EDITOR_COMMANDS["cycle-check"] があり、関数」。実在する（editor-commands.ts）。
- AC3: nested-keys.test.ts の一覧（`state-prev` の次）と `Alt-q`。`nestedKeymap()` は既存の場面で作れている。
- AC4: commands.test.ts の `registerCommands` の場面が、`hotkeys` が Alt+q・checking では動かさない・押すと `commandTarget` の返す対象（外のエディタでない）に `cycleCheckCommand` を動かす、までを確かめる（自己申告だったが、3bf45d3 で本物のテストになっている）。
- AC5: check・単体は通る。doc-20 の 1.3（72 行目）に「チェックを次の状態へ…｜Alt+Q」の行がある（表は名前で書く形で、id は書かない既存の形に合う）。
- まとめ: 満たす。同じ `vi.mock('obsidian')` の書き方が commands.test.ts にもあるが、views-add-done.test.ts と同じ形でファイル内に閉じる。
- 注（合否に数えない）: 1.2 の addDoneOnCheck の行は 3430faa に混ざった（記録済み）。Final Summary の「504 件」は、実装メモの 508 件と合わない（任意）。この task には `## コミュニケーション` の節が元からなく、`## レビュー` は末尾に置いた。Alt+Q が Obsidian の既定のキーとぶつかるかは実機でしか分からず、M34 で確認する。
