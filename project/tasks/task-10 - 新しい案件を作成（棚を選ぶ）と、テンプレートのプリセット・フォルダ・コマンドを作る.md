---
id: TASK-10
title: 新しい案件を作成（棚を選ぶ）と、テンプレートのプリセット・フォルダ・コマンドを作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - template
milestone: m-3
dependencies:
  - TASK-9
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-8-light.png
priority: high
type: task
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 案件を起こすときに書くことを 2 つに絞り、選んだ棚の末尾に見出し 1 で入れる（元の spec の A3・5.1.1）。プリセットとコマンドは 1 対 1（A3 の 10）。

**今の状態**: M3 まで。markdownEditor の `insertTemplateText` がある。

**変える場所**:
- `src/features/templates.ts`（新規）・`src/obsidian/modals/new-project.ts`（新規。名前と棚の候補（最近使った棚 5 つ＝設定の `recentShelves`・今の棚・「新しい棚…」））・`src/obsidian/commands.ts`（コマンドと右クリックのテンプレート）。テンプレートのフォルダは、プラグインを読んだときと、そのフォルダのファイルが変わったときに読み直す（コマンドを足し直す）。
- テスト（新規）：`tests/unit/templates.test.ts`・`tests/obs-e2e/new-project.e2e.ts`。

**範囲の外**: 空欄の案内と Tab の移動（markdownEditor の TASK-16）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `projectTemplate(name, settingsText?)`（純粋。`src/features/templates.ts`）が、設定のファイルがないとき、元の spec の A3 の形の `{{案件名}}` を名前にした文字を返す。5 つのプリセット（案件・区切り・依頼・リマインド・会議の見出し）の文字が doc-20 の 1.8 と元の spec の A3 の 9 のとおり（単体 `tests/unit/templates.test.ts`）
- [ ] #2 Obsidian で「新しい案件を作成」→「展示会の準備」→ 棚「案件/社内システム.md」で、その棚の末尾に案件が入り、棚が開いて、カーソルが `- @ゴール: ` の値の位置に来る（Obsidian 実機 `tests/obs-e2e/new-project.e2e.ts`）
- [ ] #3 棚の候補に「新しい棚…」があり、選んで「イベント」と打つと `案件/イベント.md` ができて、そこに入る。同じ名前の案件があると「同じ名前の案件があります」が出て作らない（Obsidian 実機）
- [ ] #4 設定のテンプレートのフォルダに `日報.md` を置くと、コマンド「テンプレート：日報を入れる」が増え、空白の行の右クリックの「テンプレートを入れる ▸」にも出る（Obsidian 実機）
<!-- AC:END -->
