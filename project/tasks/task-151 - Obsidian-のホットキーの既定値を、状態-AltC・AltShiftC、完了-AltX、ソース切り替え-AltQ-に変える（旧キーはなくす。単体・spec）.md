---
id: TASK-151
title: >-
  Obsidian のホットキーの既定値を、状態 Alt+C・Alt+Shift+C、完了 Alt+X、ソース切り替え Alt+Q
  に変える（旧キーはなくす。単体・spec）
status: Done
assignee: []
created_date: '2026-12-09 04:20'
updated_date: '2026-12-09 14:07'
labels:
  - obsidian
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:2'
  - 'model:haiku-medium'
  - 'review:approved'
milestone: m-50
dependencies: []
references:
  - doc-36
priority: medium
ordinal: 151000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-09）で、タスクのチェックを Alt+X、ステータス遷移を Alt+C、ソース/プレビューの切り替えを Alt+Q に変える。Obsidian のホットキーの既定値は `src/bridge/commands.ts` の `COMMAND_DEFS`。差し込みの中の小さなエディタのキーも、この表から作られる（`src/obsidian/nested-keys.ts` の `nestedBindings()`）ので、表だけを直せば両方が変わる。**推奨モデル**: Haiku 5.5（medium）。**ビルド**: しない（M95 の最後の task もしない。M99 で作る）。

**着手の前に確かめること**:
- `grep -n "state-next\|state-prev\|cycle-check\|toggle-source-mode" src/bridge/commands.ts` が 32・33・34・39 行。
- 実機で測った事実（2026-12-09）: Obsidian 本体の既定のホットキーに Alt+X・Alt+C・Alt+Shift+C は無い（`app.hotkeyManager.defaultKeys` を調べた。Alt+Q と Ctrl+Q は mywork 自身だけ）。**衝突しない**。
- 前の task（markdownEditor の「キーを変える」）は独立（デモのキーだけ）。待たなくてよい。

**変える（決めたキーの表）**:
| id | 前 | 後 |
|---|---|---|
| `state-next`（状態を次へ） | Alt+S | **Alt+C** |
| `state-prev`（状態を前へ） | Alt+Shift+S | **Alt+Shift+C**（仮定-K1） |
| `cycle-check`（完了を切り替える） | Alt+Q | **Alt+X** |
| `toggle-source-mode`（ライブプレビュー⇄ソース） | Ctrl+Q | **Alt+Q** |
旧キーはなくす（仮定-K2）。`toggle-source-mode` は `scope: 'editor'` のまま（`hotkey: { modifiers: ['Alt'], key: 'q' }`。`alt('q')` ヘルパーが使える）。`toggle-source-mode` は `EDITOR_COMMANDS` に無いので、差し込みの中のキーにならない（今のまま。外のモードを切り替えるため）。

**変える場所**:
1. `src/bridge/commands.ts`: 32〜34 行を `alt('c')`・`alt('c', ['Shift'])`・`alt('x')` に。39 行を `alt('q')`（`{ modifiers: ['Ctrl'], key: 'q' }` を置き換え）。36 行のコメント（Ctrl+Q）も。
2. コメントの直し: `src/obsidian/editor-commands.ts:26`（Alt+Q→Alt+X）、`src/obsidian/nested-keys.ts:16・45`（例の `Alt-s`→`Alt-c`、`Alt+S`→`Alt+C`）。
3. 単体テストを置き換える（実装メモに 前 → 後の表）: `tests/unit/commands.test.ts` の 66〜68 行（`'Alt+s'`→`'Alt+c'`、`'Alt+Shift+s'`→`'Alt+Shift+c'`、`'Alt+q'`→`'Alt+x'`）・78 行（`toggle-source-mode` の hotkey が `{ modifiers: ['Alt'], key: 'q' }`）・111〜116 行（`cycle-check` のテスト名「既定のキーは Alt+X」と `hotkeys` が `[{ modifiers: ['Alt'], key: 'x' }]`）、`tests/unit/nested-keys.test.ts` の 13 行のコメントと 37〜48 行（`'state-next': 'Alt-c'`・`'state-prev': 'Alt-Shift-c'`・`'cycle-check': 'Alt-x'`）・60 行は `cmKeyOf` の例なので変えない。
4. 新しい単体を 1 つ足す（`tests/unit/commands.test.ts`）: `COMMAND_DEFS` の hotkey を `hotkeyId` にした一覧に**重複が無い**（`new Set(ids).size === ids.length`）。
5. 仕様書 `project/docs/specs/doc-20 - spec-001_obsidian-integration.md` の 71・72・75 行（表の「キー」の列）を新しいキーに（310・525 行は履歴の文なので変えない。`grep -n "Alt+S\|Alt+Q\|Ctrl+Q" "project/docs/specs/doc-20 - spec-001_obsidian-integration.md"` で確かめる）。表の下に変更の日の 1 行。

