---
id: TASK-30
title: カレンダーにロックと場所を渡し、右クリックでロックを付け外す
status: Implemented
assignee: []
created_date: '2026-11-13 04:46'
updated_date: '2026-11-16 19:23'
labels:
  - calendar
  - 'review:approved'
milestone: m-9
dependencies:
  - TASK-29
references:
  - doc-23
  - >-
    ~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 -
    plan-002_calendar-owner-feedback.md
priority: high
ordinal: 30000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの決定（2026-11-13。calendar-for-mywork の doc-23 の HTML 版 5 章の N3・1 章の質問 4・質問 B・質問 6）:
- 「ロックされている予定という概念を新設する。プロパティ event_lock がある場合はタスク名および日付系プロパティが動かせなくなる。ICS は標準でロック、自分作成の予定もロックできるようにする（コンテキストメニューでロック ON/OFF、ICS はグレーアウト）」。md の書き方は `@EVENT_LOCK:`（値なし）。
- 小タスク枠を押したら今のままマイビューを開き、右クリックに「md の行を開く」を足す。
この task は、カレンダーにロック・動かせない理由・場所の文字を渡し、右クリックでロックを付け外せるようにする（書き換えを止めるのは TASK-31）。見た目は doc-23 の HTML 版 3 章のモック（「状態を出す」の「右クリック（ロックの付け外し）」「右クリック（ICS は灰色）」）。

**今の状態**（確かめた事実）:
- 予定は `src/bridge/calendar.ts:81-` の `toCalendarItems()` が作る。取り込んだ予定は `readOnly: true`・`source: 'ics'`（`icsToItem()`）。繰り返しの回は id が `<行の id>#<日付>`（`:388-392` あたり）で、動かせない印は付けていない（落とすと `MSG_RECURRING` で断る）。
- 右クリックの項目は `src/obsidian/views/CalendarView.ts:152-191` の `menuItems()`。予定には、会議なら「会議メモを作る」、持ち越しなら「日を選ぶ…」「予定から外す」。
- calendar-for-mywork の M11 で、`CalendarItem` に `lock?: 'user' | 'ics'`・`immovable?: 'repeat'`・`where?: string`、`MenuItem` に `icon?`・`note?` ができる（前提）。markdownParser の M8 で `isEventLocked(node)`・`setEventLock(doc, owner, locked)` ができる（前提）。

**変える場所**: `src/bridge/calendar.ts`・`src/obsidian/views/CalendarView.ts`・`tests/unit/bridge-calendar.test.ts`・`tests/obs-e2e/calendar-menu.e2e.ts`。

**前と後**:

1. `toCalendarItems()` で、予定に足す:
   - md の行の予定（`make()` で作るもの。期限 `#due`・影 `#ghost`・繰り返しの回 `#日付` も）: その行が `isEventLocked(item)` なら `lock: 'user'`。`where: \`${ref.path} ・ ${item.line + 1} 行目\``（行は 0 始まりなので 1 を足す）。
   - 会議メモ（見出し 1）の予定: 見出しが `isEventLocked(h)` なら `lock: 'user'`。`where: \`${path} ・ ${h.line + 1} 行目\``。
   - 繰り返しの回（id が `#日付` のもの）: `immovable: 'repeat'`。
   - 取り込んだ予定: `lock: 'ics'`（`readOnly`・`source` は今のまま）。`where` は付けない。
2. 右クリックの予定の項目（`menuItems()` の `case 'item'`）を、この順にする:
   1. 取り込んだ予定でなければ: `md の行を開く`（`openAtLine` で、その予定の行へ）。
   2. 会議なら: `会議メモを作る`（今のまま）。
   3. 持ち越しなら: `日を選ぶ…`・`予定から外す`（今のまま）。
   4. ロックの項目（`separatorBefore: true`、`icon: 'lock'`）:
      - 取り込んだ予定: `{ label: 'ロックを外す', icon: 'lock', disabled: true, note: '取り込んだ予定は外せません', separatorBefore: true, run: () => {} }`。
      - md の予定でロック中: `ロックを外す` → `toggleLock(id, false)`。
      - md の予定でロックなし: `ロックする` → `toggleLock(id, true)`。
3. `toggleLock(id, locked)`（`CalendarView.ts`）: `parseCalendarId(id)` で `path`・`line` を出し、`locateLine()` で今の文字の文書を取り、その行が項目なら `setEventLock(doc, { item: 項目.id }, locked)`、会議メモの見出し 1 なら `setEventLock(doc, { heading: 見出し.index }, locked)` を `applyToFile()`。見つからなければ `MSG_NOT_FOUND` の Notice。繰り返しの回・期限・影の id でも、元の行に付け外しする。

**場合分け**:
- `#due`（期限）の予定のロックは、元の行のロック（同じ行の `@EVENT_LOCK:`）。
- 小タスク枠: 「md の行を開く」でその行へ（押したときは今のままマイビュー）。

**守ること**: md の文字は markdownParser の関数（`setEventLock`）で作る（このリポジトリで `@EVENT_LOCK` の文字を組み立てない）。

**範囲の外**: ロックの予定の書き換えを止める（TASK-31）。ガントの行のロック（TASK-33）。

**テストの例**（単体。`tests/unit/bridge-calendar.test.ts`）:
- 行の下に `  - @EVENT_LOCK:` がある作業の予定 → `lock: 'user'`。その期限（`#due`）の予定も `lock: 'user'`。
- 毎週の繰り返しの回 → `immovable: 'repeat'`。
- `案件/新製品.md` の 30 行目（0 始まりで 29）の予定 → `where: '案件/新製品.md ・ 30 行目'`。
- ICS の予定 → `lock: 'ics'`・`readOnly: true`。

**E2E の場面**（Obsidian 実機。`tests/obs-e2e/calendar-menu.e2e.ts` に足す）:
- 予定を右クリックして「ロックする」を押すと、その md の行の下に `@EVENT_LOCK:` の行が足され、カレンダーの予定に鍵の印が出る。もう一度右クリックの「ロックを外す」で行が消える。
- 予定の右クリックの最初の項目が「md の行を開く」で、押すとその行が開く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 @EVENT_LOCK: のある予定とその期限の予定が lock: user、繰り返しの回が immovable: repeat、ICS が lock: ics になる（単体）
- [x] #2 予定の where が「パス ・ 行の番号 行目」（行は 1 始まり）になる（単体）
- [x] #3 右クリックの「ロックする」で md の行の下に @EVENT_LOCK: が足され、「ロックを外す」で消える（実機の E2E）
- [ ] #4 ICS の予定の右クリックで「ロックを外す」が押せず、「取り込んだ予定は外せません」が出る（実機の E2E。ICS の予定がある場面）
- [x] #5 予定の右クリックの最初の項目が「md の行を開く」で、押すとその行が開く（実機の E2E）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 22:37）

## 絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツール（edit / write）だけ。sed -i・python・cat > で書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かす。
6. 目安の 2 倍（120 分＝24:37）を過ぎたら止まりの報告を書いて止まる。
7. 長い出力をそのまま取り込まない。

## 前提の扱い
- ユーザーの指示（2026-11-13）: M10 の前提条件はすべて完了している、として着手する。calendar M11 の TASK-32・TASK-33 は、ユーザーが Done にし忘れただけと申告。TASK-29 等の To Do もユーザーの依頼どおり M9 の前提は外す。
- 判断: 依存 API（calendar の lock・immovable・where・MenuItem.icon/note、markdownParser の setEventLock・isEventLocked）が node_modules の dist に載っているかを、着手前に確かめる。

## 変えるファイル（計画）
1. src/bridge/calendar.ts の toCalendarItems(): md 予定に lock:'user'・where、繰り返しの回に immovable:'repeat'、取り込み予定に lock:'ics'。
2. src/obsidian/views/CalendarView.ts の menuItems() の予定の項目の並び（md の行を開く・会議メモ・持ち越し・ロック項目）と toggleLock()。
3. tests/unit/bridge-calendar.test.ts に単体テストを足す（AC1・AC2）。
4. tests/obs-e2e/calendar-menu.e2e.ts に実機の E2E を足す（AC3・AC4・AC5）。

## 順番
1. 依存の dist を確かめる（読むだけ）。
2. bridge/calendar.ts を変え、単体テスト 1 ファイルを動かす。
3. CalendarView.ts の menuItems・toggleLock を変える（型チェック npm run check をログに出す）。
4. E2E を足し、tests/obs-e2e/calendar-menu.e2e.ts を 1 件ずつ動かす。
5. 完了の前に、単体の全件と E2E の全件を 1 回ずつ。

