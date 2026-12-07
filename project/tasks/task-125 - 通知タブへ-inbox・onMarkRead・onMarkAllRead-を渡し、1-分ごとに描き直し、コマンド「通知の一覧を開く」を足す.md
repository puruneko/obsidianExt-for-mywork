---
id: TASK-125
title: 通知タブへ inbox・onMarkRead・onMarkAllRead を渡し、1 分ごとに描き直し、コマンド「通知の一覧を開く」を足す
status: Done
assignee: []
created_date: '2026-12-01 06:13'
updated_date: '2026-12-07 09:13'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
  - obsidian
  - dashboard
  - notify
  - 'review:approved'
milestone: m-41
dependencies:
  - TASK-124
references:
  - doc-32
priority: high
ordinal: 125000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望「通知の未読一覧を表示するボードを作成して。今日の分は既読でも表示」。dashboard M69 が 5 つ目のタブ「通知」（`inbox`）を作る。このリポジトリは、TASK-119 の `inboxOf` の結果を dashboard の `InboxVM` に変えて渡し、既読の操作（`onMarkRead`・`onMarkAllRead`）を TASK-118 の記録に結ぶ。1 分ごとの描き直し（通知の時刻をまたぐと「これから」が「未読」に変わる）と、タブを開くコマンドも足す。

