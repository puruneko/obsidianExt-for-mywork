---
id: TASK-16
title: 差し込みの元のファイルの読み書きを Obsidian で確かめ、ファイルの名前の変更に差し込みの書き方を追従させる
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 15:23'
labels:
  - include
  - 'review:approved'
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
- [x] #1 `planIncludeRename(index, '案件/社内システム.md', '案件/基幹システム.md')`（純粋。`src/features/include-rename.ts`）が、Vault のすべての include の囲みの中の `[[社内システム…]]` を `[[基幹システム…]]` にする変更を、ファイルごとに返す。include の外のリンクは変えない（Obsidian が自分で直すため）（単体 `tests/unit/include-rename.test.ts`）
- [x] #2 Obsidian で、会議メモに差し込んだ枠の中のタスクの題を変えると、0.5 秒後に元の棚のファイルが変わる（Obsidian 実機 `tests/obs-e2e/include.e2e.ts`）
- [x] #3 元の棚を別のタブで開いて書き換えると、会議メモの枠の中が読み直される（Obsidian 実機）
- [x] #4 元の棚の名前を変えると、会議メモの include の囲みの中が新しい名前になり、枠が出続ける（Obsidian 実機）
- [x] #5 会議メモに差し込んだ枠の中のタスクの行にカーソルを置いて Alt+P を押すとプロパティパネルが開き、Alt+S で状態が次へ変わって元の棚のファイルに書かれる（Obsidian 実機 `tests/obs-e2e/include.e2e.ts`）。`nested-keys.ts` の keymap が TASK-4 のキーの表のエディタの中のコマンドをすべて持つ（単体 `tests/unit/nested-keys.test.ts`）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 22:41）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. src/features/include-rename.ts（planIncludeRename）と tests/unit/include-rename.test.ts
2. src/obsidian/editor-commands.ts（エディタの中のコマンドの表を commands.ts から移す）・src/obsidian/nested-keys.ts（キーの表と keymap）と tests/unit/nested-keys.test.ts
3. src/main.ts：Vault の rename で planIncludeRename → applyToFile、nestedEditorExtensions にキーを登録
4. tests/obs-e2e/include.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 名前の変更への追従は、Vault の rename の時点で計画（索引は古い名前のまま。IndexService は 200ms 後に更新する）を作り、索引が新しい名前を取り込んでから applyToFile で書く（先に書くと、差し込みの枠が新しい名前を見つけられず、エラーの表示のまま残るため。実機で確かめた）。書く前に、開いているエディタの文字を索引に入れ直す（syncOpenFiles）。
- 判断: エディタの中のコマンドの表（EDITOR_COMMANDS）を commands.ts から src/obsidian/editor-commands.ts に移し、Obsidian のコマンドと nested-keys.ts で同じものを使う。キーは CodeMirror の書き方（Alt-p・Alt-Shift-s など）で keymap.of に入れ、nestedEditorExtensions.of(...) を registerEditorExtension で登録した。
- 判断: planIncludeRename は、rewriteLinks が返すふつうの行のリンクを、include の囲みの本文の範囲で絞って除く（AC1：include の外は変えない）。

## 止まりの報告（2026-11-11 22:5x・同じ失敗 3 周）
- 症状: tests/obs-e2e/include.e2e.ts の「枠の中のタスクの行で Alt+S を押すと状態が次へ変わり、元のファイルに書かれる」だけが失敗する（5 件は通る）。差し込みの枠の中のエディタで Alt+S（状態を次へ）と Alt+T（リストとタスク）を押しても、枠の中の文字も元のファイルも変わらない。Alt+P（プロパティパネル）は枠の中でも開く（実機で確かめた）。
- 確かめたこと: 枠の中のエディタにフォーカスがあり（activeElement は枠の中の .cm-content）、キーは nested-keys の keymap まで届く（Alt+P が動く）。Alt+S・Alt+T は、markdownEditor の changeStates / toggleListTask が「カーソルの行にタスクがない」ときに false を返す形で、何も変えていないと推測: 根拠は、Alt+P だけが行に依らず動くこと。
- 原因の推測（確かめていない）: 差し込みの中のエディタの docField（文書モデル）で、カーソルの行から itemAtLine が引けない。markdownEditor の createNestedEditor 側（src/include/nested.ts）の問題の可能性がある。このリポジトリからは markdownEditor を直せない。
- 未達成: AC5 の実機の後半（Alt+S で状態が変わり、元のファイルに書かれる）。AC5 の単体（nested-keys.ts の keymap が TASK-4 の表のエディタの中のコマンドをすべて持つ）は通っている。

## 止まりの解決（2026-11-12・オーナーの「試行錯誤して」の指示のあと）
- 原因（確かめた）: markdownEditor ではなく、Obsidian のホットキーだった。差し込みの中のエディタにフォーカスがあっても、Obsidian は既定のキー（Alt+S など）を自分のコマンドとして先に受け取り（キーの keydown は window の最後まで届かない）、外のエディタを相手に動かす。そのため nested-keys.ts の keymap には、キーが届いていなかった（keymap の中に仕込んだ記録が 1 件も出ないことで確かめた）。単体で行から項目が引けることも、パーサーを直接動かして確かめた（markdownEditor は直さなくてよい）。Alt+P が動いていたのは、外のエディタを相手にプロパティパネルが開いただけだった。
- 直したこと: src/obsidian/nested-keys.ts の commandTarget（フォーカスが .mw-nested の中にあれば、EditorView.findFromDOM でそのエディタを返す）を、commands.ts の editorCheckCallback で使う。既定のキー以外の割り当て（オーナーが変えたキー）も、Obsidian のコマンド経由で同じく中のエディタに効く。nested-keys.ts の keymap は、Obsidian が受け取らないキーのために残した。
- 質問-001 は、オーナーの回答（試して直らなければ止める）の前に直ったので、markdownEditor の task は作らない。
- 全件 E2E で、TASK-14 の影響を受けた tests/obs-e2e/commands.e2e.ts の「準備中です」の確かめ 1 件（会議を始める → すばやく書き留める）を直した。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/features/include-rename.ts（純粋）：planIncludeRename。名前の変更に、include の囲みの中の [[…]] だけを追従させる（パス・名前だけ・.md つき。別名と見出しは残す）。
- src/main.ts：Vault の rename で、索引が新しい名前を取り込んでから applyToFile で書く。nestedEditorExtensions に nestedKeymap を登録。
- src/obsidian/editor-commands.ts（エディタの中のコマンドの表を移した）・nested-keys.ts（キーの表・keymap・commandTarget）。commands.ts は、フォーカスが差し込みの中のエディタにあるとき、そちらを相手に動かす。

## 確かめ方（結果）
- 単体 include-rename.test.ts 7・nested-keys.test.ts 5。npm run test:unit 23 ファイル 263 passed／npm run check 終了コード 0。
- 実機 tests/obs-e2e/include.e2e.ts：6 passing（枠に範囲が出る・題の変更が元のファイルへ・Alt+S／Alt+Shift+S・Alt+P・別タブの書き換えの読み直し・名前の変更への追従）。
- 全件 npm run test:obs（build を含む）：20 ファイル中 19 が通り、commands.e2e.ts の 1 件が TASK-14 で古くなっていた（会議を始める → すばやく書き留める に差し替えて 10 passing）。差し替え後の全件の再実行はしていない。

## 基準とテストの対応
- AC1: include-rename.test.ts ／ AC2〜AC4: include.e2e.ts ／ AC5: include.e2e.ts と nested-keys.test.ts

## 仕様から外れた判断
- 差し込みの中のエディタのキーは、Obsidian が既定のキーを先に受け取るため、keymap だけでは効かない。Obsidian のコマンドの相手を、フォーカスのある中のエディタにした（実装メモの「止まりの解決」）。

## 残っていること
- 見出しの名前の変更への追従（範囲の外）。keymap（nested-keys.ts）は、Obsidian が受け取らないキーのために残してあり、実機で単独に効くことは確かめていない。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-12 00:18・M5）

- 判定: 差し戻し（OK でない必須 2 件）
- 見たもの: 実装メモ（止まりの報告・止まりの解決）・最終要約・質問-001 まで。`git diff 2515873 fef0e58`。`src/features/include-rename.ts`・`src/main.ts` の rename の見張り・`src/obsidian/editor-commands.ts`・`src/obsidian/nested-keys.ts`・`src/obsidian/commands.ts`。`npx vitest run tests/unit/include-rename.test.ts tests/unit/nested-keys.test.ts`（M5 の単体と一緒に）→ 73 passed。`npm run test:obs -- --spec tests/obs-e2e/include.e2e.ts --spec tests/obs-e2e/commands.e2e.ts`（M5 の E2E と一緒に）→ 6 passing・10 passing。
- まとめ: AC1〜AC5 は満たす。原因を Obsidian のホットキーの受け方だと確かめ、このリポジトリの中で直したことも妥当で、実機で通る。全件の E2E のあとに変えたのは `commands.e2e.ts` だけで、そのファイルを動かし直してあるので、全件の記録としても足りる。ただし、文書の決まりで 2 件を直してほしい。オーナーに知らせるべき振る舞いの変化が知らされていない（001）。オーナーの欄に AI が書いている（002）。

#### 001 差し込みの中のエディタのキーについてのお知らせがないことについて（必須）

この issue の説明の「変える場所」（31 行目）は、「キーは表の既定のキー（オーナーが Obsidian のホットキーで変えたものは、中のエディタには反映しない。`## コミュニケーション` に お知らせ として書く）」と決めている。`## コミュニケーション` には質問-001 しかなく、このお知らせがない。
しかも、止まりの解決で作りが変わった。Obsidian のコマンドの相手を中のエディタにした（`commandTarget`）ので、今は**オーナーが変えたキーも中のエディタに効く**。説明の書き方とは逆で、最終要約の「仕様から外れた判断」にだけ書いてある（governance-106 の 3 章の「issue・doc と違うことをしたのに、コミュニケーションにお知らせ・質問がないか」に当たる）。
直し方の案: `### お知らせ-001` を足す。中身は 3 つ。1) Obsidian が既定のキーを先に受け取るので、キーは Obsidian のコマンドを通して、フォーカスのある中のエディタに効くようにした。2) その結果、ホットキーで変えたキーも中のエディタに効く（説明の「既定のキーだけ」とは違う）。3) `nested-keys.ts` の keymap は、Obsidian が受け取らないキーのために残してあり、単独で効くことは確かめていない。コードは変えなくてよい。
OK になる条件: お知らせが `## コミュニケーション` にあり、上の 3 つが書いてある。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: `## コミュニケーション` に `### お知らせ-001` を足した。Obsidian が既定のキーを先に受け取るため Obsidian のコマンドを通して中のエディタに効かせたこと・その結果ホットキーを変えたキーも効くこと（説明の「既定のキーだけ」と違う）・nested-keys.ts の keymap は単独では確かめていないことの 3 つを書いた。コードは変えていない。
- 確認: レビュー-002 で OK。お知らせ-001 に 3 つ（コマンドを通して中のエディタに効かせる・変えたキーも効く・keymap は単独で確かめていない）と、説明の直し方の案がある。

#### 002 質問-001 の `**対応:**` の欄に、AI が書いていることについて（必須）

質問-001 の `**対応:**` の後ろ（188 行目）に「オーナーの回答（…）を受け、原因を調べ直した。…」と書いてある。`git diff 2515873 fef0e58` を見ると、WIP のコミットのときは空で、実装 AI の書き方の文になっている。governance-007 の 4 章（48 行目）は「チェック欄の印と `**対応:**` より下はオーナーの欄。AI は書き換えない」と決めている（例外の `- [x] exception:` にも当たらない）。オーナーの欄に AI の文があると、オーナーが何と答えたのかと AI の記録とが見分けられない。
直し方の案: `**対応:**` の後ろの AI の文を消し、同じ中身は実装メモ（「止まりの解決」にもうある）か、質問-001 の上に足すお知らせに書く。オーナーの答え（「試行錯誤して解決しなければ一時停止して次へ」）がオーナーの欄に残っていないなら、`## コミュニケーション` のお知らせの背景に「オーナーの回答は会話で受けた：…」と事実として書く。A の印は、オーナーが付けたものならそのまま残す。
OK になる条件: `**対応:**` より下に AI の文がなく、オーナーの回答の中身が、オーナーの欄かお知らせの背景のどちらかに残っている。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 質問-001 の `**対応:**` より下の AI の文を消し、空に戻した（A の印はオーナーのものなのでそのまま）。オーナーの会話での回答（「試行錯誤して解決しなかったら一時停止して次の実装に移ってください」）は、お知らせ-001 の背景に事実として書いた。AI の書いた文は、実装メモの「止まりの解決」にもある。今後、`**対応:**` より下には書かない。
- 確認: レビュー-002 で OK。質問-001 の `**対応:**` は空（ファイルの最後の行）で、A の印は残っている。オーナーの会話での回答は、お知らせ-001 の背景に事実として書いてある。

