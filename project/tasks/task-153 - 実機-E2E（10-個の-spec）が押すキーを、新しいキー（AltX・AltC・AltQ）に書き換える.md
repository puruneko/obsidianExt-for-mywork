---
id: TASK-153
title: 実機 E2E（10 個の spec）が押すキーを、新しいキー（Alt+X・Alt+C・Alt+Q）に書き換える
status: Done
assignee: []
created_date: '2026-12-09 04:20'
updated_date: '2026-12-09 14:07'
labels:
  - obsidian
  - test
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:2'
  - 'model:haiku-medium'
  - 'review:approved'
milestone: m-50
dependencies:
  - TASK-151
references:
  - doc-36
priority: medium
ordinal: 153000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 前の task でキーを変えたので、**実機 E2E（`tests/obs-e2e/`）が押しているキー**を新しいキーにする。これをしないと、E2E が旧キーを押して失敗する。**推奨モデル**: Haiku 5.5（medium）（機械的な書き換え。キーの文字だけ。期待は変えない）。**ビルド**: する（`npm run test:obs` の先頭がビルド）。

**着手の前に確かめること**:
- 前の task（キーの表）が Done。`grep -n "alt('x')\|alt('c'" src/bridge/commands.ts` が 3 行。
- ほかの AI が実機 E2E を動かしていない: `ps -eo args | awk '/[w]dio run/'` が空（この awk の形は自分のシェルに一致しない）。動いていたら終わるまで待つ。

**書き換える場所**（`grep -rn "'q'\|Alt+Q\|Ctrl+Q\|Alt+S\|Alt+Shift+S\|\['Alt', 's'\|\['Alt', 'q'\|\['Control', 'q'\]" tests/obs-e2e` で行を確かめる。**キーの配列・場面名・メッセージだけ**を変える）:
| ファイル | 前のキー → 後 |
|---|---|
| `include-mode.e2e.ts`（17・243・248・255・258 行。`CTRL_Q`）・`include-source.e2e.ts`（14・129・133・211 行）・`include-insert.e2e.ts`（17・200 行）・`include-reference.e2e.ts`（300・308 行）・`keys-space.e2e.ts`（71・119〜146 行）・`editor-20261201.e2e.ts`（138〜142 行）・`check-cycle.e2e.ts`（18・251・259 行） | ソースモードの切り替え `['Control','q']` → `['Alt','q']`。定数名 `CTRL_Q` は `ALT_Q_SOURCE` に変える（`check-cycle.e2e.ts` の既存の `ALT_Q` と区別するため） |
| `check-cycle.e2e.ts`（19・238〜338 行。`ALT_Q`） | 完了の切り替え `['Alt','q']` → `['Alt','x']`。定数名 `ALT_Q`→`ALT_X`・場面名の Alt+Q→Alt+X |
| `include-view.e2e.ts`（4・5・129・149・238〜253 行） | 中の完了の切り替え `['Alt','q']` → `['Alt','x']` |
| `commands.e2e.ts`（110 行）・`include.e2e.ts`（100・107 行）・`include-mode.e2e.ts`（320〜326 行） | 状態 `['Alt','s']`→`['Alt','c']`、`['Alt','Shift','s']`→`['Alt','Shift','c']` |
**注意**: `keys-space.e2e.ts` の場面 4「読む画面（閲覧）で Ctrl+Q を押してもモードは変わらない」は、`Alt+Q` を押して変わらないことを確かめる（読む画面では何もしない。今のコマンドの動きのまま）。場面 5（Alt+K・Ctrl+Alt+Space は何も起きない）はそのまま。`include-embedded.e2e.ts:168` の `['z','z','q']` は文字入力なので**変えない**。

**新しい場面を 1 つ足す**（`keys-space.e2e.ts`）: 旧キー `Ctrl+Q` を押しても `viewState().source` が変わらない（旧キーはなくした）。

**テスト**: 変えた spec を 1 つずつ（`timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs-<名前>.log 2>&1`。ログの終了コードと `passing|failing` の行だけを読む）。最後に、変えた 10 個をまとめて 1 回。**場面の数が前（同じ spec の件数）より減っていない**ことを実装メモに書く。同じ失敗が 2 回続いたら、再実行をやめて原因を 1 行書く。

**範囲の外**: src の変更・確認手順の HTML。

