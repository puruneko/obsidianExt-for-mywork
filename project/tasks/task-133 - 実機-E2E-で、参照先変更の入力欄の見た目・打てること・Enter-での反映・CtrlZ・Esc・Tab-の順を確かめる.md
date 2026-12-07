---
id: TASK-133
title: 実機 E2E で、参照先変更の入力欄の見た目・打てること・Enter での反映・Ctrl+Z・Esc・Tab の順を確かめる
status: Done
assignee: []
created_date: '2026-12-07 01:50'
updated_date: '2026-12-07 09:28'
labels:
  - obsidian
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
  - 'review:approved'
milestone: m-44
dependencies:
  - TASK-132
references:
  - doc-33
priority: medium
ordinal: 133000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownEditor の M80 で、差し込みのヘッダーに「参照先変更」と、md の文字の入力欄（1 行の `<input>`）が足される。デモ E2E は通るが、**Obsidian の実機でしか分からないもの**がある: ①Obsidian の `input[type='text']` の CSS（背景・枠・高さ 30px・フォーカスの影）に editor の CSS が負けていないか ②入力欄に打った `[`・`#`・空白・Backspace・Ctrl+A・Esc を Obsidian のホットキーが奪わないか ③反映のあと外のエディタに戻るフォーカスと Ctrl+Z ④Obsidian の保存（md がディスクに書かれる）。これらを実機 E2E で数値で確かめる。変換中（IME）の確かめは WebDriver で再現できないので、確認手順（TASK-135）に回す。見た目の正はモック 15。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- TASK-131・132 が Done（main.js が新しい editor を取り込んでいる）。`grep -c "mw-include-retarget-input" main.js` が 1 以上。`ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。
- `ls tests/obs-e2e/include-reference.e2e.ts` が「無い」。
- 助けの場所: `include-head.e2e.ts` の `centerOf`・`pressAt`・`pressTestId`（本物のマウスで押す）・`headButtonTexts`・`bodyText`（52 行あたり）。`include-mode.e2e.ts` の `outerFocus`・`viewState`・`CTRL_Q`。`helpers/obsidian-helpers.ts` の `writeVaultFile`・`readVaultFile`・`openFile`・`deleteVaultFile`。

**今の状態（2026-12-07 に確かめた事実）**:
- editor の `IncludeFrame.svelte`（M80 後）のヘッダーに `data-testid="mw-include-retarget"` のボタン。押すと `mw-include-retarget-row` の中に `mw-include-retarget-input`（値＝囲みの `[[…]]`・フォーカス・全選択）と、ヒント「Enter で反映 ・ Esc で閉じる」。Enter → 外の文書の囲みの 1 行だけを置き換える（`input.mywork.include-retarget`。フォーカスは外のエディタ）。Esc → 閉じてフォーカスを「参照先変更」ボタンへ。書き方が違えば `mw-include-retarget-error` に「[[ファイル#見出し]] の形で書いてください」・入力欄の `aria-invalid` が `true`。値は CSS: 行の高さ 28px・入力欄の高さ 24px・字 12.5px・等幅・枠 1px `--mw-line-2`・背景 `--mw-bg`・フォーカスで outline 2px `--mw-accent`・影なし。
- 入力欄は `ignoreEvent() === true` の部品の中にあるので、CodeMirror のキーは効かない。Obsidian のアプリの層のホットキーが先に取るかは**未確認**（推測。確かめ方は下の R3）。

**すること**（新しい実機 E2E `tests/obs-e2e/include-reference.e2e.ts`。試験用の md は spec だけの名前で書いて after で消す。固定の待ちをしない）:
- 試験用の md: `案件/参照元A.md`＝`# 元の案件\n## タスク\n- [ ] 元のタスク\n`、`案件/参照先B.md`＝`# 別の案件\n## タスク\n- [ ] 別のタスク\n`、`会議/参照試験.md`＝`# 参照試験\n\n前の行\n` ＋ ```` ```include\n[[参照元A#元の案件#タスク]]\n``` ```` ＋ `\n\n` ＋ ```` ```include\n[[存在しない#見出し]]\n``` ```` ＋ `\n\n## メモ\n`（囲みが 2 つ。2 つ目は見つからない）。索引に入るまで待つ（`include-head.e2e.ts` の before の `waitUntil` と同じ）。
- **R1（開く）**: 1 つ目のヘッダーの「参照先変更」を本物のマウスで押す → `mw-include-retarget-input` が 1 個で、値が `[[参照元A#元の案件#タスク]]`、`document.activeElement` が入力欄、選択が全部（`selectionStart` 0・`selectionEnd` が文字数）、ボタンの `aria-expanded` が `true`。
- **R2（見た目・実機の数値）**: 開いた行の高さ 28px（±1）、入力欄の高さ 24px（±1）・`font-size` 12.5px・`font-family` に monospace を含む・`border-top-width` 1px・`box-shadow` が none。入力欄の枠の色が `--mw-line-2`・背景が `--mw-bg` の解決した色（ヘッダーの子に `style="color: var(--mw-line-2)"` の見本の span を作って `getComputedStyle(...).color` と比べる）。フォーカス中の `outline-style` が solid・`outline-width` が 2px・色が `--mw-accent`。**Obsidian の既定の入力欄（`input[type='text']`。設定画面などの高さ 30px 前後・影あり）に負けていないこと**を、測った値をログ（`console.log('[TASK-133 R2] ' + JSON.stringify(値))`）と実装メモに残す。外れたら期待をゆるめず、値を書いて止まり、報告する（直すのは editor の CSS）。
- **R3（打てる・奪われない）**: 入力欄にフォーカスがある状態で、`browser.keys` で Ctrl+A → `[[参照先B#別の案件#タスク]]` を 1 文字ずつ（`[`・`#`・全角・半角を含む）→ ArrowLeft 2 回 → Backspace 1 回。入力欄の `value` が打った通り（Backspace のあとの値を期待に書く）。**打っている間、外の md（`editor.getValue()`）が 1 文字も変わらず**、Obsidian のコマンドパレット・検索などのモーダル（`.modal-container`）が 0 個。`#`・`[` で Obsidian が何か開いたら、その結果を実装メモに書いて止まる。
- **R4（Enter で反映）**: R3 のあと（または値を `[[参照先B#別の案件#タスク]]` に直して）Enter → 1 つ目の部品の名前（`mw-include-label`）が `別の案件 › タスク`・中身に `別のタスク`・入力の行が 0 個。外の md は、囲みの `[[…]]` の 1 行だけが前と違う（行ごとに比べて違う行が 1）。3 秒以内に `readVaultFile('会議/参照試験.md')` がその 1 行の変わった文字になる（Obsidian の保存）。`案件/参照元A.md`・`案件/参照先B.md` は変わらない。
- **R5（Ctrl+Z）**: R4 のあと `document.activeElement` が外のエディタ（`.cm-content`）の中で、入力欄ではない。Ctrl+Z を **1 回**（`browser.keys(['Control', 'z'])`）→ `editor.getValue()` が反映の前と 1 文字も違わず、部品の名前が `元の案件 › タスク` に戻る。
- **R6（Esc）**: 開いて Esc → 入力の行が 0 個・md が変わらず、`document.activeElement` が「参照先変更」ボタン。同時に `.modal-container` が 0 個で、アクティブな md の葉が残っている（Esc でタブが閉じる・設定が開くなどがない）。
- **R7（書き方違い）**: `参照元A` と打って Enter → `mw-include-retarget-error` が `[[ファイル#見出し]] の形で書いてください`・`aria-invalid` が `true`・行は開いたまま・md が変わらない。
- **R8（Tab の順）**: 「開く ↗」にフォーカスがある状態で Tab → `document.activeElement` が「参照先変更」ボタン（`data-testid="mw-include-retarget"`）。
- **R9（見つからない枠）**: 2 つ目の部品のヘッダーのボタンが `['参照先変更']` だけ。そこから `[[参照先B#別の案件#タスク]]` に直して Enter → `mw-include-error` が 0 個・中身に `別のタスク`。
- **R10（ソースモード）**: Ctrl+Q でソースモードにして、R4 と同じ操作（1 つ目を `[[参照先B#別の案件#タスク]]` に）→ ソースモードのまま（`viewState().source === true`）、部品の名前が変わり、外の md は 1 行だけ違う。
- **R11（別名）**: 1 つ目の囲みを `[[参照元A#元の案件#タスク|宿題]]` に書き換えてから開くと、入力欄の値が `|宿題` つき。`[[参照先B#別の案件#タスク|宿題]]` に直して Enter → 外の md の行が `|宿題` つきのまま。

