---
id: TASK-45
title: >-
  calendar-menu.e2e.ts の「空の行に空白 2 つを打って Ctrl+V すると、2 行目にも空白 2 つが足され、カーソルが `- [ ]
  ` の後に来る」が失敗する原因を調べて直す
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
ordinal: 45000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
失敗: calendar-menu.e2e.ts:148。失敗: 貼っても何も入らない。TASK-30 の実装中に全件の E2E（2026-11-13）で見つけた。今の変更の前から失敗していたかは未確認（変更を外す確認はしていない）。推測: 今回触っていない部分の失敗。写す機能は M9 の TASK-27 で消す予定
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 calendar-menu.e2e.ts の「空の行に空白 2 つを打って Ctrl+V」の試験が通る（実機の E2E）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原因: TASK-44 の 1 件目の試験が見出しで落ち、写す操作まで進まなかったので、写した文字を貼るこの試験も連鎖して落ちた。直し: TASK-44 と同じ（TASK-32 の AC#6）。
- 判断: M11 の完了の条件（全件の実機 E2E が通る）を妨げる失敗なので、M11（m-10）に入れて一緒にレビューを受ける。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
原因: TASK-44 の 1 件目の試験が見出しで落ち、写す操作まで進まなかったので、写した文字を貼るこの試験も連鎖して落ちた。直し: TASK-44 と同じ（TASK-32 の AC#6）。
確かめ方: calendar-menu.e2e.ts 13/13 通過（終了コード 0）
残っていること: なし
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 04:30・M11）

- 判定: 合格（OK になっていない必須 0 件・任意 0 件）
- 見たもの: issue・AC・実装メモ、実機 `calendar-menu.e2e.ts` → 13 passing（終了コード 0。貼り付けの試験を含む）。
- まとめ: AC1 を満たす。TASK-44 の連鎖の失敗という原因の説明は、通過した結果と合う。
