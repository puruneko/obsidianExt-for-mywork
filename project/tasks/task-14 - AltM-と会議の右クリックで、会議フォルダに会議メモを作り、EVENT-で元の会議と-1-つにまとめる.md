---
id: TASK-14
title: Alt+M と会議の右クリックで、会議フォルダに会議メモを作り、@EVENT で元の会議と 1 つにまとめる
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - meeting
milestone: m-4
dependencies:
  - TASK-13
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-11-light.png
priority: high
type: task
ordinal: 14000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 会議の準備・メモ・決まったこと・宿題を 1 枚にする（元の spec の B1）。会議メモは、作り元を問わずに作れ、いつも会議フォルダに作る。元の会議とメモは `@EVENT` で 1 つにまとまる（B1 の 10）。

**今の状態**: M4 まで。

**変える場所**:
- `src/features/meeting.ts`（新規）・`src/obsidian/meeting.ts`（新規。Alt+M・右クリック・カレンダーの「会議メモを作る」）・`src/bridge/calendar.ts`（`@EVENT` で 1 つにまとめる）。
- テスト（新規）：`tests/unit/meeting.test.ts`・`tests/obs-e2e/meeting.e2e.ts`。

**範囲の外**: 聞くことの候補（markdownEditor の TASK-17）。ICS の予定から作ること（TASK-22）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `meetingNoteText({ title: '仕様すり合わせ', schedule: '2026-11-12T10:00/11:30', people: ['部長','Bさん','Cさん'], event: 'abc', projectLink: '[[社内システム#新基幹システム導入|新基幹システム導入]]' })`（純粋。`src/features/meeting.ts`）が、doc-20 の 1.10 のテンプレートの形の文字（1 行目 `# 11/12 仕様すり合わせ ##会議`）を返す（単体 `tests/unit/meeting.test.ts`）
- [ ] #2 `newEventId(now, rand)` が `md-202611121000-` で始まる 4 けたの英数字の ID を返す（乱数は引数で渡す。単体）
- [ ] #3 Obsidian で Alt+M を押し、件名に「定例」と打つと、`会議/<今日> 定例.md` ができて開き、`@EVENT` の行がない（Obsidian 実機 `tests/obs-e2e/meeting.e2e.ts`）
- [ ] #4 エディタの `- [ ] 社外との打合せ ##会議` の行（`@実施日時` つき）の右クリック「会議メモを作る」で、会議メモができ、会議の行とメモの両方に同じ `@EVENT: md-…` が書かれ、メモの `- 案件：` にその行の案件へのリンクが入る（Obsidian 実機）
- [ ] #5 そのあと、カレンダーのその時間には会議メモの予定だけが出て、元の会議の行は出ない（`toCalendarItems` の単体と、Obsidian 実機の両方）
<!-- AC:END -->
