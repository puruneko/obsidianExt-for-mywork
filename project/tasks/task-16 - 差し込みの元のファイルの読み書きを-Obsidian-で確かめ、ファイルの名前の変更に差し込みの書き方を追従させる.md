---
id: TASK-16
title: 差し込みの元のファイルの読み書きを Obsidian で確かめ、ファイルの名前の変更に差し込みの書き方を追従させる
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - include
milestone: m-4
dependencies:
  - TASK-15
references:
  - doc-20
  - doc-21
priority: high
type: task
ordinal: 16000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 差し込みの編集は元のファイルに書く。元のファイルが変わったら読み直す。名前が変わったら、差し込みの書き方を拡張が直す（元の spec の B2 の差し込みの 3・6）。

**今の状態**: TASK-15 まで。`ObsidianEditorHost` の `readFile`・`writeFile`・`onFileChanged` は TASK-3 で作った。

**変える場所**:
- `src/features/include-rename.ts`（新規）・`src/main.ts`（Vault の `rename` で `planIncludeRename` → `applyToFile`）。
- テスト（新規）：`tests/unit/include-rename.test.ts`・`tests/obs-e2e/include.e2e.ts`。

**範囲の外**: 見出しの名前の変更に追従すること（作らない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `planIncludeRename(index, '案件/社内システム.md', '案件/基幹システム.md')`（純粋。`src/features/include-rename.ts`）が、Vault のすべての include の囲みの中の `[[社内システム…]]` を `[[基幹システム…]]` にする変更を、ファイルごとに返す。include の外のリンクは変えない（Obsidian が自分で直すため）（単体 `tests/unit/include-rename.test.ts`）
- [ ] #2 Obsidian で、会議メモに差し込んだ枠の中のタスクの題を変えると、0.5 秒後に元の棚のファイルが変わる（Obsidian 実機 `tests/obs-e2e/include.e2e.ts`）
- [ ] #3 元の棚を別のタブで開いて書き換えると、会議メモの枠の中が読み直される（Obsidian 実機）
- [ ] #4 元の棚の名前を変えると、会議メモの include の囲みの中が新しい名前になり、枠が出続ける（Obsidian 実機）
<!-- AC:END -->
