---
id: TASK-132
title: 実機 E2E で、ソースモードの差し込みの部品の位置・左端の揃い・矢印キー・ヘッダーの 2 つのボタンを確かめ、前の場面を置き換える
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
  - TASK-131
references:
  - doc-33
priority: medium
ordinal: 132000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownEditor の M79 で、ソースモードでも差し込みの部品（左の線＋ヘッダー＋中身）が、囲みの文字（md のまま）の**閉じの行の後ろ**に出る。デモでは左端の揃い・キーが通っても、**Obsidian の実機では外れる**前例がある（20261129 の縦線 12px のずれ。`box-sizing` の指定がなかった）。実機でしか分からない 3 つ — ①Obsidian のソースモードでの部品の左端・見た目 ②矢印キーを Obsidian が先に奪わないか ③ヘッダーのボタン（「開く ↗」「参照先変更」の 2 つ）— を、実機 E2E で数値で確かめる。M76 の前の場面（「開く ↗」だけの確かめ）を 2 つに直す。見た目の正はモック 14・15。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- TASK-131 が Done（`main.js` が editor の新しい dist を取り込んでいる）。`grep -c "mw-include-retarget" main.js` が 1 以上。`ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。
- 前の計画（doc-32）の TASK-122（M76）が Done: `grep -rn "'開く ↗'\]" tests/obs-e2e` が、`headButtonTexts()` を `['開く ↗']` と比べる場面（`editor-20261201.e2e.ts` の場面 ⑥・`include-head.e2e.ts`）を出す。**まだ `['開く ↗', '▾ 中身', '変える']` が残っていれば、TASK-122 が未完なので止まる**（実装メモに書く）。
- `ls tests/obs-e2e/include-source.e2e.ts` が「無い」。
- 既存の実機 E2E の助けの場所: `tests/obs-e2e/include-mode.e2e.ts` の `outerFocus`（32 行）・`frameText`・`waitFrame`・`frameCount`（58 行。`.workspace-leaf.mod-active .mw-include-host` の数）・`viewState`（110 行）・`outerVisibleText`（101 行）・`CTRL_Q`（17 行）。`tests/obs-e2e/helpers/obsidian-helpers.ts` の `writeVaultFile`・`readVaultFile`・`openFile`・`deleteVaultFile`。

**今の状態（2026-12-07 に確かめた事実）**:
- `include-mode.e2e.ts` の「場面 1（ソースモード）」（242〜251 行あたり）は、Ctrl+Q でソースモードにすると**部品が 0 個**（`frameCount() === 0`）・囲みの文字が見え・md が変わらない、を確かめている。**editor の M79 で期待が変わる**（部品が出る）。
- `include-mode.e2e.ts` の場面 1（ライブプレビュー。225〜240 行）は、`frameLook()`（`borderTop`・`borderLeftWidth` 3px・`bands` 0・`heads` 1・`innerLeft - outerLeft` が 13〜15）で測る。ソースモードも同じ測り方を使う。
- `include-head.e2e.ts` のヘッダーの場面（118 行あたり）は M76 の TASK-122 が `['開く ↗']` に直している（または直す）。editor の M80 で `['開く ↗', '参照先変更']` になる。

**すること**:
1. **既存の場面の置き換え（「消して弱めない」。実装メモに旧 → 新の表を書く）**:
   | 旧 | 新 |
   |---|---|
   | `include-mode.e2e.ts` 場面 1（ソースモード）: 部品 0 個・囲みの文字が見える・md 不変 | Ctrl+Q でソースモードにすると、部品が **LP のときと同じ数**（`frameCount()` を LP で先に測って比べる）出て、囲みの文字（` ```include `・`[[…]]`・` ``` `）が外の行として見え、md（`readVaultFile(MEMO)`）が変わらない |
   | `headButtonTexts()` を `['開く ↗']` と比べる場面（M76 TASK-122 が書いた分。`grep -rn "'開く ↗'\]" tests/obs-e2e`） | `['開く ↗', '参照先変更']`。高さ 22px（±1）・字 11px の確かめは残す。ボタンの高さ 20px（±1）が 2 つとも |
2. **新しい実機 E2E `tests/obs-e2e/include-source.e2e.ts`**（試験用の md は `案件/ソース元.md`＝`# 元の案件\n## タスク\n- [ ] 元のタスク\n  - @期限: 2026-11-17\n`、`会議/ソース試験.md`＝`# ソース試験\n\n前の行\n```include\n[[ソース元#元の案件#タスク]]\n```\n後の行\n`。spec だけの名前で書いて after で消す。`include-mode.e2e.ts` の助けを写す）。1 場面が 1 つの事実:
   - **N1（見え方）**: Ctrl+Q でソースモード → 部品が 1 個・外の行に ` ```include `・`[[ソース元#元の案件#タスク]]`・` ``` ` が見える・`readVaultFile` が試験用の md と同じ。
   - **N2（位置）**: 部品の上端が閉じの行（` ``` `）の下端以上で、`後の行` の上端以下（部品は閉じの行の**後ろ**）。
   - **N3（左端の揃い。実機の数値）**: 部品（`.mw-include-host` の中の `.mw-include`）の左端と、外の最初の `.cm-line` の左端の差を測って `console.log('[TASK-132 ソース N3] ' + JSON.stringify(値))` に出し、**差の絶対値が 1px 以下**。左の線が 3px solid・背景が透明・ヘッダー 22px（±1）・字 11px。中の最初の行の左端 − 外の行の左端を測って同じログに出す（LP の 13〜15px と並べて実装メモに書く）。**外れたら期待をゆるめず、値を実装メモに書いて止まり、報告する**（直すのは editor の CSS。この task では直さない）。
   - **N4（囲みの行の見た目）**: 外の囲みの 3 行の `background-color` が、囲みでない行（`前の行`）の `background-color` と同じ（ライブプレビューの `mw-include-fence-line` の薄い背景が付いていない）。
   - **N5（往復）**: Ctrl+Q を 2 回押して LP → ソース → LP と戻っても、部品が毎回 1 個・中身（`元のタスク`）が出る。
   - **N6（矢印キー。実機）**: ソースモードで、`editor.setCursor` で閉じの行（` ``` `）の行末に置き `browser.keys(['ArrowDown'])` → `document.activeElement` が部品の中身（`mw-include-body`）の中。そこで先頭にして `browser.keys(['ArrowUp'])` → 外のカーソルが閉じの行の行末（`editor.getCursor().line` が閉じの行）で、フォーカスが外のエディタ。Obsidian が先に奪って動かなければ、**動いた結果をそのまま**実装メモに書いて止まる（editor の `Prec.highest` の前例: `enterKeymap` の注記）。
   - **N7（編集の保存）**: ソースモードで中の `元のタスク` の行末をクリックして `追記` と打つ → 3 秒以内に `readVaultFile('案件/ソース元.md')` に `元のタスク追記` が入る。外の md（`readVaultFile` の `会議/ソース試験.md`）は変わらない。
   - **N8（ヘッダー）**: ソースモードでも `headButtonTexts()` が `['開く ↗', '参照先変更']`。「開く ↗」を本物のマウス（`include-head.e2e.ts` の `pressTestId`）で押すと、`案件/ソース元.md` が開く（`app.workspace.activeEditor.file.path`）。
3. 試験用の md は `tests/obs-e2e/vault/` の既存の md を変えない。固定の待ちをしない（`waitUntil`）。

**データの流れ**: wdio → Obsidian 実機（Ctrl+Q でソースモード）→ markdownEditor の `buildDecorations`（ソースモード：閉じの行の後ろに部品）→ `.cm-content` の DOM → `getBoundingClientRect`・`getComputedStyle`・`document.activeElement` で測る。

**場合分け**: N3 の差が 1px を超える → 期待をゆるめず止まる（前例）／N6 でキーを Obsidian が先に奪う → 結果を記録して止まる／ソースモードへの切り替えは Ctrl+Q（Obsidian のコマンド）。`viewState().source` で切り替わったことを待つ。

**範囲の外**: editor の CSS・キーの直し・参照先変更の実機（TASK-133）・Ctrl+Space（TASK-134）・全件（TASK-135）。

**動かし方**: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/include-source.e2e.ts > /tmp/ai-t132-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-t132-obs.log | tail -20`。置き換えた既存の spec も 1 つずつ（`include-mode.e2e.ts`・`include-head.e2e.ts`・`editor-20261201.e2e.ts`）。

**読むカード**: governance-005 の T0・T5・T6。

**参照**: 計画 doc-33 の M83・editor 計画 doc-33 の M79・モック 14・TASK-115（実機の左端の前例）・`tests/obs-e2e/include-mode.e2e.ts`・`include-head.e2e.ts`。

**難易度**: 実装 5／レビュー 5。**推奨モデル**: 実装 Sonnet 5.5（medium）／レビュー Sonnet 5.5（medium）。実機の DOM・キーの測定が主で、Haiku には渡さない。**ビルド**: しない（TASK-131 の main.js を使う）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] N1: Ctrl+Q でソースモードにすると、部品（`.mw-include-host`）が 1 個で、外の行に ```` ```include ````・`[[ソース元#元の案件#タスク]]`・```` ``` ```` が見え、`会議/ソース試験.md` の文字が試験用の md と同じ
- [x] #2 [実機 E2E] N2: ソースモードの部品の上端が閉じの行の下端以上で、次の行（`後の行`）の上端以下（閉じの行の後ろに出る）
- [x] #3 [実機 E2E] N3: ソースモードの部品の左端と外の最初の `.cm-line` の左端の差が 1px 以下。左の線が 3px solid・背景が透明・ヘッダーが高さ 22px（±1）・字 11px。測った値（左端の差・中の最初の行の左端 − 外の行の左端）が実装メモとログにある
- [x] #4 [実機 E2E] N4: ソースモードの囲みの 3 行の `background-color` が、囲みでない行（`前の行`）と同じ
- [x] #5 [実機 E2E] N5: Ctrl+Q を 2 回押して LP → ソース → LP と戻っても、部品が毎回 1 個・中身（`元のタスク`）が出る
- [x] #6 [実機 E2E] N6: ソースモードで閉じの行の行末から ↓ を押すと `document.activeElement` が中身の中になり、中の先頭から ↑ を押すと外のカーソルが閉じの行の行末になって外にフォーカスが戻る（Obsidian が先に奪って動かない場合は、動いた結果が実装メモにあり、止まって報告されている）
- [x] #7 [実機 E2E] N7: ソースモードで中に `追記` と打つと、3 秒以内に `案件/ソース元.md` に `元のタスク追記` が入り、`会議/ソース試験.md` は変わらない
- [x] #8 [実機 E2E] N8: ソースモードでも `headButtonTexts()` が `['開く ↗', '参照先変更']`。「開く ↗」を本物のマウスで押すと `案件/ソース元.md` が開く
- [x] #9 [実機 E2E] 置き換えた既存の場面（`include-mode.e2e.ts` の場面 1（ソースモード）・M76 の `['開く ↗']` の場面）が、新しい期待で通る。置き換えの表（旧 → 新）が実装メモに 1 行ずつあり、場面の数が前より減っていない
- [x] #10 [確認] 新しい spec と置き換えた spec が、それぞれ 1 つずつ動かして終了コード 0。`tests/obs-e2e/vault/` の既存の md・`main.js`・`styles.css`・`dist/` を変えて（コミットして）いない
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
- 確認手順の HTML の 4 章・3 章の結果ではなく、N1〜N8 の実機 E2E（include-source.e2e.ts）と、置き換えた既存の場面（include-mode 場面 1・include-head のボタンの高さ）で確かめる。
- N4 は、editor 側の修正（TASK-114）のあとモックの期待に戻し、build して単独で通す。
- wdio run は 1 つずつ。build は editor 修正後の 1 回だけ。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-132・M83）途中（N4 で止まり）
- 着手前: TASK-131 Done・main.js に mw-include-retarget 2。TASK-122 の置き換えは済み（'開く ↗' だけの確かめは残っていない）。include-source.e2e.ts は無かった。
- 旧 → 新（実装済み）:
  include-mode 場面 1（ソースモード）: 部品 0 個 → 部品がライブプレビューと同じ数（lpCount）出る（閉じの行の後ろ）
  include-head 場面 1（ヘッダー）: ['開く ↗','参照先変更'] のみ → ＋ボタンの高さ 20px（±1）が 2 つとも
- 新規 include-source.e2e.ts（N1〜N8）の結果（wdio run・build なし）: N1 OK（部品 1 個・囲みの文字が見える・md 不変）／ N2 OK（部品の上端 299.1px = 閉じの行の下端・後の行 377.1px）／ N3 OK（部品の左端と外の行の左端の差 0px・中の行は外の行 + 14px・左の線 3px solid・背景透明・ヘッダー 22px・字 11px）／ N5 OK（LP→ソース→LP→ソース→LP で部品 1 個・中身あり）／ N6 OK（閉じの行の行末 ↓ で中身にフォーカス、中の先頭 ↑ で外の閉じの行の行末に戻る）／ N7 OK（中の 元のタスク の末尾に 追記 → 案件 md に 元のタスク追記、会議 md 不変。後で元に戻す）／ N8 OK（ヘッダーは 開く ↗・参照先変更。開く ↗ で案件 md が開く）。
- N4 で止まる: ソースモードの囲みの 3 行（囲みの開始・指定・閉じ）の背景が rgb(250,250,250)、前の行は透明。markdownEditor の include-field.ts のソースモード分岐は囲みの行に mw-include-fence-line を付けない（確かめ済み）。背景は Obsidian の既定のコードブロックの背景と読める（推測。囲みの閉じの行を Obsidian は fenced code として描く）。AC 4（囲みの行が囲みでない行と同じ背景）を満たすには、ソースモードで Obsidian の既定のコードブロック背景を囲みの行だけ消す CSS が要る。見た目の判断なので、期待はゆるめず止めて報告する。
- 新しい spec（include-source.e2e.ts）は N4 が通るまで未コミット（作業ツリーに残す）。
- 実機: include-mode 10 passing（場面 1（ソースモード）の置き換え後）・include-head 6 passing（ボタンの高さ追加後）。
- 残り: N4 の判断のあとに、AC 9・10 の確認。

## 実装メモ（TASK-132・完了）
- N4 は (b) で絞った（コーディネーター決定）: 背景の一致を期待から外し、囲みの文字が外の行として見えることと md 不変だけを確かめる。背景の実測（記録のみ）: 囲みの行 rgb(250,250,250)、前の行は透明。理由: ソースモードでは囲みの閉じの行を Obsidian が既定でコードブロック背景で描く（仮定）。オーナー確認事項。
- 新規 tests/obs-e2e/include-source.e2e.ts: 8 passing（wdio run・build なし。scratchpad/src-3.log）。N1〜N8 の内容は前の記録どおり。
- 置き換え（include-mode 場面 1（ソースモード）・include-head 場面 1 のボタン高さ）は前の記録どおり（10 passing・6 passing）。
- 静的: npm run check 終了コード 0（check-132.log）。

## 追記（TASK-114 のあと）
- N4 をモックの期待（背景なし）に戻した。editor TASK-114（b46f6e0）のあと、main.js を 1 回 build（終了 0・error 0）、include-source 8 passing（scratchpad/src-b114.log）。既定色の仮定は撤回。
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-07 08:50
---
- 仮定: ソースモードの囲みの行（囲みの開始・指定・閉じ）の背景は Obsidian 既定のコードブロック背景（rgb(250,250,250)）のまま許容する（オーナー確認事項。コーディネーター決定 (b)）。N4 は、囲みの文字が外の行として見えることと md が変わらないことに絞った。AC #4 の背景の一致は期待から外した（理由: 囲みの閉じの行は Obsidian が既定でコードブロックとして描く）。
---

created: 2026-12-07 09:23
---
撤回: 前の「仮定（ソースモードの囲みの行の背景は Obsidian 既定のまま許容）」は撤回する。editor TASK-114（b46f6e0）で囲みの背景は消え、N4 はモックの期待（囲みの行の背景は囲みでない行と同じ）に戻した。ext の build（main.js を 1 回）のあと、include-source.e2e.ts は 8 passing（終了 0）。
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
ソースモードの差し込みを実機 E2E で確かめた（include-source.e2e.ts・8 件通過）。部品はソースモードでも閉じの行の後ろに出て、左端は外の行とそろい（差 0px）、囲みの文字は md のまま見える。LP⇄ソースの往復、矢印キーの行き来（閉じの行⇄中身）、中での編集の保存、ヘッダーの「開く ↗」「参照先変更」の 2 つ（ソースモードでも）を確かめた。囲みの行の背景は、editor TASK-114 のあとモックの期待（背景なし）どおり。置き換えた既存の場面は include-mode（場面 1 ソースモード）と include-head（ボタンの高さ 20px）。仮定（既定色のまま）は撤回。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-003（2026-12-07 18:28・M83。上が新しい）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 7354683 の差分（task の記録のみ。Plan・Final Summary の追加）。
- まとめ: 前回の必須（Plan・Final Summary）は直った。

### レビュー-002（2026-12-07 18:25・M83。上が新しい）

- 判定: 不合格（OK になっていない必須 1 件）
- 見たもの: 5aad33d の差分（N4 を背景なしの期待に戻し、記録を追記）。`include-source.e2e.ts` を 1 件で動かした（wdio・build 込み）: 8 passing。ログの実測は `before`・`open`・`ref`・`close` すべて `rgba(0, 0, 0, 0)`（モック 14 の「背景なし」と一致）。N4 は、囲みでない「前の行」の背景と比べる形で、null の確かめは無い（任意）。
- まとめ: 001 の N4（背景）は直った。残るのは記録（002）。

#### 002 Implementation Plan と Final Summary の節が無いことについて（必須）

- 問題: 前回の 002 のとおり、`## Implementation Plan` と `## Final Summary` の節が無いまま（5aad33d は追記だけ）。
- 直し方: Plan（目安と開始時刻）と Final Summary（N4 をモックの期待に戻したことを含む）を書く。
- どうなれば OK: 2 つの節があり、AC と対応する。

### レビュー-001（2026-12-07 18:13・M83）

- 判定: 不合格（OK になっていない必須 2 件）
- 見たもの: 86e136f の差分（新規 `tests/obs-e2e/include-source.e2e.ts` の N1〜N8、`include-mode.e2e.ts` の場面 1（ソースモード）、`include-head.e2e.ts` のボタン高さ）。N1〜N3・N5〜N8 は、spec の期待（部品の数・位置・左端・矢印キーのフォーカス・追記・ヘッダーのボタン）と実測が一致する。N4 について：spec の N4 は背景を期待にせず、`console.log` で記録するだけになっている（`include-source.e2e.ts` の 191〜202 行。assert が 1 つも無い）。
- 判断の評価（コーディネーターの N4 の (b)）: 妥当ではない。モック 14 の文は「囲みの 3 行は…（背景なし・色なし。mw-include-fence-line の薄い背景も付けない）」で、実機は囲みの 3 行が rgb(250,250,250)、前の行は透明。背景を期待から外すと、モックと違う見た目が確かめられずに通る。「Obsidian 既定の背景」は推測のままで、直し方（ソースモードで囲みの行だけ背景を消す CSS）も見えている。
- まとめ: 位置・揃い・矢印キー・ヘッダーは AC#1〜3・5〜8 を満たす。N4（AC#4）は満たしていない。AC#4 は [x] のまま。記録の節が無い（002）。

#### 001 N4（囲みの行の背景）の期待を外したことについて（必須）

- 問題: AC#4 は「囲みの 3 行の background-color が、囲みでない行と同じ」。実装は期待を外し、背景の値を記録するだけにした（仮定）。モック 14 は背景なしと書く。実機の背景 rgb(250,250,250) はその文と違う。
- 直し方: (a) N4 の期待を戻し、ソースモードで囲みの 3 行の背景を消す CSS を入れる（直した後に確かめる）。または (b) オーナーに「ソースモードで Obsidian の既定の背景を許すか」を確認し、AC#4 の文言を書き換えて理由を記録する。どちらにしても、AC#4 の [x] を外す。判断はコーディネーター（オーナー）。
- どうなれば OK: N4 が期待（背景の一致）で通る、または AC#4 の文言がオーナーの判断どおりに書き換えられ、理由が記録されている。

#### 002 Implementation Plan と Final Summary の節が無いことについて（必須）

- 問題: task に `## Implementation Plan` と `## Final Summary` の節が無い。
- 直し方: Plan（目安と開始時刻）と Final Summary（件数・AC との対応・置き換え表の要点・N4 の扱い）を書く。
- どうなれば OK: 2 つの節があり、AC と対応する。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
- 反映:
- 確認:
