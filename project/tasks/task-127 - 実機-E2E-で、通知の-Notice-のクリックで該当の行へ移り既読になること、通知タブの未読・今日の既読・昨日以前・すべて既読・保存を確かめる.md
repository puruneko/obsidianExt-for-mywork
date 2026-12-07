---
id: TASK-127
title: 実機 E2E で、通知の Notice のクリックで該当の行へ移り既読になること、通知タブの未読・今日の既読・昨日以前・すべて既読・保存を確かめる
status: Done
assignee: []
created_date: '2026-12-01 06:13'
updated_date: '2026-12-07 09:13'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
  - obsidian
  - e2e
  - notify
  - 'review:approved'
milestone: m-41
dependencies:
  - TASK-126
references:
  - doc-32
priority: high
ordinal: 127000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-01 の「## obsidianExt」）の ①通知クリックで該当 md の該当行へジャンプ ②通知の未読一覧のボード（今日の分は既読でも表示）。M75（`inboxOf`・既読の保存・Notice のクリック）と TASK-125（通知タブの配線）と dashboard M69（通知タブの画面）が揃った。この task は、**Obsidian の実機で**一連の流れを確かめる実機 E2E（Notice の本物のクリック・通知タブの行の押下・既読の保存・1 分ごとの描き直し）。OS 通知のクリックは WebDriver で押せないので範囲の外（確認手順の項目 142）。

