---
id: TASK-154
title: 差し込みの中の Ctrl+L が中に効き外に効かないことを、本物のキーの実機 E2E で確かめ、手引きに作用先の決めを書く
status: To Do
assignee: []
created_date: '2026-12-09 04:20'
labels:
  - obsidian
  - test
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:3'
  - 'model:sonnet-low'
milestone: m-51
dependencies:
  - TASK-152
references:
  - doc-36
priority: medium
ordinal: 154000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 前の task（コマンドの差し替え）が、**実際の Obsidian で、本物のキーで** 中に効き、外に効かないことを確かめる。**推奨モデル**: Sonnet 5.5（low）。**ビルド**: する（`npm run test:obs` の先頭）。

**着手の前に確かめること**:
- 前の task が Done。`ls src/obsidian/embedded-commands.ts`。
- ほかの AI が実機 E2E を動かしていない: `ps -eo args | awk '/[w]dio run/'` が空。
- 既存の `tests/obs-e2e/include-embedded.e2e.ts`（M94）を読む（作り方の見本。`openMemo`・`clickLineEnd`・`nestedText`・`readVaultFile`・`SOURCE`・`MEMO`）。新しい spec は、これを写して `tests/obs-e2e/include-embedded-commands.e2e.ts` に作る。
- **測定の spec と同じ道具を使う**: ホットキーの割り当ては `app.hotkeyManager.setHotkeys('editor:toggle-bullet-list', [{ modifiers: ['Mod'], key: 'L' }])` と `setHotkeys('editor:toggle-checklist-status', [])`（実機で動くことを 2026-12-09 に確かめた）。終わりに `setHotkeys(id, [])` で戻す（vault の設定を汚さない）。

**場面**（md: SOURCE=`# 元の案件\n## タスク\n- [ ] 元のタスク\n普通の文\n# 後ろ\n- 範囲の外\n`、MEMO=`# 測定\n\n前の行\n```include\n[[測定元#元の案件#タスク]]\n```\n後の行\n`。名前は spec だけのもの、after で消す）:
1. **既定の Ctrl+L（チェックの切り替え）が中に効く**: 外のカーソルを 3 行目「前の行」に置く（`editor.setCursor({line:2,ch:0})`）→ 中の「普通の文」の行を本物のマウスで押して End → `browser.keys(['Control','l'])` → 元のファイル（SOURCE）が `- [ ] 普通の文` になる（`waitUntil`）。**外のメモ（MEMO）の文字は 1 文字も変わらない**（`readVaultFile(MEMO)`＝MEMO の元の文字。外のエディタの `getValue()` も同じ）。
2. **Ctrl+L をリスト化（`editor:toggle-bullet-list`）にした場合も中に効く**: 上のホットキーの割り当てのあと、中の「普通の文」で Ctrl+L → SOURCE が `- 普通の文`。MEMO は変わらない。
3. **対照（外は今のとおり）**: 外の「前の行」にフォーカス（`editor.focus()`）→ Ctrl+L → 外のエディタの 3 行目が `- [ ] 前の行`（またはリスト化の設定なら `- 前の行`）。SOURCE は変わらない。
4. **外のメモを開いている状態は壊れない**: 場面 1 の直後に `app.workspace.getActiveFile()?.path` が MEMO のまま（差し込み元に変わらない）。
5. **中で使えないコマンドは外へ回らない**: 中の「普通の文」で、`toggle-bullet-list` の `editorCheckCallback(true…)` が false になる行は作りにくいので、ここは単体で済ませる（場面にしない）。
6. **元に戻る**: 場面 1 のあと、中で `Control+z` → SOURCE が `普通の文` に戻る（Obsidian の履歴）。

**注意**: 外のフォーカスと中のフォーカスの切り替えは、本物のマウスのクリックで行う（`include-embedded.e2e.ts` の `clickLineEnd`）。1 場面で 1 つの事実だけ確かめる。同じ失敗が 2 回続いたら、再実行をやめて原因を 1 行書く。

**文書**: `project/docs/development/doc-21 - development-001_architecture.md` に、「埋め込みエディタでのコマンドの作用先」の節（10 行以内）を足す: 原因（activeEditor はガードで外のまま）・採った案（`executeCommand` の差し替え）・採らなかった案 A（getActiveFile が元のファイルになる）・既知の制限（自前の中・Ctrl+P）。`grep -n "embedded\|埋め込み" "project/docs/development/doc-21 - development-001_architecture.md" | head` で入れる場所を決める。

**範囲の外**: src の変更（前の task）。自前の中のエディタ。

**推奨モデル**: 実装 Sonnet 5.5（low）／レビュー Sonnet 5.5（low）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 [実機 E2E] 中の「普通の文」にフォーカスして本物の `Ctrl+L` → 差し込み元のファイルが `- [ ] 普通の文` になり、外のメモ（MEMO）の文字は 1 文字も変わらない
- [ ] #2 [実機 E2E] Ctrl+L を `editor:toggle-bullet-list` に割り当てても、中の「普通の文」→ 元のファイルが `- 普通の文`、MEMO は変わらない。割り当ては終わりに戻す
- [ ] #3 [実機 E2E] 対照: 外の「前の行」にフォーカスして Ctrl+L → 外の 3 行目が `- [ ] 前の行`、差し込み元は変わらない
- [ ] #4 [実機 E2E] 中で Ctrl+L の直後も `app.workspace.getActiveFile()?.path` が外のメモのまま。中で Ctrl+Z → 差し込み元が `普通の文` に戻る
- [ ] #5 [実機 E2E] 既存の `include-embedded.e2e.ts` が前と同じ場面数で通る（回帰）
- [ ] #6 [文書] 開発の手引き（development-001）に「埋め込みエディタでのコマンドの作用先」の節がある（原因・採った案・採らなかった案 A の理由・既知の制限 2 つ）
- [ ] #7 [確認] 実装メモに、場面 1〜4・6 とテストの対応が書かれている
<!-- AC:END -->
