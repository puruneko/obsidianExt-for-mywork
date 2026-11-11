---
id: TASK-15
title: Alt+J の案件ジャンプ（名前とゴールで探す・開く・横に開く・差し込む）と「案件を差し込む」を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
labels:
  - 'review:unreviewed'
  - jump
milestone: m-4
dependencies:
  - TASK-14
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-12-light.png
priority: high
type: task
ordinal: 15000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 会議中に別の案件の話が出たら、Alt+J で 2〜3 文字打って Enter で移れる。行き来せずに済ませたいときは差し込む（元の spec の B2）。

**今の状態**: TASK-14 まで。

**変える場所**:
- `src/features/jump.ts`（新規。`searchProjects`：名前に含む → ゴールに含む の順に、ボードの並び）・`src/obsidian/modals/jump.ts`（新規。`SuggestModal`。キーは `scope.register`）・`src/obsidian/commands.ts`（Alt+J と「案件を差し込む」）。
- テスト（新規）：`tests/unit/jump.test.ts`・`tests/obs-e2e/jump.e2e.ts`。

**場合分け**:
- 打った文字が空なら、全部の案件（閉じた案件を除く）をボードの並びで出す。案件が 0 件なら「案件がありません」だけ。
- 一致の決まり：名前に打った文字を含む（大文字・小文字・全角と半角を区別しない）ものを先に、ゴールに含むものを後に。どちらの組の中もボードの並び。
- Alt+Enter で差し込むとき、今のエディタがなければ Notice「差し込むファイルを開いてください」。見出しの一覧には、その案件の見出し 1（案件そのもの）と、その範囲の中の見出しを出す。案件そのものを選んだら `[[<棚>#<案件名>]]`、中の見出しなら `[[<棚>#<案件名>#<見出し>]]`（`<棚>` は棚のファイルの名前。フォルダと `.md` を除く）。
- 差し込みの囲みは、カーソルの行が空ならその行に、空でなければ次の行に入れる（前後に空行は足さない）。

**範囲の外**: 差し込みの表示と編集（markdownEditor）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.9 案件ジャンプと差し込み（元の spec の B2）」**

- Alt+J：Obsidian の `SuggestModal`。案件の一覧（ボードの並び）を、名前の一部とゴールの文字であいまいに探す。各行に気にすることのチップと次の区切り。Enter：今のタブで案件の見出しを開く。Ctrl+Enter：横に開く。Alt+Enter：今のファイルのカーソルの行に差し込む（続けて、その案件の見出しの一覧から 1 つ選ぶ）。
- **差し込みのファイルの読み書き**：markdownEditor の `EditorHost` の `readFile`・`writeFile`・`onFileChanged` を Vault で作る。
- **名前の変更に追従**：ファイルの名前が変わったら（Vault の `rename`）、全部のファイルの include の囲みの中の `[[古い名前…]]` を新しい名前に書き直す（B2 の差し込みの 6）。見出しの名前の変更には追従しない（見つからないときは、エディタが「近い見出しに直す」を出す）。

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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 15 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `searchProjects(rows, '新基')` と `searchProjects(rows, '受注')`（ゴールの文字）がどちらも 新基幹システム導入 を返す。並びはボードの並び（単体 `tests/unit/jump.test.ts`）
- [ ] #2 Obsidian で Alt+J →「勤怠」→ Enter で 勤怠システムの更新 の見出しへ移る。Ctrl+Enter で横に開く（Obsidian 実機 `tests/obs-e2e/jump.e2e.ts`）
- [ ] #3 Alt+Enter で見出しの一覧（新基幹システム導入・タスク・メモ）が出て、「タスク」を選ぶと、今のファイルのカーソルの行に ```` ```include ```` と `[[社内システム#新基幹システム導入#タスク]]` の囲みが入り、差し込みの枠で出る（Obsidian 実機）
- [ ] #4 一覧の各行に、気にすることのチップと次の区切りが出る（Obsidian 実機）
<!-- AC:END -->
