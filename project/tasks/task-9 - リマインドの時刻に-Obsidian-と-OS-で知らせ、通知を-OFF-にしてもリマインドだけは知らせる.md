---
id: TASK-9
title: リマインドの時刻に Obsidian と OS で知らせ、通知を OFF にしてもリマインドだけは知らせる
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
labels:
  - 'review:unreviewed'
  - notify
milestone: m-2
dependencies:
  - TASK-23
references:
  - doc-20
  - doc-21
priority: high
type: task
ordinal: 9000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: リマインドは「必ず」知らせる（元の spec の 5.3 の属性・A2 のリマインドの扱い）。見逃しを防ぐ。

**今の状態**: TASK-8 まで。ステータスバーの「リマインド n」（過ぎて終わっていないリマインドの数。今日以前の全部）は TASK-6 で作った。この task は「その時刻に 1 回知らせる」だけを作る。

**変える場所**:
- `src/features/reminders.ts`（新規。純粋）：

```ts
export interface DueReminder { id: string; title: string; at: string }   // id は taskKey（`<path>#<line>`。繰り返しの回は `<path>#<line>#<日付>`）、at は 'YYYY-MM-DDTHH:MM'
export function dueReminders(index: VaultIndex, clock: Clock, notified: Record<string, string>): DueReminder[]
//   返すもの：種類がリマインド・終わっていない・実施日時が一瞬（instant）・その日付が clock.today・at ≤ clock.now・notified[id] !== at
//   繰り返し（@繰り返し）があれば、markdownParser の expandOccurrences で今日の回を求め、その回の at で同じ決まりを当てる
//   並び：at の早い順 → id の文字コードの順
export function markNotified(notified: Record<string, string>, list: DueReminder[]): Record<string, string>   // 新しいオブジェクトを返す
export function pruneNotified(notified: Record<string, string>, today: string): Record<string, string>     // at の日付が today より前のものを消す（データを太らせない）
```

- `src/obsidian/notifier.ts`（新規）：プラグインを読んだとき（`onLayoutReady` の後）と、`registerInterval` で 60 秒ごとに：`pruneNotified` → `dueReminders` → 返ったものそれぞれに Notice（10 秒。文字は `リマインド：<題>（<H:MM>）`）と、`Notification.permission === 'granted'` なら `new Notification(題, { body: 'H:MM' })` → `markNotified` してプラグインのデータに保存。通知の設定（`settings.notifications`）は見ない（リマインドは必ず）。OS の通知の許可は、設定画面の「OS の通知を許可する」ボタンで `Notification.requestPermission()`（TASK-19 で置く。この task では、許可がなければ Notice だけ）。
- テスト（新規）：`tests/unit/reminders.test.ts`・`tests/obs-e2e/reminders.e2e.ts`。

**場合分け**: Obsidian を閉じていたあいだに過ぎたリマインドは、開いたときに今日のものなら知らせる（at ≤ now のため）。昨日以前のものは知らせない（ステータスバーに出続ける）。同じ分に 2 つあれば、2 つとも知らせる。

**範囲の外**: リマインド以外の通知（会議の開始前など。今回は作らない）。スヌーズ。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.7 リマインドと通知（元の spec の A2）」**

- 1 分ごとに、リマインド（`##リマインド`）の一瞬の実施日時がいま以前で、終わっておらず、まだ知らせていないものを知らせる：Obsidian の `Notice`（10 秒）と、OS の通知（`new Notification(題, { body: '時刻' })`。許可がなければ Notice だけ）。通知の設定が OFF でも、リマインドは知らせる。
- 知らせたかは、プラグインのデータに「タスクの id（パス＋行の題）＋実施日時」で覚える（同じものを 2 回知らせない。実施日時が変わったら、また知らせる）。
- ステータスバー：「超過 n ・ 今日 n」（超過＝期限が過ぎた終わっていないタスクの数、今日＝今日の今日やるの数。押すと案件ボード）。過ぎて終わっていないリマインドがあれば、その左に「リマインド n」（`--mw-remind` の文字。押すと、いちばん古いもののタスクへ移る）。

**写し：doc-21（構成） の「3.4.1 features/*.ts（純粋。どれも Obsidian に触れない）」**

```ts
// statusbar.ts
export function statusText(index: VaultIndex, clock: Clock): { main: string; reminders: number }   // main '超過 1 ・ 今日 1'
// reminders.ts（TASK-9 の説明に決まり）
export interface DueReminder { id: string; title: string; at: string }
export function dueReminders(index: VaultIndex, clock: Clock, notified: Record<string, string>): DueReminder[]
export function markNotified(notified: Record<string, string>, list: DueReminder[]): Record<string, string>
export function pruneNotified(notified: Record<string, string>, today: string): Record<string, string>
// templates.ts
export function projectTemplate(name: string, templateText?: string): string
export const PRESETS: readonly { name: '案件' | '区切り' | '依頼' | 'リマインド' | '会議の見出し'; text: string }[]
// shelf.ts
export function planArchive(index: VaultIndex, p: ProjectNode, settings: ParserSettings): { removeFrom: { path: string; changes: TextChange[] }; appendTo: { path: string; text: string }; links: { path: string; changes: TextChange[] }[] }
export function planSplitOut(index: VaultIndex, p: ProjectNode, settings: ParserSettings): { removeFrom: { path: string; changes: TextChange[] }; newFile: { path: string; text: string } }
// meeting.ts
export function meetingNoteText(o: { title: string; schedule: string; people: string[]; event: string | null; projectLink: string | null }): string
export function newEventId(now: string, rand: () => number): string
export function meetingFileName(date: string, title: string, exists: (p: string) => boolean, folder: string): string
// jump.ts
export function searchProjects(rows: BoardRow[], query: string): BoardRow[]
// include-rename.ts
export function planIncludeRename(index: VaultIndex, from: string, to: string): { path: string; changes: TextChange[] }[]
```

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 9 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `dueReminders(index, { today: '2026-11-10', now: '2026-11-10T15:00' }, {})`（fixture）が `[{ id: '_その他.md#5', title: '部長に予算を確認', at: '2026-11-10T15:00' }]` を返す（id は `<path>#<行の番号>`。fixture `other.md` の `- [ ] 部長に予算を確認 ##リマインド` は 0 始まりで 5 行目。単体 `tests/unit/reminders.test.ts`）
- [ ] #2 いま 14:59 では `[]`。`notified` が `{ '_その他.md#5': '2026-11-10T15:00' }` なら `[]`。実施日時を `2026-11-10T16:00` に変えた md で、いま 16:00・同じ `notified` なら、また返す（値が今の at と違うため）（単体）
- [ ] #3 返さない場合（単体。テストの中で md を書く）：完了・中止のリマインド／実施日時が日付だけのリマインド／実施日時が昨日以前のリマインド（今日のものだけを知らせる。過ぎた古いものはステータスバーの「リマインド n」だけ）／種類がリマインドでない一瞬の予定。繰り返しのリマインド（`@繰り返し: FREQ=DAILY`・`@実施日時: 2026-11-01T09:00`）は、いま 2026-11-10T09:05 で今日の回（`at: '2026-11-10T09:00'`。id は `<path>#<行>#2026-11-10`）を返す
- [ ] #4 Obsidian で、いまの 1 分後の時刻のリマインドを md に書くと、70 秒以内に Notice（題と `15:00` の形の時刻）が出て、プラグインのデータの `notified` に id と at が残る。プラグインを読み直しても、同じリマインドは 2 回目の Notice を出さない（Obsidian 実機 `tests/obs-e2e/reminders.e2e.ts`。待つあいだは 5 秒ごとに見る）
- [ ] #5 設定の通知を OFF にしても、リマインドは Notice が出る（Obsidian 実機）
<!-- AC:END -->
