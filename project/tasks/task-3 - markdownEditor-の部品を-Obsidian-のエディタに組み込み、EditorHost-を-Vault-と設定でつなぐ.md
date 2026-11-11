---
id: TASK-3
title: markdownEditor の部品を Obsidian のエディタに組み込み、EditorHost を Vault と設定でつなぐ
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 08:08'
labels:
  - 'review:unreviewed'
  - editor
milestone: m-0
dependencies:
  - TASK-2
  - TASK-24
references:
  - doc-20
  - doc-21
  - >-
    ~/workspace/for-mywork/markdownEditor-for-mywork/project/docs/development/doc-21
    - development-001_architecture.md
priority: high
type: task
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 書く画面の部品は、Obsidian に依存しない markdownEditor にある。Obsidian の中で同じ部品が動くように、エディタに登録し、ファイル・設定・時計を渡す（元の spec の 4 章・9 章）。

**今の状態**: TASK-2 まで。markdownEditor（`mywork-md-editor`）の M5 までが合格し、`dist/` がある前提（全体の計画）。

**変える場所**:
- `src/obsidian/editor-host.ts`（新規）：doc-21 の 3.5 の `ObsidianEditorHost`。`getClock()` は `{ today: 'YYYY-MM-DD', now: 'YYYY-MM-DDTHH:MM' }`（now は日付つき。markdownParser の `Clock`）。`getSettings()` は `MyworkSettings` から `EditorSettings` を作り、`MyworkSettings` にない `dateHintPatterns` は markdownEditor の `DEFAULT_EDITOR_SETTINGS.dateHintPatterns` を使う（設定画面には出さない）。
- `src/main.ts`：`this.registerEditorExtension(myworkEditor(host))`。Obsidian の既定のチェックボックスとぶつかるときは、`src/styles.css` で `.mw-editor .task-list-item-checkbox { display: none }` のように、Obsidian の箱を隠す（markdownEditor の箱だけを見せる）。ライブプレビューの行の要素の class を、実機で確かめてから書く（確かめた class の名前を実装メモに書く）。
- `tests/obs-e2e/editor.e2e.ts`（新規）。

**呼ぶ相手の確認事項**: Obsidian の `editorInfoField`（`obsidian` のパッケージが export する StateField）で、エディタの state からファイルを取れる（`state.field(editorInfoField, false)?.file`）。推測：1.5 以降の Obsidian で使える。実機で確かめ、使えなければ `## コミュニケーション` に書く。

**範囲の外**: キー・右クリック（TASK-4）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-21（構成） の「3.5 obsidian/apply.ts・editor-host.ts」**

```ts
export async function applyToFile(app: App, path: string, changes: TextChange[]): Promise<boolean>
//   その path を開いている MarkdownView があれば、その editor の CodeMirror に 1 回の変更として当てる（editor.cm.dispatch）。なければ vault.process
export class ObsidianEditorHost implements EditorHost {
  constructor(plugin: MyworkPlugin)
  getPath(state?: EditorState): string     // state.field(editorInfoField, false)?.file?.path ?? ''
  // getClock：PC の今の時刻（地方時）。markdownParser の Clock の形で返す：{ today: 'YYYY-MM-DD', now: 'YYYY-MM-DDTHH:MM' }（now は日付つき。'HH:MM' だけを入れると、parser は now.slice(11, 16) で時刻を読めず、過ぎた判定が黙って狂う）
  // getSettings：設定から作る（EditorSettings。dateHintPatterns は MyworkSettings にないので DEFAULT_EDITOR_SETTINGS.dateHintPatterns をそのまま使う）・getIndex：IndexService.index
  // readFile／writeFile：Vault の cachedRead／modify・onFileChanged：Vault の modify・openFile：workspace.openLinkText と行へ移る・notify：Notice・remember：プラグインのデータ
}
```

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 3 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 テスト用の Vault の `案件/社内システム.md` をライブプレビューで開くと、次の 3 つが出る（Obsidian 実機 `tests/obs-e2e/editor.e2e.ts`）：① `[>] 画面一覧の作成` の行に `data-testid="mw-state"`・`data-state="doing"` の箱 ② `[!] Bさんに見積を依頼 ##依頼` の行に `data-testid="mw-kind"`・`data-kind="request"` のラベル ③ `[ ] 帳票レイアウト確認` の行末に `data-testid="mw-chip"`・`data-chip="due"` のチップで、文字が「期限 11/6」で始まる（後ろは PC の今日で変わるので確かめない）
- [ ] #2 Obsidian の既定のチェックボックス（`input.task-list-item-checkbox`）が、タスクの行に重なって出ていない（状態の箱だけが見える。Obsidian 実機）
- [ ] #3 2 つのファイルを横に並べて開いたとき、それぞれのエディタの `host.getPath(state)` が、それぞれのファイルのパスを返す（Obsidian 実機。`window.__mywork.paths()` をテスト用に出す）
- [ ] #4 Obsidian をダークのテーマにすると、状態の箱の枠の色が designTokens のダークの `--mw-line-ui`（`#6B7380`）になる（Obsidian 実機）
- [ ] #5 `ObsidianEditorHost.getClock()` が `{ today: "2026-11-10", now: "2026-11-10T10:40" }` の形（now は日付つき）を返し、`getSettings().dateHintPatterns` が markdownEditor の `DEFAULT_EDITOR_SETTINGS.dateHintPatterns` と同じ（単体。時計は 2026-11-10 10:40 に固定）
<!-- AC:END -->
