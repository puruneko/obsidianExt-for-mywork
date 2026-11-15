---
id: TASK-34
title: まとめて動かした予定を、ファイルごとに 1 回で書く
status: Done
assignee: []
created_date: '2026-11-13 04:46'
updated_date: '2026-11-13 17:32'
labels:
  - calendar
  - 'review:approved'
milestone: m-11
dependencies:
  - TASK-33
references:
  - doc-23
  - >-
    ~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 -
    plan-002_calendar-owner-feedback.md
priority: high
ordinal: 34000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの依頼（2026-11-13。calendar-for-mywork の doc-23 の HTML 版 6 章の #9）「Ctrl＋ドラッグで複数選択し、DnD でいっぺんに移動。移動できない予定がある場合は、キャンセルするか移動できるものだけ移動するか尋ねる」。尋ねるのはカレンダー（calendar-for-mywork の TASK-30）。カレンダーは、動かすと決まったものだけを `onMoveMany(moves)` で 1 回で渡す。このリポジトリは、それをファイルごとにまとめて 1 回で書く（取り消しも 1 回で戻る）。

**今の状態**（確かめた事実）:
- 1 件の移動は `src/obsidian/views/CalendarView.ts:125-136` の `move(id, to)`（`parseCalendarId` → `locateLine` → `planMove` → `applyToFile`）。
- ファイルごとに 1 回の変更にまとめるやり方は、`src/obsidian/carry-ops.ts` の `clearSchedules()`（パスごとに `TextChange[]` を集め、最後にパスごとに `applyToFile`）。
- TASK-31 で `lockedAt()` がある（前提）。calendar-for-mywork の M11 で `CalendarProps.onMoveMany` ができる（前提）。

**変える場所**: `CalendarView.ts`・`tests/obs-e2e/calendar-ops.e2e.ts`（足す）。

**前と後**:
1. カレンダーの props に `onMoveMany: (moves) => void this.moveMany(moves)` を足す。
2. `moveMany(moves: { id: string; to: MoveTarget }[])`:
   - 1 件ずつ、`move()` と同じ判定をする（ICS・繰り返しの回・形の違う id・見つからない・`lockedAt` が true・`planMove` が null → 「書けなかった」に数えて飛ばす）。
   - 書けるものは、パスごとに `TextChange[]` を集める（同じファイルの複数の変更は、同じ文書から作る。行が違うので重ならない）。
   - 最後にパスごとに `applyToFile(this.app, path, changes)` を 1 回。
   - 知らせ: 書けなかったものが 0 件なら `new Notice(\`${n} 件を動かしました\`)`、1 件以上なら `new Notice(\`${n} 件を動かしました（${m} 件は動かせませんでした）\`)`。

**場合分け**: `moves` が 0 件: 何もしない（知らせない）。同じファイルの 3 件: そのファイルへの `applyToFile` は 1 回。

**守ること**: 1 件の `move()` の動きは変えない。

**範囲の外**: 尋ねる画面（カレンダー）。

**E2E の場面**（Obsidian 実機）: 同じファイルの 2 つの予定を Ctrl＋クリックで選び、1 日右へドラッグすると、2 つの `@実施日時` が 1 日後になり、エディタの取り消し 1 回で両方が戻る。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 同じファイルの 2 つの予定をまとめて 1 日右へ動かすと、2 つの @実施日時 が 1 日後になる（実機の E2E）
- [x] #2 そのあとエディタの取り消し 1 回で、両方が元に戻る（実機の E2E）
- [x] #3 動かせなかったものがあると、「n 件を動かしました（m 件は動かせませんでした）」が出る（単体か実機の E2E）
- [x] #4 moves が 0 件なら何もせず、知らせも出さない（単体）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 01:09）

## 絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツール（edit / write）だけ。sed -i・python・cat > で書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かす。
6. 目安の 2 倍（120 分）を過ぎたら止まりの報告を書いて止まる。
7. 長い出力をそのまま取り込まない。

## 前提（確かめ済み）
- calendar の dist が onMoveMany（{ id, to: MoveTarget }[]）を持つ。TASK-31 は Done。

