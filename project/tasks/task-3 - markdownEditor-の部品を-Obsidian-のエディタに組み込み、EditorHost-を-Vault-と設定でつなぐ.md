---
id: TASK-3
title: markdownEditor の部品を Obsidian のエディタに組み込み、EditorHost を Vault と設定でつなぐ
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - editor
milestone: m-0
dependencies:
  - TASK-2
references:
  - doc-20
  - doc-21
  - >-
    ~/workspace/for-mywork/markdownEditor-for-mywork/project/docs/development/doc-21
    - development-001_architecture.md
priority: high
type: task
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 書く画面の部品は、Obsidian に依存しない markdownEditor にある。Obsidian の中で同じ部品が動くように、エディタに登録し、ファイル・設定・時計を渡す（元の spec の 4 章・9 章）。

**今の状態**: TASK-2 まで。markdownEditor（`mywork-md-editor`）の M5 までが合格し、`dist/` がある前提（全体の計画）。

**変える場所**:
- `src/obsidian/editor-host.ts`（新規）：doc-21 の 3.5 の `ObsidianEditorHost`。
- `src/main.ts`：`this.registerEditorExtension(myworkEditor(host))`。Obsidian の既定のチェックボックスとぶつかるときは、`src/styles.css` で `.mw-editor .task-list-item-checkbox { display: none }` のように、Obsidian の箱を隠す（markdownEditor の箱だけを見せる）。ライブプレビューの行の要素の class を、実機で確かめてから書く（確かめた class の名前を実装メモに書く）。
- `tests/obs-e2e/editor.e2e.ts`（新規）。

**呼ぶ相手の確認事項**: Obsidian の `editorInfoField`（`obsidian` のパッケージが export する StateField）で、エディタの state からファイルを取れる（`state.field(editorInfoField, false)?.file`）。推測：1.5 以降の Obsidian で使える。実機で確かめ、使えなければ `## コミュニケーション` に書く。

**範囲の外**: キー・右クリック（TASK-4）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 テスト用の Vault の `案件/社内システム.md` をライブプレビューで開くと、`[>] 画面一覧の作成` の行に `data-testid="mw-state"`・`data-state="doing"` の箱と、`##依頼` のラベル（`mw-kind`）、帳票レイアウト確認の行末に「期限 11/6 ・ …」のチップ（`mw-chip`。日付は PC の今日で変わるので、「期限 11/6」で始まることだけを確かめる）が出る（Obsidian 実機 `tests/obs-e2e/editor.e2e.ts`）
- [ ] #2 Obsidian の既定のチェックボックス（`input.task-list-item-checkbox`）が、タスクの行に重なって出ていない（状態の箱だけが見える。Obsidian 実機）
- [ ] #3 2 つのファイルを横に並べて開いたとき、それぞれのエディタの `host.getPath(state)` が、それぞれのファイルのパスを返す（Obsidian 実機。`window.__mywork.paths()` をテスト用に出す）
- [ ] #4 Obsidian をダークのテーマにすると、状態の箱の枠の色が designTokens のダークの `--mw-line-ui`（`#6B7380`）になる（Obsidian 実機）
<!-- AC:END -->
