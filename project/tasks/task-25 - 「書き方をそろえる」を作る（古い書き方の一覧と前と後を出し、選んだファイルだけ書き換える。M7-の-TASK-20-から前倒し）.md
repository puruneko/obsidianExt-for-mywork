---
id: TASK-25
title: 「書き方をそろえる」を作る（古い書き方の一覧と前と後を出し、選んだファイルだけ書き換える。M7 の TASK-20 から前倒し）
status: Done
assignee: []
created_date: '2026-11-11 08:08'
updated_date: '2026-11-11 10:21'
labels:
  - commands
  - 'review:approved'
milestone: m-1
dependencies:
  - TASK-4
references:
  - doc-20
  - doc-21
  - doc-22
priority: high
type: task
ordinal: 25000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 段階 1 の終わり（M2 のあと）に、オーナーが自分の Vault で 1 週間使う（全体の計画の「段階の終わりに」）。今の Vault の md には古い書き方（`@due`・`@schedule`・`#close`・`2026/11/6` など）が残っているかもしれず、そのままでは案件ボード・チップ・カレンダーに出ないものが出て、試用の振り返り（① 上司に聞かれてすぐ答えられたか ② 空欄のまま進んだタスクは減ったか）が正しく測れない。そこで「書き方をそろえる」を、もとの M7 の TASK-20 から M2 に前倒しした（2026-11-11 のオーナーの指示。品質レポートの中-2）。直し方が 1 つに決まるものだけを、選んだファイルだけ書き換える（元の spec の 5.4）。

**今の状態**: TASK-4 まで。コマンドの一覧に「書き方をそろえる」があり、今は「準備中です」を出すだけ（TASK-4）。markdownParser の `planNormalize`（M7）は合格している。

**変える場所**:
- `src/obsidian/modals/normalize.ts`（新規）：Obsidian の `Modal`。左にファイルの一覧（パスの順・各ファイルの件数・チェック欄）、右に選んだファイルの前と後（`before` → `after` の行の一覧と `reason`）、下に「書き換える」と「閉じる」。
- `src/features/normalize.ts`（新規。純粋）：`planNormalizeAll(index: VaultIndex): { path: string; edits: NormalizeEdit[] }[]`（`index.paths()` の順に `planNormalize(index.doc(path))` をし、候補のあるファイルだけを返す）。
- `src/obsidian/commands.ts`：「書き方をそろえる」のコマンドの中身を、この画面を開くことにする（「準備中です」をやめる）。
- 書き換え：チェックを付けたファイルごとに、そのファイルのすべての候補の `change` を `applyToFile(app, path, changes)` で 1 回の変更として当てる（候補を 1 件ずつは選ばない）。
- テスト（新規）：`tests/unit/normalize.test.ts`・`tests/obs-e2e/normalize.e2e.ts`。テスト用の Vault に、古い書き方の md を 1 つ足す（`tests/obs-e2e/vault/古い書き方.md`。下の例の 3 行を含む）。

**場合分け**:
- 直す候補が 1 つもなければ、画面を開かず Notice「直すところはありません」だけ。
- 何も選ばずに「閉じる」・Esc なら、何も変えない。
- 書き換えたあと、Notice「<n> 個のファイルを書き換えました」。開いているファイルは、そのエディタに当たる（`applyToFile` の決まり。Ctrl+Z で戻せる）。
- 例（`古い書き方.md`）：`  - @due: 2026/11/6` → `  - @期限: 2026-11-06`、`# 旧案件 #close` → `# 旧案件 ##終了`、`  - @schedule: 2026.11.10` → `  - @実施日時: 2026-11-10`。題の中の日付（「11/6まで!!」）は候補に出ない。

**範囲の外**: 推測が要る書き方の直し（題の中の日付・時刻・曜日。候補にも出さない）。自動で直すこと（勝手には動かない）。オーナーの Vault を読むこと（テストは `tests/obs-e2e/vault/` だけ）。すばやく書き留める・メモ帳・小タスク一覧（TASK-20 のまま）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.12 すばやく書き留める・書き方をそろえる」から**

- **書き方をそろえる**：Vault の全部の md で `planNormalize` をし、直す候補のあるファイルの一覧（ファイルごとに件数・前と後）を出す。選んだファイルだけを書き換える。何も選ばずに閉じれば、何も変えない（元の spec の 5.4）。

**写し：元の spec の 5.4（書き方をそろえる）**

- 古い書き方のうち、**直し方が 1 つに決まるものだけ**を新しい書き方に直す。対象は、古いプロパティの名前（`@due` → `@期限` など）・`#close` → `##終了`・メタ行の日付の書き方（`2026/11/6` → `2026-11-06`）。題の中の日付（「11/6まで!!」）・時刻・曜日のように**推測が要るものは、候補にも出さない**。前と後を並べて見せ、選んだファイルだけを書き換える。勝手には動かない。

**写し：markdownParser の `dist/normalize/normalize.d.ts`**

