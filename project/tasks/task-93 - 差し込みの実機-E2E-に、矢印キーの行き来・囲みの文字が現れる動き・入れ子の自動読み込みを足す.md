---
id: TASK-93
title: 差し込みの実機 E2E に、矢印キーの行き来・囲みの文字が現れる動き・入れ子の自動読み込みを足す
status: Done
assignee: []
created_date: '2026-11-28 00:14'
updated_date: '2026-11-28 04:17'
labels:
  - 'implementationDifficulty:6'
  - 'reviewDifficulty:7'
  - obsidian
  - e2e
  - 'review:approved'
milestone: m-29
dependencies:
  - TASK-92
references:
  - doc-29
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-31 -
    plan-005_all-request-20261128.md
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261128/改修プランレポート_20261128.html
  - tests/obs-e2e/include-mode.e2e.ts
  - tests/obs-e2e/helpers/obsidian-helpers.ts
  - src/obsidian/nested-keys.ts
  - project/docs/specs/doc-20 - spec-001_obsidian-integration.md
priority: high
ordinal: 93000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownEditor の M37・M39 で作った、(a) 外と中の矢印キーでの行き来、(b) カーソルが来たときだけ現れる囲みの文字、(c) 入れ子の自動読み込みは、デモ（ブラウザ）で確かめた。**Obsidian の実機では、Obsidian 自身のキーの処理が先に動く**ため、同じに動くかは実機でしか分からない。新しいファイル `tests/obs-e2e/include-view.e2e.ts` に足す。

**着手の前に確かめること**: TASK-92 が Done。`ls tests/obs-e2e/vault` に差し込みの確かめ用の md があること（`include-mode.e2e.ts` の `SOURCE`・`MEMO` の作り方を見る。テストの中で `writeVaultFile` で作る形）。

**すること**（どの場面も、利用者の操作 → 見える結果。固定の待ちをしない。`browser.keys` で本物のキーを送る）:
1. 場面 1（矢印で中へ・外へ）: 差し込みの直前の行の行末にカーソルを置いて ↓ → 中のエディタにフォーカスが移り、カーソルが中の先頭。中の先頭で ↑ → 外のカーソルが直前の行の行末。
2. 場面 2: 中の末尾で ↓ → 外のカーソルが直後の行の行頭。直後の行頭で ↑ → 中の末尾。
3. 場面 3（囲みの文字）: 外のカーソルを囲みの開始の行に置くと ` ```include ` の行が見え、中身も見えたまま。外へ動かすと囲みの文字が消える。中のエディタの DOM が作り直されない（印を付けて確かめる）。
4. 場面 4（入れ子）: 差し込み元の中に、さらに別の差し込みの囲みを書いておく。開くと、ボタンなしで、入れ子の中身が見える。
5. 場面 5（中で Alt+Q）: 中のタスクの行で Alt+Q を押すと状態が WIP → DONE → TODO と変わり、元のファイルに書かれる（前回の `check-cycle.e2e.ts` の中の場面と重ならないよう、差し込みの中だけで）。

**不具合を見つけたとき**: 落ちた原因が markdownEditor にあるときは、直さずに `## コミュニケーション` に `お知らせ` を書いて止まる（指揮 AI が markdownEditor の AI に渡す）。実機の Obsidian だけで起きて、デモでは起きないものを、特に書く。

**範囲の外**: コードの変更。