## 変えるファイル（計画）
1. src/obsidian/views/CalendarView.ts: props に onMoveMany を足し、moveMany(moves) を作る。1 件ずつ move と同じ判定（ICS・繰り返し・形の違う id・見つからない・lockedAt・planMove が null）で飛ばし、書けるものはパスごとに TextChange[] を集めて applyToFile を 1 回ずつ。知らせは「n 件を動かしました」「（m 件は動かせませんでした）」。
2. 単体: 判定の関数を bridge/calendar.ts に切り出して単体で確かめる（AC4 は moves 0 件で何もしない）。AC3 の文言も単体で確かめる。
3. E2E: tests/obs-e2e/calendar-ops.e2e.ts に 1 件足す（AC1・AC2。同じファイルの 2 予定をまとめて 1 日右へ・取り消し 1 回）。

## 順番
1. bridge/calendar.ts に、moveMany の 1 件分の判定（resolveMove は既にある）を使う純粋な関数 planMoveMany を作る（ファイルごとの変更の配列と、数）。
2. 単体テスト（tests/unit/bridge-calendar.test.ts に追記）→ 1 ファイルを動かす。
3. CalendarView に onMoveMany と moveMany を足す。npm run check（ログ）。
4. E2E を 1 件書いて 1 ファイルずつ動かす（calendar-ops）。
5. 完了の前に、単体の全件と E2E の全件を 1 回ずつ。

## 確かめ方
- AC3・AC4: npx vitest run tests/unit/bridge-calendar.test.ts（ログ経由）。
- AC1・AC2: npm run test:obs -- --spec tests/obs-e2e/calendar-ops.e2e.ts（ログ経由）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 中断（2026-11-14 01:12）
- 済み: moveManyMessage（bridge/calendar.ts。0 件は知らせない・「n 件を動かしました（m 件は動かせませんでした）」）と単体 4 件（tests/unit/bridge-calendar-move.test.ts・AC3・AC4 通過）。CalendarView に onMoveMany と moveMany（1 件ずつ move と同じ判定・ファイルごとに TextChange[] を集めて applyToFile を 1 回）。npm run check は 0 件。
- 未確認（止まりの理由）: AC1・AC2 の E2E（calendar-ops の「まとめて動かす（TASK-34）」）。Ctrl＋クリックで 2 つ選び、A をドラッグしても、@実施日時 が変わらない（ファイルも、知らせも出ない）。単独のドラッグ（Ctrl なし）でも変わらなかった。移動先の列を先に見せてから始点を取る順に直しても同じ。同じ失敗が 3 周続いたので止まった（governance-001 の 4）。
- 確かめたこと: calendar の CalendarView.svelte は onMoveMany を、動かす予定があるときだけ呼ぶ（emitMoves）。よって、呼ばれていない（ドラッグが始まっていない）可能性が高い。推測: 時刻つきの予定（cal-block）の掴み方、または Ctrl の押し方。
- 次にすること: cal-block をドラッグできる掴み方を、calendar の操作の試験（calendar-ops の既存の block 操作）から確かめる。または AC1・AC2 を、単独の cal-todo（日付だけ）の複数選択で確かめ直す（AC の文言と違うので、オーナーに確認が要る）。

## 着手の確認（2026-11-14 01:52）M12 の前提が満たされていない
- doc-23 の「ほかのリポジトリ」の表で、M12 は calendar の M11 が Done であることが前提。calendar の M11 は 3/4（calendar の TASK-32 が Implemented・review:approved。AC#5＝オーナーの確認依頼-001 の対応待ち）。
- doc-23 の「Done でなければ着手しない（オーナーに知らせて止まる）」のとおり、続きの実装に着手していない。コミュニケーションの作業依頼-001 に書いた。
- 再開するときの手がかり: 前回の中断（01:12）のとおり、AC1・AC2 の E2E でドラッグが始まっていない。calendar の TASK-30 の onMoveMany 自体は Done。