**着手の前に確かめること**:
- 依存: TASK-126 が Done。dashboard M69 の dist に通知タブがある: `grep -c "db-inbox-item" ../dashboard-for-mywork/dist/index.js` が 1 以上・`grep -c "db-inbox-markall" ../dashboard-for-mywork/dist/index.js` が 1 以上・`grep -c "db-tab-count" ../dashboard-for-mywork/dist/index.js` が 1 以上。`ls -l --time-style=+'%m-%d %H:%M' ../dashboard-for-mywork/dist/index.js` が dashboard の TASK-40 のコミットの時刻より後。
- `grep -n "open-inbox" src/bridge/commands.ts` が 1 行（TASK-125）・`grep -n "notifyRead" src/main.ts` が 1 行以上（TASK-118）・`grep -n "mw-notice" src/obsidian/notifier.ts` が 1 行以上（TASK-120）。
- 実機 E2E は **1 ファイルずつ・同時に動かさない**。動かす前に `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。
- 前例: `tests/obs-e2e/reminders.e2e.ts` 1〜60 行（`watchNotices`・次の分に `@実施日時` を書いて 90 秒まで待つ形・`this.timeout(180_000)`）・`dashboard.e2e.ts` 1〜35 行（Shadow DOM の探し方）・`gantt-section.e2e.ts` 15 行（`addDays`）・`include-head.e2e.ts` 41 行（`pressAt`＝本物のマウス）。dashboard の目印: `db-inbox`・`db-inbox-summary`・`db-inbox-part`（`data-part` が `today`／`older`）・`db-inbox-item`（`data-id`・`data-status`・`data-kind`）・`db-inbox-main`（行の本体）・`db-inbox-read`（右の「既読」）・`db-inbox-markall`・`db-tab-count`（`grep -o 'db-inbox[a-z-]*' ../dashboard-for-mywork/dist/index.js | sort -u` で実在を確かめる）。

**すること**: 新しい `tests/obs-e2e/inbox.e2e.ts`（`this.timeout(240_000)`。1 つの `describe`）。
1. `before`: `installShadowQuery`。`const today = plugin.host.getClock().today`・`yesterday`・`d14`（14 日前）・`d15`（15 日前）を `addDays` で作る。**今が 0:00〜0:01 のときは動かさない**（今日 `T00:00` が「過ぎた」にならない時刻依存。`throw new Error('0:02 以降に動かす')`）。`plugin.notifyRead = {}`（private は型だけ）→ `await plugin.saveAll()` で既読を空にする。`writeVaultFile('通知/一覧試験.md', …)`: 6 つのタスク（`- [ ] <題>` の次に `  - @通知: <日時>`）:
   - `通知の今日 A`（`<today>T00:00`）・`通知の今日 B`（`<today>T00:00`）・`通知のこれから`（`<today>T23:59`。**今が 23:59 以降なら動かさない**）
   - `通知の昨日 A`（`<yesterday>T09:00`）・`通知の昨日 B`（`<yesterday>T10:00`）・`通知の 14 日前`（`<d14>T09:00`）・`通知の 15 日前`（`<d15>T09:00`）
   索引に入るまで待つ（`index.index.paths()` に含まれる）。`after`: ファイルを消す・`notifyRead` を `{}`・`db.tab` を `board`。
2. 場面（1 つの `it` に 1 つの事実）:
   - ① コマンド `mywork:open-inbox`（`app.commands.executeCommandById`）で、ダッシュボードの `db-body` の `data-tab` が `inbox`（`db.tab` の memory が `inbox`）。
   - ② タブの文字の未読の数 `db-tab-count` が `5`（今日の未読 2 ＋ 昨日以前 3）。`db-inbox-summary` が `未読 5 件`。
   - ③ 今日の部（`data-part="today"`）の `db-inbox-item` が 3 つで、`data-status` が 題ごとに `通知の今日 A`・`B` が `unread`・`通知のこれから` が `upcoming`。時刻の昇順（00:00・00:00・23:59 の順）。
   - ④ 昨日以前の部（`data-part="older"`）に 3 つ（`通知の昨日 A`・`B`・`通知の 14 日前`。**`通知の 15 日前` は無い**）。日付の新しい順（昨日 → 14 日前）。全部 `unread`。
   - ⑤ 昨日以前の `通知の昨日 A` の右の `db-inbox-read` を本物のマウスで押す → その行が消える（昨日以前は未読だけ）・`plugin.getRead()` にその id（`通知/一覧試験.md|通知の昨日 A|<yesterday>T09:00`）が `<yesterday>T09:00` で入る・`db-tab-count` が `4`。
   - ⑥ 今日の `通知の今日 B` の `db-inbox-read` を押す → 行は**残り** `data-status="read"`（今日の分は既読でも出る）・`db-tab-count` が `3`・`db-inbox-summary` が `未読 3 件`。
   - ⑦ 今日の `通知の今日 A` の行の本体 `db-inbox-main` を押す → アクティブな md の葉が `通知/一覧試験.md`・カーソルの行が `通知の今日 A` のタスクの行（0 始まりで 0 行目）・その行の `data-status` が `read`。
   - ⑧ 「すべて既読にする」`db-inbox-markall` を押す → `db-inbox-summary` が `未読はありません`・`db-tab-count` が 0 個・昨日以前の部が出ない（未読が 0）・今日の 3 つは残る（`通知のこれから` は `upcoming` のまま）。`db-inbox-markall` が `disabled`。
   - ⑨ 保存: `app.vault.adapter.read('.obsidian/plugins/mywork/data.json')` を `JSON.parse` した `notifyRead` に、既読にした id（⑤⑥⑦⑧ の分）が全部入っている。14 日前より前（15 日前）の id は無い。
   - ⑩ 1 分ごとの描き直しと Notice のクリック: 次の分（20 秒以上先。`reminders.e2e.ts` 38〜42 行の作り）の `@通知` を持つタスク `通知のクリック`（**ファイルの 2 つ目のブロックとして末尾に足す。行番号を記録**）を足す。通知タブを開いたまま、`db-inbox-item[data-id="通知/一覧試験.md|通知のクリック|<at>"]` が最初 `upcoming`、その分が来て 90 秒以内に**何も操作せず** `unread` に変わる（`startNowTick`）。同じ時に Notice（`[data-testid="mw-notice"]`）が出て文字が `通知：通知のクリック（H:MM）`。
   - ⑪ その Notice を本物のマウスで押す → 1 秒以内に Notice が消え、アクティブな md の葉が `通知/一覧試験.md`・カーソルの行が `通知のクリック` のタスクの行（記録した行）・`plugin.getRead()` にその id が入り、通知タブの行が `data-status="read"`。
3. `npm run check`。実機 E2E: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/inbox.e2e.ts …`（下の動かし方）。**M77 の最後に、実機 E2E の全件を 1 回**（`timeout 1800 npm run test:obs > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`）。落ちた spec は単独で通るか、時刻依存と判定して理由（どの時刻の値が重なるか）を実装メモに書く。
4. 推測 H1（Obsidian の Notice は押すと既定で消える）の結果を実装メモに書く（⑪ の「1 秒以内に消える」が通れば、二重に `hide()` しても問題ない）。

