---
id: TASK-122
title: '実機 E2E で、見出しの # が出ず題が動かないこと・見出し 1 の見た目・差し込みのヘッダーが「開く ↗」だけであることを確かめ、前の場面を置き換える'
status: To Do
assignee: []
created_date: '2026-12-01 06:08'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
  - obsidian
  - e2e
  - editor
milestone: m-40
dependencies:
  - TASK-121
references:
  - doc-32
priority: high
ordinal: 122000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-01 の「## editor」）の ①差し込みのヘッダーに「中身」「変える」を出さない（差し込み先は md の文字で変える）②見出し 1 を目立たせる ③ライブプレビューで見出しにカーソルを当てても `#` を出さない（文字が動かない）。markdownEditor M73・M74 が作る（デモで通る）。**Obsidian の実機でしか決まらない**もの（見出しの `#` の消え方・題の左端が動かないこと・ヘッダーの高さ）を、実機 E2E で確かめる。同時に、廃止した「▾ 中身」「変える」を前提にした既存の実機 E2E を**置き換える**（消して弱めない）。

**着手の前に確かめること**:
- 依存: TASK-121 が Done。markdownEditor M74 が Done で dist が作り直し済み: `grep -c "mw-h1" ../markdownEditor-for-mywork/dist/index.js` が 1 以上・`grep -c "mw-include-toggle" ../markdownEditor-for-mywork/dist/index.js` が **0**（廃止の確かめ。M73）。`ls -l --time-style=+'%m-%d %H:%M' ../markdownEditor-for-mywork/dist/index.js` が editor の TASK-103 のコミットの時刻より後。
- 置き換える既存の場面の位置: `grep -n "場面 ⑦" tests/obs-e2e/editor-20261130.e2e.ts`（189 行あたり。`mw-include-toggle` を押す）・`grep -n "mw-include-toggle\|中身\|変える" tests/obs-e2e/include-head.e2e.ts`（場面 1〜6。5 行の冒頭コメント・118〜124 行の `['開く ↗', '▾ 中身', '変える']`・134〜156 行の隠す場面・156〜215 行の「変える」の小窓の場面）。`grep -rn "mw-include-toggle\|mw-include-change\|mw-include-choose" tests/obs-e2e | cut -c1-80` で**全部**の出どころを先に数える（`check-cycle.e2e.ts` などに出ていたら同じ表に足す）。
- 実機 E2E は 1 ファイルずつ・同時に動かさない。`ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。
- 前例: `editor-20261130.e2e.ts` 103〜160 行（縦線を `getBoundingClientRect().left` の配列で測る形・2 秒後の測り直し）。

**すること**:
1. 新しい `tests/obs-e2e/editor-20261201.e2e.ts`（見出し）。材料: `会議/見出し試験.md` = `# 案件の題\n- [ ] 先頭のタスク\n## 節の題\n- [ ] 節のタスク\n### 小さい題\n`。場面（1 つの `it` に 1 つの事実）:
   - ① 見出し 2（`## 節の題`）の行に `app.workspace.activeEditor.editor.setCursor({ line: 2, ch: 3 })`（題の中）→ 0.3 秒後、その行の `.cm-formatting-header` が DOM に無い、または `offsetWidth === 0`。
   - ② その行の題の文字の左端（`.cm-line` の中の題のテキストの `getBoundingClientRect().left`）が、カーソルが他の行（`setCursor({ line: 1 })`）のときと同じ（差 0.5px 以内）。2 秒後にもう一度測って同じ。
   - ③ 見出し 1 の行（`# 案件の題`）に `mw-h1` が付き、背景の計算値（`getComputedStyle(line).backgroundColor`）が `--mw-accent` の 12% の混色（`rgba`。`--mw-accent` は `getComputedStyle(document.body).getPropertyValue('--mw-accent')`、または `.mw-h1` の `color-mix` を `document.createElement` で解いた値と比べる）。見出し 2・3 の行には `mw-h1` が無い。
   - ④ ソースモード（`Ctrl+Q`。前例 `include-mode.e2e.ts` の場面 1）に切り替えると `# ` が見える（`.cm-formatting-header` の `offsetWidth > 0`）。もう一度 `Ctrl+Q` でライブプレビューに戻して終わる。
   - ⑤ 差し込みの中（別の源 `案件/見出し元.md` = `# 元の案件\n## タスク\n- [ ] 元のタスク\n`）の見出しの行にも `#` が見えない（`.mw-include-body` の中の `.cm-formatting-header` が 0 幅か無い）。
