---
id: TASK-120
title: 通知の Notice と OS 通知をクリックすると、該当のタスクの行へ移り、既読にする
status: To Do
assignee: []
created_date: '2026-12-01 06:05'
updated_date: '2026-12-01 06:06'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - notify
milestone: m-39
dependencies:
  - TASK-119
references:
  - doc-32
priority: high
ordinal: 120000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-01 の「## obsidianExt」1 つ目）「通知クリックで該当 md の該当行にジャンプするようにして」。今の `notifier.ts` の `notify(r)` は `new Notice(…, 10_000)` と OS 通知（`new Notification(…)`）を出すだけで、**どちらにもクリックの処理が無い**。クリックで該当のタスクの行へ移り（`openAtLine`）、既読にする（TASK-118 の `markRead`）。

**着手の前に確かめること**:
- TASK-117・118・119 が Done（`grep -n "markRead" src/main.ts` が 1 行以上・`grep -n "path: string" src/features/reminders.ts` が 1 行）。
- `grep -n "function notify" src/obsidian/notifier.ts` が 1 行（`function notify(r: DueReminder): void`）。`grep -n "notify(r)" src/obsidian/notifier.ts` が 1 行（`for (const r of due) notify(r)`）。
- `grep -n "noticeEl" node_modules/obsidian/obsidian.d.ts` が 1 行以上（`Notice` の公開の要素。obsidian 1.14.4 の d.ts で確かめた）。
- `grep -n "export async function openAtLine" src/obsidian/navigate.ts` が 1 行（0 始まりの行・すでに開いている md のタブを使う・ファイルが無ければ Notice を出して null）。ダッシュボード・カレンダー・ガントの `onJump` が使っている。案件ジャンプ（Alt+J）の `src/obsidian/jump.ts` は別の機能なので**使わない**。
- `grep -n "cursor" src/styles.css | head -3`（Notice 用の class を足す場所の確かめ）。

**今の状態**: `notifier.ts` 12〜18 行 `notify(r)`: `const time = clockText(r.at)` → `new Notice(<LABEL の文字>：<題>（<時刻>）, 10_000)`（文字列の組み立ては `${LABEL[r.kind]}：${r.title}（${time}）`） → 許可があれば `new Notification(r.title, { body: time })`。`registerNotifier(plugin)` の `check`（`plugin.getNotified()`・`dueReminders`・`markNotified`・`setNotified`）が 1 分ごと。

**すること**:
1. `src/features/reminders.ts` に純粋な関数 `export function noticeText(r: DueReminder): string` を移す（今の `${LABEL[r.kind]}：${r.title}（${clockText(r.at)}）` と同じ文字。`LABEL`・`clockText` も一緒に移す）。`notifier.ts` はそれを使う（**文字は変えない**。既存の実機 E2E `reminders.e2e.ts` が `リマインド：通知の…` で始まる Notice を探している）。
2. `notifier.ts` に `async function openReminder(plugin: MyworkPlugin, r: DueReminder): Promise<void>` — `await openAtLine(plugin.app, r.path, r.line)` → `await plugin.markRead(r.id, r.at)`。**ジャンプが失敗しても（ファイルが無い等）既読にする**（利用者は通知を見て操作した。仮定）。
3. `notify(r, plugin)` にして、Notice を `const n = new Notice(noticeText(r), 10_000)` で受け、`n.noticeEl` に: `addClass('mw-notice-jump')`・`setAttribute('data-testid', 'mw-notice')`・`setAttribute('aria-label', 'クリックで該当の行へ移る')`・`addEventListener('click', () => { void openReminder(plugin, r); n.hide() })`。10 秒で自動で消える動きは変えない。
4. OS 通知は `const os = new Notification(r.title, { body: time })` で受け、`os.onclick = () => { window.focus(); void openReminder(plugin, r); os.close() }`。
5. `check` の `notify(r)` を `notify(r, plugin)` に。
6. `src/styles.css` に `.notice.mw-notice-jump { cursor: pointer; }` を足す（Notice は `document.body` の直下に出るので、プラグインの CSS がそのまま効く。新しい色の変数は作らない）。
7. 単体 `tests/unit/reminders.test.ts` に `noticeText`: `{ kind: 'remind', title: '朝会', at: '2026-11-10T09:00', … }` → `'リマインド：朝会（9:00）'`、`{ kind: 'notify', title: 'B に催促', at: '2026-11-10T15:05', … }` → `'通知：B に催促（15:05）'`。
8. `npm run check`・`npx vitest run tests/unit/reminders.test.ts`、最後に `npm run test:unit` を 1 回。**実機の確かめは TASK-127**（このリポジトリの M75 はビルドしない）。

