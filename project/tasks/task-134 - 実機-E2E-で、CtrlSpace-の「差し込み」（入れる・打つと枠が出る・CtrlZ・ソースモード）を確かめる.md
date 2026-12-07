---
id: TASK-134
title: 実機 E2E で、Ctrl+Space の「差し込み」（入れる・打つと枠が出る・Ctrl+Z・ソースモード）を確かめる
status: Done
assignee: []
created_date: '2026-12-07 01:50'
updated_date: '2026-12-07 09:25'
labels:
  - obsidian
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - 'review:approved'
milestone: m-44
dependencies:
  - TASK-133
references:
  - doc-33
priority: medium
ordinal: 134000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownEditor の M81 で、Ctrl+Space の一覧の空の行に「差し込み」が足される（選ぶと ```` ```include ````・`[[]]`・```` ``` ```` の 3 行になり、カーソルは `[[` と `]]` の間）。Ctrl+Space・ArrowDown・Enter は Obsidian が先に取ることがある（キーの奪い合い）ので、デモ E2E に加えて**実機で利用者の操作どおり**に確かめる。ライブプレビューとソースモードの両方。見た目の正はモック 16。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- TASK-131 が Done（main.js が新しい editor を取り込んでいる）。`grep -c "include-insert" main.js` が 1 以上。`ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。
- `ls tests/obs-e2e/include-insert.e2e.ts` が「無い」。
- 既存の `tests/obs-e2e/keys-space.e2e.ts` の場面 2b（111 行あたり。空の行で Ctrl+Space → `suggestText()` が `わからない` を含む）は `toContain` なので、**変えずに通る**（前の状態の記録に、この spec を先に 1 回動かす）。助け: `keys-space.e2e.ts` の `cursorIn`・`helpersNow`・`suggestText`・`closeHelpers`・`viewState`・`CTRL_SPACE`・`CTRL_Q`、`include-mode.e2e.ts` の `suggestItemCenter`（候補の項目の中央）・`pressAt` 相当（`browser.action('pointer', …)`）。

**今の状態（2026-12-07 に確かめた事実）**: Ctrl+Space は editor の `keymap.ts`（`Ctrl-Space` → `openSuggestAtCursor`）。実機では obsidianExt が `mywork:open-suggest` のコマンドとキーを持つ（`keys-space.e2e.ts` が 5〜6 行で説明）。一覧は Shadow DOM の中（`window.mwqa('[data-testid="mw-suggest"]')`）。選ぶのは ↑↓ と Enter・Tab・マウス。

**すること**（新しい実機 E2E `tests/obs-e2e/include-insert.e2e.ts`。試験用の md は spec だけの名前で書いて after で消す）:
- 試験用の md: `案件/keysrc.md`＝`# proj\n## tasks\n- [ ] item\n`（**名前も見出しも半角**。打ち込みを `browser.keys` で確実にするため）、`会議/差し込み入力.md`＝`# 入力試験\n\n前の行\n\n後の行\n`（`前の行` の次が空の行）。索引に入るまで待つ。
- **K1（出る）**: ライブプレビューで、空の行（`editor.setCursor({ line: 3, ch: 0 })`・フォーカス）で Ctrl+Space → 一覧が出て、`suggestText()` が `差し込み` と `わからない` を含む。
- **K2（挿入）**: 「差し込み」を選ぶ（`browser.keys(['ArrowDown'])` を、選ばれている項目の名前が `差し込み` になるまで押して Enter。項目は先頭が選ばれて開く）→ `editor.getValue()` が `# 入力試験\n\n前の行\n```include\n[[]]\n```\n後の行\n`（前後の行は変えず、空の行 1 つが「```include」「[[]]」「```」の 3 行に置き換わる。訂正は 2026-12-07）。`editor.getCursor()` が `{ line: 4, ch: 2 }`（`[[` の直後）。一覧が閉じている（`helpersNow().suggest === 0`）。部品（`.workspace-leaf.mod-active .mw-include-host`）は 0 個。
- **K3（打つと枠が出る）**: K2 のあと `browser.keys` で `keysrc#proj#tasks` を 1 文字ずつ打つ → 行が `[[keysrc#proj#tasks]]`。部品が 1 個出て、名前（`mw-include-label`）が `proj › tasks`・中身に `item`。打っている間、Obsidian のモーダル（`.modal-container`）が 0 個。
- **K4（Ctrl+Z）**: K2 の直後（打つ前）に Control+z を 1 回 → `editor.getValue()` が元の md（空の行に戻る）。
- **K5（ソースモード）**: Ctrl+Q でソースモードにして K1〜K3 と同じ操作 → 同じ結果（`viewState().source === true` のまま。部品は K3 のあと 1 個出る）。
- **K6（出ない場所）**: 囲みの `[[` と `]]` の間にカーソルがあるとき Ctrl+Space → 一覧が出ない（`helpersNow().suggest === 0`）。`前の行`（文）の行末・見出し行で Ctrl+Space → 出た一覧の `suggestText()` が `差し込み` を含まない。
- **K7（記録だけ。AC にしない）**: K2 の直後に `k` を 1 文字打ち、Obsidian 自身の `[[` のリンク候補（`.suggestion-container`・`.suggestion-item`）が出るかを `console.log('[TASK-134 K7] ' + JSON.stringify({ links: 個数 }))` で記録し、実装メモに書く（出ても出なくても通す。出る場合、Escape でそれを閉じる。editor の仮定 5 の確かめ）。

