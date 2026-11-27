---
id: TASK-84
title: 日時ヘルパーの時刻の刻み（timeStepMinutes。既定 15 分）を設定画面で変えられるようにし、エディタへ渡す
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
- [x] #1 `mergeSettings(undefined).settings.timeStepMinutes` が 15。`mergeSettings({ timeStepMinutes: 30 })` が 30。`{ timeStepMinutes: 7 }` は 15 のまま `errors` に 1 件、`{ timeStepMinutes: '30' }` も 15 のまま errors に 1 件（単体。`tests/unit/settings.test.ts`）
- [x] #2 `ObsidianEditorHost.getSettings().timeStepMinutes` が、設定が 15 なら 15、30 なら 30、保存が壊れていて 7 でも（`normalizeTimeStep`）15（単体。`tests/unit/editor-host.test.ts`）
- [x] #3 設定画面の「入力」の節に、選択（`mw-set-timeStepMinutes`）があり、選択肢が 5・10・15・30・60 分の 5 つで、既定は 15 分。30 分を選ぶと `plugin.settings.timeStepMinutes` が 30 になり保存される（`tests/obs-e2e/settings.e2e.ts` に 1 場面足す。Obsidian 実機の E2E）
- [x] #4 `npm run check`・`npm run test:unit` が終了コード 0（前の結果より失敗を増やさない）。`tests/obs-e2e/settings.e2e.ts` が通る。`doc-20`（`project/docs/specs/doc-20 - spec-001_obsidian-integration.md`）の 1.2（29 行目）の設定の表に `timeStepMinutes` を足した（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 40 分（開始 08:55）
絶対守る 7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行を読む。
2. ファイルの編集は Edit・Write だけ。sed -i・>>・ヒアドキュメントで書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告を書いて止まる。
7. 長い出力を取り込まない（git status --short | head -20・git diff --stat・grep -c）。

計画:
1. 着手時の全件 test:unit（TASK-83 のコミット 71efe13 のあと）の結果を実装メモに書く（36 ファイル・504 件）。
2. src/settings/settings.ts: MyworkSettings に timeStepMinutes: number、DEFAULT_SETTINGS に DEFAULT_EDITOR_SETTINGS.timeStepMinutes。mergeInto に、数の列挙の表（timeStepMinutes → TIME_STEP_CHOICES）を足す（既定のまま errors）。単体 tests/unit/settings.test.ts に AC1。
3. src/obsidian/editor-host.ts の getSettings(): timeStepMinutes を normalizeTimeStep(s.timeStepMinutes) に（M31 の仮置きの DEFAULT を置き換え）。単体 tests/unit/editor-host.test.ts に AC2。
4. src/obsidian/setting-tab.ts の inputSection（askGoalOnStart の行の前）に addDropdown（5・10・15・30・60 分。data-testid mw-set-timeStepMinutes）。選ぶと保存。AC3 の E2E 場面を tests/obs-e2e/settings.e2e.ts に 1 場面（1 本ずつ）。
5. doc-20 1.2 の表に timeStepMinutes の 1 行を足す（TASK-83 の行の後）。
6. npm run check・npm run test:unit。E2E は settings.e2e.ts を 1 本。
7. コミットは自分のファイルだけ名前で。件名 TASK-84: ...。署名は Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 着手前の全件（test:unit）: 36 ファイル・504 件すべて通過（TASK-83 のコミット 71efe13 のあと）。
- 変えたもの: src/settings/settings.ts（MyworkSettings・DEFAULT_SETTINGS に timeStepMinutes（既定は部品の 15）・NUMBER_ENUMS で TIME_STEP_CHOICES の数だけ受ける）、src/obsidian/editor-host.ts（getSettings の timeStepMinutes を normalizeTimeStep(s.timeStepMinutes) に。M31 の仮置きの DEFAULT をやめた）、src/obsidian/setting-tab.ts（inputSection に addDropdown mw-set-timeStepMinutes。5・10・15・30・60 分。変えたら commit({ editor: true })）、tests/unit/settings.test.ts（AC1）、tests/unit/editor-host.test.ts（AC2）、tests/obs-e2e/settings.e2e.ts（AC3 の 1 場面・まとまりの一覧に 1 項目）、project/docs/specs/doc-20 - spec-001_obsidian-integration.md（1.2 の表に 1 行）。
- 確かめ: npm run check 終了コード 0（0 ERRORS。WARNING 1 は tsconfig の svelte の件で、TASK-83 のときと同じ既存）。npm run test:unit 36 ファイル・506 件すべて通過（前は 504）。npm run build 終了コード 0。settings.e2e.ts 16 passing（AC3 の場面を含む。前は 15）。
- 判断: normalizeTimeStep は選べる値でない数を 15 に直す。壊れた保存（7）は、設定の読み込み（mergeSettings）で既定の 15 に戻り、getSettings でも 15 になる（二重の保護）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
AC1〜4 を満たす。設定 timeStepMinutes（既定 15。5・10・15・30・60 だけ受け、ほかは既定のまま errors）を MyworkSettings に足し、設定画面の「入力」の節に選択（5〜60 分）を出す。getSettings() は設定の値を normalizeTimeStep で渡す（M31 の仮置きの DEFAULT をやめた）。単体: settings.test.ts（AC1）・editor-host.test.ts（AC2）。npm run check 0（0 ERRORS）、test:unit 36 ファイル 506 件すべて通過。E2E（1 本）: settings.e2e.ts 16 passing（AC3 の場面を含む）。doc-20 1.2 に 1 行。残っていること: 全件の obs E2E は指揮 AI が頼む。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-27 09:15・M32）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット 630d1a1 の src（settings.ts・editor-host.ts・setting-tab.ts）・tests 全部。`npm run check` 0。`npx vitest run` の 5 ファイル 48 件通過。`settings.e2e.ts` 16 passing（刻みの場面を含む）。`npm run build` 0。
- まとめ: AC1（`NUMBER_ENUMS` で 7・'30' は 15 のまま errors 1 件）・AC2（editor-host.test.ts。15・30・7→15）・AC3（`mw-set-timeStepMinutes` の選択肢が 5〜60 分の 5 つ・既定 15・30 で保存。実機）・AC4（doc-20 1.2 の 41 行目）を満たす。刻みの変更は `commit({ editor: true })` で、開いているエディタへも知らせる。日時ヘルパー側は `picker.ts` 131 行目で、開くたびに `host.getSettings().timeStepMinutes` を読むため、設定を変えたあと次に開く補助に効く。実機の反映はまだ確かめていない（TASK-87・M34 で確認）。
- 注（合否に数えない）: この task には `## コミュニケーション` の節が元からなく、`## レビュー` は末尾に置いた。