**データの流れ**: 分の頭（`check`）→ `dueReminders` → `notify(r, plugin)` → Notice の要素のクリック → `openAtLine(app, r.path, r.line)`（md のタブへ・カーソルがタスクの行）→ `plugin.markRead(r.id, r.at)`（`notifyRead` に保存・開いているダッシュボードが描き直る）→ `n.hide()`。OS 通知のクリックも同じ `openReminder`。

**場合分け**: Notice が 10 秒で消えた後 → クリックできない（OS 通知を使う）。ファイルが消えた・名前を変えた → `openAtLine` が「ファイルが見つかりません」の Notice を出して null → それでも既読にする。OS 通知は何分もあとにクリックされることがあり、そのあいだに行がずれていたら `openAtLine` が最後の行までに丸める（ずれたままの行へ移る。既知の制限。確認手順に書く）。OS 通知の許可が無い → OS 通知は出さない（今のまま）。

**守ること**: Notice の文字・10 秒・OS 通知の出す条件（`Notification.permission === 'granted'`）・`notified` の記録・分の頭の確かめを変えない。Notice の既定のクリック（押すと消える）と二重になっても困らない（`n.hide()` は 2 回呼んでも安全。推測 H1。確かめは TASK-127）。`npm run build` を動かさない。

**範囲の外**: 未読の一覧（TASK-119・125）・通知タブ（dashboard M69）・OS 通知を押す E2E（OS の通知は押せない。確認手順の項目 142）・ステータスバー。

**テストの例**: 上の 7（`noticeText` の 2 件）。クリックは実機 E2E（TASK-127）。

**読むカード**: governance-005 の T0・T2。

**参照**: doc-32 の 1 章・2 章（質問-615）・M75。survey-1201 の 5.5（R11。推測 H1・H2）。モック 12（通知の Notice）。

**計画 AI の仮定**: ①両方（Notice・OS 通知）でジャンプし、既読にする。②ジャンプ先の行はタスクの行（`line`）。③ファイルが無くても既読にする。④H1: Obsidian の Notice は押すと既定で消える（二重でも問題ない）。H2: OS 通知の `onclick` の `window.focus()` が効くかは環境による（確認手順で手で確かめる）。

**難易度**: 実装 4 ／ レビュー 5。**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（medium）。**ビルド**: しない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 [単体] noticeText が リマインドで「リマインド：朝会（9:00）」・通知で「通知：B に催促（15:05）」を返す（reminders.test.ts）。文字は移す前と同じ
- [ ] #2 [静的] notifier.ts の notify が Notice の noticeEl に click・data-testid mw-notice・aria-label を付け、click で openAtLine(plugin.app, r.path, r.line) と plugin.markRead(r.id, r.at) を呼び n.hide() する（レビューが差分で確かめる）
- [ ] #3 [静的] OS 通知の onclick が window.focus()・同じ openReminder・os.close() を呼び、Notification.permission が granted のときだけ出す今の条件が変わっていない（レビュー）
- [ ] #4 [静的] src/styles.css に .notice.mw-notice-jump の cursor: pointer があり、新しい色の変数・--mw-* を足していない。npm run check と npm run test:unit の全件が終了コード 0
- [ ] #5 [実機] Notice のクリックで該当の行へ移り既読になることは、実機 E2E（TASK-127 の場面 1・2）で確かめる。この task ではビルド・実機 E2E を動かさない（レビューが確かめる）
<!-- AC:END -->