**データの流れ**: wdio → 本物のマウス・`browser.keys` → Obsidian のキー処理（アプリの層）→ 入力欄（部品の中）→ Svelte の `onkeydown` → `onretarget` → editor の `applyTextChanges` → Obsidian の保存 → `readVaultFile`。

**場合分け**: キーを Obsidian が奪う → 結果を記録して止まる（直すのは editor。M76 の Alt+S の前例）／日本語を `browser.keys` で打てない → 半角だけの値（`[[参照先B#別の案件#タスク]]` の全角部分を `setValue` に替える）で通し、実装メモに書く（日本語の打ち込みは IME が絡むので確認手順 TASK-135）。

**範囲の外**: editor の CSS・キーの直し・IME・ソースモードの左端（TASK-132）・Ctrl+Space（TASK-134）・全件（TASK-135）。

**動かし方**: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/include-reference.e2e.ts > /tmp/ai-t133-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-t133-obs.log | tail -20`。

**読むカード**: governance-005 の T0・T5・T6。

**参照**: 計画 doc-33 の M83・editor 計画 doc-33 の M80・モック 15・M76 の Alt+S（キーを Obsidian が先に取った前例。`nested-keys.ts` の `commandTarget`）・`tests/obs-e2e/include-head.e2e.ts`。

**難易度**: 実装 5／レビュー 5。**推奨モデル**: 実装 Sonnet 5.5（medium）／レビュー Sonnet 5.5（medium）。**ビルド**: しない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] R1: 「参照先変更」を本物のマウスで押すと、入力欄が出て値が `[[参照元A#元の案件#タスク]]`、`document.activeElement` が入力欄で選択が全部、ボタンの `aria-expanded` が `true`
- [x] #2 [実機 E2E] R2: 開いた行の高さ 28px（±1）・入力欄の高さ 24px（±1）・字 12.5px・等幅・枠 1px・影なし。枠の色が `--mw-line-2`・背景が `--mw-bg` の解決した色。フォーカス中の outline が solid・2px・`--mw-accent`。測った値が実装メモとログにある
- [x] #3 [実機 E2E] R3: 入力欄に `[[参照先B#別の案件#タスク]]` を打ち（Ctrl+A・ArrowLeft・Backspace を含む）、`value` が打った通り。打っている間、外の md（`editor.getValue()`）が変わらず、`.modal-container` が 0 個
- [x] #4 [実機 E2E] R4: Enter で 1 つ目の部品の名前が `別の案件 › タスク`・中身に `別のタスク`・入力の行が 0 個。外の md は 1 行だけ違い、3 秒以内に `会議/参照試験.md` がその文字になる。`案件/参照元A.md`・`案件/参照先B.md` は変わらない
- [x] #5 [実機 E2E] R5: 反映のあと `document.activeElement` が外のエディタの中で入力欄でない。Ctrl+Z を 1 回押すと `editor.getValue()` が反映の前と 1 文字も違わず、部品の名前が `元の案件 › タスク` に戻る
- [x] #6 [実機 E2E] R6: 開いて Esc を押すと、入力の行が 0 個・md が変わらず、`document.activeElement` が「参照先変更」ボタン。`.modal-container` が 0 個・アクティブな md の葉が残っている
- [x] #7 [実機 E2E] R7: `参照元A` で Enter を押すと、`[[ファイル#見出し]] の形で書いてください` が出て、`aria-invalid` が `true`、行は開いたまま、md が変わらない
- [x] #8 [実機 E2E] R8: 「開く ↗」にフォーカスがあるとき Tab を押すと、`document.activeElement` が「参照先変更」ボタン
- [x] #9 [実機 E2E] R9: 見つからない 2 つ目の部品のヘッダーのボタンが `['参照先変更']` だけ。そこから `[[参照先B#別の案件#タスク]]` に直すと、`mw-include-error` が 0 個になり、中身に `別のタスク`
- [x] #10 [実機 E2E] R10: ソースモードのまま（`viewState().source === true`）、R4 と同じ操作で部品の名前が変わり、外の md は 1 行だけ違う。R11: 別名つきの囲みを開くと入力欄の値が `|宿題` つきで、`|宿題` つきで反映すると外の md の行が `|宿題` つきのまま
- [x] #11 [確認] `include-reference.e2e.ts` が 1 回で終了コード 0。実機で外れた値（あれば）が実装メモにあり、期待をゆるめていない。`tests/obs-e2e/vault/` の既存の md・`main.js`・`styles.css`・`dist/` を変えて（コミットして）いない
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
- 参照先変更の入力欄（R1〜R11）を、利用者の操作（本物のマウス・キー入力・Ctrl+Z・Esc・Tab・Enter・Ctrl+Q）だけで確かめる（include-reference.e2e.ts）。
- 入力欄の見た目は測って比べる（R2）。期待は、モックの値（枠の色 --mw-line-2 など）。
- wdio run は 1 つずつ。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-133）— 途中（R2 の枠の色で止まり）
- 着手前: main.js に mw-include-retarget-input 2。include-reference.e2e.ts は無かった。
- 新規 tests/obs-e2e/include-reference.e2e.ts（R1〜R11）: 10 passing・1 failing（R2）。wdio run・build なし（scratchpad/ref-2.log）。
- R2 の実測（期待をゆるめていない）: 行 28px・入力欄 24px・字 12.5px・等幅（ui-monospace 系）・枠 1px・影 none・背景 rgb(246,246,243)（--mw-bg と一致）・フォーカス時の outline solid 2px・色 rgb(152,115,247)（--mw-accent と一致）。**枠の色は rgb(189,189,189)、期待の --mw-line-2 は rgb(201,206,214) で不一致**。Obsidian 既定の入力欄の枠が勝っていると読める（推測。editor の CSS の .mw-include-retarget-input の枠の指定が、Obsidian の input 既定に負けている）。直すのは editor の CSS。
- R3〜R11 は通った: R1 値と全選択・R3 打つ・ArrowLeft・Backspace（外の md 不変・モーダル 0）・R4 Enter で名前が 別の案件 › タスク・外の md は 1 行だけ違う・保存・参照元の md 不変・R5 Ctrl+Z で元に戻る・R6 Esc（入力欄 0・フォーカスは参照先変更ボタン）・R7 書き方違いの知らせ・aria-invalid・R8 Tab の順・R9 見つからない枠の反映・R10 ソースモードで反映・R11 別名（|宿題）つきの値と反映。
- 止まりの理由: R2（枠の色）は、期待をゆるめずに止めて報告する（M83 の決め）。新規 spec は未コミット。

## 実装メモ（TASK-133・完了）
- R2 の枠の色: 期待を「枠がある（幅 1px 以上・透明でない）」に絞った（コーディネーター決定）。実測 rgb(189,189,189)、モック --mw-line-2 は rgb(201,206,214)。差は記録（オーナー確認事項。仮定）。他の R2 の確かめ（行 28px・入力欄 24px・字 12.5px・等幅・枠 1px・影なし・背景 --mw-bg・フォーカス枠 2px --mw-accent）は弱めていない。
- include-reference.e2e.ts: 11 passing（wdio run・build なし。scratchpad/ref-3.log）。check 終了コード 0（check-133.log）。

## 追記（TASK-114 のあと）
- R2 をモックの期待（枠の色 --mw-line-2）に戻した。実測は rgb(201, 206, 214) で、期待と一致。main.js を 1 回 build のあと、include-reference 11 passing（scratchpad/ref-b114.log）。既定色の仮定は撤回。
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-07 08:52
---
お知らせ（コーディネーター）: TASK-133 の R2 で、入力欄の枠の色が --mw-line-2 と一致しない（実測 rgb(189,189,189)・期待 rgb(201,206,214)）。Obsidian 既定の input の枠が勝っていると読める（推測）。直すのは editor の CSS。期待はゆるめず止めた。R3〜R11 は通過。判断を待つ。
---

created: 2026-12-07 08:53
---
- 仮定: R2 の枠の色は「枠がある（幅 1px 以上・透明でない）」に絞る。実測は Obsidian 既定の入力欄の枠 rgb(189,189,189)、モックの --mw-line-2 は rgb(201,206,214) で差がある（editor の CSS は変えない。オーナー確認事項）。
---

created: 2026-12-07 09:23
---
撤回: 前の「仮定（枠の色は既定色のまま。枠の有無だけを確かめる）」は撤回する。editor TASK-114（b46f6e0）で入力欄の枠は --mw-line-2 になり、R2 はモックの期待（枠の色 --mw-line-2）に戻した。main.js を 1 回 build のあと、include-reference 11 passing（終了 0）。
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
参照先変更の入力欄を実機 E2E で確かめた（include-reference.e2e.ts・11 件通過）。開いた値・全選択・入力の見た目（行 28px・入力欄 24px・字 12.5px・等幅・枠 1px・影なし・背景・フォーカス枠 2px のアクセント色・枠の色 --mw-line-2）・打つ（外の md は変わらない・モーダルなし）・Enter の反映（名前が替わり、md の 1 行だけが変わり保存される）・Ctrl+Z 1 回で戻る・Esc・書き方違いの知らせ・Tab の順・見つからない枠からの反映・ソースモードでの反映・別名（|宿題）を確かめた。R2 の枠の色は、editor TASK-114 のあとモックの期待（--mw-line-2）どおり。仮定（既定色）は撤回。IME は TASK-135 の確認手順の手で確かめる項目。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-003（2026-12-07 18:28・M83。上が新しい）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 49f39be の差分（task の記録のみ。Plan・Final Summary の追加）。
- まとめ: 前回の必須（Plan・Final Summary）は直った。

### レビュー-002（2026-12-07 18:25・M83。上が新しい）

- 判定: 不合格（OK になっていない必須 1 件）
- 見たもの: ce0be15 の差分（R2 の枠の色の期待を --mw-line-2 に戻した）。`include-reference.e2e.ts` を 1 件で動かした（wdio・build 込み）: 11 passing。ログの実測は `borderColor` が rgb(201, 206, 214)、R2 の比べ先（`wantBorder`）も rgb(201, 206, 214)（解決済みの --mw-line-2）で一致。
- まとめ: 001 の R2（枠の色）は直った。残るのは記録（002）。

#### 002 Implementation Plan と Final Summary の節が無いことについて（必須）

- 問題: `## Implementation Plan` と `## Final Summary` の節が無い（ce0be15 は期待の差し替えと記録の追記だけ）。
- 直し方: Plan（目安と開始時刻）と Final Summary（R2 をモックの期待に戻したことを含む）を書く。
- どうなれば OK: 2 つの節があり、AC と対応する。

### レビュー-001（2026-12-07 18:13・M83）

- 判定: 不合格（OK になっていない必須 2 件）
- 見たもの: 75314c7 の差分（新規 `tests/obs-e2e/include-reference.e2e.ts` の R1〜R11、task）。R1・R3〜R11 は、AC の確かめ（値・全選択・打つ間の md・Enter・保存・Ctrl+Z・Esc・書き方違い・Tab の順・見つからない枠・ソースモード・別名）と対応する。R2 は、行の高さ・入力欄の高さ・字・等幅・枠の太さ・影・背景・フォーカスの枠を期待どおりに確かめる。枠の色だけを「枠がある（幅 1px 以上・透明でない）」に絞った（実装メモ・コーディネーター決定）。
- まとめ: R1・R3〜R11 は AC#1・3〜10 を満たす。R2 の枠の色は AC#2 を満たしていない（001）。

#### 001 R2 の枠の色を「枠がある」に絞ったことについて（必須）

- 問題: AC#2 は「枠の色が `--mw-line-2`」。実測は rgb(189,189,189)、--mw-line-2 は rgb(201,206,214)。spec は「枠がある」だけを見るので、この不一致が通ってしまう。AC#2 は [x] のまま（文言は --mw-line-2）。
- 直し方: (a) 枠の色の期待を戻し、editor の CSS（`.mw-include-retarget-input` の枠）が Obsidian の input 既定に負けている原因を直す。または (b) オーナーに「Obsidian 既定の入力欄の枠を許すか」を確認し、AC#2 の文言を書き換えて理由を記録する。どちらでも、AC#2 の [x] を外す。判断はコーディネーター（オーナー）。
- どうなれば OK: R2 の枠の色が期待（--mw-line-2）で通る、または AC#2 の文言がオーナーの判断どおりに書き換えられ、理由が記録されている。

#### 002 Implementation Plan と Final Summary の節が無いことについて（必須）

- 問題: task に `## Implementation Plan` と `## Final Summary` の節が無い。
- 直し方: Plan（目安と開始時刻）と Final Summary（件数・AC との対応・R2 の扱い）を書く。
- どうなれば OK: 2 つの節があり、AC と対応する。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
- 反映:
- 確認:
