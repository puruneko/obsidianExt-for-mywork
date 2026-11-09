---
id: TASK-8
title: カレンダーのドラッグ・チェック・右クリックで写す md の文字・貼ったときの字下げ・持ち越しの操作を md につなぐ
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - calendar
milestone: m-2
dependencies:
  - TASK-7
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-6-light.png
priority: high
type: task
ordinal: 8000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 今日やる → 時間の欄へドラッグで時刻が入る。空いた時間の右クリックで、新しく入れるものは md に直接書かず、その時間を表す md の文字を写す。貼った場所の字下げに合わせ、カーソルを題の位置に置く（元の spec の A1 の 3・12〜14）。持ち越しは 3 つの操作で片付ける（A1 の 7）。

**今の状態**: TASK-7 で、見るだけのカレンダーがある。

**変える場所**:
- `src/bridge/calendar.ts`（`calendarMoveToChanges`）・`src/bridge/clip.ts`（新規）：doc-21 の 3.4。
- `src/obsidian/views/CalendarView.ts`：`onMove`・`onToggleDone`・`onOpen`・`contextMenu`（doc-20 の 1.6 の項目）。
- `src/obsidian/paste.ts`（新規）：`editor-paste` のイベントで `pasteAdjust`。
- `src/obsidian/modals/pick-today.ts`・`pick-day.ts`・`confirm.ts`（新規）。
- テスト（新規）：`tests/unit/clip.test.ts`・`tests/obs-e2e/calendar-ops.e2e.ts`。

**範囲の外**: 会議メモを作る（TASK-14）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `clipText` が doc-20 の 1.6 の表の 5 行の文字を返す（単体 `tests/unit/clip.test.ts`）
- [ ] #2 `pasteAdjust('- [ ] \n  - @実施日時: 2026-11-11T16:00/16:30', 同じ文字, '  ')` が、2 行目の頭に `  ` を足した文字と、カーソルの位置（1 行目の `- [ ] ` の後）を返す。写した文字と違う文字を貼ったときは null（単体）
- [ ] #3 Obsidian のカレンダーで、今日やるの Aさんにお礼を言うを 15:00 へドラッグすると、md の `@実施日時` が `2026-<今日>T15:00/15:15` になる。チェックを押すと `[x]` と `@DONE` になる（Obsidian 実機 `tests/obs-e2e/calendar-ops.e2e.ts`）
- [ ] #4 空いた時間を右クリックして「作業の行を写す」を押すと、クリップボードに作業の行の文字が入り、「写しました。貼りたい md の場所で Ctrl+V」が出る。`_その他.md` の `# 個人の用事` の下の項目の行で Ctrl+V すると、字下げがそろい、カーソルが題の位置に来る（Obsidian 実機）
- [ ] #5 「今日やるから選んで入れる…」で今日やるの一覧が出て、選んだタスクの `@実施日時` がその時間に書き換わる。今日やるの見出しの「持ち越しをまとめて外す」は、確かめの画面の後で持ち越しの `@実施日時` を消す（Obsidian 実機）
<!-- AC:END -->
