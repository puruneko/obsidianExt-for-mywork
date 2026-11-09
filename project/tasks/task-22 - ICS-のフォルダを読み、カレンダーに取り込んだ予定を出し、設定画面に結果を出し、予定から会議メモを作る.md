---
id: TASK-22
title: ICS のフォルダを読み、カレンダーに取り込んだ予定を出し、設定画面に結果を出し、予定から会議メモを作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - ics
milestone: m-7
dependencies:
  - TASK-21
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-9-light.png
priority: medium
type: task
ordinal: 22000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: Outlook の予定を、指定のフォルダの ICS から一方向で取り込む（元の spec の A4）。読めなかった予定の数と理由を出す（今は黙って捨てている）。

**今の状態**: TASK-21 で ICS のモジュールがある。

**変える場所**:
- `src/obsidian/ics-import.ts`（新規）：設定のフォルダの `.ics` を全部読み（`vault.adapter.read`。`stat` の `mtime` を sourceTime）、`parseIcs` → `mergeIcs`。起動の 10 秒後・30 分ごと（`registerInterval`）・カレンダーを開いたとき・コマンド「ICS を今すぐ読む」で読む。結果（時刻・件数・problems）をプラグインの中に持つ。
- `src/bridge/calendar.ts`（`toCalendarItems` の `ics` の引数で、取り込んだ予定を `block`／`band`・`source: 'ics'`・`readOnly` にする。`@EVENT` が同じ会議メモがあれば、その回を出さない）・`src/obsidian/setting-tab.ts`（結果の表示と「今すぐ読む」）・`src/obsidian/meeting.ts`（ICS の予定から会議メモ）。
- テスト（新規）：`tests/obs-e2e/ics.e2e.ts`。`tests/unit/bridge-calendar.test.ts` に ICS の場合を足す。

**範囲の外**: URL からの取り込み（未実装のまま）。持ち時間の計算。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Obsidian で、テスト用の Vault の `外部予定/sample.ics` が読まれ、カレンダーの 11/03 の週に「定例」が会議の形・右上にメールの印で出て、ドラッグできない（Obsidian 実機 `tests/obs-e2e/ics.e2e.ts`）
- [ ] #2 設定画面の外部予定に「最終取得 HH:MM ・ 予定 n 件 ・ 読めなかった 0 件」が出て、「今すぐ読む」で時刻が変わる（Obsidian 実機）
- [ ] #3 取り込み方を URL にすると、予定を読まない（`外部予定/` を読み直しても予定の数が変わらない）（Obsidian 実機）
- [ ] #4 取り込んだ予定の右クリック「会議メモを作る」で、件名・日時・参加者が入り `@EVENT: teirei-001` の会議メモができ、カレンダーのその回は会議メモの方だけが出る（Obsidian 実機）
- [ ] #5 オーナーが、自分の Outlook から書き出した ICS をテスト用の Vault（または自分の Vault のコピー）の `外部予定/` に置いて読み、予定が正しく出たこと・読めなかった予定の理由を確かめたことが、この issue のコメントに記録されている（オーナーの確認。元の spec の A4 の 5：実物の ICS で確かめる）
<!-- AC:END -->
