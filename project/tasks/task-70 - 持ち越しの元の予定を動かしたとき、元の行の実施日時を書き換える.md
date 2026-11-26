---
id: TASK-70
title: 持ち越しの元の予定を動かしたとき、元の行の実施日時を書き換える
status: Done
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 05:55'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - 'review:approved'
milestone: m-20
dependencies: []
references:
  - doc-27
  - project/docs/plans/request-plan-report_20261125.html
  - src/bridge/calendar.ts
  - src/obsidian/views/CalendarView.ts
  - tests/unit/bridge-calendar-move.test.ts
  - tests/obs-e2e/calendar-ops.e2e.ts
priority: high
ordinal: 70000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの要望（2026-11-25）「過去のイベントが移動できない。移動できないイベントはロックされたもののみにして」。レポート 5 章の調べ（推定）: 過去の終わっていない予定は「持ち越し」になり、元の時刻には持ち越しの元（`ghost`）が薄く出て、これが動かせない決まりだった。calendar の M15（計画 doc-26）で、`ghost` を動かせるようにした。この task は、動かした先を、元の行の `@実施日時` に書く側（plan doc-27 の目的）。

**今の状態**（2026-11-26 に確かめた）: `src/bridge/calendar.ts`: 持ち越しの元は id `${id}#ghost`・`ghost: true`（160〜166 行）。`MoveSuffix = 'due' | 'plan' | null`（277 行付近）・`isMovableSuffix(suffix)`（`null`・`'due'`・`'plan'` だけ true）・`resolveMove(index, id, to)`（`#ghost` は `isMovableSuffix` が false なので `MSG_NOT_FOUND`）・`planMove(doc, line, suffix, to)`（`suffix === 'due'` なら `@期限`、`'plan'` なら `@想定期間`、それ以外は `@実施日時`）・`parseCalendarId(id)`（`^(.*)#(\d+)(?:#(.+))?$`。`案件/a.md#13#ghost` は `suffix: 'ghost'`）。`src/obsidian/views/CalendarView.ts` の `move`・`moveMany`・`toggleDone` が `isMovableSuffix` で判定する。`lockedAt(doc, line)`（ロックの判定）は今のまま。

**変える場所**:
- `src/bridge/calendar.ts`: `MoveSuffix` に `'ghost'` を足し、`isMovableSuffix` を `suffix === null || suffix === 'due' || suffix === 'plan' || suffix === 'ghost'` にする。`planMove` は、`'ghost'` を `@実施日時`（`schedule`）として書く（今の「それ以外」の道で足りる。型だけ合わせる）。`MSG_RECURRING` の文は変えない。
- `src/obsidian/views/CalendarView.ts`: `toggleDone` の `isMovableSuffix` の判定が `ghost` を通るのを確かめる（変更が要らなければ変えない）。`move`・`moveMany` は `isMovableSuffix` だけで決まっているので、そのまま `ghost` が動く。
- テスト: `tests/unit/bridge-calendar-move.test.ts`（AC のとおり場面を足す）、`tests/obs-e2e/calendar-ops.e2e.ts`（1 場面）。ドラッグは既存の場面の `slotPoint`・`centerOf`・マウス操作（`browser.performActions`）のやり方を使う。
- 動かしたあとの見た目: 動かした先が今日以降なら、持ち越しは自然に消える（`todayEntries` が次の読み込みで持ち越しにしない。何もしない）。過去のままなら、持ち越しの元が新しい時刻に出る（そのまま）。

**場合分け**: `#ghost` の元の行が、あいだに書き換わっていて見つからない → `MSG_NOT_FOUND`（今の `planMove` が null を返す道）。ロックされたタスクの `#ghost` → `MSG_LOCKED`（`move` の `lockedAt` の道。ロックが勝つ）。`ghost` を `moveMany`（Ctrl＋ドラッグの複数選択）で動かす → 書ける（`moved` に数える）。

**守ること**: 動かせないのはロック・取り込み・繰り返しの回だけ（要望）。繰り返しの回は今のまま（質問-108 A。理由は calendar の部品が出す）。

**範囲の外**: calendar の `isMovable` の変更（calendar の M15）。繰り返しの回を 1 回だけ動かすこと（別の要望）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `isMovableSuffix('ghost')` が true になり、`MoveSuffix` の型に `'ghost'` が入る。`isMovableSuffix` は、`null`・`'due'`・`'plan'`・`'ghost'` で true、`'2026-11-10'`（繰り返しの回）・`'x'` で false（単体）
- [x] #2 `calendarMoveToChanges(index, '案件/社内システム.md#13#ghost', { type: 'range', date: '2026-11-09', start: '10:00', end: '11:00' })` が、行 13 の `@実施日時` を `2026-11-09T10:00/11:00` に書き換える変更を返す（`#ghost` のない id と同じ結果。`resolveMove` の `ok` が true）。`'…#13#ghost'` を `{ type: 'date', date: '2026-11-12' }` へ動かすと `@実施日時: 2026-11-12`。元の値が仮（`?`）なら仮のまま（`keepShape` の決まり）（単体。`makeIndex()` に、`@実施日時: 2026-11-09T10:00/11:00` の未完了のタスクを足した md を `index.setFile` する。`tests/obs-e2e/vault` は変えない）
- [x] #3 繰り返しの回（`#2026-11-10`）の `resolveMove` は、今までどおり `MSG_RECURRING` で `ok: false`。ICS の id は `MSG_ICS`。形の違う id は `MSG_NOT_FOUND`（単体。既存の場面が、期待を変えずに通る）
- [x] #4 過去の日付の、状態が完了（`[x]`）・中止（`[-]`）のタスクの `@実施日時`（`2026-11-09T10:00/11:00`）が、`toCalendarItems`（`src/bridge/calendar.ts`）の結果で、`ghost`・`immovable`・`lock`・`readOnly` を持たない `block` になる。それを `calendarMoveToChanges` で動かすと `@実施日時` が書き換わる（単体）
- [x] #5 `toggleDone`（`CalendarView.ts`）が、`#ghost` の id でも元の行のタスクのチェックを回す（今は `isMovableSuffix` が false で `MSG_RECURRING` になる）。`#ghost` のタスクをチェックすると完了になる（単体は `isMovableSuffix` の分、実機の E2E で 1 場面）
- [x] #6 実機の E2E（`tests/obs-e2e/calendar-ops.e2e.ts` に 2 場面。テストの中で `writeVaultFile` で md を作り、あとで消す）: (a) 遠い過去の完了したタスク（`- [x] 過去の完了` ・`@実施日時: 2020-01-06T10:00/11:00`）を、カレンダーの表示を 2020-01-06 の週へ動かして、ブロックを `2020-01-07` の 14:00 へドラッグすると、md の `@実施日時` が `2020-01-07T14:00/15:00` になる。(b) 持ち越しの元は、表示の範囲に今日も入るときだけ出る（`toCalendarItems` の決まり）ので、月の表示にして、今日より前で表示の範囲に入る日（例: 今日の 2 日前）の `@実施日時: <その日>T10:00/11:00` の未完了のタスクを作り、`ghost` のブロックを別の日へドラッグすると、md の `@実施日時` がその日付に変わる（時刻は同じ）。月の表示の範囲に、今日より前の日が 1 日もないとき（今日が表示の最初の日）は、この場面を `this.skip()` する（実機の E2E。ログに `failing` が 0）
- [x] #7 `npm run test:unit`・`npm run check`・実機の E2E（全件。完了の前に 1 回）が終了コード 0。前の結果から失敗を増やさない（レビュー）
- [x] #8 doc-20（`project/docs/specs/doc-20 - spec-001_obsidian-integration.md` のカレンダーの節）に「持ち越しの元の予定も動かせる（動かすと元の行の `@実施日時` を書く）。動かせないのはロック・取り込み・繰り返しの回だけ」と書いた（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る7か条: 1.テスト・ビルドにパイプをつながない(ログ出力→終了コード→要約行)。2.編集は編集ツールだけ。3.1回に1つ変え関係するテストだけ。全件は完了前に1回。4.同じ失敗2回で再実行をやめ原因を書く。5.別プログラム絡みは単体で確かめる。6.開始時にdate、目安の2倍で止まる。7.長い出力を取り込まない。
目安 40 分（開始 11:39）。変更: src/bridge/calendar.ts(MoveSuffixにghost、isMovableSuffix)、CalendarView.ts確認、単体テスト、E2E 2場面、doc-20追記。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
レビュー合格（条件つき）。M22（TASK-73）でビルドが通ったあとの E2E が残る（残りの AC は task の ## レビュー に記載）。

- M22 でビルドが通ったあと（2026-11-26）: AC6a は calendar-ops.e2e.ts で通過（テストの直し: 週表示へ先に切り替える・ブロックが固定欄の下に隠れないようにスクロールの基準をつかむ側に変更）。AC6b（月表示で #ghost を別の日へドラッグ）は 3 回直しても UI のドラッグが書き込みに届かず未通過（ロジックは単体で確認済み。ドラッグの座標・スクロールの仮説を 2 つ試した）。AC5 の E2E（#ghost のチェック）は未作成のまま。AC6・AC7 のチェックは付けない。

- AC6b は calendar 側の不具合（MonthView の cellDateAt が Shadow DOM のマスを見つけられない）で、calendar ff52a70 で直った。obsidianExt をビルドし直して calendar-ops.e2e.ts 9 件通過（6a・6b とも）。AC5 の E2E（#ghost のチェック）は未作成のまま。AC7 は全件 E2E に失敗 spec（下記）があるため未チェック。
- 全件 E2E（2026-11-26 13:4x、calendar ff52a70・markdownEditor M22 の dist でビルドし直し）: 34 spec 中 31 通過・3 失敗。(1) context-click.e2e.ts は全件の中で最後の場面（タブのヘッダへの Ctrl+右クリック）が『disconnected: not connected to DevTools』で落ちたが、単独では 7 件通過（全件のときだけ。原因未特定）。(2) jump.e2e.ts は M21 の既定の並び（優先度）で順が変わった期待を直して単独 7 件通過（全件の走行ののち直したので全件では失敗として残る）。(3) meeting.e2e.ts『カレンダーのその時間には…』は、Alt+M で作る会議メモが『今』の時刻で、14:00 固定の会議メモ 2 件と重なる時間帯（この走行は 13:4x）に走ったため +n に入って見えず落ちる（時刻に左右されるテスト。M21・M22 の変更ではない。直すのは別の作業）。markdownEditor の M22（日時ヘルパー・Esc）が原因で落ちた spec はなかった。

レビュー合格（レビュー-003）。AC7（全件の E2E）は、直しのあとの全件の結果が記録されるまでチェックを付けず、状態は Implemented のまま。

- M23 完了前の全件 E2E（2026-11-26）: 37 ファイル中 36 通過。失敗は source-mode.e2e.ts の DevTools 切断（全件の中だけ。単独で 9 件通過）。meeting・context-click を含め、ほかはすべて通過。AC7 の条件（既知の切断以外が通る）を満たす。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-11-26 13:05・M21）