## 確かめ方
- AC1・AC2: npx vitest run tests/unit/bridge-calendar.test.ts（ログ経由）。
- AC3・AC4・AC5: npm run test:obs -- --spec tests/obs-e2e/calendar-menu.e2e.ts（ログ経由）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 前提の calendar M11 は、オーナーの指示（2026-11-13・チャット）で Done として進めた。calendar の TASK-32（Implemented）と TASK-33（To Do）は、calendar 側の状態。
- 判断: where（場所）は、ロックでない md の予定にも付ける（吹き出しに出す場所の文字。ロックと独立）。
- 判断: 「md の行を開く」は ICS 以外のすべての予定に付ける（会議メモの見出し・期限・影・繰り返しの回は元の行へ）。
- 判断: ロックの付け外しは toggleLock で setEventLock を使う（md の文字を組み立てない）。見出し 1 は { heading } に付ける。
- 判断: ICS の「ロックを外す」は disabled ＋ note「取り込んだ予定は外せません」。
- 確かめ: 単体 tests/unit/bridge-calendar.test.ts（32 件通過。新規 5 件が AC1・AC2）。全件の単体 334 件通過。
- 確かめ: E2E tests/obs-e2e/calendar-menu.e2e.ts の「予定のロック（TASK-30）」の 2 件（AC3・AC5）通過。同じ spec の既存 6 件のうち、持ち越しの 3 件は新しい項目の並びに合わせて期待値を直した（テストを弱めていない）。
- 残り: AC4（ICS の予定の「ロックを外す」が押せない）は、ICS を画面に出す TASK-22 が To Do のため、まだ確かめられない（コミュニケーションに書いた）。
- 残り: 範囲外の E2E の失敗（TASK-37〜45）・型チェックの既存の 8 件（gantt・time。このタスクでは未変更）。
- レビュー: レビュー-001（2026-11-13）で合格（review:approved）。AC4 が TASK-22 の後の確認待ちのため、状態は Implemented のまま。TASK-22 の完了の後に AC4 の E2E を足して `--check-ac 4` し、Done にする。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/bridge/calendar.ts: toCalendarItems で、md の予定に lock（@EVENT_LOCK の行があれば 'user'）と where（「パス ・ 行の番号 行目」）を付け、繰り返しの回に immovable: 'repeat'、会議メモの見出しにも同じ、ICS の予定に lock: 'ics'。
- src/obsidian/views/CalendarView.ts: 予定の右クリックを「md の行を開く」（ICS 以外・先頭）→ 会議メモを作る → 持ち越しの 2 項目 → ロック項目（「ロックする」「ロックを外す」。ICS は disabled）の順にした。toggleLock で setEventLock を使い、見出し 1 は見出しに付ける。
- テスト: tests/unit/bridge-calendar.test.ts に 5 件（AC1・AC2）。tests/obs-e2e/calendar-menu.e2e.ts に 2 件（AC3・AC5）。既存の持ち越しの 2 件の期待値は、新しい項目の並びに合わせた。

## 確かめ方（コマンドと結果）
- npx vitest run tests/unit/bridge-calendar.test.ts: 32 件通過（既存 27 ＋ 新規 5）。
- npm run test:unit（全件）: 27 ファイル・334 件通過。
- npm run check: 8 件の型エラー。すべて gantt・time の既存の箇所で、このタスクでは変えていない（ログ: /tmp/ai-t30-check.log）。
- npm run test:obs -- --spec tests/obs-e2e/calendar-menu.e2e.ts: 8 件通過・2 件失敗。失敗は「写す」系 2 件（TASK-44・45。このタスクの前からの見出し・貼り付けの不一致の見込み）。
- npm run test:obs（E2E 全件）: 18 spec 通過、5 spec 失敗。失敗の内訳は TASK-37〜45（範囲外）。

