---
id: TASK-82
title: Obsidian 実機の E2E で、差し込みの中が外のモード（ソースモード）に合い、サジェスト・ヘルパーが使えることを確かめる
status: Done
assignee: []
created_date: '2026-11-26 15:32'
updated_date: '2026-11-26 23:47'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - 'review:approved'
milestone: m-24
dependencies:
  - TASK-81
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - tests/obs-e2e/include.e2e.ts
  - tests/obs-e2e/source-mode.e2e.ts
  - tests/obs-e2e/keys-space.e2e.ts
  - tests/obs-e2e/helpers/obsidian-helpers.ts
  - tests/obs-e2e/helpers/shadow-query.ts
  - src/obsidian/nested-keys.ts
priority: high
ordinal: 82000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 差し込みの中のモード・キー・サジェストは、Obsidian の実機（Obsidian が自分のホットキーとして Ctrl+Space などを先に受け取り、外のエディタに対して動かす。`commandTarget` が中のエディタへ向ける）でしか確かめられない。要望（2026-11-26）の実機の確かめを、E2E で固定する。

**着手の前に確かめること**: TASK-81 が Done。`tests/obs-e2e/include.e2e.ts`（差し込みの枠の確かめ。冒頭 5〜38 行目の `SOURCE`・`MEMO`・`open`・`frameText`）・`source-mode.e2e.ts`（ソースモードの切り替え）・`keys-space.e2e.ts` 73〜146 行目（Ctrl+Space など）を読み、書き方をそろえる。E2E は AGENTS.md の形（`timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1`）で **1 ファイルずつ**動かし、全件は完了の前に 1 回。2 回続けて同じ失敗なら再実行をやめる（7 か条の 4・5）。Obsidian の実機の E2E は時間がかかる。

**すること（新しいファイル `tests/obs-e2e/include-mode.e2e.ts`）**: 試験用の md は `tests/obs-e2e/vault/` に足す（今あるファイルは消さない・書き換えない）: `案件/差し込み元.md`（`include.e2e.ts` が `writeVaultFile` で書く形でよい）と、それを差し込む `会議/差し込み試験.md`。次の場面:
1. ライブプレビューで差し込みの枠の中のエディタ（`.mw-include-body .cm-editor`）に `mw-source` の class がない。Ctrl+Q（Obsidian の「ソースモードの切り替え」。`view.getMode()`・`view.getState().source` で確かめる）でソースモードにすると、外の md の囲みの文字（` ```include `）が見え、その下に枠が出て、中のエディタに `mw-source` が付く。もう一度 Ctrl+Q でライブプレビューに戻ると、枠が囲みの置き換えに戻り、中は `mw-source` がない。
2. 中のエディタのタスクの行の終わりにカーソルを置いて Ctrl+Space（Obsidian の実際のキー送信。`browser.keys`）を押すと、サジェストの一覧（`mw-suggest`）が**中のエディタの位置で**開き、外のエディタの文書は変わらない。`@実施日時` を選ぶと日時ヘルパーが開き、決定すると 0.5 秒後に元のファイル（`案件/差し込み元.md`）に `@実施日時` が入る。
3. 中のエディタで Ctrl+Shift+Space・Alt+P・Alt+S・Alt+T が、外のエディタと同じに動く（4 つとも 1 場面ずつ。元のファイルの文字で確かめる）。
4. ソースモードのときも、中のエディタで Ctrl+Space の一覧が開く。

**見つけたとき**: 落ちる場面があれば、原因を調べる。原因が obsidianExt 側（`nested-keys.ts`・`editor-host.ts`・`styles.css`）なら直す。markdownEditor 側なら、直さず `## コミュニケーション` に `お知らせ` で書き（場面・期待・実際・推測した原因）、その場面は `it.skip` にせず、AC に「未達」と実装メモに書いて止める（指揮 AI が markdownEditor の AI に渡す）。

