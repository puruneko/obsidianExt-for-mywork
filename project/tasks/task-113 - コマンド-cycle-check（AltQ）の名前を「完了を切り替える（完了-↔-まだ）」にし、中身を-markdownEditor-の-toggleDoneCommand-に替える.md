---
id: TASK-113
title: >-
  コマンド cycle-check（Alt+Q）の名前を「完了を切り替える（完了 ↔ まだ）」にし、中身を markdownEditor の
  toggleDoneCommand に替える
status: Done
assignee: []
created_date: '2026-11-30 09:54'
updated_date: '2026-11-30 11:35'
labels:
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:3'
  - obsidian
  - editor
  - 'review:approved'
milestone: m-37
dependencies:
  - TASK-112
references:
  - doc-31
priority: high
ordinal: 113000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-30 の「## editor」1 つ目）「タスクBOXのクリックはDoneトグル、ctrl+クリックで適宜ステータスを順に変更」。markdownEditor M59（TASK-89）が箱のクリックを「完了 ↔ まだ」にし、Alt+Q も同じにするため新しいコマンド `toggleDoneCommand()` を作る（エディタの中の `keymap.ts` の Alt-q は TASK-89 で付け替え済み）。Obsidian の Alt+Q は、このリポジトリのコマンド `cycle-check` が持つので、**その名前と中身を `toggleDoneCommand()` に替える**（質問-503 の B。**要望に無い変更**なので、M65 の確認手順の 0 章でオーナーに確かめてもらう。仮定）。コマンドの id `cycle-check` は、Alt+Q の割り当てと利用者が保存したホットキーを壊さないため変えない（横断の決めごと）。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- M63（TASK-111・112）が Done。
- markdownEditor M61 が合格しビルド済み: `grep -c "toggleDoneCommand" ../markdownEditor-for-mywork/dist/index.d.ts` が 1 以上。`ls -l --time-style=+'%m-%d %H:%M' ../markdownEditor-for-mywork/dist/index.d.ts` が markdownEditor の TASK-93 のコミットの時刻より後。
- `grep -n "cycleCheckCommand" src/obsidian/editor-commands.ts` が 2 行（import の 2 行目・表の 26 行目 `'cycle-check': cycleCheckCommand(),`）。`grep -rn "cycleCheckCommand" src` がこの 2 行だけ。
- `grep -n "'cycle-check'" src/bridge/commands.ts` が 35 行（`name: 'チェックを次の状態へ（作業中 → 完了 → まだ）', hotkey: alt('q'), scope: 'editor'`）。
- `grep -n "cycleCheckCommand\|cycleSpy" tests/unit/commands.test.ts` が 6〜8・12・100〜108 行あたり（`vi.mock('mywork-md-editor', …)` で `cycleCheckCommand: () => cycleSpy` に差し替えている）。
- `grep -n "EDITOR_COMMANDS" src/obsidian/nested-keys.ts` が 5・36・37 行（差し込みの中のキーも同じ表を使う。中の Alt+Q も一緒に変わる）。

**今の状態（2026-11-30 に確かめた）**:
- `src/obsidian/editor-commands.ts` 1〜11 行の import に `cycleCheckCommand`（2 行）、26 行 `'cycle-check': cycleCheckCommand(),`。
- `src/bridge/commands.ts` 35 行 `{ id: 'cycle-check', name: 'チェックを次の状態へ（作業中 → 完了 → まだ）', hotkey: alt('q'), scope: 'editor' }`。
- `tests/unit/commands.test.ts` 6〜13 行（`cycleSpy` と `vi.mock`）・51 行（キーが `Alt+q`）・87〜89 行（`EDITOR_COMMANDS['cycle-check']` が関数）・92〜110 行（押したとき `commandTarget` の対象に動かす）。`tests/unit/nested-keys.test.ts` 23・47 行（id と `Alt-q`）。
- spec `project/docs/specs/doc-20 - spec-001_obsidian-integration.md` 73 行 `| チェックを次の状態へ（作業中 → 完了 → まだ） | Alt+Q | \`cycleCheckCommand\`（WIP → DONE → TODO → WIP の循環） |`。

