---
id: TASK-158
title: ファイル名の案件の案件の行の id が 0 行目のタスクの行 id と重なり、Vault 全体のガントが固まるのを直す
status: Done
assignee: []
created_date: '2026-12-09 10:46'
updated_date: '2026-12-09 14:07'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:3'
  - 'model:sonnet-medium'
  - 'review:approved'
milestone: m-52
dependencies:
  - TASK-155
references:
  - doc-35
  - src/bridge/gantt.ts
  - tests/unit/bridge-gantt.test.ts
priority: high
ordinal: 158000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: TASK-157 の全件の実機 E2E で、Vault 全体のガントを出すと Obsidian が固まった（gantt-special・scope・対象の行の spec が 60 秒でタイムアウト）。原因: ファイル名の案件（H1 のないファイル）の案件の行 id が `<パス>#0`（taskKey(path, 0)）で、0 行目がタスクのファイル（無題.md の `- [ ] 勤怠の端末 見積とる`）では、そのタスクの行 id と同じになり、ガントの描画のキーつきの each が止まらなくなる。
**直し**: `src/bridge/gantt.ts` の projectsRows で、ファイル名の案件の案件の行の id を `<パス>#project`（H1 の案件は今のまま taskKey）にする。`withFileRows` は `#project` の id もそのファイルの行に入れる。
**テスト**: 単体（bridge-gantt.test.ts）で、0 行目がタスクの 無題.md の行 id が重ならず `[無題.md#project, 無題.md#0, 無題.md#1]`。実機は gantt-special・scope・gantt が通る。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: 0 行目がタスクのファイル名の案件の行 id が重ならない（案件の行 <パス>#project・タスク <パス>#0）
- [x] #2 実機 E2E: gantt-special・scope・gantt が単独で通る（Vault 全体のガントが固まらない）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 40 分（開始 19:40）
1. 使い捨ての確かめで原因のファイルを特定 → 2. projectsRows の id → 3. withFileRows → 4. 単体 → 5. 実機 3 本
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原因の特定（使い捨ての確かめ 2 本。消した）: Vault 全体で固まる／無題.md を消すと固まらない／無題.md が「- [ ] タスク 1 つ」だけでも固まる／空のタスクだけなら固まらない → 案件の行 id（無題.md#0）が 0 行目のタスクの行 id と重なる。ganttchart の stickyTree には止まらない処理はなく、キーつきの each の重複が原因と推測。
単体 667 通る（足した 1 件）・check 型エラー 0。実機: gantt-special 7 passing・scope 11 passing・gantt 13 passing（いずれも単独）。
- 案件の行の id が H1 の案件（taskKey）と形が違う（#project）。parseTaskKey は読めない（ロック・期限のメニューを出さない）ので、案件の行に期限・ロックのメニューは出ない（H1 の案件の行は今まで通り読める）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
ファイル名の案件の案件の行 id を <パス>#project にし（withFileRows も対応）、0 行目がタスクのファイルで行 id が重なって Vault 全体のガントが固まるのを直した。単体 1 件・実機 3 本が通る。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-09 23:06・obsidianExt 12/09）

- 判定: 合格（必須の指摘なし）
- 見たもの: コミット f805937（署名 Co-Authored-By: Claude Opus 5.5 を確認）。単体 bridge-gantt 49 件を一件で動かし合格（`#project` の行 id を確かめるテストあり）。
- 実機: gantt-special・scope・gantt は読むだけ。実装メモの記録（7・11・13 passing、いずれも単独）を確認。
- 任意の注: 案件の行には期限・ロックのメニューが出ない（parseTaskKey が読めないため）。実装メモに書いてあり、今回の範囲の外として扱う。
- まとめ: AC#1・#2 を満たす。
