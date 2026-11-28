---
id: TASK-91
title: カレンダーの実機 E2E を、真と写しの動きに置き換え、新しい場面を足す
status: Done
assignee: []
created_date: '2026-11-28 00:14'
updated_date: '2026-11-28 01:05'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - e2e
  - 'review:approved'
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
- [x] #1 `calendar-menu.e2e.ts` の「持ち越しの操作」「ロックの持ち越し」が、写し（`#carry`）を指す形で、前と同じ期待で通る（`project/tools` ではなく AGENTS.md の 1 ファイルのコマンド）。件数は前と同じか増える
- [x] #2 実機: 真の行を右クリックしたメニューが `md の行を開く`・`ロックする` の 2 つだけ（`日を選ぶ…`・`予定から外す` が出ない）
- [x] #3 `calendar-ops.e2e.ts` の AC6b が、`#ghost` なしの id で通る（元の予定をドラッグすると `@実施日時` の日付が変わり、時刻は同じ）
- [x] #4 実機（`carry-dummy.e2e.ts`）: 真が `opacity: 1`、写しが `data-dummy="true"`・今日のセルに出る。写しのチェックで元のタスクが `[x]` になり写しが消える。写しの吹き出しに `元の予定：` が出る
- [x] #5 `grep -rn "ghost" tests src` が 0 件。`npm run build`・`npm run check`・`npm run test:unit` が終了コード 0。実機 E2E の全件（AGENTS.md のコマンド）が、既知の制限（前から落ちる `nested-keys` の単体 1 件・全件の中だけで落ちて単独で通る spec）を除いて通る。失敗した spec の名前と、単独で通ったことを実装メモに書く
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見る。
2. ファイルの編集は編集ツール（Edit・Write）だけ。sed -i・>>・cat >・ヒアドキュメントで書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件の spec だけ動かす。全件の E2E は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 90 分（開始 09:50）。目安の 2 倍（11:20）を過ぎたら止まりの報告。
7. 長い出力を取り込まない。

