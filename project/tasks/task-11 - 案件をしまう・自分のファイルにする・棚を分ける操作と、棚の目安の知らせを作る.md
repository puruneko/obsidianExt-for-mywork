---
id: TASK-11
title: 案件をしまう・自分のファイルにする・棚を分ける操作と、棚の目安の知らせを作る
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 12:47'
labels:
  - shelf
  - 'review:approved'
milestone: m-3
dependencies:
  - TASK-10
references:
  - doc-20
  - doc-21
priority: medium
type: task
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 棚が膨らむ・探す・迷うの 3 つの困りを、決まりではなくボタンで補う（元の spec の 5.1.1）。しまうのは手動（勝手に動かさない。P5）。

**今の状態**: TASK-10 まで。markdownParser の `extractSection`・`rewriteLinks` がある。

**変える場所**:
- `src/features/shelf.ts`（新規）・`src/obsidian/shelf-ops.ts`（新規。右クリックの「しまう」「自分のファイルにする」。棚の目安の知らせは、obsidianExt の小さな CodeMirror の拡張（棚のファイルのとき、1 行目の前にブロックのウィジェット））・`src/obsidian/modals/split.ts`（新規）。
- テスト（新規）：`tests/unit/shelf.test.ts`・`tests/obs-e2e/shelf.e2e.ts`。

**場合分け**:
- 「しまう」は、閉じた案件（`##終了`）の見出し 1 の行の右クリックにだけ出す。閉じていない案件・棚の外の見出しには出さない。
- 完了の棚 `案件/完了/<棚の名前>.md` がなければ作る（中身は移す案件だけ）。あれば最後に空行 1 つと案件を足す。
- リンクの書き直しは、Vault の全部の md（移すもとの棚を含む）が対象。リンクがなければ何もしない。
- 「自分のファイルにする」で `案件/<案件名>.md` がすでにあれば「同じ名前のファイルがあります」を出して何もしない。
- 「分ける」の知らせは、開いている（閉じていない）案件の数が `shelfOpenLimit` を**超えた**とき（10 件では出さず、11 件で出す）。案件の一覧で何も選ばずに決めたら何もしない。新しい棚の名前の決まりは TASK-10 と同じ。
- どの操作も、1 つのファイルの変更は 1 回の `applyToFile`。途中で失敗したら、それより後のファイルは変えず、Notice「<ファイル> を書き換えられませんでした」を出す（すでに変えたファイルは戻さない。その旨も Notice に書く）。

**範囲の外**: 見出しの名前の変更に追従すること（作らない）。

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

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 11 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `planArchive(index, project)`（純粋。`src/features/shelf.ts`）が、閉じた案件の範囲を元の棚から消す変更・`案件/完了/<棚>.md` の末尾に足す文字・Vault のほかのファイルのリンクを書き直す変更（ファイルごと）を返す（単体 `tests/unit/shelf.test.ts`。fixture の「古い案件」と、それへのリンクを書いたテストの md）
- [x] #2 `planSplitOut(index, project)` が、案件を `案件/<案件名>.md` へ移す変更と、元の場所に残す include の囲みの文字を返す（単体）
- [x] #3 Obsidian で、閉じた案件の見出し 1 の右クリック「しまう」で、案件が `案件/完了/社内システム.md` に移り、ほかのファイルのリンクが `[[案件/完了/社内システム#古い案件]]` になる（Obsidian 実機 `tests/obs-e2e/shelf.e2e.ts`）
- [x] #4 開いている案件が 11 ある棚を開くと、棚の最初の行の上に灰色で「開いている案件 11 件 ・ 分ける」が出る。押すと案件の一覧が出て、2 つ選んで「新しい棚」に「分けた棚」と打つと、`案件/分けた棚.md` に 2 つが移る（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 21:20）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. src/features/shelf.ts（planMove・planArchive・planSplitOut・shelfNoticeText）と単体テスト tests/unit/shelf.test.ts
2. src/obsidian/shelf-ops.ts（しまう・自分のファイルにする・分ける。順番：ほかのファイルのリンク → 移す先 → 元の棚。1 ファイル 1 回の applyToFile、失敗したら後は変えず Notice）と modals/split.ts
3. 棚の目安の知らせ（CodeMirror の拡張。1 行目の前のブロックのウィジェット）・右クリックの項目のつなぎ（commands.ts）
4. tests/obs-e2e/shelf.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 「しまう」「分ける」は、planMove（同じ棚の案件 1 つ以上を、ある棚へ移す計画）を共通にした。planArchive は完了の棚への、分けるは新しい棚への呼び出し。planArchive の appendTo.text は足す文字だけで、完了の棚がすでにあるときの空行は、実行側が appendBlock（TASK-10）で決める。
  - 理由: issue の planArchive の型は appendTo.text だけで、棚の中身（改行の終わり方）を持たない。