```ts
export interface NormalizeEdit { line: number; before: string; after: string; reason: string; change: TextChange }
/** 書き方をそろえる候補。上から順（行の番号の順）。
 * 古い名前（@schedule・@plan・@due・@done・@完了日 → 新しい名前、@purpose・@目的・@condition・@完了イメージ → @ゴール）、
 * 見出しの末尾の #close → ##終了、メタ行（時間・DONE）の値の日付の YYYY/M/D・YYYY.M.D → YYYY-MM-DD。
 * 1 つの行は 1 件にまとめる。表にないもの（@priority・@tags・題の中の日付など）は、候補にも出さない。 */
export declare function planNormalize(doc: MdDocument): NormalizeEdit[];
```

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 25 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `planNormalizeAll(index)`（純粋。`src/features/normalize.ts`）が、テスト用の md（`古い書き方.md` と markdownParser の fixture 4 つ）のうち、候補のあるファイルだけを、パスの順に、`planNormalize` の候補つきで返す。説明の例の 3 行が候補になり、題の中の日付は候補にならない（単体 `tests/unit/normalize.test.ts`）
- [x] #2 Obsidian で「書き方をそろえる」を動かすと、古い書き方のあるファイルの一覧（件数）が出て、ファイルを選ぶと右に前と後（`before` → `after`）が出る。直す候補がないときは画面を開かず「直すところはありません」だけ出る（Obsidian 実機 `tests/obs-e2e/normalize.e2e.ts`）
- [x] #3 1 つのファイルにチェックを付けて「書き換える」と、そのファイルだけが変わり（ほかの md は 1 字も変わらない）、開いているときは Ctrl+Z の 1 回で元に戻る。何も選ばずに閉じると、何も変わらない（Obsidian 実機）
- [x] #4 単体の全件・型（エラー 0 件）・ビルド・Obsidian 実機の E2E の全件が、確かめのコマンドで終了コード 0 で終わる
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 19:00）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分はログを読む（再実行しない）。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、最初のエラー行から原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. src/features/normalize.ts（planNormalizeAll）と tests/unit/normalize.test.ts
2. テスト用 Vault に 古い書き方.md を足す（index の案件数が変わらないか確かめる）
3. src/obsidian/modals/normalize.ts（Modal）と commands の中身、書き換え時は生のエディタ・ファイルの文字から計画し直して applyToFile
4. tests/obs-e2e/normalize.e2e.ts
5. 全件 → AC・final-summary
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 書き換える直前に、planNormalize を「いまの文字」（開いていればエディタの文字、なければ Vault のファイル）で計画し直して当てる（src/obsidian/apply.ts の readCurrentText）。索引の文字が保存前の編集より古いと位置がずれるため（TASK-2 のお知らせ-001 の対策の 1 つ目）。画面に出す前と後は索引の文字から作る。
- 判断: 「書き換える」は、チェックが 1 つもないと押せない（disabled）。説明の「何も選ばずに閉じる」の確かめは、この状態から閉じる。
- 判断: 候補の確認画面は Obsidian の Modal。左の行を押すと右に前と後、チェック欄は別（押してもプレビューは変わらない）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/features/normalize.ts：planNormalizeAll（純粋）。
- src/obsidian/modals/normalize.ts：NormalizeModal（左に一覧・件数・チェック欄、右に前と後、下に書き換える・閉じる）。src/obsidian/apply.ts：readCurrentText。src/obsidian/commands.ts：「書き方をそろえる」の中身（候補がなければ Notice）。src/styles.css：画面の CSS（--mw- の変数だけ）。
- tests/obs-e2e/vault/古い書き方.md（説明の 3 行＋題の中の日付）。

## 確かめ方（結果）
- 単体 tests/unit/normalize.test.ts：6 passed。npm run test:unit 8 ファイル 52 passed／check 終了コード 0／build 終了コード 0
- 実機 tests/obs-e2e/normalize.e2e.ts：4 passing（一覧と前後・何も選ばず閉じる・書き換え＋ほかの md が不変＋取り消し 1 回で戻る・候補なしの Notice）。npm run test:obs 全件 終了コード 0

## 基準とテストの対応
- AC1: normalize.test.ts ／ AC2・3: normalize.e2e.ts ／ AC4: 上の全件

## 仕様から外れた判断
- なし（細かい判断は実装メモ）。

## 残っていること
- 候補が出るのは、parser の planNormalize の範囲だけ（古い名前・#close・メタ行の日付）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 19:21・M2）

- 判定: 合格（指摘なし）
- 見たもの: 実装メモ・最終要約まで。`src/features/normalize.ts`・`src/obsidian/modals/normalize.ts`・`src/obsidian/apply.ts` の `readCurrentText`・`tests/obs-e2e/vault/古い書き方.md`。`npx vitest run tests/unit/normalize.test.ts`（M2 の単体と一緒に）→ 67 passed。`npm run test:obs -- --spec tests/obs-e2e/normalize.e2e.ts`（M2 の E2E と一緒に）→ 4 passing。E2E のあと、テスト用 Vault に git の差分なし。
- まとめ: AC1〜AC4 を満たす。plan の「レビューで見ること」の選ばなかったファイルは、`apply()` がチェックしたパスだけを書き換え、E2E がほかの md が 1 字も変わらないことを確かめている。何も選ばないと「書き換える」が押せず、閉じても変わらない。書き換える直前の文字から計画し直す判断は、TASK-2 のお知らせ-001 のずれへの対策として妥当。
