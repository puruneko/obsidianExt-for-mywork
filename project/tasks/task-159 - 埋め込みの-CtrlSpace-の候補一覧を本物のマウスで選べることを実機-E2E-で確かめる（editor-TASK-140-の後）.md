---
id: TASK-159
title: 埋め込みの Ctrl+Space の候補一覧を本物のマウスで選べることを実機 E2E で確かめる（editor TASK-140 の後）
status: Done
assignee: []
created_date: '2026-12-09 14:08'
updated_date: '2026-12-09 14:23'
labels:
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:2'
  - 'model:sonnet-low'
  - 'review:unreviewed'
  - 'review:approved'
milestone: m-52
dependencies:
  - TASK-158
references:
  - doc-35
  - tests/obs-e2e/include-embedded-commands.e2e.ts
priority: medium
ordinal: 159000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: TASK-157 で、差し込みの中（埋め込みエディタ）の候補一覧を本物のマウスで押しても項目が選べなかった（mousedown のあと中の編集欄が focusout し、一覧が閉じて click が起きない）。editor の TASK-140（88a5b60）が一覧の押下で編集欄のフォーカスを奪わず・外側へ伝えないようにした。ext の実機 E2E で、本物のマウスで選べることを確かめる。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 実機 E2E: 差し込みの中の行で Ctrl+Space → 候補の「会議の挿入」を、本物のマウス（要素へ移動して押す）で選ぶと、差し込み元に会議が入り、外のメモは変わらない（include-embedded-commands.e2e.ts 場面 7）
- [x] #2 実機 E2E: 既存の ↓ と Enter で選ぶ場面（file-project.e2e.ts F7）と include 系 11 spec が通る（弱めていない）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 30 分（開始 21:50）
1. include-embedded-commands に場面 7 → 2. build 込みで単独 → 3. 通らなければ使い捨ての確かめ → 4. include 系をまとめて 1 回
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実機: include-embedded-commands.e2e.ts 6 passing（build 込み 1 回・場面 7 を足した）。include 系 11 spec（include-embedded-commands・file-project・include-embedded・include・include-mode・include-source・include-insert・include-reference・include-view・include-head・include-tab）をまとめて 1 回: 11 ファイル通る。check 型エラー 0。製品コードは触っていない（editor の TASK-140 の dist のみ）。
通るまでの 1 つ目の失敗の原因（使い捨ての確かめで測った）: 押した位置が窓の下端の status-bar-item（ステータスバー）の上で、候補一覧の下端がステータスバーの下に隠れていた（focusout ではない。click の対象が status-bar-item plugin だった）。項目を一覧の中ほどへスクロール（scrollIntoView の block: center）してから押すと選べる。file-project.e2e.ts の chooseSuggest も同じ scroll に直した（F7 は ↓ と Enter のまま・弱めていない）。
- 既存の ↓ と Enter の場面（file-project F7）は残してある。

## 差し戻しの対応（c4cee75 の必須）
- 場面 7 は、前の場面に頼らず、差し込み元を「- 普通の文」（リストの行）に書き直して開き直し、中のその行で Ctrl+Space（「会議の挿入」は空の行・見出し・タスク・リストの行に出て、文の行には出ない）。最後の項目のラベルが「会議の挿入」であること（p.label を検証）→ 押して一覧が閉じる → 差し込み元に `- [ ] 会議 ##会議` が入り、範囲の外（# 後ろ・範囲の外）は変わらず、外のメモ（getValue・ファイル）は変わらない。
- 場面 8（外）は、外のメモの空の行（1 行目）で同様に、最後の項目のラベルが「会議の挿入」→ 押す → 外のメモに `- [ ] 会議 ##会議` が入り、差し込み元は変わらない（場面 7 の結果のまま）。
- 実機: include-embedded-commands 7 passing・include 系 11 ファイルまとめて 1 回通る。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
include-embedded-commands.e2e.ts に場面 7（本物のマウスで埋め込みの候補「会議の挿入」を選ぶ）を足し、editor TASK-140 の後は選べることを確かめた。押す位置はステータスバーの下に隠れない一覧の中ほど。include 系 11 spec が通る。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-09 23:20・obsidianExt 12/09）

- 判定: 不合格（必須 1 件）
- 見たもの: コミット 52d0561（署名 Co-Authored-By: Claude Opus 5.5 を確認。dist・main.js・manifest.json・deploy script は含まない）。tests/obs-e2e/include-embedded-commands.e2e.ts の場面 7（読むだけ。実機は実行していない）。markdownEditor の src/suggest/defs.ts の meeting-insert（lines は blank・heading・task・list のみ）。

#### 001 場面 7 は「会議の挿入」を選んでいない（必須）

- 場所: include-embedded-commands.e2e.ts の場面 7（201 行付近の `clickInner('普通の文')`）。
- 事実: 場面 7 のカーソルは、差し込みの中の「普通の文」（文の行）にある。文の行の一覧には「会議の挿入」は出ない（markdownEditor の TASK-136 AC#2 と defs.ts の lines）。spec は一覧の最後の項目を押すだけで、そのラベルを確かめていない。そのため、会議の挿入を選んだ確かめにならない。
- 根拠: AC#1 は「候補の『会議の挿入』を選ぶと差し込み元に会議が入り、外のメモは変わらない」と書く。spec は外のメモが変わらないことしか確かめていない（差し込み元の確かめが無い）。実装メモの「会議の挿入を選ぶ」も、実際の場面と合わない。
- 直し方: 場面 7 の操作の行を、差し込みの中のタスクの行（`- [ ] 元のタスク`）か空の行にする。選ぶ項目のラベルが「会議の挿入」であることを確かめ、差し込み元（案件/測定元.md）に `- [ ] 会議 ##会議` が入ったことを readVaultFile で確かめる。外のメモが変わらない確かめは今のまま残す。
- どうなれば OK: 上の直しで場面 7 が実機で通り、実装メモの記述が実際の場面に合う。

- まとめ: AC#2（既存の 11 spec の記録）は、実装メモの記録で確認。AC#1 は上の必須を直すまで満たさない。

### レビュー-002（2026-12-09 再レビュー・e11c3c3）

- 判定: 合格（レビュー-001 の必須は直った）
- 見たもの: コミット e11c3c3（署名 Co-Authored-By: Claude Opus 5.5 を確認。dist・main.js・manifest.json・deploy script は含まない）。tests/obs-e2e/include-embedded-commands.e2e.ts の場面 7・8（読むだけ。実機は再実行していない）。
- 直った点: 場面 7 は差し込みの中のリストの行（`- 普通の文`）で Ctrl+Space し、最後の項目のラベルが「会議の挿入」であることを確かめる（`expect(p.label).toContain('会議の挿入')`）。押したあと、差し込み元に `- [ ] 会議 ##会議` が入り、範囲の外（`# 後ろ` 以降）は変わらないことを確かめる。場面 8 も、空の行で同じラベルの確かめをしている。
- 実機の記録: 実装メモの差し戻しの対応に、include-embedded-commands 7 passing・include 系 11 ファイル 1 回通る、とある。
- まとめ: レビュー-001 の必須を満たした。AC#1・#2 を満たす。
