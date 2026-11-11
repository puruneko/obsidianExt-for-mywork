---
id: TASK-16
title: 差し込みの元のファイルの読み書きを Obsidian で確かめ、ファイルの名前の変更に差し込みの書き方を追従させる
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 08:07'
labels:
  - 'review:unreviewed'
  - include
milestone: m-4
dependencies:
  - TASK-15
references:
  - doc-20
  - doc-21
priority: high
type: task
ordinal: 16000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 差し込みの編集は元のファイルに書く。元のファイルが変わったら読み直す。名前が変わったら、差し込みの書き方を拡張が直す（元の spec の B2 の差し込みの 3・6）。

**今の状態**: TASK-15 まで。`ObsidianEditorHost` の `readFile`・`writeFile`・`onFileChanged` は TASK-3 で作った。

**変える場所**:
- `src/features/include-rename.ts`（新規）・`src/main.ts`（Vault の `rename` で `planIncludeRename` → `applyToFile`）。
- `src/obsidian/nested-keys.ts`（新規。2026-11-11 に足した）：差し込みの中の小さなエディタは Obsidian のエディタではないので、Obsidian のホットキー・コマンドが届かない。markdownEditor の `nestedEditorExtensions`（Facet。入口から export 済み）に、`keymap.of([...])`（`@codemirror/view`）で TASK-4 のキーの表のエディタの中のコマンド（Alt+P `openPropertyPanel`・Alt+S／Alt+Shift+S `cycleStateCommand(1 / -1)`・Alt+K `openKeywordSuggest`・Alt+T `toggleListTaskCommand`・Alt+1〜4 `setLens`・Ctrl+Shift+M `toggleMetaLines`）を入れ、`registerEditorExtension` で `myworkEditor(host)` と一緒に外のエディタに登録する（外のエディタに入れると、中のエディタとその中のものにも渡る）。キーは表の既定のキー（オーナーが Obsidian のホットキーで変えたものは、中のエディタには反映しない。`## コミュニケーション` に お知らせ として書く）。
- テスト（新規）：`tests/unit/include-rename.test.ts`・`tests/unit/nested-keys.test.ts`（keymap の中身の表）・`tests/obs-e2e/include.e2e.ts`。

**場合分け**:
- 名前の変更が `.md` でないファイル・フォルダの名前の変更なら何もしない（フォルダの中の md は、Obsidian がファイルごとに `rename` を知らせるので、ファイルごとに扱う）。
- include の中の `[[古い名前]]`（`.md` なし）・`[[古い名前.md]]`・`[[フォルダ/古い名前]]` のどれも、新しい名前（同じ書き方の形）にする。別名（`|…`）と見出し（`#…`）は残す。
- 書き直すファイルが今エディタで開いていれば、`applyToFile` がそのエディタに当てる。

**範囲の外**: 見出しの名前の変更に追従すること（作らない）。差し込みの中のエディタで、オーナーが変えたホットキーに追従すること（既定のキーだけ）。

**写し：markdownEditor の TASK-19 の `## コミュニケーション` の質問（2026-11-10 のオーナーの回答 A）**

- A. `nestedEditorExtensions`（Facet。src/index.ts で公開）を外のエディタに入れると、中のエディタ（その中のものも）に渡る。obsidianExt は、ここに commands.ts の関数を割り当てた keymap を入れる。
- 問題（背景）：doc-21 の 3.5 では、myworkEditor はキーを入れない（obsidianExt が割り当てる）。差し込みの中の小さなエディタは Obsidian のエディタではないので、Obsidian のホットキー・コマンドは中のエディタには届かない。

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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 16 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `planIncludeRename(index, '案件/社内システム.md', '案件/基幹システム.md')`（純粋。`src/features/include-rename.ts`）が、Vault のすべての include の囲みの中の `[[社内システム…]]` を `[[基幹システム…]]` にする変更を、ファイルごとに返す。include の外のリンクは変えない（Obsidian が自分で直すため）（単体 `tests/unit/include-rename.test.ts`）
- [ ] #2 Obsidian で、会議メモに差し込んだ枠の中のタスクの題を変えると、0.5 秒後に元の棚のファイルが変わる（Obsidian 実機 `tests/obs-e2e/include.e2e.ts`）
- [ ] #3 元の棚を別のタブで開いて書き換えると、会議メモの枠の中が読み直される（Obsidian 実機）
- [ ] #4 元の棚の名前を変えると、会議メモの include の囲みの中が新しい名前になり、枠が出続ける（Obsidian 実機）
- [ ] #5 会議メモに差し込んだ枠の中のタスクの行にカーソルを置いて Alt+P を押すとプロパティパネルが開き、Alt+S で状態が次へ変わって元の棚のファイルに書かれる（Obsidian 実機 `tests/obs-e2e/include.e2e.ts`）。`nested-keys.ts` の keymap が TASK-4 のキーの表のエディタの中のコマンドをすべて持つ（単体 `tests/unit/nested-keys.test.ts`）
<!-- AC:END -->