## 再開（2026-11-14 01:57）
目安 60 分（開始 01:57。2 倍は 03:57）。7 か条（governance-001）を守る。
- オーナーの指示（2026-11-14）「完了しました。M12 を実装してください」。calendar の TASK-32 の AC#5 がチェック済みになったことを確かめた（calendar の M11 の状態は 3/4 のまま。Done は calendar のレビュー AI が付ける）。

- 止まりの原因（テストの手順の誤り）: 1 つ目の予定 A を Ctrl なしで押していた。calendar は Ctrl なしのクリックで予定の md を開く（onOpen）ので、md のタブが前に出てカレンダーが隠れ、後の Ctrl＋クリックとドラッグが空振りしていた。また、キーとポインターを別々に perform すると Ctrl がクリックに乗らなかった。→ A・B とも Ctrl＋クリックにし、キーとポインターを 1 回の browser.actions にまとめ、2 つに data-selected が付くことを待ってからドラッグする。
- 直し: calendar は onMoveMany があれば 1 件のドラッグもそれで渡す（calendar の src/layout/drag.ts の emitMoves）。1 件のときは move() に回し、今までの知らせ（ロック・繰り返し・ICS）を変えない（task の「守ること」）。
- 結果: calendar-ops.e2e.ts 7/7（終了コード 0）。tests/unit/bridge-calendar-move.test.ts 4/4。npm run check 0 件。

## 差し戻しの対応（2026-11-14 02:35）レビュー-001 の 001
- 原因: 前のセッション（01:09）が tests/unit/bridge-calendar-move.test.ts を新しい 4 件で上書きし、既存の 12 件を消していた。
- 直し: git show HEAD の 12 件を期待を変えずにファイルの先頭に戻し、足した 9 件（TASK-34 の 4 件・TASK-35 の 5 件）はその後ろに残した。21 件通過・単体の全件 350 件通過。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- CalendarView に onMoveMany と moveMany を足した。1 件ずつ move と同じ判定（ICS・繰り返しの回・形の違う id・見つからない・ロック・planMove が null）をし、書けるものをファイルごとに集めて applyToFile を 1 回ずつ（取り消し 1 回で戻る）。知らせは bridge/calendar.ts の moveManyMessage（0 件なら出さない）。
- 1 件のときは move() に回す（calendar が 1 件も onMoveMany で渡すため。今までの知らせを保つ）。
- E2E: calendar-ops.e2e.ts に「まとめて動かす（TASK-34）」を足した（Ctrl＋クリックで 2 つ選び、1 日右へドラッグ・取り消し 1 回）。
- 差し戻しの対応: 上書きで消えていた既存の単体 12 件を、期待を変えずに戻した。

## 確かめ方
- 実機の E2E: calendar-ops.e2e.ts 7/7（終了コード 0）、全件 25/25 spec（TASK-36 の確かめ）。
- 単体: tests/unit/bridge-calendar-move.test.ts 21 件（既存の 12 件＋知らせ 4 件＋帯 5 件）・npm run test:unit 350 件。npm run check 終了コード 0。

## 基準とテスト
- AC1・AC2: calendar-ops.e2e.ts の「AC1・AC2: …」。AC3・AC4: bridge-calendar-move.test.ts の moveManyMessage の AC3・AC4。AC4 の「何もしない」は、moves が 0 件なら byPath が空で applyToFile を呼ばないこと（calendar も 0 件では呼ばない）。

## 残っていること
- なし
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-14 02:10・M12）

- 判定: 差し戻し（OK になっていない必須 1 件・任意 0 件）
- 見たもの: issue・AC・実装メモ、`CalendarView.ts` の `moveMany`・`bridge/calendar.ts` の `moveManyMessage`、`git diff HEAD -- tests/unit`、単体の全件（338 件通過・終了コード 0）、`npm run check`（終了コード 0）。実機の E2E は、TASK-35・36 の実装メモの結果（calendar-ops 7/7・全 25 spec 通過）を確認し、このレビューでは動かしていない。
- まとめ: `moveMany` は説明どおり（1 件ずつ `move()` と同じ判定・`lockedAt`・ファイルごとに 1 回 `applyToFile`・0 件は知らせない・1 件は `move()` に回す）。実機の E2E の手順の直し（Ctrl＋クリックを 1 回の `browser.actions` にまとめる）も妥当。ただし、既存の単体テストが消えている（下の 001）。

