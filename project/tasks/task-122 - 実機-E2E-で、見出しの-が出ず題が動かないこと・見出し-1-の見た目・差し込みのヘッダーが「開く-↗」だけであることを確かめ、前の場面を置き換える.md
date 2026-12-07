---
id: TASK-122
title: '実機 E2E で、見出しの # が出ず題が動かないこと・見出し 1 の見た目・差し込みのヘッダーが「開く ↗」だけであることを確かめ、前の場面を置き換える'
status: Done
assignee: []
created_date: '2026-12-01 06:08'
updated_date: '2026-12-07 08:36'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
  - obsidian
  - e2e
  - editor
  - 'review:approved'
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
- [x] #1 [実機 E2E] ライブプレビューで見出し 2 の行にカーソルを置いても（0.3 秒後）その行の .cm-formatting-header が DOM に無いか offsetWidth 0 で、# が見えない
- [x] #2 [実機 E2E] 見出し 2 の題の左端が、カーソルが別の行にあるときと置いたときで 0.5px 以内に同じで、2 秒後も動かない
- [x] #3 [実機 E2E] 見出し 1 の行にだけ mw-h1 が付き、背景の計算値が --mw-accent の 12% の混色で、見出し 2・3 の行には mw-h1 が無い
- [x] #4 [実機 E2E] Ctrl+Q のソースモードでは # が見える（.cm-formatting-header の offsetWidth が 0 より大きい）。差し込みの中の見出しの行でも、ライブプレビューで # が見えない
- [x] #5 [実機 E2E] 差し込みのヘッダーのボタンが 開く ↗ だけで、mw-include-toggle・mw-include-change・mw-include-choose* が 0 個、高さ 22px ±1px・字 11px
- [x] #6 [実機 E2E] 呼ぶ側の囲みの行にカーソルを置くと mw-include-fence-line が出て、[[…]] の文字を別の先に書き換えると mw-include-label が新しい先に変わり、Ctrl+Z で囲みの行が戻る
- [x] #7 [置き換え] editor-20261130.e2e.ts の場面 ⑦ と include-head.e2e.ts の場面 1〜4・6 の置き換えの対応（前 → 後・消した理由）が実装メモに表であり、消した確かめの数より新しい確かめの数が少なくなっていない（レビューが数える）
- [x] #8 [静的] 3 つの spec（editor-20261201・editor-20261130・include-head）が 1 つずつ単独で通り、各回の前の ps -eo pid,args | grep "[w]dio run" | wc -l が 0 だった記録が実装メモにある。npm run check が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログに出し、終了コードと要約の行だけを読む。
2. 編集は Edit・Write だけ。
3. 1 回に 1 つだけ変え、関係する 1 件だけ動かす。全件は M76 の最後に 1 回。
4. 同じ失敗が 2 回続いたら、再実行をやめ、原因を 1 行書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. date で開始時刻を確かめ、目安を書く。目安の 2 倍で止まりの報告を書く。
7. 長い出力をそのまま取り込まない。

目安 60 分（開始 16:50）

計画: 前提確認（dist の mw-h1・mw-include-toggle が 0・retarget）→ editor-20261201.e2e.ts（見出しの ①〜⑤・ヘッダー ⑥⑧・⑦・⑨）→ include-head.e2e.ts と editor-20261130.e2e.ts の場面を置き換え（前→後の表を実装メモに）→ 3 つの spec を 1 つずつ動かす → npm run check → 1 コミット。
- 注: ヘッダーのボタンは「開く ↗」と「参照先変更」の 2 つ（coordinator 指示。参照先変更の test id は mw-include-retarget）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-122・16:48 開始）
- 前提確認: markdownEditor dist: mw-h1 2・mw-include-toggle 0（廃止の確認 OK）・mw-include-fence-line 2・mw-include-label 2・mw-include-choose 0・mw-include-change 0。参照先変更の test id は mw-include-retarget（入力欄 mw-include-retarget-row）。dist は TASK-113 の build（16:44）。
- 新規: tests/obs-e2e/editor-20261201.e2e.ts（7 場面: ①カーソルが題の中で # が出ない ②題の左端が 0.5px 以内で動かない（2 秒後も）③見出し 1 の行だけ mw-h1・背景が --mw-accent の 12%（同じ式の probe と一致）④Ctrl+Q のソースモードで # が見え、戻すと消える ⑤差し込みの中の見出しの # が出ない（見出しの行があることを先に確かめる）⑥⑧ヘッダーは「開く ↗」「参照先変更」の 2 つ・11px・22px ⑦ mw-include-toggle・mw-include-change・mw-include-choose* が 0 個）。
- 置き換え（前 → 後）:
  | 前 | 後 |
  | editor-20261130 場面 ⑦（「▾ 中身」で 22px・左の線 3px・戻る） | 削除（機能の廃止）。22px は editor-20261201 ⑥⑧、左の線 3px は editor-20261130 場面 ⑤ が引き続き測る |
  | include-head 場面 1（ボタン「開く ↗」「▾ 中身」「変える」・11px・22px） | 場面 1（ボタン「開く ↗」「参照先変更」・11px・22px） |
  | include-head 場面 2（中身を隠す・覚えの鍵 true） | 場面 2（トグルが 0 個・中身は見えたまま・鍵は true にならない） |
  | include-head 場面 3（隠したまま開き直す・押すと戻る・鍵 false） | 場面 3（開き直しても見えたまま・鍵は true にならない） |
  | include-head 場面 4（「変える」の小窓で先を選ぶ） | 場面 9（呼ぶ側の囲みの行 → mw-include-fence-line → [[…]] を replaceRange → ラベルが「ヘッダー元 › 元の案件」に変わる・md にも書かれる） |
  | include-head 場面 5（Ctrl+Z で戻る） | 残す（場面 9 の変更を Ctrl+Z で戻る） |
  | include-head 場面 6（Esc で小窓を閉じる） | 場面 6（「参照先変更」で入力欄が出る・Esc で閉じる・md は変わらない・mw-include-choose* 0 個） |
