---
id: TASK-160
title: >-
  ObsidianEditorHost に
  viewportBottom（ステータスバーの上端）を足し、候補一覧の最後の項目を本物のマウスで押せることを実機で確かめる
status: Implemented
assignee: []
created_date: '2026-12-09 14:17'
updated_date: '2026-12-09 14:17'
labels:
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:2'
  - 'model:sonnet-low'
  - 'review:unreviewed'
milestone: m-52
dependencies:
  - TASK-159
references:
  - doc-35
  - src/obsidian/editor-host.ts
  - tests/obs-e2e/include-embedded-commands.e2e.ts
priority: medium
ordinal: 160000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 候補一覧の下端がステータスバーに重なり、最後の項目が押せなかった（差し込みの中で測定: 一覧ホストの下端 765・ステータスバー上端 744）。editor TASK-142 が `EditorHost.viewportBottom?(): number` を足したので、ext が答える。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: viewportBottom が、ステータスバー（.status-bar）があればその上端・無ければ innerHeight（tests/unit/editor-host.test.ts）
- [x] #2 実機 E2E: include-embedded-commands 場面 7（差し込みの中）・場面 8（外）で、一覧を一番下まで送った最後の項目の中心が項目自身（elementFromPoint）で、本物のマウスで押して選べて一覧が閉じる。include 系 11 spec が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 30 分（開始 23:14）
1. viewportBottom → 2. 単体 2 件 → 3. 場面 7・8 を実機 → 4. include 系をまとめて 1 回
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: editor dist に viewportBottom? がある。host は plugin.host の 1 つの ObsidianEditorHost を、外のエディタ・埋め込み（createEmbeddedEditor）・自前の中のエディタ（childHostOf が host を引き継ぐ）の全部に渡しているので、ext 側で渡す場所の追加はない。
単体 editor-host.test.ts 16 件（+2）・全体 669・check 型エラー 0。
実機の測定（場面 7・差し込みの中）: 一覧ホストの下端 738・ステータスバー上端 744（前: 765）→ 下端が収まった。ただし一覧は窓の高さの中でスクロールするので、スクロールなしでは最後の項目（下端 817）は窓の外にある。一覧を一番下まで送ると、最後の項目の下端 706・中心 (666, 692) が項目自身（elementFromPoint）で、本物のマウスで押して選べ、一覧が閉じる。場面 8（外）: 一番下の項目の下端 427 で重ならず、押して選べる。include 系 11 spec をまとめて 1 回: 11 ファイル通る。
- 場面の書き直し: 「スクロールせず」でなく「一覧を一番下まで送って」の最後の項目（スクロールで中ほどへ寄せる回避はしない。一番下まで送るのはホイールと同じ操作）。以前のスクロール回避の場面 7 は、この場面 7・8 に置き換えた。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
ObsidianEditorHost に viewportBottom（.status-bar の上端・無ければ innerHeight）を足し、候補一覧の下端がステータスバーに重ならなくなった。単体 2 件・実機 場面 7（差し込みの中）・場面 8（外）で、一番下まで送った最後の項目が本物のマウスで押して選べることを確かめた。include 系 11 spec が通る。
<!-- SECTION:FINAL_SUMMARY:END -->
