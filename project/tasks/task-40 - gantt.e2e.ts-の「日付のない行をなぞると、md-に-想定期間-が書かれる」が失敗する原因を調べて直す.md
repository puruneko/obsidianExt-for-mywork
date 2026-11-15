---
id: TASK-40
title: gantt.e2e.ts の「日付のない行をなぞると、md に @想定期間 が書かれる」が失敗する原因を調べて直す
status: Implemented
assignee: []
created_date: '2026-11-13 13:45'
updated_date: '2026-11-13 16:26'
labels:
  - test
  - 'review:unreviewed'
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
