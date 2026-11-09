---
id: TASK-2
title: 設定と覚えておく値、Vault の索引を保つ仕組み、md の書き換えを 1 か所で当てる関数を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - core
milestone: m-0
dependencies:
  - TASK-1
references:
  - doc-20
  - doc-21
priority: high
type: task
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: すべての機能は、Vault 全体の索引（案件・タスク）と、md を書き換える 1 つの入口を使う。書き換えは、開いているファイルならエディタに当てて Ctrl+Z で戻せるようにする（doc-20 の 1.5）。

**今の状態**: TASK-1 で、読み込まれるだけのプラグインがある。

**変える場所**:
- `src/settings/settings.ts`・`src/settings/memory.ts`（新規）：doc-21 の 3.2。`DEFAULT_SETTINGS` の値は doc-20 の 1.2 の表（`parser` は markdownParser の `DEFAULT_SETTINGS` に、表の置き場所・時間の値を入れたもの）。
- `src/obsidian/index-service.ts`（新規）：doc-21 の 3.3。
- `src/obsidian/apply.ts`（新規）：doc-21 の 3.5 の `applyToFile`。開いているエディタは `app.workspace.getLeavesOfType('markdown')` の `view.file.path` で探し、`(view.editor as any).cm`（CodeMirror の `EditorView`）に `dispatch`。
- `src/main.ts`：`loadData` → `mergeSettings` → `IndexService.loadAll` を onload でする。`plugin.index`・`plugin.settings`・`plugin.saveAll()` を持つ。
- テスト（新規）：`tests/unit/settings.test.ts`・`tests/obs-e2e/index.e2e.ts`・`tests/obs-e2e/apply.e2e.ts`。

**範囲の外**: 設定画面（TASK-19）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `mergeSettings(undefined)` が `DEFAULT_SETTINGS` と同じ値、`mergeSettings({ parser: { projectFolder: 3 } })` が既定の `案件/` と errors 1 件、`mergeSettings({ foo: 1 })` が既定と errors 0 件を返す（単体 `tests/unit/settings.test.ts`）
- [ ] #2 Obsidian でプラグインを読むと、テスト用の Vault の 4 つの md が索引に入り、`plugin.index.index.projects().length` が 3 になる。テストの中で `案件/新しい棚.md` を作ると 200ms 以内に案件が 4 つになり、消すと 3 に戻る（Obsidian 実機 `tests/obs-e2e/index.e2e.ts`）
- [ ] #3 `applyToFile` で、開いていないファイル（`_その他.md`）に `setState` の変更を当てると、ファイルの `[ ]` が `[x]` になる。開いているファイル（`案件/社内システム.md`）に当てると、エディタの文字が変わり、Ctrl+Z 1 回で戻る（Obsidian 実機 `tests/obs-e2e/apply.e2e.ts`）
- [ ] #4 設定を変えて保存し、プラグインを読み直すと、変えた値が残っている（Obsidian 実機）
<!-- AC:END -->