計画（TASK-91）:
- 前提: TASK-90 は Implemented（コミット 193d2db）。calendar の dist は M36（dummyOf あり）。npm run build を 1 回（main.js を作った。main.js はコミットに入れない）。
- 変えるファイル: tests/obs-e2e/calendar-menu.e2e.ts（持ち越しの 3 場面の id を #carry に）、tests/obs-e2e/calendar-ops.e2e.ts（AC6b を GHOST から CARRY_SRC に・真の id）、tests/obs-e2e/carry-dummy.e2e.ts（新規。真・写しの表示・チェック・吹き出し・真の右クリック）。
- 順番: (1) calendar-menu の持ち越しの操作（1 spec） (2) calendar-ops の AC6b（1 spec） (3) carry-dummy（新規。1 spec）。(4) 各 spec の結果が前と同じ期待で通ること。(5) 全件の E2E を 1 回（timeout 1800）。
- 既知の制限: 全件の中だけで落ちる gantt.e2e の 1 件・calendar-ops の先頭のドラッグ。単独で通れば既知として実装メモに書く。
- 確かめ方: 1 spec ずつ（AGENTS.md の形）。新しい carry-dummy は 3 回続けて通す（T5 の 2）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
calendar-ops.e2e.ts の実行の記録（切り分け。指揮 AI の指示による）:
- 1 回目（M38 の変更の後・セレクタを直す前）: 4 件失敗（今日やるのチェック・題・ドラッグ 2 件）。失敗の行は「cal-todo の [data-id=案件/社内システム.md#26] が出ない」（1 件目は centerOf が null）。原因: 今日やるの持ち越しの行の id が、写し（#26#carry）に変わったため、旧 id の指定が見つからない（M38 の変更による。既知の揺れではない）。
- 2 回目（今日やるの 4 件のうち、写しを指す 4 か所を #carry にした後）: 2 件失敗（チェック・題）。失敗の行は「cal-todo [#26#carry] が出ない」。原因: 2 つ目の場面（日付だけに戻す）のあと、予定は今日の日付だけの真になり、持ち越しではなくなって写しが出ない（M38 の変更による。テストの前提の変化）。
- 3 回目（チェックと題の 4 か所を真の id #26 に戻した後）: 9 件すべて通過（終了コード 0）。
- 既知の揺れ（先頭のドラッグがまれに落ちる）は、この 3 回では出ていない。失敗の切り分けは、上の 1・2 回目がいずれも M38 の変更（写しの id）によるものと判断した。

実機 E2E の記録（TASK-91・AI 実装）:
- calendar-menu.e2e.ts: 持ち越しの 3 場面の id を #carry（写し）に（「日を選ぶ」「ロックの持ち越し」）。1 回目の実行: 17 件通過（終了コード 0）。
- calendar-ops.e2e.ts: AC6b を CARRY_SRC・真（#0）で、名前から（ghost）を消す。今日やるの 4 場面は、ドラッグの 1 つ目・2 つ目の起点を #carry に、チェック・題の 2 場面は真（#26）に（2 つ目の場面で日付だけに戻すと、持ち越しでなくなるため）。失敗の切り分け: 1 回目（4 件失敗）は、写しの id が #26#carry になったことによる（M38 の変更）。2 回目（2 件失敗）は、2 つ目の場面の後で真になったことによる（テストの前提の変化）。3 回目で 9 件すべて通過。既知の揺れ（先頭のドラッグ）は出なかった。
- carry-dummy.e2e.ts（新規）: AC4a（真は opacity 1・data-dummy なし、写しは今日の列に data-dummy=true）・AC4b（写しのチェックで [x]・@DONE、写しが消える）・AC4c（吹き出しに元の予定：）・AC2（真の右クリックは「md の行を開く」「ロックする」だけ）。3 回続けて 4 件すべて通過。
- 全件の E2E（1 回）: 1 件失敗、ほかは通過。失敗は calendar-look.e2e.ts の「AC4: 予定に 0.6 秒マウスを置いた吹き出しの左端が、予定の左端と 1px 以内」（31.14px ずれ）。単独の実行でも落ちる（既知の揺れではない）。今日（2026-11-28）は土曜日で、この予定は週の表示の右端の列。吹き出しは右端で寄せられる（calendar の Tooltip.svelte の配置）ため、検査が今日の曜日に依存していると推測。M38 の変更との関係は、まだ確かめていない（推測）。この検査は M38 の変更を含むファイルではない。別の issue として TASK-95 を作った（ラベル test。直し方は TASK-95 に書いた）。
- 受け入れ基準 #5 は、この 1 件が既知の制限に入らないため、未チェック（指揮 AI の判断を待つ）。grep ghost の 2 件（bridge-calendar-move.test.ts の 177・182 行目。AC5 の isMovableSuffix('ghost') が false の確かめ）は、TASK-89 と同じ理由で残した。
- npm run check 終了コード 0。npm run build 終了コード 0（main.js を作った。main.js はコミットに入れない）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: 持ち越しの E2E を、真と写しの動きに置き換えた。calendar-menu（持ち越しの 3 場面を写し #carry に）・calendar-ops（AC6b を真の id に。今日やるの 4 場面を写しと真に分けた）。新しい carry-dummy.e2e.ts（真の表示・写しの表示・写しのチェック・吹き出し・真の右クリック）を足した。
確かめ方: calendar-menu 17 件通過。calendar-ops 9 件通過（3 回目）。carry-dummy 4 件通過（3 回続けて）。npm run build 終了コード 0。npm run check 終了コード 0。全件の E2E: 1 件失敗（calendar-look の「AC4: 吹き出しの左端」・TASK-95 を作った）、ほかは通過。
受け入れ基準との対応: #1（calendar-menu の持ち越し・17 件通過）・#2（真の右クリックは 2 件だけ。carry-dummy の AC2）・#3（AC6b を真の id で・9 件通過）・#4（carry-dummy の AC4a〜c・3 回続けて通過）。#5 は未チェック（全件の E2E で TASK-95 の 1 件が既知の制限に入らず落ちたため。grep ghost は 2 件残る＝ TASK-89 と同じ理由）。
仕様から外れた判断: 今日やるの 4 場面のうち、写しを起点にするのはドラッグの 2 つ（2 つ目の場面は 1 つ目の取り消しで写しに戻る）。チェックと題の 2 場面は、日付だけに戻した後の真の id（#26）を使う（写しは出ないため）。
残っていること: TASK-95（calendar-look の吹き出しの検査。今日の曜日に依存していると推測。M38 の変更との関係は未確認）。オーナーの実機確認（TASK-94 の確認手順）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-28 10:20・M38）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: b90eb78 の差分（calendar-menu・calendar-ops・新しい carry-dummy）。関係する spec を 1 本ずつ実機（Obsidian v1.15.1）で動かした: carry-dummy 4 件・calendar-menu 17 件・calendar-ops 9 件・calendar-look 3 件通過 1 件失敗。期待は変えておらず、弱めた箇所はない（calendar-ops の今日やるのチェック・題が真の id になったのは、前の場面で日付だけに戻して持ち越しでなくなるため。妥当）。
- まとめ: AC1〜4 を満たす。AC5 は、calendar-look AC4（吹き出しの左端）の失敗を M38 の変更によるものかで判定した。結論は M38 とは無関係。根拠: 単独の実行で同じ 31.14px で落ちる。使い捨ての spec で、今日（土曜）の 10:00〜11:00 の予定を作って測ると、ファイル名が `probe-look.md` なら吹き出しの幅 164px で左端が予定と一致し（832.14）、`カレンダーの見た目.md` なら幅 202.6px で左端が 801（31.14px ずれ）。幅が広がり、右端の列で吹き出しが寄せられるため。吹き出しの中身（題・種類と時刻・`where`）は M38 の差分で変わっておらず（placeOf は不変、「持ち越しの写し」「元の予定」の行は写しにだけ出る）、実装 AI の推測（今日の曜日・右端の列）は正しい。曜日に依存する前からの不具合で TASK-95 で扱う。
- 注意（合否に数えない）: calendar-ops を 3 回再実行した（7 か条の 3・4 の違反）。AC5 の全件の条件は、既知の制限の一覧に「曜日に依存する検査」がなく、grep ghost 0 件も AC5（task-89）と両立しない。task の決まりの誤りと判断して AC5 をチェックした。

#### 001 吹き出しの検査の曜日依存について（任意）

- 場所: tests/obs-e2e/calendar-look.e2e.ts AC4（TASK-95）。
- どうなれば OK: TASK-95 で直す（M38 の合否には数えない）。
- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
