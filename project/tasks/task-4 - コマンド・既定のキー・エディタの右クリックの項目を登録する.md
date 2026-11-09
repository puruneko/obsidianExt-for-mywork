---
id: TASK-4
title: コマンド・既定のキー・エディタの右クリックの項目を登録する
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - commands
milestone: m-1
dependencies:
  - TASK-3
references:
  - doc-20
  - doc-21
priority: high
type: task
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: キーを覚えなくても、同じ操作が右クリックとコマンドの一覧に必ずある（元の spec の 7 章のキーの割り当て・P2）。

**今の状態**: TASK-3 で、エディタの部品が動く。

**変える場所**:
- `src/obsidian/commands.ts`（新規）：`addCommand`（`editorCheckCallback` で、エディタの中だけのものは `(editor as any).cm` を markdownEditor の関数に渡す）と、`this.registerEvent(this.app.workspace.on('editor-menu', …))` の項目。キーの割り当ては doc-20 の 1.3 の表。
- `tests/obs-e2e/commands.e2e.ts`（新規）。

**範囲の外**: 各コマンドの中身（それぞれの task）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 コマンドの一覧に、doc-20 の 1.3 の表のコマンドが、表の名前（「mywork: プロパティパネルを開く」など）ですべて出る（この task で中身のないもの（案件ジャンプ・会議を始める など）は「準備中です」を出すだけ）（Obsidian 実機 `tests/obs-e2e/commands.e2e.ts`）
- [ ] #2 タスクの行で Alt+P を押すとプロパティパネル（`mw-panel`）が出て、Alt+S で状態が 1 つ進み、Alt+T でリストとタスクが切り替わる（Obsidian 実機）
- [ ] #3 タスクの行の右クリックのメニューに「プロパティ」「種類 ▸」「状態 ▸」、依頼の行に「依頼した」「催促した」「返事あり」「受け取った」、わからない の行に「解決にする」が出て、「解決にする」で `わかった：` になる（Obsidian 実機）
- [ ] #4 既定のキーが Obsidian のほかのコマンドの既定のキーとぶつかっていない（Obsidian の `app.hotkeyManager` の既定のキーの一覧と比べる。ぶつかったものは実装メモに書き、`## コミュニケーション` でオーナーに知らせる）（Obsidian 実機）
<!-- AC:END -->
