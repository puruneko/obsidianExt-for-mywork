---
id: TASK-41
title: gantt.e2e.ts の「書く項目を実施日時に変えて、閉じて開き直すと、実施日時のまま（設定の gantt に残る）」が失敗する原因を調べて直す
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
ordinal: 41000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
失敗: gantt の E2E（ドラッグ系）。失敗: move target out of bounds の系。TASK-30 の実装中に全件の E2E（2026-11-13）で見つけた。今の変更の前から失敗していたかは未確認（変更を外す確認はしていない）。推測: 今回触っていない部分の失敗
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 gantt.e2e.ts の「書く項目」の試験を、今の ganttchart の操作に直して通す（実機の E2E）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原因（他のリポジトリ）: ganttchart の TASK-14・15 で、書く項目の切り替え（gantt-target）がなくなった（想定期間の枠と実施日時を両方描き、つかんだ形の項目に書く）。直し: TASK-33 の作業で、この試験を「表示で想定期間を隠して開き直し、名前を置くと @実施日時」（TASK-42 と 1 つ）に置き換えた。Obsidian 側の writeTarget の props も外した。
- 判断: M11 の完了の条件（全件の実機 E2E が通る）を妨げる失敗なので、M11（m-10）に入れて一緒にレビューを受ける。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
原因（他のリポジトリ）: ganttchart の TASK-14・15 で、書く項目の切り替え（gantt-target）がなくなった（想定期間の枠と実施日時を両方描き、つかんだ形の項目に書く）。直し: TASK-33 の作業で、この試験を「表示で想定期間を隠して開き直し、名前を置くと @実施日時」（TASK-42 と 1 つ）に置き換えた。Obsidian 側の writeTarget の props も外した。
確かめ方: gantt.e2e.ts 9/9 通過（終了コード 0。TASK-33 の作業中）
残っていること: なし
<!-- SECTION:FINAL_SUMMARY:END -->