## 基準とテストの対応
- AC1: 単体（lock: user・immovable: repeat・lock: ics）。
- AC2: 単体（where の文字・行は 1 始まり）。
- AC3: E2E「ロックする」→ @EVENT_LOCK 行が足される →「ロックを外す」→ 消える。
- AC4: 未チェック。ICS の予定をカレンダーに出す TASK-22 が To Do のため、画面で押せることを確かめられない（質問-002）。
- AC5: E2E「md の行を開く」が先頭で、押すとその行（カーソルの行 0）が開く。

## 仕様から外れた判断
- where は、ロックでない md の予定にも付けた（場所は予定の行を指す文字で、ロックと独立）。
- 前提の calendar M11 は、オーナーの指示（チャット・2026-11-13）で Done として着手した（質問-001 の対応欄に記録）。

## 残っていること
- AC4（質問-002）。
- 範囲外の E2E の失敗（TASK-37〜45）と、型チェックの既存の 8 件（お知らせ-001）。
- 今の変更の前から失敗していたかは、変更を外す確認をしていないため未確認。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-13 23:30・M10）

- 判定: 合格（OK になっていない必須 0 件。任意 1 件）
- 見たもの: issue の説明・AC・実装メモ、`git diff`（`src/bridge/calendar.ts`・`src/obsidian/views/CalendarView.ts`・単体・E2E）、単体 `tests/unit/bridge-calendar.test.ts`（32 件通過・終了コード 0）、E2E `tests/obs-e2e/calendar-menu.e2e.ts`（8 件通過・2 件失敗。AC3・AC5 は通過。失敗は「写す」系 2 件で範囲外＝M9 の対象）。
- まとめ: lock／immovable／where の付け方・右クリックの並び・`toggleLock` は説明どおり。`@EVENT_LOCK` の文字は `setEventLock` だけで作っている。既存の持ち越しの期待値の変更は、項目の追加に合わせたもので、弱めていない。AC1・2・3・5 を満たす。AC4 は ICS を画面に出す TASK-22 が未実装で確かめられず、実装 AI が質問-002 で扱いを書いている（妥当）。

#### 001 AC4（ICS の予定の「ロックを外す」が押せない）の確認は、TASK-22 の後に行うことについて（任意）

- 問題: AC4 が未チェック。`menuItems()` の ICS の項目（`disabled: true`・`note`）は読んで issue どおりだが、実機では確かめられていない。
- 根拠: `CalendarView.ts` の render が ICS の予定を空で渡している（実装メモ・質問-002）。
- 直し方の案: TASK-22 の完了の後に AC4 の E2E を足し、`--check-ac 4` する。TASK-22 のレビューで、この確かめが足されているかを見る。
- どうなれば OK か: AC4 の E2E が通り、チェックされている。
- [x] 反映した（実装 AI）
- [ ] OK（レビュー AI）
- 反映: 直し方の案のとおり、AC4 は TASK-22 の後に確かめる（質問-002 で、オーナーの選択（A を仮定）を待つ）。AC4 は未チェックのまま（画面に ICS の予定が出ないため、今は確かめられない）。
- 確認: レビュー-002 でも未確認。TASK-22 がまだ To Do（ICS の予定が画面に出ない）のため、OK は付けない（任意。合否に数えない）。

### レビュー-002（2026-11-17 04:45・M10）

- 判定: 合格（OK になっていない必須 0 件。任意 1 件は TASK-22 待ち）。状態は AC4 のため Implemented のまま。
- 見たもの: 2026-11-17 の再レビュー。`git diff`（コミット 96a097d の `src/bridge/calendar.ts`・`lock.ts`・`lock-ops.ts`・`CalendarView.ts`・`carry-ops.ts`・単体・E2E）。単体 `bridge-calendar.test.ts` は失敗なし（全件では別の 18 件が失敗。下）。実機 `calendar-menu.e2e.ts` → 13 passing（終了コード 0。「予定のロック（TASK-30）」の AC3・AC5 を含む）。日付を書く道（カレンダーの移動・まとめて移動・日を選ぶ・予定から外す・今日やるから選ぶ・ガント）で `lockedAt()` を見ていることを grep で確かめた（M10 の「レビューで見ること」）。
- まとめ: AC1・2・3・5 を満たす（再確認）。AC4 は TASK-22（ICS の表示）の後。`@EVENT_LOCK` の文字は `setEventLock` だけで作る。なお、いまの `npm run test:unit` は 18 件失敗・`npm run check` は 20 件のエラーで、`projectFolder`・`meetingFolder` や「タスク」見出しなど markdownParser の M9（2026-11-16）の変更によるもの。この task の変更の場所ではない（TASK-36 の質問-001）。