2. 差し込みのヘッダー（新しい場面を `editor-20261201.e2e.ts` の `describe` の中に）: ⑥ ヘッダー `mw-include-head` の `button` の文字が `['開く ↗']` だけ・⑦ `mw-include-toggle`・`mw-include-change` が DOM に 0 個・⑧ ヘッダーの高さが 22px ±1px・字が 11px（前の `include-head.e2e.ts` 場面 1 の値）。
3. **置き換え**（消して弱めない。前 → 後の対応を実装メモに表で書く）:
   | 前 | 後 |
   |---|---|
   | `editor-20261130.e2e.ts` 場面 ⑦「▾ 中身」を押すと高さ 22px・左の線 3px | 場面 ⑥⑧（ヘッダーは「開く ↗」だけ・高さ 22px・左の線は `editor-20261130.e2e.ts` 場面 ⑤ が引き続き 3px を測る）。⑦ は消す（理由: 機能の廃止） |
   | `include-head.e2e.ts` 場面 1（ボタン 3 つ・11px・22px） | 場面 ⑥⑧（ボタン 1 つ） |
   | 場面 2・3（中身を隠す・開き直しても隠れたまま） | 場面 ⑦（トグルが無い）。覚えの鍵 `include.hidden:*` が `plugin.memory` に**書かれない**ことは 1 行の `it` で確かめる |
   | 場面 4（「変える」の小窓で先を選ぶ） | 新しい場面 ⑨: 呼ぶ側の囲みの行 `[[ヘッダー元#元の案件#タスク]]` にカーソルを置く → `mw-include-fence-line` が出る → `[[` の中を `[[別の源#別の案件#タスク]]` に書き換える（`editor.replaceRange`）→ 枠の名前 `mw-include-label` が新しい先に変わる |
   | 場面 5（Ctrl+Z で戻る） | そのまま残す（⑨ のあとに Ctrl+Z で囲みの行が戻る。`include-head.e2e.ts` の 205 行の書き方） |
   | 場面 6（Esc で小窓を閉じる） | 消す（小窓が無い。理由: 機能の廃止）。代わりに `[data-testid^="mw-include-choose"]` が DOM に 0 個であることを ⑦ に含める |
   `include-head.e2e.ts` は、上の対応に合わせて**場面 1・2・3・4・6 を書き換える**（ファイルは残す。場面 5 は残す）。`mw-include-fence-line`・`mw-include-label` が実際にある名前かは、`grep -c "mw-include-fence-line\|mw-include-label" ../markdownEditor-for-mywork/dist/index.js` で確かめる（無ければ editor の実際の名前を `grep -n "data-testid" ../markdownEditor-for-mywork/src/include/*.svelte` で探して使い、表に書く）。
4. `npm run check`。実機 E2E: `editor-20261201.e2e.ts`・`editor-20261130.e2e.ts`・`include-head.e2e.ts` を**1 つずつ**（下の動かし方）。

**データの流れ**: md の文字 → エディタ（Obsidian の CodeMirror に載った markdownEditor の拡張）→ 見出しの行に `Decoration`（`#` を隠す・`mw-h1` の行の印）→ DOM。カーソルの移動で `#` の見え方が変わらないこと・題の左端が動かないことを `getBoundingClientRect` で測る。

**場合分け**: 見出し 1 が `##raw` の配下（生の md を見せる囲み）にあるとき → `#` を隠さない（M74 の仕様。`会議/見出し試験.md` には書かない）。見出しの行にカーソルがあってもなくても `#` が出ない（要望）。ソースモードでは `#` が見える。見出し 3（`###`）も同じく `#` が隠れる（⑤）。差し込みの中の見出しでも同じ（⑤）。

