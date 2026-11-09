---
id: TASK-5
title: ダッシュボードのビューを開き、案件ボードのデータを索引から作り、並べ替え・区切り・ゴール・コピーの操作を md につなぐ
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - dashboard
milestone: m-1
dependencies:
  - TASK-4
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-1-light.png
  - project/docs/specs/mocks/mock-2-light.png
priority: high
type: task
ordinal: 5000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 案件ボード（元の spec の S1）は、ダッシュボードのライブラリ（md を知らない）が描き、データと操作はここでつなぐ。

**今の状態**: TASK-4 まで。dashboard（`svelte-dashboard-lib`）の M2 までが合格し、`dist/` がある前提。

**変える場所**:
- `src/bridge/dashboard.ts`（新規。この task では `toBoardVM` と、`conditionsFromVM` 以外）：doc-21 の 3.4。TaskVM の `hint` は `boardHint`、`hintTone` は期限が過ぎていれば due・依頼なら req、`contentMd` はメモの行（`noteLines`）とわからない の行の文字（字下げを除く）、`context` は `contextRows` の project より下の行。
- `src/obsidian/views/DashboardView.ts`（新規）：`ItemView`（view type `mywork-dashboard`）に `DashboardView` を `mount`。索引が変わったら（`IndexService.onChange`）VM を作り直して渡す。`renderMarkdown` は Obsidian の `MarkdownRenderer.render`。`memory` は `settings/memory.ts`。出来事：`onJump`（ファイルを開き、行へ移る）・`onReorder`（`renumberPriorities` → `applyToFile`）・`onSortModeChange`（設定に残す）・`onAddMilestone`（小さな画面 → 区切りの 2 行を足す変更を作って当てる）・`onWriteGoal`・`onCopy`（`navigator.clipboard.writeText`）・`onResolveUnknown`（`resolveUnknown`）・`onToggleTask`（`setState` done ⇄ todo）・`onShowClosed`（閉じた案件の一覧の小さな画面）。
- `src/obsidian/modals/milestone.ts`（新規）。
- テスト（新規）：`tests/unit/bridge-dashboard.test.ts`・`tests/obs-e2e/dashboard.e2e.ts`。

**範囲の外**: いま・マイビュー・週次のタブ（TASK-13・TASK-17・TASK-18。この task では空の VM を渡す）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `toBoardVM`（fixture の 4 つの索引・今日 11/10）が、新基幹システム導入の chips・nextMilestone・tasks（3 件・context [設計フェーズ]）・moreCount（2）・status を markdownParser の `boardRow`・`projectStatus` と同じ値で返し、閉じた案件（古い案件）を projects に入れず closedCount 1 にする（単体 `tests/unit/bridge-dashboard.test.ts`）
- [ ] #2 unowned が `_その他.md`・`会議/2026-11-12 仕様すり合わせ.md`・`案件/社内システム.md`（棚のメモ）・`無題.md` の 4 ファイルで、emptyTasks の count が 1（単体）
- [ ] #3 Obsidian で「ダッシュボードを開く」で案件タブが出て、案件名を押すとその案件の見出し 1 の行にカーソルが移る（Obsidian 実機 `tests/obs-e2e/dashboard.e2e.ts`）
- [ ] #4 勤怠システムの更新の取っ手を新基幹システム導入の上へドラッグすると、md の勤怠システムの更新に `@優先度: 1`、新基幹システム導入に `@優先度: 2` が書かれる（Obsidian 実機）
- [ ] #5 「＋区切りを置く」で名前と日付を聞く小さな画面が出て、「設計」「11/30」で、その案件の `## タスク` の最後に `- 設計` と `  - @期限: 2026-11-30` が入る。「ゴール ・ 書く」で、案件の見出しにカーソルが移り、プロパティパネルが開く。「コピー」でクリップボードに状況の文字が入る（Obsidian 実機）
<!-- AC:END -->
