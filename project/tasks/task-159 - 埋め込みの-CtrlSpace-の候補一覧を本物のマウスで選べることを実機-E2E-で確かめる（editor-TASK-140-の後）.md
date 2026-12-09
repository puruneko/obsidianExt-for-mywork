---
id: TASK-159
title: 埋め込みの Ctrl+Space の候補一覧を本物のマウスで選べることを実機 E2E で確かめる（editor TASK-140 の後）
status: Implemented
assignee: []
created_date: '2026-12-09 14:08'
updated_date: '2026-12-09 14:08'
labels:
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:2'
  - 'model:sonnet-low'
  - 'review:unreviewed'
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
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
include-embedded-commands.e2e.ts に場面 7（本物のマウスで埋め込みの候補「会議の挿入」を選ぶ）を足し、editor TASK-140 の後は選べることを確かめた。押す位置はステータスバーの下に隠れない一覧の中ほど。include 系 11 spec が通る。
<!-- SECTION:FINAL_SUMMARY:END -->
