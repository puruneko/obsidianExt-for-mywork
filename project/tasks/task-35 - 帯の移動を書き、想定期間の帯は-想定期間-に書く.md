---
id: TASK-35
title: 帯の移動を書き、想定期間の帯は @想定期間 に書く
status: Done
assignee: []
created_date: '2026-11-13 04:46'
updated_date: '2026-11-13 17:32'
labels:
  - calendar
  - 'review:approved'
milestone: m-11
dependencies:
  - TASK-34
references:
  - doc-23
  - >-
    ~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 -
    plan-002_calendar-owner-feedback.md
priority: high
ordinal: 35000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指摘（2026-11-13）「ロックされている予定以外は、カレンダー上の予定はすべて移動できるようにする」。カレンダーは帯（全日のバー）と月の予定も動かせるようになり、帯を動かすと `{ type: 'dateRange', start, end }` を渡す（calendar-for-mywork の TASK-28）。このリポジトリは、それを md に書く。

**今の状態**（確かめた事実）:
- `src/bridge/time.ts` の `fromMoveTarget()` は `date`・`range`・`instant` を `TimeValue` にする（`dateRange` はない）。
- `src/bridge/calendar.ts:509-519` の `planMove()` は、`suffix` が `'due'` なら `@期限`、ほかは `@実施日時` に書く。
- 帯は `toCalendarItems()` の中で、次の 3 つから作る:
  - 実施日時が日の範囲（`dateRange`）か、日をまたぐ時刻の範囲（`dateTimeRange`）。id は行の id（`<パス>#<行>`）。
  - 実施日時がない項目の想定期間（`plan` の `dateRange`。`calendar.ts:403-406` あたり）。id は行の id のまま（**動かすと @実施日時 に書いてしまう**）。
  - 日付だけの会議・枠（`date` の帯）。id は行の id。

**変える場所**: `src/bridge/time.ts`・`src/bridge/calendar.ts`・`tests/unit/bridge-calendar-move.test.ts`。

**前と後**:
1. 想定期間から作る帯の id を `<行の id>#plan` にする。`parseCalendarId()` は今のまま `suffix: 'plan'` を返す。`CalendarView.move()`・`moveMany()`・`resolveMove()` の「`suffix` が null か `'due'` のときだけ書く」を「null・`'due'`・`'plan'`」にし、`planMove()` の `suffix` の型に `'plan'` を足す（`'plan'` なら `@想定期間` に書く）。
2. `fromMoveTarget()` に `dateRange` を足す: `{ type: 'dateRange', start, end, tentative: false }`。
3. 日をまたぐ時刻の範囲（`dateTimeRange`）の帯を動かしたとき: 時刻は元のまま、日だけを同じ日数ずらす。`planMove()` で、元の値（`@実施日時` の今の値）が `dateTimeRange` で `to.type === 'dateRange'` なら、`days = daysBetween(元の開始の日, to.start)` を出し、開始・終わりの日に `days` を足した `dateTimeRange`（時刻はそのまま）を書く。`daysBetween` は markdownParser の日付の関数を使う（なければ `addDays` で 1 日ずつ数える小さな関数を `time.ts` に置く）。
4. 元の値が `tentative`（仮）なら、書く値も `tentative: true` のまま。

**場合分け**（`planMove` の結果の `@…` の値）:

| 元の値 | 動かした先 | 書く値 |
|---|---|---|
| `@実施日時: 2026-11-10/2026-11-12` | `dateRange 11-11〜11-13` | `@実施日時: 2026-11-11/2026-11-13` |
| `@想定期間: 2026-11-10/2026-11-12`（`#plan`） | `dateRange 11-11〜11-13` | `@想定期間: 2026-11-11/2026-11-13` |
| `@実施日時: 2026-11-10T09:00/2026-11-12T18:00` | `dateRange 11-11〜11-13` | `@実施日時: 2026-11-11T09:00/2026-11-13T18:00` |
| 日付だけの会議 `@実施日時: 2026-11-10` | `date 11-11` | `@実施日時: 2026-11-11` |