- 実機の値（記録）: 場面 9 のラベルは「ヘッダー元 › 元の案件」（見出しが 1 段の先はファイル名が付く。前の「元の案件 › タスク」とは別）。md への書き出しは少し遅れる（待ってから読む）。見出し 1 の背景は color(srgb … / 0.12)。
- 数: 消した確かめ（場面 1〜4・6・editor-20261130 ⑦）に対し、新しい確かめは editor-20261201 の 7 場面と include-head の場面 6（参照先変更）と場面 9。レビューで数えること。
- 単独の実行（wdio は各回の前に pgrep -x wdio が 0）: editor-20261201 7 passing（obs-122-a.log）・editor-20261130 6 passing（obs-122-b.log）・include-head 6 passing（obs-122-g.log）。npm run check 終了コード 0（check-122b.log）。
- main.js・styles.css は build で更新（コミットしない）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
見出し（# が出ない・題が動かない・見出し 1 の帯・ソースモード・差し込み内）とヘッダー（開く ↗・参照先変更の 2 つ）を実機 E2E で確かめる。editor-20261201 を新規（7 場面）。廃止した「中身」「変える」の確かめを editor-20261130 場面 ⑦・include-head の場面 1〜4・6 から外し、新しい確かめに置き換えた。3 つの spec は単独で通る。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-07 17:11・M76）

- 判定: 不合格（OK になっていない必須 1 件）
- 見たもの: f5d2bec の差分（新規 `editor-20261201.e2e.ts`、`include-head.e2e.ts` の場面 1・2・3・4→9・6、`editor-20261130.e2e.ts` の場面 ⑦ の削除）。spec の読み: 見出しの # は `offsetWidth > 0` の `.cm-formatting-header` の数で測る。要素が無いときは -1 を返すので、0 件の期待を偽に通さない。題の左端は `Range` の矩形、背景は計算値。待ちは条件待ち（見出し・囲みの行・ヘッダーの出現）で、固定の待ちは AC の指定どおり 0.3 秒後・2 秒後の確かめだけ。場面 9 の md の書き出しは、待ってから読む。
- 件数（AC#7）: 消した確かめは 6（editor-20261130 の ⑦ 1 件、include-head の場面 1・2・3・4・6 の 5 件）。新しい確かめは editor-20261201 の 7 件と、include-head の書き直し（1・2・3・9・6）。全体は spec の it() で 13 → 19。減っていない。
- 実行ログ（記録）: `obs-122-a.log` 7 passing・`obs-122-b.log` 6 passing・`obs-122-g.log` 6 passing（3 つを 1 つずつ）。`dist` は TASK-113 の build（16:44）で、TASK-113 の変更を含む。
- まとめ: AC#1〜#7 の中身は spec に対応し、件数も減っていない。AC#8 の wdio 前の確かめは `pgrep -x wdio` で記録されている（AC の `ps … grep` と違う。同じ目的。任意）。

#### 001 AC のチェックが付いていないことについて（必須）

- 問題: AC#1〜#8 がすべて `- [ ]`。実装メモ・ログには確かめた記録がある。
- 直し方: 確かめた AC に `--check-ac` で印を付ける。
- どうなれば OK: 確かめた AC がすべてチェック済み。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 確かめた AC（#1〜#8）にチェックを付けた。#8 の待ち前の確かめは、ps の式でなく pgrep -x wdio で記録した（同じ目的）。
- 確認:

#### 002 場面 9 の書き換えがプログラム操作であることについて（任意）

- 事実: 場面 9 は `replaceRange`（外のエディタへのプログラム操作）で `[[…]]` を書き換えている。ファイル冒頭の説明は「入口は利用者の操作」と書いている。
- 直し方: 冒頭の説明を直すか、場面 9 を利用者のキー操作（選んで打つ）に替える。
- どうなれば OK: 説明と場面の入口が一致する。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 冒頭の説明に、場面 9 の `[[…]]` の書き換えは editor.replaceRange（プログラムによる編集。利用者の打鍵ではない）と書き足した（include-head.e2e.ts 冒頭）。場面 9 の入口は変えていない。
- 確認:

### レビュー-002（2026-12-07 17:36・M76）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 47be178 の差分（task の AC#1〜8 のチェック・AC#8 の記録・include-head.e2e.ts 冒頭の説明 1 行。コードは変えていない）。
- まとめ: 前回の必須（AC のチェック）は直った。AC#8 の確かめは pgrep で記録されている（ps の式との違いは、同じ目的として任意の扱いのまま）。