**範囲の外**: Alt+Q・チェックの循環（TASK-86）。日時ヘルパーの新しい画面（TASK-87）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `tests/obs-e2e/include-mode.e2e.ts` の場面 1（ライブプレビュー ⇄ ソースモードで、枠と中のエディタの `mw-source` が外に合う）が通る（Obsidian 実機の E2E）
- [x] #2 場面 2（中で Ctrl+Space → 一覧 → `@実施日時` → 日時ヘルパー → 決定 → 元のファイルに入る。外の文書は変わらない）が通る（Obsidian 実機の E2E）
- [x] #3 場面 3（中で Ctrl+Shift+Space・Alt+P・Alt+S・Alt+T）が通る（Obsidian 実機の E2E）
- [x] #4 場面 4（ソースモードの中で Ctrl+Space）が通る（Obsidian 実機の E2E）
- [x] #5 `tests/obs-e2e/include.e2e.ts`・`source-mode.e2e.ts`・`keys-space.e2e.ts` が通る（今の件数を減らさない。1 ファイルずつ）。全件の `npm run test:obs` は M31 の完了の前に 1 回（前から落ちる `meeting`・`context-click`・`source-mode` が、全件の中だけで落ちて単独で通るなら、既知の制限として実装メモに書く）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログは scratchpad に出し、終了コードと要約の行だけ読む。
2. ファイルの編集は Edit・Write だけ。sed -i・cat >・cat >>・ヒアドキュメントを使わない。
3. 1 回に 1 つ変え、関係するファイル 1 つだけ動かす。全件 test:obs は M31 の完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書く。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 120 分（開始 01:04）。目安の 2 倍を過ぎたら止まりの報告を書く。
7. 長い出力を取り込まない。

前提の確認: TASK-81 は実装済み（1dcf6c1。レビュー待ち）。markdownEditor の dist は 00:57（TASK-57 のビルドのあと）。markdownEditor のビルドはしない。

変えるもの:
a. tests/obs-e2e/include-mode.e2e.ts を新しく作る（Write）。フィクスチャ（案件/差し込み元.md・会議/差し込み試験.md）は before で writeVaultFile で書く（既存の include.e2e と同じ形。vault のほかの spec の一覧を変えないため、vault には足さない）。
b. 場面 1（ライブプレビュー ⇄ ソースモード。Ctrl+Q・mw-source・枠）→ 場面 2（中の Ctrl+Space の位置・@実施日時・決定で元のファイルに入る）→ 場面 3（中の Ctrl+Shift+Space・Alt+P・Alt+S・Alt+T を 1 場面ずつ）→ 場面 4（ソースモードの中で Ctrl+Space）。
c. 1 ファイルずつ: timeout 900 npm run test:obs -- --spec tests/obs-e2e/include-mode.e2e.ts。通るまで 1 回ずつ直す。
d. 既存の include.e2e.ts・source-mode.e2e.ts・keys-space.e2e.ts を 1 ファイルずつ（今の件数を減らさない）。
e. 最後に全件の test:obs を 1 回（前から落ちる meeting・context-click・source-mode は単独で通れば既知として実装メモに書く）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（2026-11-27 01:0x〜）:
- 前提: TASK-81 は実装済み（1dcf6c1・レビュー待ち）。markdownEditor の dist は 00:57（TASK-57 のビルドのあと）。markdownEditor はビルドしていない。
- 新しい spec: tests/obs-e2e/include-mode.e2e.ts（9 件）。フィクスチャは before で writeVaultFile（vault には足していない。ほかの spec の一覧を変えないため。include.e2e.ts と同じ形）。
- 実機の E2E の結果（1 ファイルずつ・4 回）: include-mode は 7 件通過・2 件失敗（場面 2・場面 2（続き））。失敗の原因は、お知らせ-001（markdownEditor 側の候補の配置。obsidianExt 側には見つからなかった）。診断の数値は spec の失敗メッセージに出る（候補の top・bottom・親の style・押した位置の要素）。
- 既存の E2E: include.e2e.ts 6 件・source-mode.e2e.ts 9 件・keys-space.e2e.ts 9 件、すべて通過（1 ファイルずつ）。
- 未実施: 全件の test:obs（場面 2 が直ったあとに、M31 の完了の前に 1 回）。
- 仮定: 場面 2 は it.skip にせず、失敗のまま残す（AC 2 は未達）。
- 差し込みの中のエディタの候補の診断（一時の対照実験）は外した（spec には残していない）。
- markdownEditor TASK-69（818643d・4efc6ff、dist 08:35）のあと、include-mode.e2e.ts は 9 件すべて通過（3 回。うち 1 回は全件の中）。場面 2 の候補の位置は、中のエディタの位置に出るように直った。spec の失敗メッセージには、候補の座標（top・bottom）と枠の座標を出す（診断用。残してある）。
- 型チェックで、markdownEditor の EditorSettings に timeStepMinutes が入ったため、src/obsidian/editor-host.ts の getSettings() に部品の既定（15 分）を渡すようにした（M32・TASK-84 で設定から渡す）。npm run check は 0 エラー。
- 単体: test:unit 35 ファイル・499 件すべて通過（editor-host の変更のあと）。
- 全件の test:obs を 1 回（08:4x）: 38 ファイル中 36 件通過・2 件失敗（calendar-ops.e2e.ts・now.e2e.ts）。2 件は単独でも落ちる。原因は、addDoneOnCheck の既定 OFF（markdownParser src/settings.ts 33 行目）でチェックしても @DONE が付かないこと（お知らせ-002）。前回の既知（meeting・context-click・source-mode）は今回は通った。
- AC 5 は、3 ファイルの件数は保たれた（include 6・source-mode 9・keys-space 9）が、全件の 2 件の失敗が残るためチェックしていない。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-11-27 08:50・M31）

