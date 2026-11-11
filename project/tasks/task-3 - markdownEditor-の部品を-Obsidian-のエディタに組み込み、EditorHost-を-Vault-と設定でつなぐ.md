---
id: TASK-3
title: markdownEditor の部品を Obsidian のエディタに組み込み、EditorHost を Vault と設定でつなぐ
status: In Progress
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 08:55'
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
- [x] #3 2 つのファイルを横に並べて開いたとき、それぞれのエディタの `host.getPath(state)` が、それぞれのファイルのパスを返す（Obsidian 実機。`window.__mywork.paths()` をテスト用に出す）
- [ ] #4 Obsidian をダークのテーマにすると、状態の箱の枠の色が designTokens のダークの `--mw-line-ui`（`#6B7380`）になる（Obsidian 実機）
- [x] #5 `ObsidianEditorHost.getClock()` が `{ today: "2026-11-10", now: "2026-11-10T10:40" }` の形（now は日付つき）を返し、`getSettings().dateHintPatterns` が markdownEditor の `DEFAULT_EDITOR_SETTINGS.dateHintPatterns` と同じ（単体。時計は 2026-11-10 10:40 に固定）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 17:50）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分はログを読む（再実行しない）。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、最初のエラー行から原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. markdownEditor の公開 API（EditorHost・myworkEditor・テスト用の data-testid）を dist/*.d.ts で確かめる
2. src/obsidian/editor-host.ts と tests/unit/editor-host.test.ts（AC5：時計固定）
3. src/main.ts に registerEditorExtension・window.__mywork.paths（テスト用）
4. tests/obs-e2e/editor.e2e.ts（AC1・3）→ 実機でライブプレビューの class を確かめ、src/styles.css で既定のチェックボックスを隠す（AC2）、ダーク（AC4）
5. 全件 → AC・final-summary
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 止まりの報告（2026-11-11 18:0x、governance-104 の 8.3）
- したこと: ObsidianEditorHost（src/obsidian/editor-host.ts）・main.ts の registerEditorExtension・window.__mywork.paths・tsconfig の paths（@codemirror/* の型を 1 つに）・単体 tests/unit/editor-host.test.ts（6 件）・tests/obs-e2e/editor.e2e.ts を作った。AC3・AC5 と AC1 の ②（種類のラベル）③（期限のチップ）は通る。check・build・単体の全件（5 ファイル 34 件）は終了コード 0。
- 止まった所: AC1 の ①（状態の箱 data-testid=mw-state）・AC2（Obsidian の既定のチェックボックスが重ならない）・AC4（ダークの箱の枠の色）。ライブプレビューで、部品の状態の箱が出ない（ソースモードでは 9 つ全部出る）。
- 確かめたこと（実機）: ライブプレビューの行は '  - [>] 画面一覧の作成'。DOM は 位置 2（'- '）に中身が空の <span contenteditable=false>、位置 4（'[>]'）に Obsidian の <label class=task-list-label><input class=task-list-item-checkbox data-task='>'>。部品の StateBoxWidget は '[>]'（位置 4〜7）を Decoration.replace で置き換えるが、同じ範囲を Obsidian の置き換えが先に取り、部品の箱は描かれない。registerEditorExtension に Prec.high・Prec.highest・Prec.lowest を付けても同じ（3 周）。種類のラベル・チップ・題は描かれる。
- ログの最初のエラー行: なし（エラーではなく、描かれない）。
- 原因（推測）: Obsidian のライブプレビューの [ ] の置き換えが、Prec とは別の理由（例：置き換えの inclusive／startSide）で部品の置き換えより先に採られる。部品側が 'Decoration.replace' でなく、箱を [ ] の外に Decoration.widget で足すか、置き換えの種類を合わせる必要がありそう（markdownEditor の task-lines.ts の StateBoxWidget）。このリポジトリでは部品の中身を直さないので、ここで止める。
- 次にすること: オーナーの回答（コミュニケーション 質問-001）を受けて、markdownEditor 側の直し、または obsidianExt 側の別の方法で、AC1 の ①・AC2・AC4 を満たす。editor.e2e.ts の 3 つの it.skip を外して確かめる。AC2 の CSS（Obsidian の箱を隠す）は、部品の箱が出る前に入れると箱が 1 つも見えなくなるので、まだ入れていない。
<!-- SECTION:NOTES:END -->

## コミュニケーション

### 質問-001 ライブプレビューで部品の状態の箱が出ません。どちらで直しますか？ #important

- 問題: Obsidian のライブプレビューでは、Obsidian 自身のチェックボックスが `[ ]` を置き換え、markdownEditor の状態の箱（`data-testid="mw-state"`）が描かれません。種類のラベル・チップ・題は描かれ、ソースモードでは箱も出ます。登録時の優先（`Prec.high`・`Prec.highest`・`Prec.lowest`）を変えても同じでした。
- してほしいこと: 箱を出す直し方を選んでください。
- 背景: 実機で確かめた事実です。`  - [>] 画面一覧の作成` の行で、位置 4 の `[>]` に Obsidian の `label.task-list-label`、位置 2 の `- ` に中身が空の `span` があり、部品の箱は無い。部品の `StateBoxWidget`（markdownEditor の `src/decorate/task-lines.ts`）は同じ `[>]` の範囲を `Decoration.replace` で置き換えている。`推測:` Obsidian の置き換えが、優先とは別の理由（`inclusive` など）で先に採られている。確かめ方は、markdownEditor 側で箱を `[ ]` の外に `Decoration.widget` で足して、実機で出るか見ること。
- 仮定: 対応があるまで TASK-3 は `In Progress` のままにします。AC1 の ①・AC2・AC4 は未チェックで、`tests/obs-e2e/editor.e2e.ts` の 3 つの `it.skip` に書いてあります。ほかの項目（AC3・AC5・AC1 の ②③）は終えています。
- 選択肢:
  - [ ] A. markdownEditor の task-lines.ts を直し、箱を `[ ]` の外に足す（推奨: 部品が Obsidian の置き換えに依存しなくなる。markdownEditor に直しの task が要る）
  - [ ] B. obsidianExt 側で、ライブプレビューの Obsidian の箱を DOM で隠し、部品の箱の代わりを足す（部品の中身を複製することになる）
  - [ ] C. ライブプレビューでなく、ソースモードを前提にする（AC1・AC2・AC4 の「ライブプレビュー」を直す）

**対応:**
