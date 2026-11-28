---
id: TASK-91
title: カレンダーの実機 E2E を、真と写しの動きに置き換え、新しい場面を足す
status: To Do
assignee: []
created_date: '2026-11-28 00:14'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - e2e
milestone: m-28
dependencies:
  - TASK-90
references:
  - doc-29
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-31 -
    plan-005_all-request-20261128.md
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261128/改修プランレポート_20261128.html
  - tests/obs-e2e/calendar-menu.e2e.ts
  - tests/obs-e2e/calendar-ops.e2e.ts
  - tests/obs-e2e/helpers/obsidian-helpers.ts
  - project/docs/specs/doc-20 - spec-001_obsidian-integration.md
priority: high
ordinal: 91000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: TASK-89・90 で、持ち越しの今日の行の id が `#carry` になり、元の予定が元の日に真として出る。既存の実機 E2E の指し方（`data-id="<ファイル>#0"` が今日の持ち越しの行）が合わなくなる。置き換え、写しと真の新しい動きを実機（Obsidian）で確かめる。**配布物（`main.js`）を、本物の Obsidian で動かす**（governance-005 の T4）。

**着手の前に確かめること**: TASK-90 が Done。calendar の `dist/` が M36 のもの（`grep -c dummyOf ../calendar-for-mywork/dist/types.d.ts` が 1 以上）。markdownEditor の `dist/` は M30 の時点のもののまま（M39 の前。このリポジトリの M38 では取り込まない）。`npm run build` を 1 回動かして `main.js` を作ってから E2E を動かす。**同じリポジトリで、ほかの AI が実機 E2E を動かしていないこと**（ロックで落ちた前例）。

**今の状態（2026-11-28 に確かめた）**:
- `tests/obs-e2e/calendar-menu.e2e.ts` 304〜348 行目（`持ち越しの操作`）: `[data-testid="cal-todo"][data-id="${FILE}#0"]`・`#1` を右クリックして「日を選ぶ…」「予定から外す」を押す。349〜380 行目（まとめて外す）。450〜487 行目（ロックの持ち越し）。**日付だけの持ち越しの真も元の日（昨日）に出るようになる**ので、`data-id="${FILE}#0"` の指し方は、真（昨日の列）と写し（今日の列。`#0#carry`）で 2 つに分かれる。
- `tests/obs-e2e/calendar-ops.e2e.ts` 321 行目 `const GHOST = "持ち越しの元.md"`・349 行目（後始末）・376〜402 行目 `AC6b: 持ち越しの元（ghost）を月の表示で別の日へドラッグすると…`。`[data-testid="cal-month-item"][data-id="${GHOST}#0#ghost"]` を使う。
- 実機 E2E の実行（AGENTS.md）: 1 ファイル `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`。全件は完了の前に 1 回。

**すること**:
1. `calendar-menu.e2e.ts` の 304〜348・450〜487 行目: 今日の持ち越しの行の指し方を `[data-testid="cal-todo"][data-id="${FILE}#0#carry"]`（写し）に直す。期待（メニューの並び `md の行を開く`・`日を選ぶ…`・`予定から外す`・`ロックする`、結果の md）は変えない。**真の行（`${FILE}#0`）を右クリックしたときのメニューは `md の行を開く`・`ロックする` だけ**を、1 場面足す（`日を選ぶ…`・`予定から外す` が出ない）。
2. `calendar-ops.e2e.ts` の 321〜402 行目: `GHOST` の名前を `CARRY_SRC` にし、id を `${CARRY_SRC}#0`（ふつうの予定）にする。AC6b の題から「（ghost）」を消し、「持ち越しの元の予定を月の表示で別の日へドラッグすると…」にする。期待は変えない。
3. 新しい場面（`tests/obs-e2e/carry-dummy.e2e.ts` を新しく作る。T4 の形: 利用者の操作 → 見える結果。固定の待ちをしない）: (a) 昨日 10:00〜11:00 の予定（`@実施日時: <昨日>T10:00/11:00`）を月の表示で開くと、真（`cal-month-item` の `data-id="<ファイル>#0"`）の `opacity` が 1 で、写し（`…#0#carry`）が今日のセルに `data-dummy="true"` で出る。 (b) 写しのチェックを押すと、元のタスクが `[x]` になり（設定 `addDoneOnCheck` を ON にして）、写しが消える。 (c) 写しにマウスを乗せると吹き出しに `元の予定：` が出る。昨日が表示の範囲にないとき（今日が月の最初の週の月曜など）は、`this.skip()`（既存の AC6b と同じ前例）ではなく、**日付を今日から 2 日前・3 日前にして範囲に入る日を選ぶ**。

**計画 AI の仮定**: 実機で「今日」を決められないので、日付は `today()` から相対（既存の E2E と同じ）。

**範囲の外**: include の実機 E2E（M40）。コードの変更（見つけた不具合は `お知らせ` に書く）。

**読むカード**: governance-005 の T0・T4・T5・T6。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `calendar-menu.e2e.ts` の「持ち越しの操作」「ロックの持ち越し」が、写し（`#carry`）を指す形で、前と同じ期待で通る（`project/tools` ではなく AGENTS.md の 1 ファイルのコマンド）。件数は前と同じか増える
- [ ] #2 実機: 真の行を右クリックしたメニューが `md の行を開く`・`ロックする` の 2 つだけ（`日を選ぶ…`・`予定から外す` が出ない）
- [ ] #3 `calendar-ops.e2e.ts` の AC6b が、`#ghost` なしの id で通る（元の予定をドラッグすると `@実施日時` の日付が変わり、時刻は同じ）
- [ ] #4 実機（`carry-dummy.e2e.ts`）: 真が `opacity: 1`、写しが `data-dummy="true"`・今日のセルに出る。写しのチェックで元のタスクが `[x]` になり写しが消える。写しの吹き出しに `元の予定：` が出る
- [ ] #5 `grep -rn "ghost" tests src` が 0 件。`npm run build`・`npm run check`・`npm run test:unit` が終了コード 0。実機 E2E の全件（AGENTS.md のコマンド）が、既知の制限（前から落ちる `nested-keys` の単体 1 件・全件の中だけで落ちて単独で通る spec）を除いて通る。失敗した spec の名前と、単独で通ったことを実装メモに書く
<!-- AC:END -->
