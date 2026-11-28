---
id: TASK-95
title: >-
  calendar-look.e2e.ts の「カレンダーの見た目（Shadow DOM） AC4: 予定に 0.6
  秒マウスを置いた吹き出しの左端が、予定の左端と 1px 以内」が失敗する原因を調べて直す
status: To Do
assignee: []
created_date: '2026-11-28 01:01'
labels:
  - test
dependencies: []
ordinal: 95000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
失敗の内容: 吹き出しの左端が予定の左端から 31.14px ずれる（期待は 1px 以内）。単独の実行でも、全件の実行でも落ちる。

推測（確かめていない）: calendar の Tooltip.svelte の配置は left = max(b.left+8, min(a.left, b.right - w - 8))。今日（2026-11-28）は土曜日で、週の表示では右端の列に予定が出るため、吹き出しが右端で寄せられている可能性が高い。検査は今日の曜日に依存している（governance-005 T0: 今の日時に依存しない）。

直す方針: 検査の予定を、右端の列にかからない位置にするか、今日の日付に依存しない形にする。配置の計算は calendar の仕事なので変えない。

見つけた経緯: TASK-91（M38 の実機 E2E）の全件の実行で 1 件失敗。M38 の変更（写しの id・持ち越しの枝）が、この検査の予定（今日の時刻つき予定）に関係しないことは、まだ確かめていない。
<!-- SECTION:DESCRIPTION:END -->
