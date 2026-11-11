---
id: TASK-10
title: 新しい案件を作成（棚を選ぶ）と、テンプレートのプリセット・フォルダ・コマンドを作る
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 12:47'
labels:
  - template
  - 'review:approved'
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
- [x] #1 `projectTemplate(name, settingsText?)`（純粋。`src/features/templates.ts`）が、設定のファイルがないとき、元の spec の A3 の形の `{{案件名}}` を名前にした文字を返す。5 つのプリセット（案件・区切り・依頼・リマインド・会議の見出し）の文字が doc-20 の 1.8 と元の spec の A3 の 9 のとおり（単体 `tests/unit/templates.test.ts`）
- [x] #2 Obsidian で「新しい案件を作成」→「展示会の準備」→ 棚「案件/社内システム.md」で、その棚の末尾に案件が入り、棚が開いて、カーソルが `- @ゴール: ` の値の位置に来る（Obsidian 実機 `tests/obs-e2e/new-project.e2e.ts`）
- [x] #3 棚の候補に「新しい棚…」があり、選んで「イベント」と打つと `案件/イベント.md` ができて、そこに入る。同じ名前の案件があると「同じ名前の案件があります」が出て作らない（Obsidian 実機）
- [x] #4 設定のテンプレートのフォルダに `日報.md` を置くと、コマンド「テンプレート：日報を入れる」が増え、空白の行の右クリックの「テンプレートを入れる ▸」にも出る（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 21:12）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. src/features/templates.ts（PRESETS・projectTemplate・appendProject・validateProjectName・shelfChoices・presetsWith）と単体テスト
2. src/obsidian/modals/new-project.ts（名前・棚の選択・新しい棚の名前）
3. src/obsidian/templates.ts（テンプレートのフォルダを読み、コマンドを動的に足す。プリセットごとのコマンド、右クリックのテンプレートを入れる ▸）と commands.ts・main.ts のつなぎ
4. tests/obs-e2e/new-project.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 新しい案件の書き込みは、棚の最後の文字の後に「改行が合わせて 2 つ（最後が改行で終わっていなければ改行 1 つ＋空行 1 つ）」になるまで改行を足して入れる。すでに空行で終わっていれば足さない（空の棚は block だけ）。
  - 理由: issue の「足す位置」は『改行で終わっていなければ改行を 1 つ、さらに空行を 1 つ』とだけ書き、改行で終わっているときの扱いがない。空行を重ねない方が、棚の見た目が崩れない。
  - 選ばなかった案: 常に空行 1 つを足す（すでに空行で終わるファイルで空行が 2 つ並ぶ）。
- 判断: カーソルの移動は、案件の見出しの行の頭にカーソルを置いてから markdownEditor の nextEmptyField を呼ぶ。このとき markdownEditor が「値を書く位置の前の空白」を 1 つ足すので、できた棚の `- @ゴール:` が `- @ゴール: `（末尾に空白 1 つ）になる。AC2 の「`- @ゴール: ` の値の位置」と合う。
  - 選ばなかった案: 自前でカーソルを計算する（markdownEditor の決まりとずれる）。
- 判断: 案件のプリセットを「テンプレート：案件を入れる」で入れるときは、名前を聞く小さな画面（NewProjectModal の棚なし）を出し、{{案件名}} を置き換える。見出し 1 の中（カーソルより上に見出し 1 がある）なら「見出しの段を 1 つ下げますか？」（下げる／そのまま）を聞く。
  - 理由: doc-20 の 1.8・A3 の 11 に「見出しの段を 1 つ下げますか？」がある。名前は、置き換える先がないと # の後が空の見出しになるため。