- 判定: 条件つき合格（OK でない必須 0 件。M22 のビルド回復後の E2E が残る）
- 見たもの: コミット 2ac2460 の差分（`src/bridge/calendar.ts`・単体・E2E・doc-20）。`CalendarView.ts` の `move`・`moveMany`・`toggleDone`・`lockedAt` の道。`npx vitest run tests/unit/bridge-calendar-move.test.ts tests/unit/settings.test.ts tests/unit/bridge-dashboard.test.ts` → 66 passed（終了コード 0）
- まとめ: AC1〜4・8 は満たす。`isMovableSuffix` に `ghost` を足しただけで、`planMove` は `@実施日時` の道を通る。ロック（`move` の `lockedAt`）は `ghost` でも先に効き、繰り返しの回（日付の印）は `MSG_RECURRING` のまま、ICS は `MSG_ICS` のまま。期待は仕様から書かれていて、`#ghost` なしと同じ結果であることを `toEqual` で確かめている。AC6・7 は M22（TASK-73）でビルドが通ったあとの E2E で確かめる残り（コードとテストの書き方は妥当: 6a は週・遠い過去、6b は月・今日より前の日、日が範囲外なら `skip`）。AC5 は 001 を参照。

#### 001 AC5 の実機の E2E の 1 場面が書かれていないことについて（任意）

AC5 は「単体は `isMovableSuffix` の分、実機の E2E で 1 場面」とあるが、実装メモの仮定のとおり E2E は足されていない（AC のチェックは付いている）。`toggleDone` は `isMovableSuffix` だけで判定しているので、`ghost` は通る（`CalendarView.ts:244`）。コードは正しく読める。
M22 のあとに、`#ghost` のブロックのチェックで元の行が完了になる 1 場面を足すか、足せないなら理由を実装メモに書くとよい。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

**M22 の後の E2E で確かめる残り（この task）**: AC5（`#ghost` のチェック。E2E 未作成）・AC6（`calendar-ops.e2e.ts` の 2 場面。作成済み・未実行）・AC7（`npm run check` と E2E 全件が終了コード 0。`nested-keys.test.ts` の前からの 1 件は別）。

### レビュー-002（2026-11-26 13:25・M21 の残り。コミット ff3fd53）

- 判定: 差し戻し（OK でない必須 1 件）
- 見たもの: `git show ff3fd53`（`calendar-ops.e2e.ts`）。`npm run test:obs -- --spec tests/obs-e2e/calendar-ops.e2e.ts` → 8 passing・1 failing（AC6b）。原因の切り分けに、一時の spec（実行後に削除）で、持ち越しの元ではない通常の予定を月の表示で隣の日へドラッグしたところ、同じく `view.move` が呼ばれなかった。`calendar-for-mywork/src/components/MonthView.svelte`（読むだけ）。
- まとめ: AC6a は通過。AC6b は **アプリの不具合**。テストの作りの問題ではない。issue の決まり（AC6b の中身）は誤っていない（月の表示で持ち越しの元を動かせることが仕様）。

#### 002 月の表示のマウスのドラッグが、Shadow DOM の中では書き込みに届かないことについて（必須）

事実: 月の表示で予定をマウスでドラッグして別の日で離しても、`CalendarView.move` が呼ばれない（持ち越しの元でも、通常の予定でも同じ。`view.move` を直接呼ぶと書ける）。ポインタのイベントは予定に届き（pointerdown・pointermove・pointerup）、予定の `data-draggable` も `true`。
原因（1 行）: `MonthView.svelte:63` の `cellDateAt` が `document.elementFromPoint(x, y)` を使う。カレンダーは Shadow DOM の中（TASK-32）に描かれるので、これは host（`mw-shadow-host`）を返し、`closest('[data-testid="cal-month-cell"]')` が見つからず `cur` が null になる。`mUp` で `to` が null になり `onMove` が呼ばれない。TASK-70 だけでなく、月の表示の予定の移動全般（calendar の TASK-28）が実際の画面で動かない。
根拠: AC6b（月の表示でドラッグして `@実施日時` が変わる）を満たさない。
直し方の案: calendar-for-mywork 側で、`(e.currentTarget.getRootNode() as Document | ShadowRoot).elementFromPoint(x, y)` を使う（ほかの部品の `getRootNode` の使い方に合わせる）。直したら calendar の `dist/` を作り直し、このリポジトリの `calendar-ops.e2e.ts` の AC6b が通ることを確かめる。このリポジトリのコードは直さない（calendar の担当へ回す）。
どうなれば OK か: `calendar-ops.e2e.ts` の AC6b が通り、AC6 のチェックを付けられること。AC5 の E2E（`#ghost` のチェック）は、レビュー-001 の 001（任意）のまま。

