---
id: TASK-6
title: ステータスバーに「超過 n ・ 今日 n」を出し、Alt+B で案件ボードと状況を切り替える
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
labels:
  - 'review:unreviewed'
  - statusbar
milestone: m-1
dependencies:
  - TASK-5
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-7-light.png
priority: high
type: task
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 期限・超過・次の区切りを、探しに行かなくても目に入る場所（ステータスバー）に出す（元の spec の S1 の 19・P1）。見逃したリマインドは、ステータスバーに出続ける（A2）。

**今の状態**: TASK-5 まで。

**変える場所**:
- `src/features/statusbar.ts`（新規）・`src/obsidian/statusbar.ts`（新規。`addStatusBarItem`。1 分ごとと索引が変わったときに作り直す）・`src/obsidian/commands.ts`（Alt+B の中身）。
- テスト（新規）：`tests/unit/statusbar.test.ts`・`tests/obs-e2e/statusbar.e2e.ts`。

**範囲の外**: 通知（TASK-9）。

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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 6 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `statusText(index, clock)`（純粋。`src/features/statusbar.ts`）が、fixture の索引・今日 11/10 で `{ main: '超過 1 ・ 今日 1', reminders: 0 }`、いま 15:10 で `reminders: 1`（部長に予算を確認）を返す（単体 `tests/unit/statusbar.test.ts`）
- [ ] #2 Obsidian のステータスバーに「超過 n ・ 今日 n」が出て、押すとダッシュボードの案件タブが開く。過ぎたリマインドがあると、その左に「リマインド n」が `--mw-remind` の文字で出て、押すとそのタスクの行へ移る（Obsidian 実機 `tests/obs-e2e/statusbar.e2e.ts`）
- [ ] #3 Alt+B で案件タブが開き、もう一度 Alt+B で「状況」に切り替わり、もう一度で「タスク」に戻る（Obsidian 実機）
- [ ] #4 md を書き換えると（タスクを完了にすると）、1 秒以内にステータスバーの数が変わる（Obsidian 実機）
<!-- AC:END -->