**場合分け**: オーナーが Obsidian の「ホットキー」で自分の割り当てをしている場合 → Obsidian は既定値だけを置き換える（利用者の割り当てが優先）ので壊れない。新しい既定値は、プラグインを入れ直さなくても、次に Obsidian を起動したとき有効になる。

**範囲の外**: 実機 E2E のキーの書き換え（次の task）。確認手順の HTML（B の計画）。markdownEditor のデモのキー。

**推奨モデル**: 実装 Haiku 5.5（medium）／レビュー Haiku 5.5（medium）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [単体] `COMMAND_DEFS` の `state-next` が `Alt+c`・`state-prev` が `Alt+Shift+c`・`cycle-check` が `Alt+x`・`toggle-source-mode` が `{ modifiers: ['Alt'], key: 'q' }`（`hotkeyId` で比べる）。`commands.test.ts` の既存の期待を置き換えて通る
- [x] #2 [単体] `nestedBindings()` のキーが `state-next: Alt-c`・`state-prev: Alt-Shift-c`・`cycle-check: Alt-x`（`nested-keys.test.ts`）。`toggle-source-mode` は含まれない（今のまま）。同じキーが 2 つの割り当てにならない
- [x] #3 [単体] `COMMAND_DEFS` の全 hotkey の `hotkeyId` に重複が無い（新しい単体）。`registerCommands` で `cycle-check` の `hotkeys` が `[{ modifiers: ['Alt'], key: 'x' }]`
- [x] #4 [文書] spec（obsidian-integration）の 71・72・75 行が新しいキーで、変更の日がある。履歴の文は変わっていない
- [x] #5 [静的] `npm run check`・`npm run test:unit` が終了コード 0。`grep -n "alt('s'\|alt('q'\|key: 'q' }" src/bridge/commands.ts` が `toggle-source-mode` の Alt+Q 1 件だけ（`alt('q')` が `toggle-source-mode` の行に 1 回）
- [x] #6 [確認] 実装メモに、置き換えた既存のテストの 前 → 後の表がある
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 30 分（開始 18:03）
1. COMMAND_DEFS・コメント → 2. 単体の置き換え・新しい 1 件 → 3. spec のキーの表 → 4. 単体
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: state-next/prev・cycle-check・toggle-source-mode は 32〜34・39 行。
単体 commands.test.ts・nested-keys.test.ts は 20 件通る（件数は 19 → 20。重複なしの 1 件を足した）。
置き換えた既存の単体の 前 → 後:
| テスト | 前 | 後 |
|---|---|---|
| commands.test.ts 表のキー（state-next） | Alt+s | Alt+c |
| 同（state-prev） | Alt+Shift+s | Alt+Shift+c |
| 同（cycle-check） | Alt+q | Alt+x |
| 同（toggle-source-mode） | { Ctrl, q } | { Alt, q } |
| cycle-check の registerCommands の hotkeys | [{Alt,q}] | [{Alt,x}]（名前に Alt+X を書いた） |
| TASK-113 AC1 cycle-check のキー | Alt+q のまま | Alt+x |
| nested-keys.test.ts の対応表 | Alt-s・Alt-Shift-s・Alt-q | Alt-c・Alt-Shift-c・Alt-x |
- task に書いてない TASK-113 AC1 の期待（commands.test.ts）も同じキーなので置き換えた。
- spec doc-20 の 71・72・75 行を新しいキーにし、変更の日を書いた（310・525 行の履歴の文は変えていない）。
- AC#5 の check・test:unit が 0 は満たせない: parser dist の更新（M97）の影響で check に型エラー 6 件・単体 15 件の失敗（bridge-dashboard・bridge-gantt・bridge-myview・bridge-weekly・inbox・jump）がある。この task のファイルではない。M99（TASK-155〜157）で直す。この task の 2 ファイルは通る。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
COMMAND_DEFS を state-next Alt+C・state-prev Alt+Shift+C・cycle-check Alt+X・toggle-source-mode Alt+Q（scope editor）に変え、コメント・単体・spec のキーの表を置き換えた。キーの重複がない単体を 1 件足した。commands・nested-keys の単体は 20 件通る。全体の check・単体の失敗は parser dist 更新の影響（M99 で直す）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-09 23:06・obsidianExt 12/09）

- 判定: 合格（必須の指摘なし）
- 見たもの: コミット eea2f98（署名 Co-Authored-By: Claude Opus 5.5 を確認）。単体 commands 14 件・nested-keys 6 件を一件ずつ動かし合格。`npm run check` 終了 0、`npm run test:unit` 667 件合格。重複の確かめ（hotkeyId）のテストあり。
- 静的: `alt('q')` は toggle-source-mode の 1 行だけ（AC#5 を満たすので、チェックを付けた）。spec（obsidian-integration）の 71・72・75 行は新しいキーで、変更の日（2026-12-09）の記載あり。
- まとめ: AC#1〜#6 を満たす。前後の表が実装メモにある。