**読むカード**: governance-005 の T0・T4・T5・T6。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 実機: 場面 1〜2 の 4 つの行き来（外→中の先頭・中の先頭→外の直前の行末・中の末尾→外の直後の行頭・外の直後の行頭→中の末尾）が、本物のキーで起きる
- [x] #2 実機: 場面 3 の、囲みの文字が現れる・消える・中のエディタが作り直されない
- [x] #3 実機: 場面 4 の、入れ子の中身が、ボタン（`mw-include-load`）なしで見える
- [x] #4 実機: 場面 5 の、中の Alt+Q の循環と、元のファイルへの書き込み
- [x] #5 `tests/obs-e2e/include-view.e2e.ts` を 1 ファイルで動かして通る。全件の実機 E2E（AGENTS.md のコマンド）が、既知の制限を除いて通る（失敗した spec の名前と、単独で通ったことを実装メモに書く）
- [x] #6 `npm run check`・`npm run test:unit` が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行だけを読む。E2E は npm run test:obs -- --spec の 1 ファイルで動かす。
2. ファイルの編集は Edit・Write だけ（sed -i・>>・cat >・ヒアドキュメントで書き換えない）。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、最初のエラー行から原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムを一時フォルダで直接動かして確かめる。
6. 目安 75 分（開始 11:25）。目安の 2 倍（150 分）を過ぎたら止まりの報告を書いて止まる。
7. 長い出力を取り込まない（git は --stat、grep は -l・-c・head）。

