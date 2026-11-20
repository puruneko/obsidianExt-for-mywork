---
id: TASK-38
title: dashboard.e2e.ts の「「ゴール ・ 書く」で、案件の見出しにカーソルが移り、プロパティパネルが開く」が失敗する原因を調べて直す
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
ordinal: 38000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
失敗: dashboard.e2e.ts:191。失敗: waitUntil 5000ms の時間切れ。TASK-30 の実装中に全件の E2E（2026-11-13）で見つけた。今の変更の前から失敗していたかは未確認（変更を外す確認はしていない）。推測: 今回触っていない部分の失敗
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 dashboard.e2e.ts の「ゴール ・ 書く」の試験が通る（実機の E2E）
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原因（他のリポジトリ）: TASK-37 と同じ（パネルが .mw-overlay の Shadow DOM の中）。直し: TASK-33 の作業で helpers/shadow-query.ts の mwqa に、ページの中の Shadow DOM を全部探す処理を足した。
- 判断: M11 の完了の条件（全件の実機 E2E が通る）を妨げる失敗なので、M11（m-10）に入れて一緒にレビューを受ける。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
原因（他のリポジトリ）: TASK-37 と同じ（パネルが .mw-overlay の Shadow DOM の中）。直し: TASK-33 の作業で helpers/shadow-query.ts の mwqa に、ページの中の Shadow DOM を全部探す処理を足した。
確かめ方: dashboard.e2e.ts 7/7 通過（終了コード 0。TASK-33 の作業中）
残っていること: なし
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 04:30・M11）

- 判定: 合格（OK になっていない必須 0 件・任意 0 件）
- 見たもの: issue・AC・実装メモ、実機 `dashboard.e2e.ts` → 6 passing・1 failing（終了コード 1）。この task の「ゴール ・ 書く」は通過。
- まとめ: AC1 を満たす。失敗した 1 件は別の試験（案件タブで閉じた案件が「旧案件」として開いた案件に出る）で、この task の範囲外。同じ原因の失敗が単体・型・gantt にもあり、markdownParser の M9（2026-11-16 完了。案件のフォルダ・「タスク」見出しの決まりの変更）を取り込んだことによるとみられる（推測。単体の失敗の内容が同じ）。TASK-36 の質問-001 に書いた。
