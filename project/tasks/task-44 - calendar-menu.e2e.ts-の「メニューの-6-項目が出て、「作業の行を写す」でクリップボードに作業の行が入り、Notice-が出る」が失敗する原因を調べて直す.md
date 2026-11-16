---
id: TASK-44
title: >-
  calendar-menu.e2e.ts の「メニューの 6 項目が出て、「作業の行を写す」でクリップボードに作業の行が入り、Notice
  が出る」が失敗する原因を調べて直す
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
ordinal: 44000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
失敗: calendar-menu.e2e.ts:123。期待: 見出しに「17:00–17:30 の md を写す」、受け取り: 「11/13 17:00–17:30」（見出しの文言が違う）。TASK-30 の実装中に全件の E2E（2026-11-13）で見つけた。今の変更の前から失敗していたかは未確認（変更を外す確認はしていない）。推測: 今回触っていない部分の失敗。写す 5 つは M9 の TASK-27 で消す予定のため、TASK-27 の完了後に見直す見込み
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 calendar-menu.e2e.ts の「メニューの 6 項目」の試験が通る（実機の E2E）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原因（他のリポジトリ）: calendar の TASK-31 で、空いた時間のメニューの見出しが「… の md を写す」から「<日付> 17:00–17:30」に変わった。直し: TASK-32 の AC#6 の作業で、見出しの確かめを今の形に直した。
- 判断: M11 の完了の条件（全件の実機 E2E が通る）を妨げる失敗なので、M11（m-10）に入れて一緒にレビューを受ける。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
原因（他のリポジトリ）: calendar の TASK-31 で、空いた時間のメニューの見出しが「… の md を写す」から「<日付> 17:00–17:30」に変わった。直し: TASK-32 の AC#6 の作業で、見出しの確かめを今の形に直した。
確かめ方: calendar-menu.e2e.ts 13/13 通過（終了コード 0）
残っていること: なし
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 04:30・M11）

- 判定: 合格（OK になっていない必須 0 件・任意 0 件）
- 見たもの: issue・AC・実装メモ、`calendar-menu.e2e.ts` の差分、実機 `calendar-menu.e2e.ts` → 13 passing（終了コード 0）。
- まとめ: AC1 を満たす。見出しの期待を「17:00–17:30 を含み、「の md を写す」を含まない」に直したのは calendar の TASK-31 の変更への追従で、弱めていない。この試験の項目（写す 5 つ）は将来の廃止の対象。