**すること**:
1. `src/obsidian/editor-commands.ts`: import の `cycleCheckCommand,` を `toggleDoneCommand,` に替え（名前の順は今のまま。アルファベット順なら `toggleListTaskCommand` の後）、26 行を `'cycle-check': toggleDoneCommand(),` にし、行の上に `// Alt+Q：完了の切り替え（箱のクリックと同じ。完了 ↔ まだ。2026-11-30）` を足す。
2. `src/bridge/commands.ts` 35 行の `name` を `'完了を切り替える（完了 ↔ まだ）'` に。id・hotkey・scope は変えない。
3. `tests/unit/commands.test.ts`: `cycleSpy` を `toggleSpy` に、`vi.mock` の `cycleCheckCommand: () => cycleSpy` を `toggleDoneCommand: () => toggleSpy` に、6〜7 行のコメントを「cycle-check を押したとき、commandTarget の対象に toggleDoneCommand を動かす（2026-11-30 に cycleCheckCommand から替えた）」に。92〜110 行の件の期待（checking では動かさない・押したとき対象に 1 回）は**そのまま残す**。新しい件: `COMMAND_DEFS.find((d) => d.id === 'cycle-check')` の `name` が `'完了を切り替える（完了 ↔ まだ）'`・`hotkey` は今の `alt('q')` のまま（51 行の `Alt+q` の期待も残す）。
4. spec doc-20 の 73 行を `| 完了を切り替える（完了 ↔ まだ） | Alt+Q | \`toggleDoneCommand\`（完了なら まだ、ほかは 完了。箱のクリックと同じ。2026-11-30 に \`cycleCheckCommand\` の循環から替えた。id は \`cycle-check\` のまま） |` に。
5. `npm run check`・`npx vitest run tests/unit/commands.test.ts`・`npx vitest run tests/unit/nested-keys.test.ts`、最後に `npm run test:unit` を 1 回。

**データの流れ**: Alt+Q（Obsidian のホットキー）→ コマンド `cycle-check` の `editorCheckCallback` → `commandTarget(cm)`（差し込みの中ならその中のエディタ）→ `EDITOR_COMMANDS['cycle-check']` ＝ `toggleDoneCommand()` → markdownEditor の `changeStates` → md の `[c]`（と `@DONE`）。差し込みの中のキー（`nested-keys.ts`）も同じ表から作られる。

**場合分け**: タスクでない行で Alt+Q → `toggleDoneCommand` が false（md は変わらない。実機は TASK-114）。

**守ること**: id `cycle-check`・キー Alt+Q・scope は変えない。`cycleCheckCommand` は markdownEditor から消さない（このリポジトリが使わなくなるだけ。`grep -rn "cycleCheckCommand" src` が 0 になる＝廃止した経路が使われない）。既存の単体の期待を消さない（mock の名前だけ替える）。`npm run build` を動かさない。

**範囲の外**: 実機での Alt+Q・箱のクリック（TASK-114）。markdownEditor の中身（M59）。コマンドの id の変更。

**テストの例**: `COMMAND_DEFS` の `cycle-check` の `name` → `'完了を切り替える（完了 ↔ まだ）'`。`registerCommands` で `cycle-check` を押す → `toggleSpy` が `targetView` で 1 回呼ばれる（checking では 0 回）。`nested-keys.test.ts` の `'cycle-check': 'Alt-q'` は変わらず通る。

**読むカード**: governance-005 の T0・T2。

**参照**: doc-31 の 1 章・2 章（質問-503）・M64。markdownEditor doc-31 の M59・TASK-89（`toggleDoneCommand` の中身）。TASK-85（差し込みの中のコマンドの対象）。survey-1130 の 1 章・5.4。

**計画 AI の仮定**: ①Alt+Q を「完了 ↔ まだ」にする（質問-503 B。要望に無い。オーナーの確認項目）。②コマンドの名前は「完了を切り替える（完了 ↔ まだ）」（横断の決めごと）。