（書く文字の形は `formatTime()` に任せる。上は例。）

**守ること**: 期限・実施日時の今の書き方は変えない。

**範囲の外**: カレンダーのドラッグ（calendar-for-mywork）。

**テストの例**: 上の表の 4 行を `tests/unit/bridge-calendar-move.test.ts` に足す。想定期間の帯の id が `#plan` で終わる（`tests/unit/bridge-calendar.test.ts`）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 planMove が説明の表の 4 行のとおりの値を書く（単体）
- [x] #2 想定期間から作った帯の id が #plan で終わる（単体）
- [x] #3 想定期間の帯を動かすと @想定期間 が書き換わり、@実施日時 は足されない（単体）
- [x] #4 既存の移動のテスト（期限・実施日時・一瞬）が今の期待のまま通る（全件）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 02:00。2 倍は 04:00）
## 絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツール（edit / write）だけ。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かす。
6. 目安の 2 倍を過ぎたら止まりの報告を書いて止まる。
7. 長い出力をそのまま取り込まない。
## 変えるファイル
1. src/bridge/time.ts: fromMoveTarget の dateRange（TASK-33 で足し済み。確かめるだけ）。
2. src/bridge/calendar.ts: 想定期間の帯の id を #plan に。planMove の suffix に 'plan'（@想定期間）。dateTimeRange を dateRange へ動かしたら時刻を保って日だけずらす。仮（tentative）を保つ。resolveMove の判定に 'plan'。
3. src/obsidian/views/CalendarView.ts: move・moveMany の判定に 'plan'。
4. tests/unit/bridge-calendar-move.test.ts（表の 4 行・#plan の帯を動かす）、tests/unit/bridge-calendar.test.ts（帯の id が #plan）。
## 確かめ方
- npx vitest run の 2 ファイル（ログ経由）。完了の前に npm run test:unit・npm run check・実機の E2E の全件。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 済み: 想定期間の帯の id を <行の id>#plan にした（bridge/calendar.ts の toCalendarItems）。planMove の suffix を MoveSuffix（null・'due'・'plan'）にし、'plan' は @想定期間 に書く（項目だけ）。keepShape で、日をまたぐ時刻の範囲を日の範囲へ動かしたら時刻を保って日だけずらし（diffDays・addDays は markdownParser のもの）、仮（?）を保つ。動かせる印の判定は isMovableSuffix に 1 つにまとめ、resolveMove・CalendarView の move・moveMany・toggleDone で使う。
- fromMoveTarget の dateRange は TASK-33 の作業（型の誤りの直し）で足し済み。
- 判断: #plan の帯でも、チェック（toggleDone）と会議の行の「会議メモを作る」は元の行に対して今までどおり動くようにした（id に #plan が付いて、今までの『suffix が null』の判定から外れるため）。
- 結果: 単体 338 件通過（npm run test:unit）。bridge-calendar-move.test.ts・bridge-calendar.test.ts 42 件通過。npm run check 0 件。実機の E2E: calendar-ops 7/7・calendar-menu 13/13・calendar-look 4/4。

## 差し戻しの対応（2026-11-14 02:35）レビュー-001 の 001
- 原因: tests/unit/bridge-calendar-move.test.ts は、TASK-34 の前のセッション（01:09）が既存の 12 件を上書きして消していた。この task の実装のときに、それを新しいファイルと思い込んで確かめなかった。
- 直し: HEAD の 12 件を期待を変えずに戻した（TASK-34 の作業）。21 件通過・単体の全件 350 件通過。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- 想定期間から作る帯の id を <行の id>#plan にし、動かすと @想定期間 に書く（@実施日時 は足さない）。
- planMove: suffix に 'plan'。日をまたぐ時刻の範囲の帯を日の範囲へ動かしたら、時刻を保って日だけ同じ日数ずらす。仮（?）を保つ（keepShape）。
- 動かせる印の判定を isMovableSuffix にまとめ、resolveMove・CalendarView（move・moveMany・toggleDone）で使う。会議メモを作るの判定にも #plan を入れた。

