---
id: TASK-27
title: カレンダーの右クリックの行を写す 5 つと、使われなくなる処理を消す
status: To Do
assignee: []
created_date: '2026-11-13 04:46'
labels:
  - calendar
  - 'review:unreviewed'
milestone: m-8
dependencies: []
references:
  - doc-23
  - >-
    ~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 -
    plan-002_calendar-owner-feedback.md
priority: high
ordinal: 27000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指摘と回答（2026-11-13。calendar-for-mywork の doc-23 の HTML 版 1 章の質問 1・6 章の #8）「コンテキストメニューの～～の行を写すの機能は廃止にする」。廃止するのは、カレンダーの空いた時間の右クリックの「作業の行を写す」「会議の行を写す」「枠の行を写す」「リマインドの行を写す」「小タスク枠の行を写す」の 5 つ。代わりは作らない。「今日やるから選んで入れる…」は残す。

**今の状態**（確かめた事実）:
- 項目は `src/obsidian/views/CalendarView.ts:154-165`（`case 'slot'` の `copy(...)` の 5 行と、「今日やるから選んで入れる…」）。押すと `copyClip()`（`:194-199`）が `clipText()` で文字を作り、`plugin.lastClip` に覚え、`writeClipboard()` で写し、Notice を出す。
- 写す文字は `src/bridge/clip.ts` の `clipText()`。貼ったときの字下げ合わせは `src/bridge/clip.ts` の `pasteAdjust()` と `src/obsidian/paste.ts` の `registerPaste()`（`src/main.ts:12, 89` で登録）。`plugin.lastClip` は `src/main.ts:43`。
- `writeClipboard()`（`src/obsidian/clipboard.ts`）は、設定画面（`setting-tab.ts:494`）とダッシュボード（`DashboardView.ts:197, 235`）でも使っている（**消さない**）。
- テスト: `tests/unit/clip.test.ts`（`clipText`・`pasteAdjust`）、`tests/obs-e2e/calendar-menu.e2e.ts:101-180`（「空いた時間の右クリック」の describe。6 項目・写す・貼る）。

**変える場所と、前と後**:
1. `CalendarView.ts` の `case 'slot'` は `[{ label: '今日やるから選んで入れる…', run: () => this.pickToday(slot) }]` の 1 つだけを返す（`separatorBefore` なし）。`copyClip()` と、使わなくなる import（`clipText`・`ClipKind`・`writeClipboard`）を消す。
2. `src/bridge/clip.ts`・`src/obsidian/paste.ts`・`tests/unit/clip.test.ts` を消す。`src/main.ts` の `lastClip` と `registerPaste(this)` と、その import を消す。
3. `tests/obs-e2e/calendar-menu.e2e.ts` の「空いた時間の右クリック」の describe を、「メニューの項目が『今日やるから選んで入れる…』の 1 つだけ」を確かめる 1 件に直す。貼るときの字下げの 2 件（134〜180 行あたり）は消す。

**場合分け**: 空いた時間以外（予定・今日やるの見出し）のメニューは、この task では変えない（ロックの項目は TASK-30）。

**守ること**: `writeClipboard()` は消さない（ほかで使っている）。カレンダーの見出しの文字（「… の md を写す」）は calendar-for-mywork の TASK-31 が直す（このリポジトリでは作っていない）。

**範囲の外**: calendar の見出し（calendar-for-mywork の TASK-31）。

**確かめること**: `grep -rn "lastClip\|clipText\|pasteAdjust\|registerPaste" src tests` が 0 件。単体テストと型・ビルドが通る。Obsidian 実機の E2E（`npm run test:obs`）の `calendar-menu.e2e.ts` が通る。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 空いた時間の右クリックの項目が「今日やるから選んで入れる…」の 1 つだけ（実機の E2E。calendar-menu.e2e.ts）
- [ ] #2 src/bridge/clip.ts・src/obsidian/paste.ts・tests/unit/clip.test.ts がなく、grep -rn "lastClip\|clipText\|pasteAdjust\|registerPaste" src tests が 0 件
- [ ] #3 writeClipboard を使う設定画面とダッシュボードの写す処理が今のまま動く（既存のテスト）
- [ ] #4 単体テスト・型・ビルドと、実機の E2E の calendar-menu.e2e.ts が通る
<!-- AC:END -->