**着手の前に確かめること**:
- 依存: TASK-124 が Done。**dashboard M69 の dist**: `grep -c "onMarkRead" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上・`grep -c "InboxVM" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上・`grep -c "'inbox'" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上。`ls -l --time-style=+'%m-%d %H:%M' ../dashboard-for-mywork/dist/types.d.ts` が dashboard の TASK-40 のコミットの時刻より後。
- `grep -n "export function startNowTick" src/obsidian/now-tick.ts` が 1 行（カレンダーの `CalendarView.ts` 99 行が使う前例。`grep -n "startNowTick" src/obsidian/views/CalendarView.ts`）。`grep -n "startNowTick" src/obsidian/views/DashboardView.ts` が 0 件。
- `grep -n "'open-dashboard'" src/bridge/commands.ts src/obsidian/commands.ts` が各 1 行（54 行・89 行あたり）。`grep -n "COMMAND_DEFS" tests/unit/commands.test.ts | head -3`（コマンドの数・id の一覧を見る件が無いか確かめる。あれば置き換え対象）。
- `grep -n "export interface InboxVM\|export interface InboxItemVM" -A9 ../dashboard-for-mywork/src/types.ts` で型を読む（`InboxItemVM = { id; kind: 'remind'|'notify'; title; at; target: JumpTarget; project?; status: 'unread'|'read'|'upcoming' }`・`InboxVM = { today; older; unreadCount }`）。

**今の状態**: `DashboardView.ts` の `buildProps`（143〜180 行）は `tab`・`board`・`now`・`myView`・`weekly` と各コールバックを渡す。`refresh()` は `index.onChange`・`scopeCtl.watchFile` からしか呼ばれず、**1 分ごとの描き直しは無い**。「対象」で絞る `narrow*VM` は 4 つのタブに掛かる。コマンド `open-dashboard` は `plugin.openDashboard()`。`plugin.openDashboard(tab?)`（`main.ts` 282 行）は `Tab` を受ける。

**すること**:
1. `bridge/dashboard.ts` に `export function toInboxVM(data: InboxData): InboxVM`（`InboxEntry` → `InboxItemVM`: `{ id, kind, title, at, target: { path, line }, ...(project ? { project } : {}), status }`。`unreadCount` はそのまま。型の import は `svelte-dashboard-lib` から `InboxVM`・`InboxItemVM`）。
2. `DashboardView.ts`: `buildProps` に `inbox: toInboxVM(inboxOf(index, clock, plugin.getRead()))`・`onMarkRead: (id: string) => void this.markRead(id)`・`onMarkAllRead: () => void this.markAllRead()` を足す。**「対象」では絞らない**（通知は見落とさないための面。仮定）。
3. `private async markRead(id)`: `const data = inboxOf(plugin.index.index, plugin.host.getClock(), plugin.getRead())` → `[...data.today, ...data.older].find((e) => e.id === id)` → 見つかれば `await plugin.markRead(e.id, e.at)`（`refresh` は `plugin.markRead` の中の `refreshDashboards()` が呼ぶ）。見つからなければ `this.refresh()`。`private async markAllRead()`: 同じ `data` から `status === 'unread'` の全部（`today` の unread ＋ `older` の全部）の `{ id, at }` の配列で `await plugin.markAllRead(list)`（空なら何もしない）。
4. 1 分ごとの描き直し: `onOpen` の最後に `startNowTick(this, () => this.tickInbox())`。`tickInbox()` は、今の `inboxOf` の結果の**印**（`today` と `older` の `${id}:${status}` を `,` で連ねた文字）を計算し、前回の印（`private inboxSig = ''`）と違うときだけ `this.refresh()`（何も変わらない分は描き直さない。コストを抑える）。`refresh()` の中で印を更新する（`buildProps` が `inboxOf` を呼ぶときに `this.inboxSig` を同じ作りで入れる）。
5. コマンド: `bridge/commands.ts` の `COMMAND_DEFS` に `{ id: 'open-inbox', name: '通知の一覧を開く', scope: 'app' }`（`open-dashboard` の次。hotkey なし）、`obsidian/commands.ts` の割り当てに `'open-inbox': (plugin) => void plugin.openDashboard('inbox')`。`tests/unit/commands.test.ts` 32〜33 行は id・名前が重複しないことを見るだけ（件数の固定は無い。2026-12-01 に確かめた）。件数・id の一覧を固定で見る件が増えていれば、**1 件足した期待に直す**（消して弱めない。前 → 後を実装メモに）。新しい単体の件を 1 つ足す: `COMMAND_DEFS.find((d) => d.id === 'open-inbox')` の `name` が `'通知の一覧を開く'`・`hotkey` が無い。
6. 単体 `tests/unit/bridge-dashboard.test.ts`: `toInboxVM` — `InboxData` の例（today に unread 1・read 1・upcoming 1、older に 1。うち 1 件に `project`）→ 各項目の `target` が `{ path, line }`、`project` がある項目だけ `project` を持つ（ない項目に `'project' in item` が false）、`unreadCount` が同じ、`status` がそのまま。空の `{ today: [], older: [], unreadCount: 0 }` → 同じ形。
7. `npm run check`・`npx vitest run tests/unit/bridge-dashboard.test.ts`・`npx vitest run tests/unit/commands.test.ts`、最後に `npm run test:unit` を 1 回。**ビルドしない**（実機は TASK-127）。

**データの流れ**: 索引・時計・`plugin.getRead()` → `inboxOf`（TASK-119）→ `toInboxVM` → `buildProps` の `inbox` → dashboard の「通知」タブ。押す: 行の本体 → dashboard が `onJump(target)`（既存。`openAtLine`）→ 続けて `onMarkRead(id)` → `markRead` → `plugin.markRead`（TASK-118）→ 保存 → `refreshDashboards()` → `refresh()`。1 分ごと: `startNowTick` → 印が変われば `refresh()`。

**場合分け**: 通知が 0 件 → `{ today: [], older: [], unreadCount: 0 }`（dashboard が空の文を出す）。`onMarkRead` の id が既に無い（別のタイミングで消えた）→ `refresh()` だけ。日付が変わる（0:00 をまたぐ）→ 印が変わるので描き直す。ダッシュボードが閉じている → `onClose` で `startNowTick` の登録が止まる（`registerInterval`。前例のとおり）。`inbox` タブが開いていないとき → タブの文字の「通知 3」の数だけが更新される。

**守ること**: 既存の 4 つのタブの VM・コールバック・`reorder` を変えない。`statusbar.ts`（ステータスバー）に未読の数を足さない（質問-619）。ホットキーを足さない。`npm run build` を動かさない。

**範囲の外**: 画面（dashboard M69）・既読の保存（TASK-118）・実機の確かめ（TASK-127）・通知のクリック（TASK-120）。

**テストの例**: 上の 6。印の作りは `tickInbox` の中の 1 行なので、純粋な関数 `inboxSignature(data: InboxData): string`（`bridge/dashboard.ts`）に出して、単体で `{ today: [{ id: 'a', status: 'unread' }], older: [{ id: 'b', … }] }` → `'a:unread,b:unread'`・空 → `''`・status が変わると文字が変わる、を確かめる。

**読むカード**: governance-005 の T0・T2。

**参照**: doc-32 の 1 章（通知の 1 件・通知の一覧・通知のコールバック）・2 章（質問-616・619）・M77。survey-1201 の 5.5（R12）。dashboard doc-29（M69。モック 11）。

**計画 AI の仮定**: ①通知タブは「対象」（スコープ）で絞らない。②1 分ごとの描き直しは、印が変わったときだけ。③ステータスバーに数は足さない（質問-619）。④コマンド名は「通知の一覧を開く」・ホットキーなし。

**難易度**: 実装 5 ／ レビュー 5。**推奨モデル**: 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）。**ビルド**: しない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [単体] toInboxVM が InboxData を InboxVM に変え、target が { path, line }・project がある項目にだけ project・unreadCount と status がそのまま。空のデータは { today: [], older: [], unreadCount: 0 }（bridge-dashboard.test.ts）
- [x] #2 [単体] inboxSignature が id:status を連ねた文字（'a:unread,b:unread'）を返し、空で ''、status が変わると文字が変わる
- [x] #3 [単体] COMMAND_DEFS に open-inbox（名前 通知の一覧を開く・scope app・hotkey なし）があり、commands.test.ts の id・名前が重複しない件が通る（件数を固定で見る件があれば 1 件足した形に直し、前 → 後を実装メモに書く）
- [x] #4 [静的] DashboardView の buildProps が inbox・onMarkRead・onMarkAllRead を渡し、onMarkRead が inboxOf の結果から id を引いて plugin.markRead(id, at) を、onMarkAllRead が未読の全部で plugin.markAllRead を呼ぶ。通知は narrow*VM で絞っていない（レビューが差分で確かめる）
- [x] #5 [静的] onOpen の startNowTick が、印が変わったときだけ refresh() を呼び、閉じると止まる。既存の 4 つのタブの VM・コールバック・reorder・statusbar.ts が変わっていない
- [x] #6 [静的] npm run check と npm run test:unit の全件が終了コード 0。着手前の dashboard の dist の確かめ（grep -c の値と ls -l の時刻）が実装メモにある。ビルド・実機 E2E は動かしていない（実機は TASK-127）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログに出し、終了コードと要約の行だけを読む。
2. 編集は Edit・Write だけ。
3. 1 回に 1 つだけ変え、関係する 1 件だけ動かす。
4. 同じ失敗が 2 回続いたら、再実行をやめ、原因を 1 行書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. date で開始時刻を確かめ、目安を書く。目安の 2 倍で止まりの報告を書く。
7. 長い出力をそのまま取り込まない。

目安 60 分（開始 17:00 頃）

計画:
- 前提確認: dashboard dist（onMarkRead 1・InboxVM 2・'inbox' 1・時刻 11:15）、startNowTick（now-tick.ts）、open-dashboard の位置、plugin.getRead・markRead・markAllRead（main.ts）。
- src/bridge/dashboard.ts: toInboxVM（InboxData → InboxVM）と inboxSignature（id:status の印）を足す。
- src/obsidian/views/DashboardView.ts: buildProps に inbox・onMarkRead・onMarkAllRead（通知は narrow で絞らない）。onOpen で startNowTick → tickInbox（印が変わったときだけ refresh）。markRead は一覧から id を引いて plugin.markRead(id, at)。markAllRead は未読の全部。
- src/bridge/commands.ts・src/obsidian/commands.ts: open-inbox（名前「通知の一覧を開く」・hotkey なし）。
- 単体: bridge-dashboard.test.ts（toInboxVM・inboxSignature）・commands.test.ts（open-inbox の 1 件）。
- ビルドはしない。npm run check と npm run test:unit（全件）。1 コミット。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-125）
- 着手前の確かめ: dashboard dist（types.d.ts）: onMarkRead 1・InboxVM 2・'inbox' 1。時刻 12-07 11:15（TASK-40 のコミット 11:14 の後）。startNowTick は src/obsidian/now-tick.ts 24 行（CalendarView 99 行が使う）。open-dashboard は bridge/commands.ts 54 行・obsidian/commands.ts 89 行。inboxOf は features/inbox.ts 86 行。plugin.getRead・markRead・markAllRead は main.ts 245〜257 行。
- 変えた所: src/bridge/dashboard.ts（toInboxVM・inboxSignature を足す。import は svelte-dashboard-lib の型と features/inbox の型）、src/obsidian/views/DashboardView.ts（buildProps に inbox・onMarkRead・onMarkAllRead。通知は narrow で絞らない。onOpen で startNowTick → tickInbox。印が変わったときだけ refresh。markRead は一覧から id を引いて plugin.markRead(id, at)。markAllRead は未読の全部を plugin.markAllRead）、src/bridge/commands.ts と src/obsidian/commands.ts（open-inbox・通知の一覧を開く・hotkey なし・openDashboard('inbox')）。
- テスト: bridge-dashboard.test.ts に toInboxVM と inboxSignature、commands.test.ts に open-inbox の 1 件を足した（件数を固定で見る件は無い。前 → 後の置き換えは無し）。
- 結果: npm run check 終了コード 0（check-125.log）。npm run test:unit 39 files・594 passed（終了コード 0。unit-125.log）。ビルドも実機もしていない。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
通知タブの配線（InboxVM・既読の 2 操作・1 分ごとの描き直し（印が変わったときだけ））と、コマンド「通知の一覧を開く」（open-inbox）を足した。単体 594 件・check 0。実機は TASK-127。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-07 17:39・M77）

- 判定: 不合格（OK になっていない必須 1 件）
- 見たもの: d114f89 の差分（`src/bridge/dashboard.ts` の `toInboxVM`・`inboxSignature`、`src/obsidian/views/DashboardView.ts` の `onOpen` の `startNowTick` → `tickInbox`・`markRead`・`markAllRead`、`open-inbox` の定義）。単体 `bridge-dashboard.test.ts` 36 passed・`commands.test.ts` 11 passed（単独・終了コード 0）。AC#4（`inboxOf` から id を引いて `plugin.markRead(id, at)`、未読の全部で `plugin.markAllRead`、絞らない）と AC#5（印が変わったときだけ `refresh()`、閉じると止まる＝既存の `startNowTick`）は、差分で一致を確かめた。
- まとめ: 実装と単体は AC#1〜6 を満たす。`## Implementation Plan` の節が無い（001）。

#### 001 Implementation Plan の節が無いことについて（必須）

- 問題: task に `## Implementation Plan` の節が無い（Implementation Notes と Final Summary はある）。
- 直し方: 目安と開始時刻の行を含む Implementation Plan を書く（記録の補完。コードは変えない）。
- どうなれば OK: 節があり、AC と対応する。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 1c63cc0。`## Implementation Plan` の節を足した。
- 確認: 2026-12-07 18:13 に、節があり AC と対応することを読んで確かめた。

### レビュー-002（2026-12-07 18:13・M77）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 1c63cc0 の差分（task の記録のみ）。
- まとめ: 前回の必須（Implementation Plan の節）は直った。