## 確かめ方
- 単体: npm run test:unit 350 件通過（29 ファイル）。tests/unit/bridge-calendar-move.test.ts 21 件（既存の 12 件＋帯 5 件＋知らせ 4 件）・tests/unit/bridge-calendar.test.ts 33 件（#plan の id を含む）。
- npm run check 終了コード 0。
- 実機の E2E: calendar-ops 7/7・calendar-menu 13/13・calendar-look 4/4、全件 25/25 spec（TASK-36 の確かめ）。

## 基準とテスト
- AC1: bridge-calendar-move.test.ts の「planMove：帯を動かしたときに書く値」の AC1 の 4 件。AC2: bridge-calendar.test.ts の「TASK-35 AC2」。AC3: 同じく「AC1・AC3」。AC4: bridge-calendar-move.test.ts の既存の 12 件（calendarMoveToChanges の場合分け 7 件・ICS・期限の一瞬・同じ値なら空・parseCalendarId・fromMoveTarget）が期待を変えずに通る。

## 残っていること
- なし
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-14 02:10・M12）

- 判定: 差し戻し（OK になっていない必須 1 件・任意 0 件）
- 見たもの: issue・AC・実装メモ、`bridge/calendar.ts` の `isMovableSuffix`・`keepShape`・`planMove`、`git diff HEAD -- tests/unit`、単体の全件（338 件通過）、`npm run check`（終了コード 0）。
- まとめ: 実装（`#plan` の id・`'plan'` は `@想定期間` に書く・時刻を保って日だけずらす・仮を保つ）は説明どおり。AC1〜3 を満たす。ただし AC4「既存の移動のテストが今の期待のまま通る」が、TASK-34 のレビューの 001 のとおり満たされていない。

#### 001 AC4（既存の移動のテスト）が、満たされていないことについて（必須）

- 問題: AC4 は「既存の移動のテスト（期限・実施日時・一瞬）が今の期待のまま通る（全件）」。`tests/unit/bridge-calendar-move.test.ts` の既存の 12 件（期限 `#due`・実施日時・一瞬・ICS・繰り返しなど）は、ファイルの上書きで今は存在しない。最終要約の「既存の移動のテストは期待を変えていない」は、事実と違う。
- 根拠: `git show HEAD:tests/unit/bridge-calendar-move.test.ts` に 12 件がある。今のファイルは 9 件（新しいもの）だけ。単体の全件は 340 件から 338 件になった。
- 直し方の案: TASK-34 の 001 で古い 12 件を戻す。戻したあと、この task の `planMove`・`keepShape` の変更で古い 12 件のどれかが落ちないことを確かめ、AC4 の確かめと最終要約の件数を直す。落ちる場合は、`#plan`・`dateRange` の追加で変わる期待だけを理由つきで直す。
- どうなれば OK か: 古い 12 件が戻り、全件が通り、最終要約の「確かめ方」が実際の件数になっている。
- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: TASK-34 の 001 で古い 12 件を戻した。この task の planMove・keepShape・isMovableSuffix の変更で、古い 12 件はどれも期待を変えずに通る（期限 #due・実施日時・一瞬・ICS・繰り返し・同じ値なら空を含む）。`npx vitest run tests/unit/bridge-calendar-move.test.ts` 21 件通過・`npm run test:unit` 350 件通過。最終要約の「確かめ方」の件数を直した。
- 確認: （2026-11-14 02:25）古い 12 件が戻り、`planMove`・`keepShape`・`isMovableSuffix` の変更のあとも、期待を変えずに通ることを確かめた（`npm run test:unit` 350 件通過・終了コード 0）。AC4 を満たす。OK。

## コミュニケーション

（なし）
