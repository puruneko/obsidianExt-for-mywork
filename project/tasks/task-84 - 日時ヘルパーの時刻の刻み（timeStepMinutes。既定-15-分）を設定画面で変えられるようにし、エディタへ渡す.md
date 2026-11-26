---
id: TASK-84
title: 日時ヘルパーの時刻の刻み（timeStepMinutes。既定 15 分）を設定画面で変えられるようにし、エディタへ渡す
status: To Do
assignee: []
created_date: '2026-11-26 15:32'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - obsidian
milestone: m-25
dependencies:
  - TASK-83
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - >-
    ~/workspace/for-mywork/markdownEditor-for-mywork/project/tasks/task-61 -
    日時ヘルパーの時刻の刻み（timeStepMinutes。既定-15-分）をエディタの設定に足す.md
  - src/settings/settings.ts
  - src/obsidian/setting-tab.ts
  - src/obsidian/editor-host.ts
  - tests/unit/settings.test.ts
  - tests/unit/editor-host.test.ts
priority: medium
ordinal: 84000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-26）の日時ヘルパー「最小入力単位は 15 分（設定で変更可能にする）」。markdownEditor の `EditorSettings.timeStepMinutes`（既定 15。選べる値は `TIME_STEP_CHOICES` ＝ 5・10・15・30・60。TASK-61）を、Obsidian の設定として保存し、設定画面の選択（5・10・15・30・60 分）で変えられるようにして、`ObsidianEditorHost.getSettings()` から渡す（質問-208 A。オーナーの答えは会話の指示で推奨案に決定）。

**着手の前に確かめること**: markdownEditor の TASK-61 が Done で、`dist/host.d.ts`（または `dist/index.d.ts` の先）に `timeStepMinutes`・`TIME_STEP_CHOICES`・`normalizeTimeStep` がある（`grep -rn timeStepMinutes ~/workspace/for-mywork/markdownEditor-for-mywork/dist/ -l`）。なければ止まって、指揮 AI に知らせる。

**今の状態（2026-11-27 に確かめた）**:
- `src/settings/settings.ts` 42〜62 行目 `MyworkSettings`（`quickDays`・`askGoalOnStart` が上の階層にある）・66〜86 行目 `DEFAULT_SETTINGS`（`quickDays: DEFAULT_EDITOR_SETTINGS.quickDays` の形）。値の検証は `mergeInto`（118〜154 行目）。決まった値だけ受ける表 `ENUMS`（90〜95 行目）は**文字の列挙だけ**（`includes(sv as string)`）。
- `src/obsidian/editor-host.ts` 60〜71 行目 `getSettings()` が `EditorSettings` を返す（`parser`・`quickDays`・`dateHintEnabled`・`dateHintPatterns`・`askGoalOnStart`・`tagStyles`）。
- 設定画面の選択の例: `setting-tab.ts` 612〜625 行目（`addDropdown`。`d.selectEl.setAttr('data-testid', 'mw-set-icsMode')`）。入力の節は 266〜295 行目 `inputSection`（すぐ選べる日・ゴールを聞く）。

**変えること**:
1. `MyworkSettings` に `timeStepMinutes: number`、`DEFAULT_SETTINGS` に `timeStepMinutes: DEFAULT_EDITOR_SETTINGS.timeStepMinutes`。
2. `mergeInto` に、数の列挙の表 `NUMBER_ENUMS: Record<string, readonly number[]> = { timeStepMinutes: TIME_STEP_CHOICES }`（`mywork-md-editor` から import）を足し、`typeof sv === 'number'` のとき、表にあるパスの値が表の数のどれでもなければ `errors.push(\`${path}: ${list.join('・')} のどれかが必要です\`)`（既定のまま）にする（`ENUMS` の分岐の隣）。
3. `editor-host.ts` の `getSettings()` に `timeStepMinutes: normalizeTimeStep(s.timeStepMinutes)`（`mywork-md-editor` から import）。
4. `inputSection`（`askGoalOnStart` の行の前）に、見出しの下の 1 行を足す: 名前「日時ヘルパーの時刻の刻み」・説明「時刻の欄の ↑↓ と、長さの丸めの単位です」・`addDropdown`（選択肢は `TIME_STEP_CHOICES` の数ごとに `<n> 分`。`data-testid="mw-set-timeStepMinutes"`）・変えたら `this.s.timeStepMinutes = Number(v)` して `void this.commit()`（`commit({ editor: true })` が要るかは、`commit`（76 行目）を読んで決める。エディタの設定の変更が開いているエディタに反映されるものと同じ扱い）。

**範囲の外**: 実機の E2E（TASK-87）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `mergeSettings(undefined).settings.timeStepMinutes` が 15。`mergeSettings({ timeStepMinutes: 30 })` が 30。`{ timeStepMinutes: 7 }` は 15 のまま `errors` に 1 件、`{ timeStepMinutes: '30' }` も 15 のまま errors に 1 件（単体。`tests/unit/settings.test.ts`）
- [ ] #2 `ObsidianEditorHost.getSettings().timeStepMinutes` が、設定が 15 なら 15、30 なら 30、保存が壊れていて 7 でも（`normalizeTimeStep`）15（単体。`tests/unit/editor-host.test.ts`）
- [ ] #3 設定画面の「入力」の節に、選択（`mw-set-timeStepMinutes`）があり、選択肢が 5・10・15・30・60 分の 5 つで、既定は 15 分。30 分を選ぶと `plugin.settings.timeStepMinutes` が 30 になり保存される（`tests/obs-e2e/settings.e2e.ts` に 1 場面足す。Obsidian 実機の E2E）
- [ ] #4 `npm run check`・`npm run test:unit` が終了コード 0（前の結果より失敗を増やさない）。`tests/obs-e2e/settings.e2e.ts` が通る。`doc-20`（`project/docs/specs/doc-20 - spec-001_obsidian-integration.md`）の 1.2（29 行目）の設定の表に `timeStepMinutes` を足した（レビュー）
<!-- AC:END -->
