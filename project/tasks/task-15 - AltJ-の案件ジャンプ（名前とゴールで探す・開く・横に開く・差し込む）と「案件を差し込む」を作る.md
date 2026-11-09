---
id: TASK-15
title: Alt+J の案件ジャンプ（名前とゴールで探す・開く・横に開く・差し込む）と「案件を差し込む」を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - jump
milestone: m-4
dependencies:
  - TASK-14
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-12-light.png
priority: high
type: task
ordinal: 15000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 会議中に別の案件の話が出たら、Alt+J で 2〜3 文字打って Enter で移れる。行き来せずに済ませたいときは差し込む（元の spec の B2）。

**今の状態**: TASK-14 まで。

**変える場所**:
- `src/features/jump.ts`（新規。`searchProjects`：名前に含む → ゴールに含む の順に、ボードの並び）・`src/obsidian/modals/jump.ts`（新規。`SuggestModal`。キーは `scope.register`）・`src/obsidian/commands.ts`（Alt+J と「案件を差し込む」）。
- テスト（新規）：`tests/unit/jump.test.ts`・`tests/obs-e2e/jump.e2e.ts`。

**範囲の外**: 差し込みの表示と編集（markdownEditor）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `searchProjects(rows, '新基')` と `searchProjects(rows, '受注')`（ゴールの文字）がどちらも 新基幹システム導入 を返す。並びはボードの並び（単体 `tests/unit/jump.test.ts`）
- [ ] #2 Obsidian で Alt+J →「勤怠」→ Enter で 勤怠システムの更新 の見出しへ移る。Ctrl+Enter で横に開く（Obsidian 実機 `tests/obs-e2e/jump.e2e.ts`）
- [ ] #3 Alt+Enter で見出しの一覧（新基幹システム導入・タスク・メモ）が出て、「タスク」を選ぶと、今のファイルのカーソルの行に ```` ```include ```` と `[[社内システム#新基幹システム導入#タスク]]` の囲みが入り、差し込みの枠で出る（Obsidian 実機）
- [ ] #4 一覧の各行に、気にすることのチップと次の区切りが出る（Obsidian 実機）
<!-- AC:END -->