**守ること**: 既存の期待を消して弱めない（上の置き換えの表）。`mw-include-head` の高さ 22px・字 11px・左の線 3px の期待は残る。オーナーの Vault を触らない。`main.js`・`styles.css`・`dist/` をコミットしない（`npm run test:obs` の build で `main.js` が変わるのはそのまま）。

**範囲の外**: Tab（TASK-121）・ガント・カレンダー（TASK-123）・markdownEditor の直し（落ちた原因が editor にあるときは直さず、`## コミュニケーション` に `お知らせ` で書いて止まる）。

**実機 E2E の動かし方（1 ファイルずつ。同時に動かさない）**: `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0 であることを確かめてから、`timeout 900 npm run test:obs -- --spec tests/obs-e2e/editor-20261201.e2e.ts > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`。次のファイルは、終わって `wdio run` が 0 になってから。

**テストの例**: ① 見出し 2 にカーソル → `document.querySelectorAll('.workspace-leaf.mod-active .cm-line')[2].querySelector('.cm-formatting-header')` が `null` か幅 0。② カーソルを `line: 1` に移した後の題の左端と `line: 2` に置いた後の左端の差 ≤ 0.5。⑥ `headButtonTexts()`（`include-head.e2e.ts` 52 行の関数）が `['開く ↗']`。

**読むカード**: governance-005 の T4・T5・T6（置き換えは T4 の「既存を弱めない」）。

**参照**: doc-32 の 1 章・M76。survey-1201 の 5.5（M76 TASK-122 の AC）。モック 5・7・8。markdownEditor doc-32（M73・M74）。ext の TASK-115（実機で縦線がずれた教訓）。

**計画 AI の仮定**: ①見出し 1 の背景は `--mw-accent` の 12%（survey の AC。モック 7 の値と食い違えば、markdownEditor のモック 7 の値を正にして表に書く）。②`会議/見出し試験.md` の見出し 1 の行は 0 行目。③差し込み先の書き換えの場面は、editor の TASK-99 のデモ E2E と同じ操作を実機で（`include-head.e2e.ts` の場面 4 の置き換え）。

**難易度**: 実装 5 ／ レビュー 5。**推奨モデル**: 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）。**ビルド**: `npm run test:obs` の中の build だけ（`main.js` はコミットしない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 [実機 E2E] ライブプレビューで見出し 2 の行にカーソルを置いても（0.3 秒後）その行の .cm-formatting-header が DOM に無いか offsetWidth 0 で、# が見えない
- [ ] #2 [実機 E2E] 見出し 2 の題の左端が、カーソルが別の行にあるときと置いたときで 0.5px 以内に同じで、2 秒後も動かない
- [ ] #3 [実機 E2E] 見出し 1 の行にだけ mw-h1 が付き、背景の計算値が --mw-accent の 12% の混色で、見出し 2・3 の行には mw-h1 が無い
- [ ] #4 [実機 E2E] Ctrl+Q のソースモードでは # が見える（.cm-formatting-header の offsetWidth が 0 より大きい）。差し込みの中の見出しの行でも、ライブプレビューで # が見えない
- [ ] #5 [実機 E2E] 差し込みのヘッダーのボタンが 開く ↗ だけで、mw-include-toggle・mw-include-change・mw-include-choose* が 0 個、高さ 22px ±1px・字 11px
- [ ] #6 [実機 E2E] 呼ぶ側の囲みの行にカーソルを置くと mw-include-fence-line が出て、[[…]] の文字を別の先に書き換えると mw-include-label が新しい先に変わり、Ctrl+Z で囲みの行が戻る
- [ ] #7 [置き換え] editor-20261130.e2e.ts の場面 ⑦ と include-head.e2e.ts の場面 1〜4・6 の置き換えの対応（前 → 後・消した理由）が実装メモに表であり、消した確かめの数より新しい確かめの数が少なくなっていない（レビューが数える）
- [ ] #8 [静的] 3 つの spec（editor-20261201・editor-20261130・include-head）が 1 つずつ単独で通り、各回の前の ps -eo pid,args | grep "[w]dio run" | wc -l が 0 だった記録が実装メモにある。npm run check が終了コード 0
<!-- AC:END -->