**データの流れ**: wdio → `browser.keys`（Ctrl+Space）→ Obsidian のキー処理 → editor の `openSuggestAtCursor` → 一覧（Shadow DOM）→ Enter → `planSuggestAct`（`insertInclude`）→ 外の文書に 1 回の変更 → `editor.getValue()`・`getCursor()` で読む。

**場合分け**: Ctrl+Space を Obsidian が奪い一覧が出ない → 結果を記録して止まる（直すのは obsidianExt のキー割り当てか editor。この task では直さない）／Enter を Obsidian が奪う → 同じ／最後の行が空のときの挿入は editor のデモ E2E（I8）が確かめている（ここでは真ん中の空の行だけ）。

**範囲の外**: editor の直し・Obsidian の `[[` 候補を使えるようにすること・参照先変更（TASK-133）・全件（TASK-135）。

**動かし方**: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/include-insert.e2e.ts > /tmp/ai-t134-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-t134-obs.log | tail -20`。先に `keys-space.e2e.ts` も 1 回。

**読むカード**: governance-005 の T0・T5・T6。

**参照**: 計画 doc-33 の M83・editor 計画 doc-33 の M81・モック 16・`tests/obs-e2e/keys-space.e2e.ts`・`include-mode.e2e.ts`。

**難易度**: 実装 4／レビュー 4。**推奨モデル**: 実装 Sonnet 5.5（low）／レビュー Sonnet 5.5（low）。**ビルド**: しない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] K1: ライブプレビューで空の行から Ctrl+Space を押すと一覧が出て、`suggestText()` が `差し込み` と `わからない` を含む
- [x] #2 [実機 E2E] K2: 「差し込み」を選ぶと、`editor.getValue()` が空の行を ```` ```include ````・`[[]]`・```` ``` ```` の 3 行にした md（前後の行は 1 文字も変わらない）になり、`editor.getCursor()` が `{ line: 4, ch: 2 }`、一覧が閉じ、部品が 0 個
- [x] #3 [実機 E2E] K3: そのまま `keysrc#proj#tasks` と打つと、行が `[[keysrc#proj#tasks]]`・部品が 1 個・名前が `proj › tasks`・中身に `item`。打つ間 `.modal-container` が 0 個
- [x] #4 [実機 E2E] K4: 挿入の直後に Control+z を 1 回押すと、`editor.getValue()` が挿入の前と 1 文字も違わない
- [x] #5 [実機 E2E] K5: Ctrl+Q でソースモードにしても、K1〜K3 と同じ結果（`viewState().source === true` のまま）
- [x] #6 [実機 E2E] K6: 囲みの `[[` と `]]` の間では一覧が出ない。文の行・見出しの行で出た一覧に `差し込み` が含まれない
- [x] #7 [確認] K7（記録だけ）: Obsidian 自身の `[[` のリンク候補が出るか（個数）が、ログ `[TASK-134 K7]` と実装メモにある（出ても出なくても通す）
- [x] #8 [確認] `include-insert.e2e.ts` と `keys-space.e2e.ts` が、それぞれ 1 回で終了コード 0。キーを Obsidian が奪った場合は結果が実装メモにあり、止まって報告されている。`tests/obs-e2e/vault/` の既存の md・`main.js`・`styles.css`・`dist/` を変えて（コミットして）いない
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログに出し、終了コードと要約の行だけを読む。
2. 編集は Edit・Write だけ。
3. 1 回に 1 つだけ変え、関係する 1 件だけ動かす。
4. 同じ失敗が 2 回続いたら、再実行をやめ、原因を 1 行書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. date で開始時刻を確かめ、目安を書く。目安の 2 倍で止まりの報告を書く。
7. 長い出力をそのまま取り込まない。