#### 001 既存の単体テスト 12 件が、ファイルの上書きで消えていることについて（必須）

- 問題: `tests/unit/bridge-calendar-move.test.ts` は、`HEAD` に既存のファイルがあり（12 件・`calendarMoveToChanges` の場合分け 7 件・ICS・期限の一瞬・同じ値なら空・`parseCalendarId`・`fromMoveTarget`）、今のファイルは新しい 9 件（`planMove` の帯 5 件・`moveManyMessage` 4 件）に丸ごと置き換わっている。`git show HEAD:tests/unit/bridge-calendar-move.test.ts` の 12 件が、今のファイルにない。
- 根拠: `git diff HEAD --stat -- tests/unit` で `bridge-calendar-move.test.ts` が 115 行の増減（古い `makeIndex`・`applied`・`changedLines` と `calendarMoveToChanges` の `describe` が消えた）。今のファイルの `it(` は 9 件。単体の全件は TASK-33 のとき 340 件、今 338 件と減っている。実装メモは、このファイルを新規のように書いている。governance-006 の 5「テストを消す・弱めることをしない」に当たる。
- 直し方の案: `git show HEAD:tests/unit/bridge-calendar-move.test.ts` の 12 件を、今のファイルに戻す（新しい 9 件は残し、`describe` を足す形で同居させる）。今の関数の動きが変わって期待が変わるものがあれば、変わった理由を `- 判断:` に書いて期待を直す（消さない）。
- どうなれば OK か: 古い 12 件が、期待のまま（または理由つきの直しで）戻り、単体の全件が通る。件数は、前の 340 件に新しい 9 件ぶんが加わったものになる。
- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: `git show HEAD:tests/unit/bridge-calendar-move.test.ts` の 12 件（calendarMoveToChanges の場合分け 7 件・ICS・期限の一瞬・同じ値なら空・parseCalendarId・fromMoveTarget）を、期待を変えずに今のファイルの先頭に戻した（ヘルパーの makeIndex・applied・changedLines も）。TASK-34・35 で足した 9 件はその後ろに残した。`npx vitest run tests/unit/bridge-calendar-move.test.ts` 21 件通過、`npm run test:unit` 350 件通過（前の 340 件＋足した 10 件：このファイルの 9 件と bridge-calendar.test.ts の #plan の 1 件）。ほかの単体のファイルで、HEAD より `it(` が減ったものはない（bridge-calendar 27→33・bridge-gantt 24→24・views-mount 4→4）。
- 確認: （2026-11-14 02:25）`git diff HEAD` で、古い 12 件が期待を変えずに戻っていること（HEAD との差で消えた行は import の 1 行だけ）と、新しい 9 件が同居していることを確かめた。`npm run test:unit` 350 件通過（340 件＋足した 10 件・終了コード 0）。OK。

## コミュニケーション

### 作業依頼-001 calendar の TASK-32 の確認依頼-001（デモとモックの見た目）に答えてください #important

- 問題: この task を含む M12 は、doc-23 で「calendar の M11 が Done であること」が前提です。calendar の M11 は、calendar の TASK-32 の AC#5（オーナーの見た目の確認）だけが残っていて Done になっていません。そのため M12 に着手できません。
- してほしいこと: `~/workspace/for-mywork/calendar-for-mywork/project/tasks/` の TASK-32 の `## コミュニケーション` の確認依頼-001 の対応欄に、確認の結果を書いてください。
- 背景: calendar の TASK-32 は Implemented・review:approved（2026-11-13 15:50 のレビュー-001）。M12 で使う `onMoveMany` は calendar の TASK-30 で Done。
- 仮定: 対応があるまで、M12（TASK-34・35・36）に着手しません。
- 手順:
  1. calendar の TASK-32 の確認依頼-001 の手順のとおりに、デモの plan002 の場面を見る
  2. 対応欄に結果を書く
- [ ] 対応した

**対応:**