**推奨モデル**: 実装 Haiku 5.5（medium）／レビュー Haiku 5.5（medium）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] `keys-space.e2e.ts`: `Alt+Q` でライブプレビュー→ソース→ライブプレビュー（`viewState().source` が true→false）。読む画面で `Alt+Q` を押しても変わらない。旧キー `Ctrl+Q` を押しても変わらない（新しい場面）。Alt+K・Ctrl+Alt+Space の場面は今のまま通る
- [x] #2 [実機 E2E] `check-cycle.e2e.ts`・`include-view.e2e.ts`: `Alt+X` で `[ ]`⇄`[x]`（ライブ・ソース・差し込みの中）。`include-mode.e2e.ts`・`include-source.e2e.ts`・`include-insert.e2e.ts`・`include-reference.e2e.ts`・`editor-20261201.e2e.ts`: ソースモードの切り替えが `Alt+Q`
- [x] #3 [実機 E2E] `commands.e2e.ts`・`include.e2e.ts`・`include-mode.e2e.ts`: `Alt+C` で状態が次へ、`Alt+Shift+C` で戻る（元のファイルに書かれる）
- [x] #4 [実機 E2E] 変えた 10 個の spec をまとめて 1 回動かし、`failing` が 0。場面の数が前より減っていない
- [x] #5 [静的] `grep -rn "'Control', 'q'\|\['Control','q'\]\|CTRL_Q" tests/obs-e2e` が、旧キーを押して変わらないことを確かめる 1 件（keys-space）だけ
- [x] #6 [確認] 実装メモに、書き換えたキーの 前 → 後の表（ファイル・行）がある
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 40 分（開始 18:04）
1. grep で行を確かめる → 2. キーの配列・定数名・場面名を Edit（replace_all）→ 3. keys-space に旧キーの場面 → 4. 実機（3 本を build 込みで 1 本ずつ・10 個をまとめて 1 回）
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: TASK-151 は Implemented（COMMAND_DEFS は alt(x)・alt(c)）・wdio は動いていない。
書き換えたキー（前 → 後）:
| ファイル | 前 | 後 |
|---|---|---|
| check-cycle.e2e.ts | ALT_Q [Alt,q]（完了）・CTRL_Q [Control,q]（ソース）・場面名 Alt+Q | ALT_X [Alt,x]・ALT_Q_SOURCE [Alt,q]・場面名 Alt+X |
| include-view.e2e.ts | [Alt,q]（中の完了）・題・メッセージ Alt+Q | [Alt,x]・Alt+X |
| include.e2e.ts | [Alt,s]・[Alt,Shift,s]・題 Alt+S | [Alt,c]・[Alt,Shift,c]・Alt+C |
| commands.e2e.ts | [Alt,s]・題 Alt+S | [Alt,c]・Alt+C |
| include-mode.e2e.ts | CTRL_Q・[Alt,s]・[Alt,Shift,s]・題 Ctrl+Q／Alt+S | ALT_Q_SOURCE・[Alt,c]・[Alt,Shift,c]・Alt+Q／Alt+C |
| include-source.e2e.ts・include-insert.e2e.ts | CTRL_Q [Control,q]・文 Ctrl+Q | ALT_Q_SOURCE [Alt,q]・Alt+Q |
| include-reference.e2e.ts | [Control,q] | [Alt,q] |
| editor-20261201.e2e.ts | [Control,q]（2 か所） | [Alt,q] |
| keys-space.e2e.ts | CTRL_Q | ALT_Q_SOURCE [Alt,q]。読む画面の場面 4 は Alt+Q を押して変わらないことに。新しい場面 5b: 旧キー Ctrl+Q を押しても変わらない（定数 CTRL_Q_OLD） |
場面の数（前 → 後）: keys-space 9 → 10（+1）、ほかは同じ（check-cycle 8・include-view 7・include 6・include-mode 10・include-source 8・include-insert 7・include-reference 11・editor-20261201 7・commands 15）。10 個をまとめて 1 回: 10 ファイル通る・failing 0。
- include-embedded.e2e.ts の [z,z,q] は文字入力なので変えていない。
- 仮定: task の行番号は前の task で動いたが、grep で確かめて書き換えた（ずれなし）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
実機 E2E 10 ファイルのキー（ソースモード Ctrl+Q→Alt+Q・完了 Alt+Q→Alt+X・状態 Alt+S→Alt+C・Alt+Shift+S→Alt+Shift+C）を書き換え、keys-space に旧キー Ctrl+Q が効かない場面を足した。まとめて 1 回 10 ファイルが通る（failing 0）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-09 23:06・obsidianExt 12/09）

- 判定: 合格（必須の指摘なし）
- 見たもの: コミット 7747f62（署名 Co-Authored-By: Claude Opus 5.5 を確認。11 ファイル・dist などは含まない）。実機 spec は読むだけで、再実行していない。
- 静的: 旧の Ctrl＋Q を押す場面は keys-space.e2e.ts の 1 件だけ（AC#5 を満たすので、チェックを付けた）。
- 前後の表（ファイル・行）が実装メモにある（AC#6）。
- まとめ: AC#1〜#4 は実機 spec の書き換えとして確認。実機の結果は実装メモの記録による。