## 計画（TASK-93）
- 着手時: 全件の実機 E2E を 1 回（11:25 開始。ログ: scratchpad の obs-93-baseline.log）。TASK-92 の後の結果を実装メモに書く。
- 変えるファイル: 新規 tests/obs-e2e/include-view.e2e.ts（1 ファイル）。既存の spec は変えない。
- 場面: (1) 外の直前の行の行末で ↓ → 中の先頭、中の先頭で ↑ → 外の直前の行の行末。(2) 中の末尾で ↓ → 外の直後の行の頭、直後の行の頭で ↑ → 中の末尾。(3) 外のカーソルを囲みの開始行に置くと ```include の行が見え、中の .cm-editor は同じ要素のまま（印を付けて確かめる）。外へ動かすと消える。(4) 入れ子: 差し込み元の中にさらに差し込みの囲みを書き、ボタンなし（mw-include-load がない）で入れ子の中身が見える。(5) 中のタスクの行で Alt+Q → WIP から DONE → TODO と変わり、元のファイルに書かれる。
- 試験の md は before で writeVaultFile（案件 と 会議 の下の、このファイル専用の名前）。索引に入るのを待つ。
- 確かめ方: include-view を 1 ファイルで動かす。全件を完了の前に 1 回。npm run check・npm run test:unit・npm run build を終了コードで見る。
- 判断: 矢印キーは browser.keys（本物のキー）で送る。位置は getSelection と activeEditor の getCursor で読む。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-93）
- 着手時の全件（11:25 開始・約 7 分）: 41 spec 中 41 通過（TASK-92 のあと）。ログ: scratchpad の obs-93-baseline.log。
- 新規 tests/obs-e2e/include-view.e2e.ts（1 ファイルで実行）: 7 件中 5 通過・2 失敗。
  - 通過（実機・本物のキー）: 場面 1（戻る）中の先頭で ↑ → 外の直前の行の行末 ／ 場面 2 中の末尾で ↓ → 外の直後の行の行頭 ／ 場面 3 囲みの文字が現れて消える・中の .cm-editor が作り直されない ／ 場面 4 入れ子がボタンなしで見える ／ 場面 5 中で Alt+Q: [>] → [x] → [ ]、元のファイルに書かれる。
  - 失敗（同じ症状）: 場面 1 外の直前の行の行末で ↓ → 中の先頭 ／ 場面 2（戻る）外の直後の行の行頭で ↑ → 中の末尾。外から中へ入る矢印が、Obsidian の実機で動かない。
- 切り分け（同じ失敗を 2 回再実行せず、原因を調べた）: ↓ の後の外のカーソルは (2,3) から (6,3)（直後の行・同じ列）に動いた。囲みを飛び越える既定の CodeMirror の動き。フォーカスは外のまま。markdownEditor の src/include/include-field.ts の enterKeymap（外→中）が、Obsidian の実機では中へ移していない。
- デモとの違い: markdownEditor の tests/e2e/include-edge.spec.ts の AC3（同じ操作・page.keyboard.press）は、デモで通る前提。実機だけで起きる。
- 判断: 場面 5 は矢印に頼らず、中のタスクをクリックして中にフォーカスを置いてから Alt+Q を押す（外→中の不具合と独立に確かめるため）。
- 判断: 中の末尾は、本文の文字数（LAST_LINE の長さ）で数える。枠の中には、期限の超過などの見た目の文字が足されて、行の文字数が増えるため。
- 直していない: markdownEditor の不具合（範囲外）。テストは弱めず、落ちたまま残した。
- 未完: AC5（全件の実機 E2E）は、外→中の 2 件が残るため未実施。AC6（npm run check 0・npm run test:unit 0 の 519 件）は通過。
- 状態: In Progress のまま止める（markdownEditor の不具合のため）。コミットはしていない（落ちるテストを含むため）。

## 実装メモ（TASK-93・再開 13:07）
- 再開: markdownEditor の TASK-76（11835e2）で外→中の矢印が直った。obsidianExt を npm run build（終了コード 0）→ include-view.e2e.ts を単独で 7 件すべて通過。
- 場面 6（Tab）を 1 回試した: Tab で「元を開く」に届かない。フォーカスは外に残り、行 2 が字下げされた（事実。お知らせ-002）。落ちる試験にはせず、試験からは外した。
- 全件の実機 E2E（完了前に 1 回。13:15）: 42 spec 中 42 通過・0 失敗。ログ: scratchpad の obs-93r-final.log。
- 着手時の全件（11:25）: 41 spec 中 41 通過。
- npm run check 終了コード 0・npm run test:unit 終了コード 0（36 ファイル・519 件）。
- 受け入れ基準の対応: AC1 場面 1・場面 1（戻る）・場面 2・場面 2（戻る）の 4 方向（外→中 2・中→外 2）。AC2 場面 3。AC3 場面 4。AC4 場面 5（中の Alt+Q）。AC5 include-view 7 件 単独で通過・全件 0 失敗。AC6 check・unit 0。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: 新規 tests/obs-e2e/include-view.e2e.ts（7 件）。場面 1・場面 1（戻る）・場面 2・場面 2（戻る）で、外と中の矢印の行き来 4 方向。場面 3 囲みの文字（中の .cm-editor が作り直されないことを含む）。場面 4 入れ子（ボタンなし）。場面 5 中の Alt+Q（[>] → [x] → [ ]、元のファイルに書かれる）。
確かめ方: include-view 単独 7 件通過（13:08）。全件の実機 E2E 42 spec 中 42 通過・0 失敗（13:15）。npm run check 0・npm run test:unit 0（519 件）・npm run build 0。Tab の確かめ（お知らせ-002）は、届かないという事実を記録。
基準とテストの対応: AC1 場面 1・1（戻る）・2・2（戻る） ／ AC2 場面 3 ／ AC3 場面 4 ／ AC4 場面 5 ／ AC5 include-view と全件 ／ AC6 check・unit・build。
仕様から外れた判断: 中の末尾の判定は本文の文字数で数える（枠の中の見た目の文字を含めない）。場面 5 は矢印に頼らず中のタスクをクリックして中にフォーカスを置く。
残っていること: 「元を開く」に Tab で届かない（お知らせ-002。markdownEditor 側の判断）。
<!-- SECTION:FINAL_SUMMARY:END -->

## コミュニケーション

### お知らせ-001 外から中へ入る矢印（↓・↑）が、Obsidian の実機で動かない（markdownEditor の不具合の可能性）

- 症状（実機・本物のキー）: 差し込みの直前の行の行末で ↓ を押すと、中のエディタにフォーカスが移らず、カーソルは囲みを飛び越えて直後の行の同じ列に動く（(2,3) → (6,3)）。直後の行の行頭で ↑ を押しても、中に入らない。
- 動くもの（実機）: 中の先頭で ↑ → 外の直前の行の行末。中の末尾で ↓ → 外の直後の行の行頭。囲みの文字の表示・入れ子の自動読み込み・中の Alt+Q。
- デモとの違い: markdownEditor の tests/e2e/include-edge.spec.ts の AC3（同じ操作を page.keyboard.press で送る）は、デモで通る前提。Obsidian の実機だけで起きる。
- 原因の場所（推測。確かめていない）: markdownEditor の src/include/include-field.ts の enterKeymap（外→中）が、実機では中へ移していない。子（nestedChildren）が見つからず false を返しているか、Obsidian が ArrowDown・ArrowUp を先に処理しているかのどちらか。
- お願い: markdownEditor の AI が、Obsidian の実機で動く形に直す（このリポジトリのテストは直さない）。直ったら、この task の場面 1 と場面 2（戻る）を 1 ファイルで再実行する。
- 仮定: テストは弱めず、落ちたまま残した。全件の実機 E2E（AC5）は、直ってから行う。
- 解決（13:07）: markdownEditor の TASK-76（11835e2。enterKeymap を Prec.highest に）で直った。obsidianExt を再ビルドし、場面 1・場面 2（戻る）が通った（include-view 7 件・全件 42 spec の通過で確認）。

### お知らせ-002 「元を開く」に Tab では届かない（TASK-92 のお知らせ-001 の確かめの結果）

- 確かめ: 外のエディタで、囲みの直前の行（行 2 の行末）から Tab を押した。実機の結果: フォーカスは外のエディタ（cm-content）に残り、行 2 が字下げされた（"\t前の行"）。「元を開く」（mw-include-open）にはフォーカスが届かなかった。
- 事実: editor の indentWithTab が Tab を取っている。チップへ Tab で移る道はない。
- 確かめの扱い: 落ちる試験にはせず、この事実を書いた（試験の中の確かめは、Tab の動きを固定してしまうため置かない）。チップはマウスで押せる（場面 4）。キーボードで押す道が要るなら、markdownEditor 側で決める。
- 仮定: 字下げされた行 2 は、試験用の md（テストの vault）のもの。次の実行で before が書き直す。

## レビュー

### レビュー-001（2026-11-28 13:25・M40）

- 判定: 合格（必須 0 件）
- 見たもの: 55b085b の include-view.e2e.ts 全体。単独で実機実行: 7 件通過（終了コード 0。ログ /tmp/ai-rev-view.log）。
- AC1: 4 方向（外→中の先頭・中の先頭→外の直前の行末・中の末尾→外の直後の行頭・直後の行頭→中の末尾）が browser.keys の本物のキーで、フォーカス・位置の両方を確かめている。AC2: 囲みの文字の現れる・消える・中の .cm-editor の印が残る（作り直されない）。AC3: 入れ子の中身が見え、mw-include-load が 0 個。AC4: [>]→[x]→[ ] と元のファイルへの書き込み、外の md 不変。AC5・6: 単独通過・実装側の全件 42 通過の記録。
- 場面 2 の末尾の判定: 中の最後の行の列を、本文の文字数（LAST_LINE）で数える。カーソルまでの文字を数えるため、行末の見た目の文字（期限超過など）を含めず、かつ index が最終行であることも見るので妥当。カーソルの位置が末尾の確認であることは変わらない。
- 場面 5 は矢印に頼らずクリックでフォーカスを置く。矢印は場面 1・2 が別に確かめるので、弱めていない。
- お知らせ-002 / Tab: AC に Tab の到達はなく、task の決まりの誤りでも必須でもない。落ちる試験にしなかった判断も妥当（現状の挙動を固定してしまうため）。

#### 001 場面の番号と並び（任意）

- 場所: tests/obs-e2e/include-view.e2e.ts の末尾「場面 4（入れ子）」が場面 5 の後に並ぶ。
- どうなれば OK: 番号と並びが同じになる（動作には影響しない）。
- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 002 入れ子の確かめの強さ（任意）

- 場所: 場面 4。入れ子の中身の文字と load 0 個だけを見る。深さ 5 の上限・入れ子の中での操作は見ていない（AC の範囲外）。
- どうなれば OK: 必要なら別 task。合否に数えない。