### レビュー-002（2026-11-12 00:22・M5）

- 判定: 合格
- 見たもの: レビュー-001 の 001・002 の反映と、`git show 4c819f2`（issue の md の 3 ファイルだけ。コード・テストの変更なし）。コードが変わっていないので、テストは動かし直していない（レビュー-001 の 73 passed・E2E 6・10 passing のまま）。
- まとめ: 001・002 を確かめて OK にした。新しい指摘はなし。注意: `4c819f2` には、レビュー AI がまだコミットしていなかった TASK-14・TASK-15 の `## レビュー` と状態の変更も入っている。中身はレビュー AI が書いたとおりで変わっていないことを確かめたので、そのままにする（governance-102 の 13 章は、ほかの AI の未コミットの変更を含めないと決めているので、次からは自分の issue のファイルだけを `git add` してほしい）。

## コミュニケーション

### お知らせ-001 差し込みの中のエディタのキーは、オーナーが変えたホットキーにも効くようにしました（説明の「既定のキーだけ」とは違います）

- 背景: 質問-001 のあと、オーナーから会話で「試行錯誤して解決しなかったら一時停止して次の実装に移ってください」という指示を受けた（会話で受けた事実の記録）。調べ直すと、Alt+S・Alt+T が効かない原因は markdownEditor ではなく、Obsidian が既定のキーを自分のホットキーとして先に受け取り、外のエディタを相手に動かすことだった（差し込みの中のエディタには keydown が届かない）。このため markdownEditor の task は作っていない。
- 仮定（この issue の説明の「変える場所」との違い）:
  - 説明は「キーは表の既定のキーだけ（オーナーが Obsidian のホットキーで変えたものは、中のエディタには反映しない）」としていた。
  - 実際の作りは、Obsidian のコマンドの相手を、フォーカスのある差し込みの中のエディタにした（`src/obsidian/commands.ts` の `editorCheckCallback` と `src/obsidian/nested-keys.ts` の `commandTarget`）。そのため、**オーナーが Obsidian のホットキーで変えたキーも、中のエディタに効く**。
  - `nested-keys.ts` の keymap（CodeMirror のキーの割り当て）は、Obsidian が受け取らないキーのために残してあるが、単独で効くことは実機で確かめていない。
- 説明を直すなら: 「変える場所」の該当の文を、「キーは Obsidian のコマンドを通して、フォーカスのある中のエディタに効く（ホットキーを変えたら、そのキーが中のエディタにも効く）」に直す。

### 質問-001 差し込みの中のエディタで Alt+S・Alt+T が何も変えません。markdownEditor 側を直しますか？ #important

- 問題: 差し込みの枠の中のエディタで、Alt+P は動きますが、Alt+S（状態を次へ）と Alt+T（リストとタスク）は、カーソルをタスクの行に置いても何も変わりません。実機の E2E（`tests/obs-e2e/include.e2e.ts` の Alt+S の確かめ）が、このために失敗しています。
- してほしいこと: markdownEditor の差し込みの中のエディタの修正（`src/include/nested.ts` の中のエディタで、カーソルの行から項目が引けない原因の調査）を、markdownEditor の task にするか決めてください。
- 背景: キーは `nestedEditorExtensions` 経由で中のエディタまで届いています（Alt+P が動く）。Alt+S・Alt+T は、markdownEditor の関数がカーソルの行にタスクを見つけられないときの動き（何もしない）と合います。推測: 中のエディタの文書モデルの行の対応。このリポジトリからは markdownEditor を直せません。
- 仮定: 対応がなければ、この task を `In Progress` のまま止め、AC5 の Alt+S の確かめを残して、次の作業に進みません。
- 選択肢:
  - [x] A. markdownEditor 側に task を作って直す（推奨: 原因が markdownEditor の中のエディタにある疑いが強い）
  - [ ] B. この task の AC5 から Alt+S の確かめを外し、Alt+P だけにする

**対応:**