- 判断: リンクの書き直しは、元の棚の中にあるものも含める。移す案件の範囲の中のリンクは、移す文字（moved）の中で書き直し、範囲の外のリンクは元の棚の 1 回の変更（removeFrom.changes）に入れる（範囲を消す変更と重ならないため）。
- 判断: 棚の名前だけのリンク（[[社内システム#古い案件]]）は、そのファイルから元の棚を指せるとき（VaultIndex.findFile が元の棚を返すとき）だけ書き直す。別のフォルダの同じ名前のファイルを指すものは書き直さない。書き直した後は、パスの形（[[案件/完了/社内システム#古い案件]]）になる（AC3）。
- 判断: 実行の順番は、ほかのファイルのリンク → 移す先 → 元の棚（案件を消すのは最後）。途中で失敗しても案件は消えない。失敗したら、後のファイルは変えず、Notice「<ファイル> を書き換えられませんでした（すでに書き換えた … は戻していません）」。書く前に、開いているエディタの文字を索引に入れ直す（保存前の編集で位置がずれないため）。
- 判断: 「自分のファイルにする」は、リンクの書き直しをしない（issue の planSplitOut の型に links がない）。元の場所には差し込みの囲みを 1 つ残す。範囲の後ろに空行があれば、囲みの後ろにも 1 つ残す。ファイルの名前に使えない文字（\ / : * ? " < > |）が案件の名前にあれば、Notice を出して何もしない。
- 判断: 棚の知らせは、棚のファイルのとき、開いている案件が shelfOpenLimit を超えたら、最初の行の上のブロックのウィジェット（CodeMirror の StateField。docField を読む）。「分ける」の文字だけを押せる。目安の設定を変えたあとの再描画は、次の編集（文字の変更）のとき。
- 注意: 「分ける」の画面で何も選ばずに決めると、Notice「案件が選ばれていません」を出して閉じる（何も変えない）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/features/shelf.ts（純粋）：planMove（共通）・planArchive・planSplitOut・archivePathOf・ownFilePathOf・includeBlockOf・shelfNoticeText。
- src/obsidian/shelf-ops.ts：archiveProject（しまう）・ownFile（自分のファイルにする）・openSplit／splitShelf（分ける）・runSteps（1 ファイル 1 回の applyToFile、失敗したら後は変えず Notice）・syncOpenFiles。modals/split.ts（案件の一覧のチェックと新しい棚の名前）。
- src/obsidian/shelf-notice.ts：棚の最初の行の上に灰色で「開いている案件 n 件 ・ 分ける」を出す CodeMirror の拡張（main.ts で登録）。src/obsidian/commands.ts：右クリックの「しまう」「自分のファイルにする」をつないだ。src/styles.css に形。templates.ts の ensureFolders を export。

## 確かめ方（結果）
- 単体 tests/unit/shelf.test.ts：14 passed。npm run test:unit 17 ファイル 184 passed／npm run check 終了コード 0。
- 実機 tests/obs-e2e/shelf.e2e.ts：10 passing（右クリックの項目・しまう＋リンク・2 つ目の追記・自分のファイルにする・同じ名前のファイル・10 件で出ない・11 件の知らせの位置と文字・何も選ばない・2 つ選んで分ける・同じ名前の棚）。
- 全件（M4 の最後に 1 回）：npm run test:unit 19 ファイル 217 passed／npm run check 終了コード 0／npm run test:obs（build を含む）終了コード 0・17 ファイルすべて通過。

## 基準とテストの対応
- AC1・AC2: shelf.test.ts ／ AC3・AC4: shelf.e2e.ts

## 仕様から外れた判断
- 「自分のファイルにする」では、ほかのファイルのリンクを書き直さない（issue の planSplitOut の型に links がないため。お知らせ-001）。

## 残っていること
- 見出しの名前の変更への追従（範囲の外）。棚の目安の設定を変えたときの知らせの再描画（次の編集で更新。設定画面は TASK-19）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 21:46・M4）

- 判定: 合格（指摘なし）
- 見たもの: 実装メモ・最終要約・お知らせ-001 まで。`src/features/shelf.ts`・`src/obsidian/shelf-ops.ts`・`src/obsidian/shelf-notice.ts`・`src/obsidian/modals/split.ts`。`npx vitest run tests/unit/shelf.test.ts`（M4 の単体と一緒に）→ 88 passed。`npm run test:obs -- --spec tests/obs-e2e/shelf.e2e.ts`（M4 の E2E と一緒に）→ 10 passing。
- まとめ: AC1〜AC4 を満たす。plan の「レビューで見ること」のリンク：「しまう」は単体と実機で、名前だけのリンク・パスのリンク・別名・元の棚の中のリンクが `[[案件/完了/社内システム#古い案件]]` の形になり、別の案件へのリンクと別のフォルダの同じ名前のファイルは書き直さないことを確かめている。「分ける」は「しまう」と同じ `planMove` を使い（`shelf-ops.ts:137`）、元の棚の中のリンクの書き直しは `shelf.test.ts` の planMove のテストで確かめている。plan の実装の注意（ファイルごとに `applyToFile`）は `runSteps` で守っていて、案件を消すのを最後にしているので、途中で失敗しても案件は消えない。「自分のファイルにする」でリンクを書き直さないことは、doc-20 の 3 章（自分のファイルにする）にもリンクの書き直しがなく、お知らせ-001 でオーナーに知らせてあるので受け入れる。

## コミュニケーション

### お知らせ-001 「自分のファイルにする」では、ほかのファイルのリンクを書き直していません

- 背景: 「しまう」「分ける」は、Vault の全部のファイルの `[[元の棚#案件名]]` を書き直しますが、「自分のファイルにする」の計画（`planSplitOut`）の型には、リンクの書き直しがありません。そのため、ほかのファイルにある `[[社内システム#勤怠システムの更新]]` は、自分のファイルにした後も元の棚を指したままです（元の棚の見出しは、差し込みの囲みに替わっています）。
- 仮定: issue の型のとおり、リンクの書き直しをせずに作りました。書き直す形（`[[勤怠システムの更新#勤怠システムの更新]]` への書き直し）にしたいときはお知らせください。
