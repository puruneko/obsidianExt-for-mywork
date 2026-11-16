---
id: TASK-42
title: gantt.e2e.ts の「実施日時に書く設定で、別の行をなぞると @実施日時 が書かれる」が失敗する原因を調べて直す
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
ordinal: 42000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
失敗: gantt の E2E（ドラッグ系）。失敗: move target out of bounds の系。TASK-30 の実装中に全件の E2E（2026-11-13）で見つけた。今の変更の前から失敗していたかは未確認（変更を外す確認はしていない）。推測: 今回触っていない部分の失敗
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 gantt.e2e.ts の @実施日時 を書く試験が通る（実機の E2E）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原因（他のリポジトリ）: TASK-40・41 と同じ（なぞる・書く項目の切り替えがなくなった）。直し: 想定期間を隠す（覚えておく値 gantt.filter）と、置いたときに @実施日時 に書かれることを確かめる試験にした。
- 判断: M11 の完了の条件（全件の実機 E2E が通る）を妨げる失敗なので、M11（m-10）に入れて一緒にレビューを受ける。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
原因（他のリポジトリ）: TASK-40・41 と同じ（なぞる・書く項目の切り替えがなくなった）。直し: 想定期間を隠す（覚えておく値 gantt.filter）と、置いたときに @実施日時 に書かれることを確かめる試験にした。
確かめ方: gantt.e2e.ts 9/9 通過（終了コード 0。TASK-33 の作業中）
残っていること: なし
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 04:30・M11）

- 判定: 合格（OK になっていない必須 0 件・任意 0 件）
- 見たもの: issue・AC・実装メモ、`gantt.e2e.ts` の差分、実機 `gantt.e2e.ts` → @実施日時 を書く試験が通過。
- まとめ: AC1 を満たす。TASK-41 と 1 つの試験にした点を含め妥当。後始末（gantt.filter を戻す）もある。
