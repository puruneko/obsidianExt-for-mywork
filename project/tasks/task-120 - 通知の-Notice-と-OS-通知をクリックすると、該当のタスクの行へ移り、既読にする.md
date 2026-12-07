---
id: TASK-120
title: 通知の Notice と OS 通知をクリックすると、該当のタスクの行へ移り、既読にする
status: Done
assignee: []
created_date: '2026-12-01 06:05'
updated_date: '2026-12-07 02:40'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - notify
  - 'review:approved'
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
- [x] #1 [単体] noticeText が リマインドで「リマインド：朝会（9:00）」・通知で「通知：B に催促（15:05）」を返す（reminders.test.ts）。文字は移す前と同じ
- [x] #2 [静的] notifier.ts の notify が Notice の noticeEl に click・data-testid mw-notice・aria-label を付け、click で openAtLine(plugin.app, r.path, r.line) と plugin.markRead(r.id, r.at) を呼び n.hide() する（レビューが差分で確かめる）
- [x] #3 [静的] OS 通知の onclick が window.focus()・同じ openReminder・os.close() を呼び、Notification.permission が granted のときだけ出す今の条件が変わっていない（レビュー）
- [x] #4 [静的] src/styles.css に .notice.mw-notice-jump の cursor: pointer があり、新しい色の変数・--mw-* を足していない。npm run check と npm run test:unit の全件が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001 と同じ）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行だけを読む。
2. ファイルの編集は Edit・Write だけ。ヒアドキュメント・sed -i を使わない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 35 分（開始 11:33）。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない。

前提の確認: TASK-117・118・119 は Implemented（8d4b114・54a9c77・98af395）。markRead（main.ts 250 行）・path（reminders.ts 17 行）・notify（notifier.ts 12 行）・notify(r)（30 行）・noticeEl（obsidian.d.ts 1 件）・openAtLine（navigate.ts 8 行）を確認済み。

変えるファイル:
- src/features/reminders.ts: noticeText（LABEL・clockText を移す）
- src/obsidian/notifier.ts: notify(r, plugin)・openReminder（openAtLine → markRead の順。失敗しても既読）・Notice の noticeEl にクリックと属性・OS 通知の onclick
- src/styles.css: .notice.mw-notice-jump の cursor: pointer（色の変数は作らない）
- tests/unit/reminders.test.ts: noticeText の 2 件

確かめ方: npx vitest run tests/unit/reminders.test.ts、npm run check（終了コード）、最後に npm run test:unit（前 586）。ビルドしない。実機は TASK-127。Notice の文字・10 秒・OS 通知の条件・notified は変えない。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: noticeText（reminders.ts）に文字を移した。clockText は export して OS 通知の本文でも使う（同じ文字）。LABEL は reminders.ts に移した。
- 判断: openReminder は openAtLine → markRead の順。ジャンプが失敗（null）しても既読にする（仮定どおり）。
- 判断: CSS は src/styles.css に足した（ルートの styles.css はビルド出力のためコミットしない）。色の変数は作っていない。
- 確かめ: reminders.test.ts 28 通過（既存 26＋noticeText 2）・npm run check 終了コード 0・全件単体 588 通過（前 586＋2）。クリックの確かめは差分のレビューと実機 E2E（TASK-127）。
- 仮定: Notice の既定のクリック（押すと消える）と二重になっても hide は安全（推測 H1。実機で確かめる）。

- 差し戻し対応（レビュー必須 1 件）: (1) AC #5（[実機]）を TASK-127 の AC へ移す。(2) openAtLine が reject しても既読にする（openThenMarkRead・単体 1 件）。

- 差し戻し対応（必須 1 件）: (1) AC #5（実機）を TASK-120 から外し、TASK-127 の AC の末尾に移した。(2) openThenMarkRead（inbox.ts）を足し、openReminder から使う。open が reject しても markRead する（console.warn に記録）。単体 1 件（inbox.test.ts・open が reject → markRead を呼ぶ・例外は外へ出さない）。AC #2・#3 は差分のレビュー待ちとしてチェックを外した。
- 確かめ（差し戻し後）: npm run check 終了コード 0・npm run test:unit 589 通過（前 588＋1）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
noticeText（文字は移す前と同じ）を reminders.ts に置き、clockText は export した。notifier.ts は Notice の noticeEl に mw-notice・aria-label・クリックを付け、クリックは openThenMarkRead（open → markRead。open が reject しても既読にする）を通す。OS 通知は onclick で同じ処理をする。出す条件・10 秒・notified は変えていない。src/styles.css に .notice.mw-notice-jump の cursor: pointer を足した。確かめ: reminders.test.ts 28 通過・inbox.test.ts 23 通過・npm run check 終了コード 0・全件単体 589 通過。クリックの実機の確かめは TASK-127（AC の末尾に移した）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-07 11:36・M75）

