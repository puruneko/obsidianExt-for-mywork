---
id: TASK-92
title: 差し込みの実機 E2E から、ソースモードの枠の場面を消し、枠のない見た目・元を開く・ソースモードでは文字のままの場面に置き換える
status: To Do
assignee: []
created_date: '2026-11-28 00:14'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - e2e
milestone: m-29
dependencies:
  - TASK-91
references:
  - doc-29
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-31 -
    plan-005_all-request-20261128.md
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261128/改修プランレポート_20261128.html
  - tests/obs-e2e/include-mode.e2e.ts
  - tests/obs-e2e/include.e2e.ts
  - tests/obs-e2e/jump.e2e.ts
  - project/docs/specs/doc-20 - spec-001_obsidian-integration.md
priority: high
ordinal: 92000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownEditor の M35・M37・M39 で、差し込みが、ソースモードではただの文字、ビューモードでは枠も帯もない見た目になった。前回（TASK-82）の `include-mode.e2e.ts` の「ソースモードの枠」の場面は不要になる。置き換え、実機（Obsidian）で確かめる。

**着手の前に確かめること**: markdownEditor の M39（TASK-75）が Done で、`dist/` が作られている（`grep -c shouldAutoLoad ../markdownEditor-for-mywork/dist/include/include-field.d.ts` が 1 以上）。calendar の M36 の `dist/` も済み。`npm run build` を 1 回動かして `main.js` を作ってから E2E を動かす。**同じリポジトリで、ほかの AI が実機 E2E を動かしていないこと**。

**今の状態（2026-11-28 に確かめた）**: `tests/obs-e2e/include-mode.e2e.ts` の `describe`（172 行目）: 場面 1（192 行目。Ctrl+Q でソースモード → 囲みの文字の下に枠・中に `mw-source`）・場面 1（戻る）（203 行目）・場面 2（211・222 行目）・場面 3a〜3d（242〜277 行目）・場面 4（287 行目。ソースモードの中の Ctrl+Space）。補助の `innerIsSource`・`outerVisibleText`。`frameText`（40〜46 行目）は、`mw-include-load` のボタンがあれば押す（入れ子の自動読み込みのあとは、ボタンがなく押さないだけ。害はない）。同じ形の補助が `include.e2e.ts` 38 行目・`check-cycle.e2e.ts` 96 行目・`date-helper.e2e.ts` 179 行目にある。

**すること**:
1. `include-mode.e2e.ts` の場面 1・場面 1（戻る）・場面 4 を、次の 3 場面に**置き換える**（対応を実装メモに書く）: (a) ライブプレビュー: 差し込みの外枠（`[data-testid="mw-include"]`）の `border-top-width` が `0px`・`background-color` が透明・帯（`mw-include-band`）が 0 個。中の最初の `.cm-line` の左端が、外のエディタの `.cm-line` の左端と 1px 以内。 (b) Ctrl+Q でソースモードにすると、`.mw-include-host` が 0 個で、囲みの文字（` ```include `）が外のエディタの行に見え、文書の文字が前と同じ。もう一度 Ctrl+Q でライブプレビューに戻すと、枠と中身が戻る。 (c) 差し込みにマウスを乗せると「元を開く」（`mw-include-open`）が見え、押すと元のファイルが開く（アクティブなファイルが元のパスになる）。
2. 場面 2・3a〜3d（ライブプレビューの中の Ctrl+Space・日時ヘルパー・Alt+P・Alt+S・Alt+T）は、**変えずに通す**。`innerIsSource` の補助は、使わなくなれば消す。
3. `frameText` の `mw-include-load` を押す 2 行は、`include.e2e.ts`・`check-cycle.e2e.ts`・`date-helper.e2e.ts`・`include-mode.e2e.ts` のどれも消す（入れ子はボタンなしで出る。M39 の TASK-75）。消したあと 4 つの spec が通ることを確かめる。

**範囲の外**: 矢印キーの行き来・入れ子の自動表示・囲みの文字が現れる動き（TASK-93）。

**読むカード**: governance-005 の T0・T4・T5・T6。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `include-mode.e2e.ts` に「ソースモードの枠」の場面がなく、`grep -n "innerIsSource\|mw-source" tests/obs-e2e/include-mode.e2e.ts` が 0 件
- [ ] #2 実機: ライブプレビューで外枠の罫線 0・背景透明・帯 0 個・中の `.cm-line` の左端が外と 1px 以内
- [ ] #3 実機: Ctrl+Q でソースモードにすると `.mw-include-host` が 0 個で、囲みの文字が見え、md の文字が変わらない。戻すと枠と中身が戻る
- [ ] #4 実機: 差し込みにマウスを乗せると `mw-include-open` が見え（`opacity` が 1）、押すとアクティブなファイルが元のパスになる
- [ ] #5 `include-mode.e2e.ts` の場面 2・3a〜3d、`include.e2e.ts`・`jump.e2e.ts`・`check-cycle.e2e.ts`・`date-helper.e2e.ts` が、1 ファイルずつ動かして前と同じ件数で通る
- [ ] #6 `npm run build`・`npm run check`・`npm run test:unit` が終了コード 0
<!-- AC:END -->