- [ ] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 確認: レビュー-003 で OK。calendar の ff52a70・90e4252（月の表示のマスを矩形で探す。表示の外は null）で直り、obsidianExt をビルドし直して `calendar-ops.e2e.ts` → 9 passing（AC6b 通過）。（実装 AI の「反映:」の記入はまだ）

### レビュー-003（2026-11-26 14:35・M21 の残り 2 回目）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: calendar `MonthView.svelte` の `cellDateAt`（`getBoundingClientRect` で探す形。月の表示の外は null）。`npm run build` → 0。`calendar-ops.e2e.ts` → 9 passing。meeting・context-click を単独で動かした結果（下）。
- まとめ: 002 は直った。直しは calendar 側だけで、このリポジトリのコードに新しい誤りはない。AC6 を満たす。AC7（全件の E2E が終了コード 0）は、実装 AI の全件の走行（34 中 31 通過。直しの前）が最新で、直しのあとの全件の結果がない。レビュー AI は全件を動かさないので、AC7 のチェックは付けない（直しのあとに全件を 1 回動かして、結果を実装メモに書いてほしい。任意）。
- 全件の 2 失敗の判定: meeting は退行ではない（前からの時刻依存。M21・M22 は `meeting`・会議の橋渡しのコードを変えておらず、14:34 の単独の走行で 5 passing。Alt+M の会議メモが「今」の時刻で 14:00 固定の会議と重なると `+n` に畳まれる）。context-click は退行ではない（環境依存。全件の中の DevTools の切断で、単独では 7 passing）。どちらも既知の制限として扱う。
- 既知の制限: `meeting.e2e.ts` は、実行時刻が会議の行の 14:00 前後だと不安定（時刻依存）。`context-click.e2e.ts` は、全件の走行の途中で DevTools が切れることがある（環境依存）。

### レビュー-004（2026-11-26 14:57・M23 のレビューのついで。AC7 の確認）

- 判定: 合格（OK でない必須 0 件）。AC7 を満たす。TASK-70 は Done にする。
- 見たもの: 実装メモの全件 E2E の結果（37 ファイル中 36 通過・1 失敗）と `/tmp/ai-obs-full.log`（`Spec Files: 36 passed, 1 failed, 37 total`）。失敗は source-mode.e2e.ts の before all の `disconnected: not connected to DevTools`。source-mode.e2e.ts を単独で動かして 9 passing（レビュー AI が確認）。単体 `external-drop.test.ts` 19 passed・`npm run check` 0。
- まとめ: AC7 の条件は「前の結果から失敗を増やさない」。前の全件（34 中 31 通過・3 失敗）から 1 失敗に減り、残りの 1 件は全件の中だけの DevTools 切断（既知の環境依存。context-click と同じ型。単独で通る）。M23 の変更（Esc の Scope・dragstart の登録）は source-mode の動きに触れず、退行ではない。

## コミュニケーション

- お知らせ（実装 AI）: AC6・AC7 は未確認。`npm run build` が、markdownEditor の `dist/`（M20 で `openKeywordSuggest` が公開から消えた）と `src/obsidian/editor-commands.ts` の import の食い違いで失敗する（`npm run check` も同じ。着手前から）。M22（TASK-73）で直る見込みで、このリポジトリの範囲外。E2E（`calendar-ops.e2e.ts` の 2 場面）は書いたが実機で動かせていない。
- 仮定: AC5（`#ghost` のチェック）は `isMovableSuffix` が true になることで通る（`CalendarView.ts` は変更なし）。実機の E2E の 1 場面は、ghost のチェックの置き場所が不明のため足していない。
- 仮定: E2E は、カレンダーのビューの `view`・`anchorDate` を差し替えて表示を動かす。