## コミュニケーション

### 質問-001 calendar-for-mywork の M11 が Done でないので、M10 に着手するか（#important）

- 問題: plan-002（doc-23）の M10 の前提は「markdownParser の M8・calendar の M11 が Done」で、plan の確かめ方は「Done でなければ着手しない（オーナーに知らせて止まる）」。markdownParser の M8 は Done。calendar の M11 は 3/4 done で、TASK-32 が `Implemented`（レビュー待ち）、TASK-33 が `To Do`（`tests/unit/allday.test.ts`・`tests/e2e/allday.spec.ts` の失敗）。
- してほしいこと: 次のどちらかを選んでください。
- 背景: オーナーの依頼（2026-11-13）は「M10 から M12 を、M10 以前が done でなくても M10 から始める」。この依頼は、このリポジトリの M9 の前提を外すもので、calendar の M11 の前提は外していない。M11・M12 も、同じく calendar の M11（M11 は ganttchart・kanban・dashboard・markdownEditor の Done も前提）に依存する。TASK-30 に入る前に、`src/types.ts` の `lock`・`immovable`・`where`・`MenuItem.icon`・`note` と、markdownParser の `setEventLock`・`isEventLocked` がディスク上にあることは確かめた（推測ではなく、読んだ事実）。
- 作業の状態: まだ何も変えていない。TASK-30 は `To Do` のまま。M10・M11・M12 の実装は始めていない。

- [ ] A. calendar の M11 が Done になるまで待つ（推奨。plan の着手条件どおり。Done の知らせを受けたら、AI が M10 から始める）
- [ ] B. 今のディスク上の API を前提に、M10 を先に実装する（calendar の M11 の残りが型を変えないことを、AI が確かめてから着手する。違えば作り直す）

**対応:** （チャットでの回答を AI が記録。2026-11-13）calendar の M11 は Done にし忘れただけ。M10 の前提はすべて完了しているものとして、着手する。

### 質問-002 AC4（ICS の予定の「ロックを外す」）を、TASK-22 の後に確かめるか（#important）

- 問題: AC4 は「ICS の予定がある場面」の実機の E2E。今のカレンダーは、取り込んだ予定を `toCalendarItems(..., [], ...)` で空にしている（`src/obsidian/views/CalendarView.ts` の render・TASK-22 で足す）。そのため、ICS の予定を画面に出す手段がまだない。
- してほしいこと: 次のどちらかを選んでください。
- 背景: 実装では、ICS の予定の右クリックの項目（「ロックを外す」が disabled・note「取り込んだ予定は外せません」）は作った（`CalendarView.ts` の menuItems）。ただし、画面に ICS の予定が出ないため、E2E で押せないことを確かめていない。AC4 は未チェック。
- 仮定: TASK-30 は AC4 を未チェックのまま `Implemented` にする。TASK-22 の後に、AC4 の E2E を足して確かめる（TASK-22 の完了の後、AI が確かめる）。

- [x] A. AC4 は TASK-22 の後に確かめる（推奨。仮定のとおり）
- [ ] B. AC4 を、TASK-30 の中で、テストの予定を ICS から直接作って確かめる（TASK-22 を待たない）

**対応:**

### お知らせ-001 範囲外の E2E の失敗（TASK-37〜45）と、型チェックの既存の 8 件

- 全件の E2E（2026-11-13）で、18 件の spec が通り、5 件が失敗。calendar-menu の写す系 2 件（TASK-44・45）、プロパティパネル系 3 件（TASK-37・38・39）、gantt のドラッグ系 4 件（TASK-40〜43）。この TASK-30 の変更は calendar の部分だけで、これらの場所は触っていない。今の変更の前から失敗していたかは、未確認（変更を外す確認はしていない）。
- `npm run check` の型エラー 8 件（`src/bridge/gantt.ts`・`src/bridge/time.ts`・`GanttView.ts`・テスト）。この TASK-30 では、これらの場所を変えていない。
- 対応の予定: 範囲外なので、このタスクでは直さない。

**対応:**
