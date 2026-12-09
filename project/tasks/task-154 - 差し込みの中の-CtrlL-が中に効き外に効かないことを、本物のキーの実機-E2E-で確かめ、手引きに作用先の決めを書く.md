---
id: TASK-154
title: 差し込みの中の Ctrl+L が中に効き外に効かないことを、本物のキーの実機 E2E で確かめ、手引きに作用先の決めを書く
status: Done
assignee: []
created_date: '2026-12-09 04:20'
updated_date: '2026-12-09 14:07'
labels:
  - obsidian
  - test
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:3'
  - 'model:sonnet-low'
  - 'review:approved'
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
- [x] #1 [実機 E2E] 中の「普通の文」にフォーカスして本物の `Ctrl+L` → 差し込み元のファイルが `- [ ] 普通の文` になり、外のメモ（MEMO）の文字は 1 文字も変わらない
- [x] #2 [実機 E2E] Ctrl+L を `editor:toggle-bullet-list` に割り当てても、中の「普通の文」→ 元のファイルが `- 普通の文`、MEMO は変わらない。割り当ては終わりに戻す
- [x] #3 [実機 E2E] 対照: 外の「前の行」にフォーカスして Ctrl+L → 外の 3 行目が `- [ ] 前の行`、差し込み元は変わらない
- [x] #4 [実機 E2E] 中で Ctrl+L の直後も `app.workspace.getActiveFile()?.path` が外のメモのまま。中で Ctrl+Z → 差し込み元が `普通の文` に戻る
- [x] #5 [実機 E2E] 既存の `include-embedded.e2e.ts` が前と同じ場面数で通る（回帰）
- [x] #6 [文書] 開発の手引き（development-001）に「埋め込みエディタでのコマンドの作用先」の節がある（原因・採った案・採らなかった案 A の理由・既知の制限 2 つ）
- [x] #7 [確認] 実装メモに、場面 1〜4・6 とテストの対応が書かれている
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 40 分（開始 18:20）
1. 着手前の確認 → 2. include-embedded-commands.e2e.ts（5 場面）→ 3. 単独実行（build 込み）→ 4. include-embedded の回帰 → 5. 開発の手引きの節
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: embedded-commands.ts 有り・wdio は動いていない。
実機: include-embedded-commands.e2e.ts 1 回目で 5 passing（build 込み）。include-embedded.e2e.ts は前と同じ 6 passing（回帰）。
場面とテストの対応: 場面 1 → 「場面 1」（既定の Ctrl+L・SOURCE が - [ ] 普通の文・MEMO 不変）、場面 4 → 「場面 4」（getActiveFile が MEMO）、場面 6 → 「場面 6」（Ctrl+Z で戻る）、場面 3 → 「場面 3（対照）」、場面 2 → 「場面 2」（toggle-bullet-list に割り当て）。場面 5 は task どおり単体で済ませた。
- 順番: 場面 3 のあと外のメモが変わるため、MEMO を書き直して開き直し、場面 2 は最後（割り当てを変えるため）。ホットキーは after で、before に取った値に戻す。
- 仮定: 場面 1 の「外のメモは変わらない」は、外のエディタの getValue とファイルの両方が MEMO_TEXT のままであることで見た。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
実機 E2E include-embedded-commands.e2e.ts（5 場面）を足し、中にフォーカスして本物の Ctrl+L で差し込み元に効き外のメモは不変・getActiveFile は外のまま・Ctrl+Z で戻る・外は今まで通り・リスト化に割り当てても中に効くことを確かめた。開発の手引きに「埋め込みエディタでのコマンドの作用先」の節を足した。include-embedded は回帰なし。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-09 23:06・obsidianExt 12/09）

- 判定: 合格（必須の指摘なし）
- 見たもの: コミット ea04d9f（署名 Co-Authored-By: Claude Opus 5.5 を確認）。実機 spec（include-ctrl-l 系）は読むだけで、再実行していない。手引き（doc-21）に「埋め込みエディタでのコマンドの作用先」の節あり（AC#6）。
- まとめ: AC#1〜#7 は、場面の対応（実装メモ）と手引きで確認。実機の結果は実装メモの記録による。
