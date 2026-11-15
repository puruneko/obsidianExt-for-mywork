---
id: TASK-43
title: gantt.e2e.ts の「行の右クリック「ここを期限にする」で、その行のタスクの @期限 が押した日になる」が失敗する原因を調べて直す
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
ordinal: 43000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
失敗: gantt の E2E（ドラッグ系）。失敗: 失敗の内容は実行ログを読んで確かめる。TASK-30 の実装中に全件の E2E（2026-11-13）で見つけた。今の変更の前から失敗していたかは未確認（変更を外す確認はしていない）。推測: 今回触っていない部分の失敗
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 gantt.e2e.ts の行の右クリック「ここを期限にする」の試験が通る（実機の E2E）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原因（他のリポジトリ）: ganttchart の TASK-20 で、メニューは右ボタンを押して動かさずに離したときに出るようになり（contextmenu では出ない）、メニューは common の ContextMenu（testid mw-menu・mw-menu-item）になった。日のマスの幅も 28px から 30px になった。直し: TASK-33 の作業で、pointerdown・pointerup で開き、日の位置は gantt-grid-cell の data-start から取るようにした。
- 判断: M11 の完了の条件（全件の実機 E2E が通る）を妨げる失敗なので、M11（m-10）に入れて一緒にレビューを受ける。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
原因（他のリポジトリ）: ganttchart の TASK-20 で、メニューは右ボタンを押して動かさずに離したときに出るようになり（contextmenu では出ない）、メニューは common の ContextMenu（testid mw-menu・mw-menu-item）になった。日のマスの幅も 28px から 30px になった。直し: TASK-33 の作業で、pointerdown・pointerup で開き、日の位置は gantt-grid-cell の data-start から取るようにした。
確かめ方: gantt.e2e.ts 9/9 通過（終了コード 0。TASK-33 の作業中）
残っていること: なし
<!-- SECTION:FINAL_SUMMARY:END -->
