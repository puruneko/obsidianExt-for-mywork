---
id: TASK-37
title: commands.e2e.ts の「Alt+P でプロパティパネル（mw-panel）が出る」が失敗する原因を調べて直す
status: Done
assignee: []
created_date: '2026-11-13 13:45'
updated_date: '2026-11-16 19:23'
labels:
  - test
  - 'review:approved'
milestone: m-10
dependencies: []
priority: high
ordinal: 37000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
失敗: 「Alt+P でプロパティパネル（mw-panel）が出る」（commands.e2e.ts:121）。失敗: waitUntil 3000ms の時間切れ（パネルが開かない）。TASK-30 の実装中に全件の E2E（2026-11-13）で見つけた。今の変更の前から失敗していたかは未確認（変更を外す確認はしていない）。推測: 今回触っていない部分の失敗（プロパティパネルは markdownEditor の部品）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 commands.e2e.ts の「Alt+P でプロパティパネル（mw-panel）が出る」が通る（実機の E2E）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原因（他のリポジトリ）: markdownEditor の M12（TASK-27）で、プロパティのパネルが .mw-overlay の Shadow DOM の中に描かれるようになり、document.querySelectorAll('.mw-panel') では見えない。直し: helpers/shadow-query.ts の mwqa（見つからなければページの中の Shadow DOM を全部探す。TASK-33 で足した）で探す。
- 判断: M11 の完了の条件（全件の実機 E2E が通る）を妨げる失敗なので、M11（m-10）に入れて一緒にレビューを受ける。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
原因（他のリポジトリ）: markdownEditor の M12（TASK-27）で、プロパティのパネルが .mw-overlay の Shadow DOM の中に描かれるようになり、document.querySelectorAll('.mw-panel') では見えない。直し: helpers/shadow-query.ts の mwqa（見つからなければページの中の Shadow DOM を全部探す。TASK-33 で足した）で探す。
確かめ方: commands.e2e.ts 10/10 通過（終了コード 0）
残っていること: なし
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 04:30・M11）

- 判定: 合格（OK になっていない必須 0 件・任意 0 件）
- 見たもの: issue・AC・実装メモ、`tests/obs-e2e/helpers/shadow-query.ts`（mwqa が Shadow DOM を全部探す）、実機 `commands.e2e.ts` → 10 passing（終了コード 0）。
- まとめ: AC1 を満たす。探し方だけを直し、確かめる内容は変えていない。判断（M11 に入れる）も妥当。