- 判定: 不合格（必須 1 件・任意 1 件）
- 見たもの: 差分 5dec502（notifier.ts・reminders.ts の noticeText と clockText・src/styles.css・reminders.test.ts）。AC #1〜#5 を 1 件ずつ。`npx vitest run tests/unit/reminders.test.ts` 28 件通過（終了コード 0）。`npm run check` 終了コード 0。AC #2・#3 は差分で確かめた（Notice の noticeEl に click・data-testid・aria-label。click で openAtLine → markRead → hide。OS 通知の onclick で window.focus → 同じ openReminder → close。Notification.permission の条件は変わっていない）。チェック済みにした。
- まとめ: noticeText の文字は移す前と同じ。クリックの配線は仕様どおり。残りは AC #5 の扱い（必須）と、ジャンプが例外で失敗したときの既読（任意）。

#### 001 AC #5（[実機]）が TASK-120 の AC に残っていることについて（必須）

- 問題（場所と事実）: task-120 の `## Acceptance Criteria` の #5 が「[実機] Notice のクリックで該当の行へ移り既読になることは、実機 E2E（TASK-127 の場面 1・2）で確かめる。この task ではビルド・実機 E2E を動かさない」。この task の中では満たせない項目で、AC が全部チェックされないため Done にできない。
- 根拠: doc-32 の 4 章の表は「noticeText・クリックの配線 | 単体＋レビュー | クリックの実際は実機」とし、実機は TASK-127 に分けている。
- 直し方の案: AC #5 を削る（AC は [静的] の #2・#3 を含む 4 件にする）。実機の確かめを TASK-127 に任せる旨は、説明文か `## コミュニケーション` の注記に書く。
- どうなれば OK: AC の一覧に [実機] の項目が無く、残りの AC がすべてチェック済み。
- [ ] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 確認（レビュー-002）: AC #5 は TASK-120 の AC から外れ、TASK-127 の AC #11 に移された。残りの AC は #1〜#4 で、#2・#3 は差分で確かめてチェック済み。

#### 002 ジャンプが例外で失敗したとき既読にならないについて（任意）

- 問題（場所と事実）: openReminder は `await openAtLine(...)` のあとに `markRead`。openAtLine は、ファイルが無い（Notice を出して null を返す）・行が末尾を超える（丸める）場合は例外を投げず、既読になることを確かめた。しかし `leaf.openFile` が reject すると markRead に届かず、呼び出し元の `void openReminder(...)` は未処理の reject になる。task の仮定「ジャンプに失敗しても既読にする」と、この例外の場合は合わない。
- 直し方の案: `try { await openAtLine(plugin.app, r.path, r.line) } finally { await plugin.markRead(r.id, r.at) }` にし、`void` の呼び出しには `.catch` を付ける。
- どうなれば OK: 任意。直さなくても、null で返る失敗（ファイル無し）は既読になるので合否は変わらない。
- [ ] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 確認（レビュー-002）: 37da4f0 で openThenMarkRead（inbox.ts）を足し、openReminder から使うようにした。open が reject しても markRead を呼ぶ（単体 1 件・順は open → markRead・例外は外へ出さない）。

### レビュー-002（2026-12-07 11:40・M75・再レビュー）

- 判定: 合格（必須 0 件・任意 0 件）。M75 完了
- 見たもの: 差分 37da4f0（inbox.ts の openThenMarkRead・notifier.ts の openReminder・inbox.test.ts・task-120・task-127）。`npx vitest run tests/unit/reminders.test.ts` 28 件通過・`npx vitest run tests/unit/inbox.test.ts` 23 件通過（どちらも終了コード 0）。inbox.test.ts の既存の期待は変わっていない（追加は import と新しい describe の 1 件だけ）。notifier の Notice のクリック（click → openReminder → n.hide）と OS 通知の onclick（window.focus → openReminder → os.close）と permission の条件は、前回どおり。
- まとめ: 001（必須）は直った。AC #5 は TASK-120 から外れ、TASK-127 の AC #11 に移った。002（任意）も直った。openThenMarkRead は open が reject しても markRead を呼び、例外を外へ出さない。
- 確認（TASK-127 の AC #11 の書き方）: 操作は実機で実行できる（Notice を本物のマウスで押す。#9 と同じ確かめ）。ただし参照「場面 1・2」は TASK-127 の場面（①〜⑪）に無い。Notice のクリックは場面 ⑪、行の本体のクリックは場面 ⑦に当たる。「その行が read になる」も、通知タブの行の `data-status="read"` と書くほうが確実。これは TASK-127 のレビューで扱う任意の指摘にする（TASK-127 の文は直していない）。
