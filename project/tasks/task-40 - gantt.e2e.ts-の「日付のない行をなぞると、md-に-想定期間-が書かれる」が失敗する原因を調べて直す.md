---
id: TASK-40
title: gantt.e2e.ts の「日付のない行をなぞると、md に @想定期間 が書かれる」が失敗する原因を調べて直す
status: Done
assignee: []
created_date: '2026-11-13 13:45'
updated_date: '2026-11-16 19:23'
labels:
  - test
  - 'review:approved'
milestone: m-10
dependencies: []
priority: medium
ordinal: 40000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
失敗: gantt.e2e.ts:133（drag）。失敗: move target out of bounds（ドラッグの座標）。TASK-30 の実装中に全件の E2E（2026-11-13）で見つけた。今の変更の前から失敗していたかは未確認（変更を外す確認はしていない）。推測: 今回触っていない部分の失敗
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 gantt.e2e.ts の日付のない行に @想定期間 を書く試験が通る（実機の E2E）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原因（他のリポジトリ）: ganttchart の TASK-19 で「なぞる」がなくなり、日付のない行の名前（gantt-undated）をつかんでマスに置く操作になった（置いたマスの 1 日分を書く）。直し: TASK-33 の作業で、試験を「名前をつかんで、見えている右のマスに置くと @想定期間: <その日>」に書き直した。
- 判断: M11 の完了の条件（全件の実機 E2E が通る）を妨げる失敗なので、M11（m-10）に入れて一緒にレビューを受ける。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
原因（他のリポジトリ）: ganttchart の TASK-19 で「なぞる」がなくなり、日付のない行の名前（gantt-undated）をつかんでマスに置く操作になった（置いたマスの 1 日分を書く）。直し: TASK-33 の作業で、試験を「名前をつかんで、見えている右のマスに置くと @想定期間: <その日>」に書き直した。
確かめ方: gantt.e2e.ts 9/9 通過（終了コード 0。TASK-33 の作業中）
残っていること: なし
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 04:30・M11）

- 判定: 合格（OK になっていない必須 0 件・任意 0 件）
- 見たもの: issue・AC・実装メモ、`tests/obs-e2e/gantt.e2e.ts` の差分、ganttchart の TASK-19（「なぞる」の廃止）、実機 `gantt.e2e.ts` → 「日付のない行の名前をつかんで、右のマスに置くと、md にそのマスの日の @想定期間 が書かれる」が通過（spec 全体は 6 passing・3 failing）。
- まとめ: AC1 を満たす。操作は上流（ganttchart）の変更に合わせ、md の期待（@想定期間: その日）は保っていて、弱めていない。spec の 3 件の失敗は案件の行（「タスク」の行が出る）の試験で、markdownParser の M9 の取り込みによるとみられる（推測）。この task の範囲外。TASK-36 の質問-001 に書いた。