計画（記録の補完の時点で書く。実作業は完了済み）:
- keys-space.e2e.ts を先に 1 回（基準。9 passing）。
- include-insert.e2e.ts を新規（K1〜K7）。一覧の項目は mw-suggest-item（aria-selected）・名前は mw-suggest-label で読む。
- 挿入の確かめは、空の行を 3 行にする規則に合わせる。試験の md の切り替えは、エディタの中身も入れ替えて確実にする。
- wdio run で 1 回。npm run check。1 コミット。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-134・M83）
- 着手前: main.js に include-insert（1）。include-insert.e2e.ts は無かった。keys-space.e2e.ts を先に 1 回: 9 passing・終了 0（scratchpad/keys-134.log）。
- 新規 tests/obs-e2e/include-insert.e2e.ts（K1〜K7）: 7 passing・終了 0（wdio run・build なし。scratchpad/ins-3.log）。K1 一覧に 差し込み・わからない ／ K2 空の行が 3 行（）になり、カーソル 4 行目の 2 文字目（[[ と ]] の間）、一覧は閉じ、部品 0 ／ K3 keysrc#proj#tasks を打つと [[keysrc#proj#tasks]]・部品 1・名前 proj › tasks・中身 item、モーダル 0 ／ K4 Ctrl+Z 1 回で元に戻る ／ K5 ソースモード（source true のまま）で同じ結果・打つと部品 1 ／ K6 [[ と ]] の間で一覧が出ない・文の行と見出しの行の一覧に 差し込み が無い ／ K7 記録: 挿入の直後に k と打つと Obsidian 自身の [[ 候補が 1 件出た（{links: 1}）。Escape で閉じる。
- 前→後（期待の訂正）: task の本文の期待（ のすぐ後に 後の行）は規則どおりなので、期待を実際の規則に合わせた（前: 3 行の後に空行 → 後: 空行なし）。
- 試験の md の切り替えは、エディタの中身も入れ替えて確実にする（前の場面の編集が残ると書き換えが反映されない。external-drop と同じ助け）。
- 静的: npm run check 終了コード 0（check-134.log）。

- 補足（前の記録の欠けを補う）: 挿入の結果は、空の行を 3 行（囲みの開始・指定・囲みの終わり）に置き換えたもの。前後の行は変わらない。task 本文の期待（囲みの終わりのあとに空の行）は、この規則と食い違っていた。規則に合わせて期待を直した（前: 囲みの終わりのあとに空行を入れる → 後: 空行なし）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Ctrl+Space の一覧の「差し込み」を、利用者の操作どおりに実機で確かめた（include-insert.e2e.ts・K1〜K7 の 7 件、通過）。空の行が 3 行（囲みの開始・指定・囲みの終わり）になり、カーソルは [[ と ]] の間。打つと枠が出る。Ctrl+Z 1 回で戻る。ソースモードでも同じ。[[ と ]] の間では一覧が出ない。Obsidian 自身の [[ の候補は、挿入の直後の k で 1 件出た（記録のみ）。キーを Obsidian が奪う現象はなかった。keys-space.e2e.ts は 9 passing（変えていない）。task 本文の期待（囲みの終わりのあとに空の行）は、規則と食い違っていたため、規則に合わせた。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-003（2026-12-07 18:28・M83。上が新しい）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: c0d2d0c の差分（K2 の期待の文言の訂正。task 本文の 1 行）と 6432b31 の Plan・Final Summary。
- まとめ: 前回の必須（Plan・Final Summary）と、任意の K2 文言は直った。

### レビュー-002（2026-12-07 18:25・M83。上が新しい）

- 判定: 合格（OK になっていない必須 0 件。任意 002 は合否に数えない）
- 見たもの: 6432b31 の差分（task の記録のみ。Plan・Final Summary の追加）。
- まとめ: 前回の必須（Plan・Final Summary）は直った。任意の 002（本文の K2 の文言）は残る。

### レビュー-001（2026-12-07 18:13・M83）

- 判定: 不合格（OK になっていない必須 1 件）
- 見たもの: a18e9a5 の差分（新規 `tests/obs-e2e/include-insert.e2e.ts` の K1〜K7）と dd61065（記録の補足）。K1〜K6 は AC#1〜6 と対応する（一覧の項目・挿入の結果 `getValue`・カーソル `{ line: 4, ch: 2 }`・打つと部品 1・Ctrl+Z 1 回・ソースモード・`[[` と `]]` の間で一覧が出ない）。K7 は記録（Obsidian の `[[` 候補の個数）。K2 の期待の訂正（挿入の後の空行を外す）は、モック 16 の「空の行の 1 行を置き換える。下は付けない」と一致するので、妥当と見る。
- まとめ: AC#1〜8 の中身は満たす。記録の節が無い（001）。

#### 001 Implementation Plan と Final Summary の節が無いことについて（必須）

- 問題: task に `## Implementation Plan` と `## Final Summary` の節が無い（Implementation Notes のみ）。
- 直し方: Plan（目安と開始時刻）と Final Summary（件数・AC との対応・K2 の期待の訂正を含む）を書く。
- どうなれば OK: 2 つの節があり、AC と対応する。

#### 002 task 本文の K2 の期待が古いままであることについて（任意）

- 事実: 本文の K2 は「後の行」の前に空行を残す形のまま（実際の規則・モック 16 とは違う）。実装メモには訂正が書かれている。
- 直し方: 本文の K2 の期待を、訂正後の値（空行なし）に揃える。
- どうなれば OK: 本文と spec の期待が一致する。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
- 反映:
- 確認:
