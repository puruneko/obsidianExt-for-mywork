---
id: TASK-10
title: 新しい案件を作成（棚を選ぶ）と、テンプレートのプリセット・フォルダ・コマンドを作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
labels:
  - 'review:unreviewed'
  - template
milestone: m-3
dependencies:
  - TASK-9
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-8-light.png
priority: high
type: task
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 案件を起こすときに書くことを 2 つに絞り、選んだ棚の末尾に見出し 1 で入れる（元の spec の A3・5.1.1）。プリセットとコマンドは 1 対 1（A3 の 10）。

**今の状態**: M3 まで。markdownEditor の `insertTemplateText` がある。

**変える場所**:
- `src/features/templates.ts`（新規）・`src/obsidian/modals/new-project.ts`（新規。名前と棚の候補（最近使った棚 5 つ＝設定の `recentShelves`・今の棚・「新しい棚…」））・`src/obsidian/commands.ts`（コマンドと右クリックのテンプレート）。テンプレートのフォルダは、プラグインを読んだときと、そのフォルダのファイルが変わったときに読み直す（コマンドを足し直す）。
- テスト（新規）：`tests/unit/templates.test.ts`・`tests/obs-e2e/new-project.e2e.ts`。

**場合分け**:
- 名前：前後の空白を除く。空なら「名前を入れてください」を出して閉じない。`#`・`[`・`]`・`|`・`^` を含むなら「# [ ] | ^ は案件の名前に使えません（リンクが壊れるため）」を出して閉じない。
- 棚の候補の並び：① 今開いているファイル（棚のときだけ）② 設定の `recentShelves`（新しい順・5 つまで・今の棚と重ならないもの）③「新しい棚…」。棚がひとつもなければ「新しい棚…」だけ。
- 新しい棚の名前：`案件/<名前>.md`（`/` を含む名前はフォルダを作る）。同じパスがあれば「同じ名前の棚があります」。
- 足す位置：棚の最後の文字の後。最後が改行で終わっていなければ改行を 1 つ、さらに空行を 1 つ足してから入れる。
- 入れた棚を `recentShelves` の先頭に入れる（重なりは除く）。
- テンプレートのフォルダの md：ファイルの名前（`.md` を除く）がプリセットの名前と同じなら、プリセットを上書きする。フォルダが空・ないなら、プリセットの 5 つだけ。

**範囲の外**: 空欄の案内と Tab の移動（markdownEditor の TASK-16）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.8 案件とテンプレート（元の spec の A3・5.1.1）」**

- **新しい案件を作成**：案件の名前と入れる棚を聞く小さな画面（棚の既定は今開いている棚。候補は最近使った棚 5 つと「新しい棚…」）。棚の末尾に、案件のテンプレート（設定のファイル。なければ元の spec の A3 の形）の `{{案件名}}` を名前にしたものを足し、その棚を開いて、最初の空欄へカーソルを置く。同じ名前の案件が Vault にあれば「同じ名前の案件があります」と出して作らない。
- **テンプレート**：プリセット 5 つ（案件・区切り・依頼・リマインド・会議の見出し。A3 の 9）と、設定のテンプレートのフォルダの md（ファイルの名前がプリセットの名前）。それぞれにコマンド「テンプレート：<名前>を入れる」（A3 の 10）。入れるのは markdownEditor の `insertTemplateText`。案件のプリセットをほかの案件の中に入れるときは、「見出しの段を 1 つ下げますか？」と聞く（A3 の 11）。
- **しまう**：閉じた案件（`##終了`）の見出し 1 の右クリック。案件の範囲（`extractSection`）を、同じ名前の完了の棚（`案件/完了/<棚の名前>.md`。なければ作る）の末尾へ移し、Vault の全部のファイルのその案件へのリンクを `rewriteLinks` で書き直す。
- **自分のファイルにする**：案件の範囲を、`案件/<案件名>.md`（棚のフォルダの中の新しい棚）へ移し、元の場所に差し込みの囲み（```` ```include ```` と `[[<案件名>#<案件名>]]`）を 1 つ残す。
- **分ける**：棚の最初の行の上に、開いている案件が目安（10）を超えたら灰色で「開いている案件 12 件 ・ 分ける」を出す（エディタの装飾。obsidianExt の小さな拡張）。押すと、案件の一覧（チェック）から選んだものを、名前を聞いた新しい棚へ移す（リンクを書き直す）。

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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 10 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `projectTemplate(name, settingsText?)`（純粋。`src/features/templates.ts`）が、設定のファイルがないとき、元の spec の A3 の形の `{{案件名}}` を名前にした文字を返す。5 つのプリセット（案件・区切り・依頼・リマインド・会議の見出し）の文字が doc-20 の 1.8 と元の spec の A3 の 9 のとおり（単体 `tests/unit/templates.test.ts`）
- [ ] #2 Obsidian で「新しい案件を作成」→「展示会の準備」→ 棚「案件/社内システム.md」で、その棚の末尾に案件が入り、棚が開いて、カーソルが `- @ゴール: ` の値の位置に来る（Obsidian 実機 `tests/obs-e2e/new-project.e2e.ts`）
- [ ] #3 棚の候補に「新しい棚…」があり、選んで「イベント」と打つと `案件/イベント.md` ができて、そこに入る。同じ名前の案件があると「同じ名前の案件があります」が出て作らない（Obsidian 実機）
- [ ] #4 設定のテンプレートのフォルダに `日報.md` を置くと、コマンド「テンプレート：日報を入れる」が増え、空白の行の右クリックの「テンプレートを入れる ▸」にも出る（Obsidian 実機）
<!-- AC:END -->