**データの流れ**: 本物のクリック → Notice の `noticeEl` の click → `openReminder`（TASK-120）→ `openAtLine` ＋ `plugin.markRead` → `notifyRead` → `data.json` ／ 通知タブ（Shadow DOM の `db-inbox-*`）→ `onJump`・`onMarkRead`・`onMarkAllRead`（TASK-125）→ `plugin.markRead`・`markAllRead` → `refreshDashboards()` → 部品の描き直し。

**場合分け**: 今日の過去の通知（00:00）が分の頭の確かめで Notice も出す → 余分な Notice が出ても場面は影響しない（⑩ は題で選ぶ）。`notified`（知らせた記録）と `notifyRead`（既読）は別（`notified` が残っていても、既読の判定には使わない）。日付をまたぐ時刻（23:59 の `通知のこれから`・次の分が 0 時をまたぐ）に動かさない。`通知のこれから` はずっと `upcoming`（0 時前に動かす）。

**守ること**: `tests/obs-e2e/vault/` の既存の md を書き換えない（新しい `通知/一覧試験.md` だけ。`after` で消す）。オーナーの Vault を触らない。`main.js`・`styles.css`・`dist/` をコミットしない・戻さない。ほかのリポジトリの `npm run build` を動かさない。

**範囲の外**: OS 通知のクリック（確認手順の項目 142）・通知タブの見た目のピクセル（dashboard のデモ E2E・モック 11）・ステータスバー。

