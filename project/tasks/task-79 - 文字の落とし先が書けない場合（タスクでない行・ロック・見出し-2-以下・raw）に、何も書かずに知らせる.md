---
id: TASK-79
title: 文字の落とし先が書けない場合（タスクでない行・ロック・見出し 2 以下・raw）に、何も書かずに知らせる
status: To Do
assignee: []
created_date: '2026-11-26 01:47'
labels:
  - 'review:unreviewed'
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
milestone: m-22
dependencies:
  - TASK-78
references:
  - doc-27
  - project/docs/plans/request-plan-report_20261125.html
  - src/obsidian/external-drop.ts
  - src/features/external-drop.ts
  - src/bridge/lock.ts
priority: medium
ordinal: 79000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの答え（質問-106 A）: 選んだ文字がタスクの行でない・複数のタスクにまたがるとき、範囲の始まりの行の持ち主に書く。持ち主がなければ何もせず「タスクの行を選んでください」と知らせる。TASK-78 の基本の流れに、書けない場合の知らせと、ロックなどの守りを足す（plan doc-27 の「決まっていること」2 と仮定 4）。

**今の状態**: TASK-78 の `handleExternalDrop` が、持ち主がなければ Notice「タスクの行を選んでください」を出して終わる（暫定）。`ownerOfLine`（TASK-77）が、見出し 2 以下・`##raw` の配下・持ち主なしで null を返す。ロックの判定は `src/bridge/lock.ts` の `lockedAt(doc, line)`・`src/obsidian/views/CalendarView.ts` の `MSG_LOCKED`（`calendar.ts` の移動で使う）。

**変える場所**:
- `src/obsidian/external-drop.ts`: 判定を `decideDrop`（純粋な関数。`src/features/external-drop.ts` に置いてよい）に切り出し、`handleExternalDrop` が結果の `type` で分ける。`decideDrop` の順: (1) `mem` が null → `{ type: 'notice', message: MSG_NO_DRAG }`。(2) `ownerOfLine(doc, line)` が null → `MSG_NOT_TASK`。(3) `lockedAt(doc, owner.line)` が true → `MSG_LOCKED_DROP`（「ロックされているので書けません」）。(4) `scheduleChangesFor` が null → `MSG_NOT_TASK`。(5) それ以外は `{ type: 'write', changes, ownerLine }`。
- テスト: 単体（`tests/unit/external-drop.test.ts`）に `decideDrop` の 6 通り。実機の E2E（`tests/obs-e2e/external-drop.e2e.ts`）に、AC の場面を足す（Notice は `.notice` の要素の文字で確かめる）。

**場合分け**: Notice は 1 回の落としにつき 1 つ。ヘルパーが開いている間に別の落としが来たら、開いているヘルパーを取り消して（`cancelOverlays(cm)`。`onCancel` が走って元に戻る）から、新しい落としを処理する。`doc-20` の節（TASK-78 で足した）に、書けない場合の知らせを足す。

**守ること**: 書けないときは、md を 1 文字も変えない（変更を作る前に判定する）。

**範囲の外**: ヘルパーの画面（markdownEditor）。カレンダー・ガントの影・ラベル（各リポジトリ）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 選んだ文字の始まりの行がタスクでも項目でもない（空の行・ふつうの文・引用・見出し 2 以下）とき、落としても md が 1 文字も変わらず、日時ヘルパーも開かず、Notice「タスクの行を選んでください」が出る（実機の E2E。選ぶ文字を 4 通り: 見出し 2 の行・ふつうの文・引用・空の行以外の本文）
- [ ] #2 選んだ文字の始まりの行の持ち主が、ロックされたタスク（`@EVENT_LOCK`。`lockedAt(doc, ownerLine)` が true）のとき、md が変わらず、ヘルパーも開かず、Notice「ロックされているので書けません」が出る（実機の E2E 1 場面。`MSG_LOCKED` があればその文を使う）
- [ ] #3 選んだ文字が `##raw` の配下の行のとき、md が変わらず、ヘルパーも開かず、「タスクの行を選んでください」と同じ知らせが出る（単体は `ownerOfLine` が null を返すこと。実機の E2E 1 場面）
- [ ] #4 見出し 1（会議メモを含む）の行を選んで落とすと、見出しの直下のメタ行に `@実施日時` が書かれ（`setProperty` の `heading` の道）、見出しの行でヘルパーが開く。取消で元に戻る（実機の E2E 1 場面）
- [ ] #5 選んだ文字が複数のタスクにまたがるとき、始まりの行のタスクにだけ書かれ、ほかのタスクは変わらない（実機の E2E 1 場面）
- [ ] #6 選んだ文字が、状態が完了（`[x]`）・中止（`[-]`）のタスクの行のときも、`@実施日時` が書かれる（過去の予定を動かすのと同じく、書けるものは書く。実機の E2E 1 場面）
- [ ] #7 覚えたドラッグが、落とす前に `dragend` で消えていた場合（ほかのウィンドウからのドラッグ・読む画面の文字のドラッグ）は「エディタで文字を選んで、そのままドラッグしてください」（TASK-78 の文）で、何も書かない（実機の E2E 1 場面。読む画面は、`dragstart` を読む画面の要素に送って、`plugin.dragMemory.get()` が null のまま落とす）
- [ ] #8 知らせの文は、定数としてまとめる（`src/obsidian/external-drop.ts` の `MSG_NO_DRAG`・`MSG_NOT_TASK`・`MSG_LOCKED_DROP`）。単体では、`handleExternalDrop` の判定を `decideDrop(mem, doc, line, drop)`（純粋な関数。戻りは `{ type: 'write'; changes; ownerLine } | { type: 'notice'; message }`）に切り出し、`MSG_*` と変更が正しく返ることを確かめる（単体。AC の 6 通り分）
- [ ] #9 `npm run test:unit`・`npm run check`・実機の E2E の `external-drop.e2e.ts` が終了コード 0。全件は完了の前に 1 回（レビュー）
<!-- AC:END -->