**難易度**: 実装 2 ／ レビュー 3。**推奨モデル**: 実装 nemotron（`--auto`・タイムアウト 30 分・同時 1 つ。2 回続けて落ちたら Haiku 5.5（medium））／ レビュー Sonnet 5.5（low）。**ビルド**: しない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [単体] COMMAND_DEFS の cycle-check の name が「完了を切り替える（完了 ↔ まだ）」で、キーは Alt+q のまま（commands.test.ts。51 行の期待も残る）
- [x] #2 [単体] registerCommands の cycle-check を押すと、mock した toggleDoneCommand の関数が commandTarget の対象で 1 回呼ばれ、checking では呼ばれない（前の TASK-85 AC4 の期待を残したまま mock の名前だけ替えた）
- [x] #3 [単体] nested-keys.test.ts の cycle-check が Alt-q の期待がそのまま通る（差し込みの中も同じ表）
- [x] #4 [静的] grep -rn "cycleCheckCommand" src が 0 件（廃止した経路をこのリポジトリが使わない）で、grep -c "toggleDoneCommand" src/obsidian/editor-commands.ts が 2、npm run check が終了コード 0
- [x] #5 [文書] spec doc-20 の 73 行が「完了を切り替える（完了 ↔ まだ）| Alt+Q | toggleDoneCommand …（id は cycle-check のまま）」になり、npm run test:unit の全件が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 30 分（開始 20:33）
7 か条: 1 テスト・ビルド・E2E に | をつながない（ログのファイルに出し、終了コードと要約だけ読む）。2 編集は Edit/Write ツールだけ。3 一度に 1 つだけ変え、関係する 1 件だけ動かす（全件は最後に 1 回）。4 同じ失敗が 2 回続いたら再実行をやめて原因を 1 行で書く。5 別のプログラムが絡む失敗は一時フォルダで確かめる。6 目安の 2 倍（60 分）を過ぎたら止まりの報告。7 長い出力を取り込まない。
変えるファイル: src/obsidian/editor-commands.ts（import と表の 26 行）、src/bridge/commands.ts（35 行の name だけ）、tests/unit/commands.test.ts（mock の名前・コメント・name の件を追加）、project/docs/specs/doc-20 の 73 行（spec）。
確かめ方: 単体 commands.test.ts・nested-keys.test.ts、npm run check、grep で cycleCheckCommand が src に 0 件、最後に全件の単体。ビルドはしない。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（20:34）:
- 変えたファイル: src/obsidian/editor-commands.ts（import を toggleDoneCommand に・表の cycle-check を toggleDoneCommand() に。id は cycle-check のまま）、src/bridge/commands.ts（35 行の name だけ）、tests/unit/commands.test.ts（mock の名前を toggleSpy／toggleDoneCommand に・コメント更新・name と hotkey の件を 1 件追加）、project/docs/specs/doc-20 の 73 行。
- 置き換えの対応（前 → 後）: commands.test.ts の cycleSpy → toggleSpy、mock の cycleCheckCommand → toggleDoneCommand。TASK-85 AC4 の期待（checking では動かさない・押したとき対象に 1 回）は消さずに残した。新規: 「TASK-113 AC1」（name・Alt+q）。
- 判断: task の 26 行の書き方は toggleDoneCommand()（markdownEditor の d.ts でも関数を返す factory）。そのまま呼ぶ形にした。
- 仮定: Alt+Q を完了の切り替えにする（doc-31 の質問-503 B。要望に無い変更。M65 の確認手順 0 章で確かめてもらう）。
- 確かめ（前 → 後）: 単体 全件 561 件通過 → 562 件通過（38 ファイル、終了コード 0。新規 1 件）。npm run check: 0 errors 1 warning → 0 errors 1 warning（終了コード 0。warning は着手前から同じ tsconfig の svelte の注意）。commands.test.ts 10 件、nested-keys.test.ts 6 件、ともに通過。grep -rn cycleCheckCommand src は 0 件。grep -c toggleDoneCommand src/obsidian/editor-commands.ts は 2。
- ビルドはしていない（M64 の決まり）。main.js・styles.css は作業ツリーの既存の変更のまま、コミットに入れない。

レビュー（Sonnet 5.5・合格）: toggleDoneCommand は d.ts で factory（() => (view)=>boolean）で () 呼びが正しい。cycleCheckCommand は src に 0 件。id 一覧不変。TASK-85 AC4 の期待は残り mock 名のみ替え。Alt+Q の変更が要望外であることは実装メモ・要約に明記。commands・nested-keys 16 件通過、check 終了コード 0。ビルド・governance 無し。必須の指摘なし。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: cycle-check（Alt+Q）の名前を「完了を切り替える（完了 ↔ まだ）」にし、中身を markdownEditor の toggleDoneCommand() に替えた。id・キー・scope は変えない。spec doc-20 の 73 行も直した。確かめ: 単体 561→562 件通過（終了コード 0）、check 0 errors（終了コード 0）、cycleCheckCommand は src に 0 件。AC1〜5 はテストまたは grep で確認。仮定: Alt+Q を完了の切り替えにする（質問-503 B。要望外。M65 の確認手順 0 章で確かめる）。残り: 実機の確認は TASK-114。
<!-- SECTION:FINAL_SUMMARY:END -->
