---
id: TASK-117
title: リマインド・通知の項目（DueReminder）に、タスクのファイルのパス path と行 line（0 始まり）を足す
status: To Do
assignee: []
created_date: '2026-12-01 06:05'
updated_date: '2026-12-01 06:06'
labels:
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:2'
  - obsidian
  - notify
milestone: m-39
dependencies: []
references:
  - doc-32
priority: high
ordinal: 117000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-01 の「## obsidianExt」1 つ目）「通知クリックで該当 md の該当行にジャンプするようにして」。クリックで移るには、通知 1 件（`DueReminder`）が「どのファイルの何行目のタスクか」を持っている必要がある。今は `id`・`title`・`at`・`kind` だけで、行が無い（id の中にパスはあるが、行は通知の id には入らない）。この task は**型に 2 つの項目を足して 3 か所で入れるだけ**の小さい task（次の TASK-118〜120 が使う）。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- `grep -n "kind: 'remind' | 'notify'" src/features/reminders.ts` が 1 行（`DueReminder` の最後の項目。目印: `/** remind：リマインドのタスク。notify：@通知`）。
- `grep -n "out.push" src/features/reminders.ts` が 2 行（通知の push と、リマインドの push）。
- `grep -c "kind: '" tests/unit/reminders.test.ts` が 5（期待の置き場所。下の「テスト」の 5 か所）。
- `ls src/features/inbox.ts` が無い。

**今の状態（2026-12-01 に確かめた）**:
- `src/features/reminders.ts` 5〜16 行 `export interface DueReminder { id; title; at; kind }`。
- 通知の push（`dueReminders` の中の `for (const n of notifiesOf(item))`）: `out.push({ id, title: item.title, at: n.at, kind: 'notify' })`。ここで `ref`（`TaskRef`。`ref.path` が md のパス）と `item`（`ref.item`。`item.line` がタスクの行・0 始まり）が見える。
- リマインドの push（`for (const { id, v } of candidates)` の中）: `out.push({ id, title: item.title, at, kind: 'remind' })`。同じく `ref`・`item` が見える。
- 行の根拠: リマインドの id は `<パス>#<item.line>`（コードは `const base = ref.path + '#' + item.line` と同じ意味）。つまり `item.line` は 0 始まりで、`navigate.ts` の `openAtLine(app, path, line)`（0 始まり）にそのまま渡せる。

**すること**:
1. `DueReminder` に 2 項目を足す（`kind` の次）: `/** 知らせるタスクのファイルのパス（Vault の中のパス） */ path: string` と `/** そのタスクの行（0 始まり。タスクの題のある行。@通知・@実施日時のメタ行ではない。openAtLine にそのまま渡す） */ line: number`。
2. 通知の push を `out.push({ id, title: item.title, at: n.at, kind: 'notify', path: ref.path, line: item.line })` に、リマインドの push を `out.push({ id, title: item.title, at, kind: 'remind', path: ref.path, line: item.line })` にする。
3. `markNotified` は変えない（id と at だけを使う）。
4. 単体 `tests/unit/reminders.test.ts` の既存の期待 5 か所に `path`・`line` を足す（**消して弱めない**。期待に項目が増えるだけ）: 30 行 `_その他.md#5` → `path: '_その他.md', line: 5`／47 行（同じタスクで at が 16:00）→ 同じ／79 行 `a.md#0#2026-11-10`（繰り返し）→ `path: 'a.md', line: 0`／108 行 `a.md|作業A|…`（通知）→ `path: 'a.md', line: 0`／174 行（`markNotified` に渡す `{ id: 'y', … }`）→ `path: 'a.md', line: 0`。
5. 新しい単体 2 件（同じファイルに足す）: ①1 行目が別のタスクで、2 つ目のタスクに通知: md `- [ ] 先\n- [ ] 作業A\n  - @通知: 2026-11-17T09:00\n`・今 `2026-11-17T10:00` → 1 件で `line: 1`（タスクの題の行。`@通知` の行の 2 ではない）。②リマインドで 2 つ目: md `- [ ] 先\n- [ ] 後 ##リマインド\n  - @実施日時: 2026-11-10T09:00\n`・今 `2026-11-10T09:05` → `line: 1`・`path: 'a.md'`。
6. `npm run check`・`npx vitest run tests/unit/reminders.test.ts`、最後に `npm run test:unit` を 1 回。

**データの流れ**: 索引（`index.tasks()` の `TaskRef`）→ `dueReminders` が `ref.path`・`item.line` を `DueReminder` に入れる → 次の TASK-118〜120 の通知のクリック・未読の一覧が `path`・`line` を使う。`bridge/dashboard.ts` 393 行の `toNowVM` は `d.id` だけを使うので変わらない（`grep -n "dueReminders" src/bridge/dashboard.ts`）。

**場合分け**: 同じタスクに通知が 2 行あるとき → 2 件とも同じ `line`（タスクの行）。繰り返しのリマインド → `line` はタスクの行（id の `#<日付>` は関係ない）。案件に属さないタスク → `path`・`line` は同じように入る（案件は要らない）。

**守ること**: `id` の作り方・`dueReminders` の選び方（今日・今以前・終わっていない・notified）・並びを変えない。`notified` の中身を変えない。`npm run build` を動かさない。

**範囲の外**: クリックの処理（TASK-120）・既読（TASK-118）・未読の一覧（TASK-119）。

**テストの例**: 上の 5 の①②。既存 5 か所は `path`・`line` を足した期待。

**読むカード**: governance-005 の T0・T2。

**参照**: doc-32 の 1 章・2 章（質問-615）・M75。survey-1201 の 5.5（R11）。

**計画 AI の仮定**: `line` は「タスクの行」（質問-615。@通知のメタ行ではなく、何の通知かが見える題の行）。

**難易度**: 実装 2 ／ レビュー 2。**推奨モデル**: 実装 nemotron（`--auto`・タイムアウト 30 分・同時 1 つ。2 回続けて落ちたら Haiku 5.5（medium））／ レビュー Sonnet 5.5（low）。**ビルド**: しない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 [単体] リマインド（fixture の _その他.md の 5 行目のタスク）の DueReminder が path が _その他.md・line が 5 を持つ（reminders.test.ts の既存の期待に足した。消して弱めていない）
- [ ] #2 [単体] 通知（md の 2 つ目のタスクに @通知）の DueReminder が line 1（タスクの題の行。@通知の行ではない）・path a.md を持つ
- [ ] #3 [単体] 繰り返しのリマインド（id が a.md#0#2026-11-10）が line 0・path a.md を持ち、2 つ目のタスクのリマインドが line 1 を持つ
- [ ] #4 [静的] npm run check が終了コード 0、npm run test:unit の全件が終了コード 0。id・並び・notified の選び方の既存の期待は変わっていない（レビューが差分で確かめる）
<!-- AC:END -->