- 判定: 合格（OK でない必須 0 件。AC5 の全件の 2 件は M32 送りの条件つき）
- 見たもの: コミット 73fc97c・447864f（`include-mode.e2e.ts` 全文・`editor-host.ts` の差分）。`npm run build` 0・`npm run check` 0。`npm run test:obs -- --spec tests/obs-e2e/include-mode.e2e.ts` → 9 passing（終了コード 0）。`--spec tests/obs-e2e/now.e2e.ts` → 1 passing・2 failing（`@DONE` が入らない）。markdownParser の `src/settings.ts` 33 行目・`dist/settings.js` 11 行目が `addDoneOnCheck: false`。M31 の `src/` の差分（`git diff 2979595 HEAD -- src`）に `addDoneOnCheck` は 0 件（`editor-host.ts` のみ）。
- まとめ: AC1〜4 を満たす。場面 1 は Ctrl+Q（実キー）・`getState().source`・`mw-source`・` ```include ` の可視で確かめ、場面 2 は候補の位置（枠の上下 60px）・外の文書の不変・`@実施日時` の書き込みまで確かめている。診断の出力は失敗メッセージ（座標だけ）に限られ、通常の実行では何も出さない。`getSettings` の `timeStepMinutes` は部品の既定 15（`DEFAULT_EDITOR_SETTINGS`）で、`npm run check` が通り、M32 TASK-84 で設定に置き換える旨のコメントがある。AC5 は、include・source-mode・keys-space の 3 ファイルは件数を保って通る（実装メモの記録）。全件の 2 件（calendar-ops・now）は、M31 の変更に触れない経路で、parser の既定 false だけで落ちることを確かめたので、お知らせ-002 の A（M32 TASK-83）へ送る条件つきで AC5 を合格とする。
- 注（合否に数えない）: 計画どおりでない点として、フィクスチャを spec の before で書いている（plan の AGENTS 7 か条の運用には反しない範囲だが、報告にだけ残す）。
- 条件（M32 TASK-83）: 設定を通し、calendar-ops・now の spec は `addDoneOnCheck` を ON にして、期待は変えない。

## コミュニケーション

### お知らせ-001 差し込みの中の候補（Ctrl+Space）が、中のエディタの位置に出ず、項目が押せない（markdownEditor 側。場面 2 が未達）

- 場面: ライブプレビューで、中のタスクの行の終わりに Ctrl+Space（場面 2 と 場面 2（続き））。spec は `tests/obs-e2e/include-mode.e2e.ts`。
- 期待: 候補の一覧が、中のエディタのカーソルの近く（枠の上下 60px の中）に出る。@実施日時 の項目を押すと日付の入力が開き、決定すると 0.5 秒後に元のファイルに @実施日時 が入る。
- 実際: 候補の top=3・bottom=742.75（画面の高さに近い）。枠は top=317.7・bottom=373.7。@実施日時 の項目の中央にあった要素は外のエディタの表示レンズの帯（`DIV.mw-lens-panel cm-panel`）で、押しても日付の入力が開かない。対照（同じ画面で、外のエディタの元の案件の task 行に Ctrl+Space）では候補が top=308・bottom=755 で、task 行の近くに出た。
- 推測（未確認）: markdownEditor の `src/overlay/overlay.ts` の配置。中のエディタの `view.coordsAtPos` が値を返さず、`placeAbove` と、その下の `requestAnimationFrame` の中の maxHeight が掛からないため、候補が画面の上端に寄って高さが画面いっぱいになる。さらに外のエディタの表示レンズの帯が、候補の上に重なる。
- obsidianExt 側で確かめたこと: Ctrl+Space は中のエディタに届き、候補の一覧は開く（場面 4 のソースモードでも開く）。`commands.ts` の入口は `commandTarget` で中のビューを選ぶ。obsidianExt 側（`nested-keys.ts`・`editor-host.ts`・`styles.css`）に原因は見つからなかった。直していない。
- 仮定: spec の場面 2 は失敗のまま残す（`it.skip` にしない）。AC 2 は未達。markdownEditor の AI が直したあと、同じ spec を 1 ファイルずつ動かす。
- 確かめたこと: 既存の `include.e2e.ts` 6 件・`source-mode.e2e.ts` 9 件・`keys-space.e2e.ts` 9 件は通過。`include-mode.e2e.ts` は 9 件中 7 件通過（場面 1・1 の戻る・3a・3b・3c・3d・4）、2 件失敗（場面 2・場面 2（続き））。（追記。markdownEditor TASK-69 の反映のあと、9 件すべて通過。下の お知らせ-002 の再確認も参照）

### お知らせ-002 全件の obs E2E で、calendar-ops と now の 2 件が落ちる（既定の @DONE の変更が原因。M31 の変更とは別）

- 場面: 全件の `npm run test:obs`（08:4x）。結果は 38 ファイル中 36 件通過・2 件失敗。失敗は `tests/obs-e2e/calendar-ops.e2e.ts` の「今日やるのチェックで [x] と @DONE: <今日> になり、もう一度押すと [ ] に戻って @DONE が消える」と、`tests/obs-e2e/now.e2e.ts` の「ダッシュボードのいまタブ 今日やるのチェックを押すと、md が [x]（@DONE: 今日）になり、今日の完了に移る」「…md で [ ] に戻す（@DONE を消す）と…」。
- 期待: 既存の E2E は、チェックで `@DONE` が付くことを期待している（設定は既定で ON だった）。
- 実際: 2 件とも単独で実行しても落ちる（calendar-ops は 8 件通過・1 件失敗、now は 1 件通過・2 件失敗）。チェックで `- [x] 今日やる試験 A` になり、`@実施日時` の行はあるが、`@DONE` の行が入らない。
- 推測（確認済みの根拠つき）: markdownParser の `src/settings.ts` 33 行目の既定が `addDoneOnCheck: false`（既定 OFF。要望 2026-11-26 の決定）。obsidianExt は、まだ `addDoneOnCheck` を設定から渡していない（M32・TASK-83 の仕事）。M31 の変更（コメント・型の既定・spec の追加）は、この 2 件の経路に触れていない。
- 判断を求める（オーナーではなく指揮 AI に）: A. TASK-83（M32）で、この 2 件の spec（または設定の既定を読む場所）に `addDoneOnCheck: true` を足して、期待を残す（markdownEditor の TASK-58 と同じ形。アサーションは変えない）。B. 期待を「既定 OFF では @DONE なし」に書き換える（テストの期待を変える。オーナーの確認が要る）。推奨は A。
- 仮定: M31 では直さない（範囲外。spec は失敗のまま残す）。TASK-82 の AC 5 は、この 2 件が直るまで未達。

**対応:** A とする。M32 の TASK-83 で `addDoneOnCheck` を設定から通し、calendar-ops・now の既存の spec は `addDoneOnCheck` を ON にして期待は変えない（B のように期待を書き換えない）。M31 では直さない。（指揮 AI が代わりに回答 2026-11-27 08:50）