- 判断: コマンドの表の「テンプレート：<名前>を入れる」（id insert-template）は、一覧から選んで入れる選択画面にした。プリセットごと・テンプレートのフォルダの md ごとのコマンドは `insert-template:<名前>`（名前は「テンプレート：<名前>を入れる」）として動的に足し、フォルダのファイルが増減・変更したら足し直す（なくなった名前は app.commands.removeCommand で外す）。
- 判断: テンプレートのフォルダは、設定 templateFolder の直下だけでなく下の階層の md も読み、名前は拡張子を除くファイルの名前。設定画面（TASK-19）が決まるまでは、設定の値を直接変える。変えたあとは plugin.templates.reload() を呼ぶ（設定画面で呼ぶ）。
- 注意: コマンドの名前は、Obsidian が「mywork: 」を前に付けて出す。実機の確かめもそれで比べた。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/features/templates.ts（純粋）：PRESETS（5 つ）・projectTemplate・templateEntries（フォルダの md を重ねる）・demoteHeadings・validateProjectName・shelfChoices・pushRecentShelf・newShelfPath・appendBlock。
- src/obsidian/modals/new-project.ts（名前・棚・新しい棚の名前）・choice.ts（見出しの段を下げるかの 2 択）。src/styles.css に画面の形。
- src/obsidian/templates.ts：runNewProject（棚の最後に足す・新しい棚を作る・recentShelves・開いて最初の空欄へ）、insertTemplate（markdownEditor の insertTemplateText。案件は名前を聞き、見出し 1 の中なら段を聞く）、Templates（テンプレートのフォルダの読み込み・見張り・コマンドの足し直し）。
- src/obsidian/commands.ts：コマンド new-project・insert-template（選ぶ画面）・右クリック「テンプレートを入れる ▸」の子（テンプレートの名前）。src/bridge/menu.ts の MenuAction に name を足した。src/main.ts：plugin.templates。

## 確かめ方（結果）
- 単体 tests/unit/templates.test.ts：32 passed。npm run test:unit 16 ファイル 170 passed／npm run check 終了コード 0／npm run build 終了コード 0。
- 実機 tests/obs-e2e/new-project.e2e.ts：11 passing（名前の確かめ・棚の候補の並び・同じ名前の案件・棚への足し方とカーソル・新しい棚・同じ名前の棚・プリセットのコマンド・日報.md の追加と削除・右クリックの子のメニュー・案件のテンプレートの名前と段の質問）。
- 全件（M4 の最後に 1 回）：npm run test:unit 19 ファイル 217 passed／npm run check 終了コード 0／npm run test:obs（build を含む）終了コード 0・17 ファイルすべて通過。

## 基準とテストの対応
- AC1: templates.test.ts ／ AC2・AC3・AC4: new-project.e2e.ts

## 仕様から外れた判断
- 案件のプリセットを入れるとき、名前を聞く（実装メモ。お知らせ-001）。

## 残っていること
- 設定画面でのテンプレートのフォルダ・案件のテンプレートのファイルの変更（TASK-19。変えたあと plugin.templates.reload() を呼ぶ）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 21:46・M4）

- 判定: 合格（指摘なし）
- 見たもの: 実装メモ・最終要約・お知らせ-001 まで。`git diff db5c0fd..33c50c3`（M4 の 4 件）。`src/features/templates.ts`・`src/obsidian/templates.ts`・`src/obsidian/modals/new-project.ts`・`choice.ts`・`src/obsidian/commands.ts`。`npm run build` → 終了コード 0。`npx vitest run tests/unit/templates.test.ts`（M4 の単体 5 ファイルと一緒に）→ 88 passed。`npm run check` → 終了コード 0。`npm run test:obs -- --spec tests/obs-e2e/new-project.e2e.ts`（M4 の E2E と一緒に）→ 11 passing。E2E のあと、テスト用 Vault に git の差分なし。
- まとめ: AC1〜AC4 を満たす。AC3 の「同じ名前の案件があります」（`src/obsidian/templates.ts:76`）と説明の「同じ名前の棚があります」（`:84`）を両方作っている。判断（空行を重ねない足し方・カーソルは markdownEditor の `nextEmptyField`・テンプレートのコマンドを足し直す）は理由と選ばなかった案があり妥当。案件のプリセットで名前を聞くことは、doc-20 に書かれていない振る舞いだが、お知らせ-001 でオーナーに知らせてある。新しい棚を作るとき `newShelfPath` を TASK-11 の「分ける」と共通に使っている。

## コミュニケーション

### お知らせ-001 案件のテンプレートを「テンプレート：案件を入れる」で入れるときは、案件の名前を聞いて、見出し 1 の中なら段を聞きます

- 背景: doc-20 の 1.8（元の spec の A3 の 9・11）は、案件のプリセットを「その場所に入れる」とし、入れた場所が見出し 1 の中なら「見出しの段を 1 つ下げますか？」と聞くとだけ書いています。案件の名前を聞くことは書かれていませんが、名前がないと `# ` の後が空の見出しになります。
- 仮定: 案件のプリセット（と、テンプレートのフォルダの「案件.md」）を入れるときは、名前だけを聞く小さな画面を出して `{{案件名}}` を置き換えます。見出し 1 の中（カーソルより上に見出し 1 がある）なら「見出しの段を 1 つ下げますか？」（下げる／そのまま）を聞きます。名前を聞かない形にしたいときはお知らせください。