**実機 E2E の動かし方（1 ファイルずつ。同時に動かさない）**: `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0 を確かめてから `timeout 900 npm run test:obs -- --spec tests/obs-e2e/inbox.e2e.ts > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`。次のファイルは、終わって 0 を確かめてから。

**読むカード**: governance-005 の T4・T5・T6・T7 の 6（壊して確かめる。マイルストーンの最後）。

**参照**: doc-32 の 1 章・2 章（質問-615〜619）・M77。survey-1201 の 5.5（R11・R12）。dashboard doc-29（M69。モック 11）。モック 12（通知の Notice）。ext の TASK-117〜120・125。

**計画 AI の仮定**: ①全部 1 つの spec（通知タブと Notice を同じファイルで。`notifyRead` の状態を引き継ぐため）。②今日の過去の通知は `T00:00`・これからは `T23:59`（時刻依存。0:00〜0:01 と 23:59 には動かさない）。③14 日前は出て 15 日前は出ない。

**難易度**: 実装 5 ／ レビュー 5。**推奨モデル**: 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）。**ビルド**: `npm run test:obs` の中の build だけ（`main.js` はコミットしない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] コマンド mywork:open-inbox でダッシュボードの db-body の data-tab が inbox になり、タブの db-tab-count が 5・db-inbox-summary が 未読 5 件（今日の未読 2 + 昨日以前 3）
- [x] #2 [実機 E2E] 今日の部に 3 つ（今日 A・B が unread・これから が upcoming。時刻の昇順）、昨日以前の部に 3 つ（昨日 A・B・14 日前。15 日前は出ない。新しい日が先・全部 unread）
- [x] #3 [実機 E2E] 昨日以前の 昨日 A の「既読」を本物のマウスで押すと行が消え、plugin.getRead() にその id が入り、db-tab-count が 4 になる
- [x] #4 [実機 E2E] 今日の 今日 B の「既読」を押すと行は残って data-status が read になり（今日の分は既読でも出る）、db-tab-count が 3・db-inbox-summary が 未読 3 件
- [x] #5 [実機 E2E] 今日 A の行の本体を押すと、アクティブな md が 通知/一覧試験.md でカーソルがそのタスクの行（0 行目）になり、その行が read になる
- [x] #6 [実機 E2E] 「すべて既読にする」を押すと db-inbox-summary が 未読はありません・db-tab-count が 0 個・昨日以前の部が出ず、今日の 3 つは残り（これからは upcoming のまま）、ボタンが disabled になる
- [x] #7 [実機 E2E] data.json の notifyRead に既読にした id が全部入り、15 日前の id は無い
- [x] #8 [実機 E2E] 通知タブを開いたまま、次の分の @通知 の行が upcoming から何も操作せず 90 秒以内に unread に変わり、同時に Notice（mw-notice）が 通知：通知のクリック（H:MM） の文字で出る
- [x] #9 [実機 E2E] その Notice を本物のマウスで押すと 1 秒以内に消え、アクティブな md の葉が 通知/一覧試験.md でカーソルが通知のクリックのタスクの行になり、notifyRead にその id が入り、通知タブの行が read になる
- [ ] #10 [全件] M77 の最後に実機 E2E の全件を 1 回動かし、落ちた spec は単独で通ったか、時刻依存と判定した理由が実装メモにある。各回の前の ps -eo pid,args | grep "[w]dio run" | wc -l が 0 だった記録がある。推測 H1 の結果が実装メモにある。npm run check が終了コード 0
- [x] #11 [実機 E2E] TASK-120 の AC #5 から移した（場面 ⑪。行の本体の確かめは場面 ⑦）: Notice のクリックで、アクティブな md の葉が 通知/一覧試験.md でカーソルが「通知のクリック」のタスクの行になり、その行が read になる（場面 1・2。#9 と同じ確かめ）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログに出し、終了コードと要約の行だけを読む。
2. 編集は Edit・Write だけ。
3. 1 回に 1 つだけ変え、関係する 1 件だけ動かす。全件は M83 の最後に 1 回。
4. 同じ失敗が 2 回続いたら、再実行をやめ、原因を 1 行書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. date で開始時刻を確かめ、目安を書く。目安の 2 倍で止まりの報告を書く。
7. 長い出力をそのまま取り込まない。

目安 90 分（開始 17:30 頃）

計画:
- 前提確認: dashboard dist（db-inbox-item・db-inbox-markall・db-tab-count・db-inbox-summary・db-inbox-read・db-inbox-main（class）・db-inbox-part）、open-inbox・notifyRead・mw-notice の位置。時刻は 0:00〜0:01 と 23:58 以降を避ける。
- 新規 tests/obs-e2e/inbox.e2e.ts（1 つの describe・1 つの before で材料 通知/一覧試験.md を書く）。
- 場面 ①〜⑪（コマンド・件数・今日の部・昨日以前の部・既読（昨日 A）・既読（今日 B）・行の本体（今日 A）・すべて既読・保存（data.json）・次の分の Notice と描き直し・Notice のクリック）。
- 1 回目は test:obs（build 込み）。直したあと単独で 1 回。
- npm run check。全件は M83 の最後。1 コミット。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-127）
- 着手前の確かめ: dashboard dist: db-inbox-item・db-inbox-markall・db-tab-count・db-inbox-summary・db-inbox-read・db-inbox-main（class）・db-inbox-part がある。時刻 12-07 11:15 は TASK-40 の後。open-inbox（bridge/commands.ts 55 行）・notifyRead（main.ts 56 行）・mw-notice（notifier.ts 20 行）を確かめた。
- 新規 tests/obs-e2e/inbox.e2e.ts（11 場面）。通知/一覧試験.md（今日 A・B は 00:00・これからは 23:59・昨日 A・B・14 日前・15 日前）。
- 結果（npm run test:obs --spec・build 込み。一回目 8/11、直した後 11 passing）: ①〜⑪ すべて通過（ログ: scratchpad/inbox-5.log）。
- 直した所（テストの仕組み。期待は変えていない）: ⑦ の行の本体は class の .db-inbox-main（testid ではない）。⑧ の前に、通知の一覧をもう一度アクティブにする（⑦ で md を開いて、ダッシュボードの葉が隠れた。隠れた葉のボタンは (0,0) で押せない）。⑪ の行の既読の確かめの前にも一覧を開く。⑪ の Notice の消えるのは「通知のクリック」の Notice だけを見る（ほかの Notice が 2 つ出ている）。
- 推測 H1 の結果: Notice は押すと既定で消える。notifier.ts の click ハンドラが n.hide() を呼ぶ。⑪（押してから 1 秒以内に消える）が通ったので、二重の hide() でも問題ない（押したあとの消えない Notice は無かった）。
- ⑩ の時刻: 次の分（20 秒以上先）に 通知のクリック を末尾に足す。Notice の文字は「通知：通知のクリック（17:32）」（H:MM。先頭の 0 は付けない）。最初の試行の 90 秒以内に unread になった。
- 時刻依存: 0:00〜0:01 と 23:58 以降は before で止める（throw）。
- 静的: npm run check 終了コード 0（check-127.log）。
- 全件: M83 の最後に 1 回（coordinator 指示）。このタスクでは全件は動かしていない。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
通知の未読一覧（通知タブ）の数・既読（1 件・今日の分は残る・すべて既読）・行の本体・保存・1 分ごとの描き直し・Notice のクリック（既読と該当行へのジャンプ）を実機 E2E で確かめた（inbox.e2e.ts・11 場面、全部通過）。推測 H1（Notice は押すと消える）は確かめた。全件は M83 の最後。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-07 17:39・M77）

- 判定: 不合格（OK になっていない必須 1 件）
- 見たもの: d7542f3 の差分（新規 `tests/obs-e2e/inbox.e2e.ts` の ①〜⑪、task）。spec の読み: 待ちはすべて条件待ち（固定の `pause` は無い）。時刻依存（0:00〜0:01・23:58 以降）は `throw` で止まり、偽の合格にはならない。⑩ は次の分の `@通知` を足し、upcoming → unread と Notice の出現を条件で待つ。⑪ は押した「通知のクリック」の Notice が 1 秒以内に消えること、md の行（カーソル）・既読・行の read を確かめる。AC#11 は場面 ⑪（と ⑦）に対応する。
- 記録: 実装メモは 11 場面がすべて通ったと書く。`inbox-5.log` は spec 単位の要約（1 passed）で、場面ごとの結果は実装メモの記録による。
- まとめ: AC#1〜9・11 を満たす（AC#10 は M83 の最後まで未達のまま。合否に数えない）。`## Implementation Plan` の節が無い（001）。

#### 001 Implementation Plan の節が無いことについて（必須）

- 問題: task に `## Implementation Plan` の節が無い（Implementation Notes と Final Summary はある）。
- 直し方: 目安と開始時刻の行を含む Implementation Plan を書く（記録の補完。コードは変えない）。
- どうなれば OK: 節があり、AC と対応する。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: e5f1699。`## Implementation Plan` の節を足した。
- 確認: 2026-12-07 18:13 に、節があり AC と対応することを読んで確かめた。

### レビュー-002（2026-12-07 18:13・M77）

- 判定: 合格（OK になっていない必須 0 件。AC#10 は M83 で合否に数えない）
- 見たもの: e5f1699 の差分（task の記録のみ）。
- まとめ: 前回の必須（Implementation Plan の節）は直った。
