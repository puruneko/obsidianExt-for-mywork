---
id: TASK-125
title: 通知タブへ inbox・onMarkRead・onMarkAllRead を渡し、1 分ごとに描き直し、コマンド「通知の一覧を開く」を足す
status: To Do
assignee: []
created_date: '2026-12-01 06:13'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
  - obsidian
  - dashboard
  - notify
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
- [ ] #1 [単体] toInboxVM が InboxData を InboxVM に変え、target が { path, line }・project がある項目にだけ project・unreadCount と status がそのまま。空のデータは { today: [], older: [], unreadCount: 0 }（bridge-dashboard.test.ts）
- [ ] #2 [単体] inboxSignature が id:status を連ねた文字（'a:unread,b:unread'）を返し、空で ''、status が変わると文字が変わる
- [ ] #3 [単体] COMMAND_DEFS に open-inbox（名前 通知の一覧を開く・scope app・hotkey なし）があり、commands.test.ts の id・名前が重複しない件が通る（件数を固定で見る件があれば 1 件足した形に直し、前 → 後を実装メモに書く）
- [ ] #4 [静的] DashboardView の buildProps が inbox・onMarkRead・onMarkAllRead を渡し、onMarkRead が inboxOf の結果から id を引いて plugin.markRead(id, at) を、onMarkAllRead が未読の全部で plugin.markAllRead を呼ぶ。通知は narrow*VM で絞っていない（レビューが差分で確かめる）
- [ ] #5 [静的] onOpen の startNowTick が、印が変わったときだけ refresh() を呼び、閉じると止まる。既存の 4 つのタブの VM・コールバック・reorder・statusbar.ts が変わっていない
- [ ] #6 [静的] npm run check と npm run test:unit の全件が終了コード 0。着手前の dashboard の dist の確かめ（grep -c の値と ls -l の時刻）が実装メモにある。ビルド・実機 E2E は動かしていない（実機は TASK-127）
<!-- AC:END -->
