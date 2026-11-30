---
id: TASK-103
title: ガントのツリーのいちばん上に md ファイルの行（<パス>#file）を出し、設定 gantt.showFileRows（既定 ON）を足す
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 02:42'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - unit
  - 'review:approved'
milestone: m-33
dependencies:
  - TASK-102
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - src/bridge/gantt.ts
  - src/obsidian/views/GanttView.ts
  - src/settings/settings.ts
  - src/obsidian/setting-tab.ts
  - tests/unit/bridge-gantt.test.ts
priority: high
ordinal: 103000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-29「# ganttchart」）「ツリーの階層を１つ追加し、案件の所属する md ファイルを表示するようにして（最上部）。また、これの表示非表示を設定で変更できるようにして。既定値は表示」。ganttchart M50（TASK-44）が `GanttRow.isFile?: boolean` の行を描く（ツリーはファイルのアイコンと太字のパス・時間の軸は上の線だけ・たためる）。このリポジトリは **ファイルの行を作り、設定 `gantt.showFileRows`（既定 ON）と設定タブの欄を足す**。

**着手の前に確かめること**: TASK-102 が Done（`grep -c "function shelfRows" src/bridge/gantt.ts` が 1）。`grep -c "isFile" ../ganttchart-for-mywork/dist/types.d.ts` が 1 以上。`grep -n "export function toGanttRows(index: VaultIndex, mode: GanttMode, clock: Clock)" src/bridge/gantt.ts` が 1 件（160 行目付近）。`grep -n "toGanttRows(plugin.index.index, mode, clock)" src/obsidian/views/GanttView.ts` が 1 件（196 行目付近）。`grep -n "gantt: { writeTarget" src/settings/settings.ts` が 2 件（55・82 行目）。

**今の状態（2026-11-29 に確かめた）**:
- `src/bridge/gantt.ts` 160〜162 行目 `toGanttRows(index, mode, clock)` = `buildGanttRows(…).map(ロックの印)`。行の id は `taskKey(path, line)`（`<パス>#<行>`）。`parseTaskKey(id)`（`src/bridge/dashboard.ts` 53 行目）は最後の `#` の後ろが整数でなければ null（`<パス>#file` は null）。
- 単体 `tests/unit/bridge-gantt.test.ts` は `toGanttRows(index, mode, clock)`（引数 3 つ）で、案件の行が depth 0 の形を確かめている（32〜60 行目ほか）。
- `src/obsidian/views/GanttView.ts` 196 行目 `const rows: GanttRow[] = toGanttRows(plugin.index.index, mode, clock)`。212〜226 行目 `contextMenu`（`t.type !== 'row'` なら `[]`。「ここを期限にする」はどの行にも出し、ロックは `parseTaskKey` が読めるときだけ）。243〜246 行目 `onOpen`（`parseTaskKey` が読めるときだけ `openAtLine`）。
- `src/settings/settings.ts` 55 行目 `gantt: { writeTarget: 'plan' | 'schedule'; scale: …; look: GanttLookSetting }`・82 行目 `gantt: { writeTarget: 'plan', scale: 'day', look: {} },`。
- `src/obsidian/setting-tab.ts` 463〜493 行目 `ganttLook`（小見出し「ガントの見た目」と 3 つの数の欄）。
- ganttchart の決まり（survey 1.3・ganttchart TASK-44。読むだけ）: ファイルの行は `kind: 'group'`・`shape: null`・`state: null`・`plan`・`schedule`・`due` は null・`isFile: true`、id `<パス>#file`、題は `.md` を除いたパス。下の案件は `parentId: '<パス>#file'`・depth が 1 増える。

**すること**:
1. `src/bridge/gantt.ts`:
   - 型を足す: `export interface GanttRowOptions { /** ツリーのいちばん上にファイルの行を出す（設定 gantt.showFileRows） */ showFileRows?: boolean }`（特別なファイルの案件の設定は、行を作る前の案件の選び方で効かせるので、ここには入れない。TASK-104）。
   - `toGanttRows(index, mode, clock, opts: GanttRowOptions = {})` にする（省いたら今と同じ。既存の単体テストを変えないため）。`buildGanttRows` の結果に、`opts.showFileRows === true` なら `withFileRows(rows)` をかけてから、今のロックの印の `map` をかける。
   - 新しい純粋な関数（export して単体で確かめる）:
     ```ts
     /** ファイルの行の id（`<パス>#file`）。parseTaskKey は読めない（ロック・期限のメニューを出さない） */
     export const fileRowId = (path: string): string => `${path}#file`
     /** ファイルの行の id なら、そのパス。ほかは null */
     export function fileOfRowId(id: string): string | null {
       return id.endsWith('#file') ? id.slice(0, -'#file'.length) : null
     }
     /**
      * 行をファイルごとにまとめ、まとまりの先頭にファイルの行（isFile）を入れる。中の行は depth を 1 増やし、
      * いちばん上の行（parentId が null）の親をファイルの行にする。ファイルの順は、行に最初に出た順（TASK-103）
      */
     export function withFileRows(rows: GanttRow[]): GanttRow[] {
       const byPath = new Map<string, GanttRow[]>()
       // id が <パス>#<行> の形でない行（今は作られない）は、ファイルの行の外に、最後にそのまま足す
       const other: GanttRow[] = []
       for (const r of rows) {
         const path = parseTaskKey(r.id)?.path
         if (path === undefined) {
           other.push(r)
           continue
         }
         const list = byPath.get(path) ?? []
         list.push(r)
         byPath.set(path, list)
       }
       const out: GanttRow[] = []
       for (const [path, list] of byPath) {
         const id = fileRowId(path)
         out.push({ id, parentId: null, depth: 0, kind: 'group', title: path.replace(/\.md$/, ''), shape: null, state: null, plan: null, schedule: null, due: null, isFile: true })
         for (const r of list) out.push({ ...r, depth: r.depth + 1, parentId: r.parentId ?? id })
       }
       return [...out, ...other]
     }
     ```
2. `src/settings/settings.ts`: `gantt` の型に `showFileRows: boolean`、既定に `showFileRows: true`（`look: {}` の後ろ）。
3. `src/obsidian/views/GanttView.ts`:
   - 196 行目を `toGanttRows(plugin.index.index, mode, clock, { showFileRows: settings.gantt.showFileRows })` にする（`settings` は 195 行目の `const settings = plugin.settings`）。
   - `contextMenu` の最初を `if (t.type !== 'row' || fileOfRowId(t.id) !== null) return []` にする（ファイルの行は期限・ロックのメニューを出さない）。
   - `onOpen` の最初に `const file = fileOfRowId(id); if (file !== null) { void openAtLine(this.app, file, 0); return }`（ファイルの行のダブルクリックで、そのファイルの先頭を開く）。
4. `src/obsidian/setting-tab.ts` の `ganttLook` の `for` の後ろ（関数の最後）に `this.switchRow(el, { id: 'ganttShowFileRows', name: 'ファイルの行を出す', desc: 'ガントのツリーのいちばん上に、案件の md ファイルの行を出します', value: this.s.gantt.showFileRows, apply: (on) => (this.s.gantt.showFileRows = on) })`。
5. 単体（`tests/unit/bridge-gantt.test.ts`・`tests/unit/settings.test.ts`）に下のテストの例を足す。既存のテストは変えない。
6. spec doc-20: 1.2 の表の「ガントの見た目」の行に「・ファイルの行を出す（`gantt.showFileRows`。既定 ON。2026-11-29）」を足す。1.4 のガントの箇条に「設定 `gantt.showFileRows` が ON なら、案件の md ごとにいちばん上にファイルの行（id `<パス>#file`・`isFile`・題は `.md` を除いたパス）を出し、案件をその下（深さ 1）にする。どのモードでも同じ。ファイルの行は右クリックのメニューを出さず、ダブルクリックでそのファイルの先頭を開く」を足す。

**データの流れ**: 設定タブのスイッチ → `plugin.settings.gantt.showFileRows` → `commit()`（ビューの `refresh()`）→ `GanttView.buildProps` → `toGanttRows(…, { showFileRows })` → `buildGanttRows` → `withFileRows` → ganttchart（`isFile` を描く）。

**場合分け**:
- 行が 0（空）→ `[]`（ファイルの行も作らない）。
- 1 つのファイルの 2 つの案件（`案件/社内システム.md` の新基幹システム導入・勤怠システムの更新）→ ファイルの行は 1 つ、その下に 2 つの案件（どちらも depth 1）。
- 2 つのファイル → ファイルの行が 2 つ、行に最初に出た順。同じファイルの行が離れて出てきたときも 1 つにまとめる（ファイルの行の id が重ならない）。
- 特別なファイルの見出し 1 より前のタスク（TASK-102 で depth 0・parentId null）→ ファイルの行の直下（depth 1・parentId がファイルの行）。
- 条件のモード（`keys` で絞る）→ 絞ったあとの行にかける（当たる行がないファイルの行は出ない）。
- いまの案件のモード（案件 1 つ）→ ファイルの行 1 つ＋案件（今の 8 行が 9 行になる。`gantt.e2e.ts` の置き換えは TASK-105）。
- `showFileRows` が false → 今と同じ（`withFileRows` を呼ばない）。

**守ること**: `toGanttRows` の引数を省いたときの結果を変えない。ganttchart のファイルを直さない。ファイルの行の id を `parseTaskKey` で読めない形のままにする（ロック・期限・書き込みの対象にしない）。ほかのリポジトリの `npm run build` を動かさない。

**範囲の外**: Vault 全体・フォルダ・条件のときの特別なファイルの案件（TASK-104）。ファイルの行の見た目（ganttchart M50）。実機の確かめ（TASK-105）。

**計画 AI の仮定**: ①ファイルの行は、どのモードでも ON なら出す（plan doc-30 の 1 章の 4。「最上部」の要望をそのまま）。②ファイルの行のダブルクリックは、そのファイルの 0 行目を開く（ほかの行のダブルクリックと同じ「開く」の動き）。③題は Vault からのパス（フォルダを含む）から `.md` を除いたもの（survey 1.3）。

**テストの例**:
- `toGanttRows(index, { type: 'project', project: project('新基幹システム導入') }, clock, { showFileRows: true })` の 1 行目が `{ id: '案件/社内システム.md#file', isFile: true, kind: 'group', title: '案件/社内システム', depth: 0, parentId: null, plan: null, due: null }`、2 行目が `{ title: '新基幹システム導入', depth: 1, parentId: '案件/社内システム.md#file', isProject: true }`、3 行目が `['設計フェーズ', 2, 'group']`。行の数は引数なしのときより 1 多い。
- `{ type: 'shelf', path: SHELF }` と `{ showFileRows: true }` → ファイルの行は 1 つで、案件の行（depth 1）が 2 つ（新基幹システム導入・勤怠システムの更新）。
- `{ type: 'shelf', path: '_その他.md' }`（`_その他.md` を `'- [ ] 先頭のタスク\n# 用事\n- [ ] 中のタスク\n'` にした索引）と `{ showFileRows: true }` → `[['_その他', 0, 'group'], ['先頭のタスク', 1, 'task'], ['用事', 1, 'group'], ['中のタスク', 2, 'task']]`、先頭のタスクの `parentId` が `_その他.md#file`。
- `withFileRows([])` → `[]`。`withFileRows([a.md#1, b.md#2, a.md#3])`（depth 0・parentId null の 3 行）→ id が `['a.md#file', 'a.md#1', 'a.md#3', 'b.md#file', 'b.md#2']`。
- `fileOfRowId('総務/行事.md#file')` → `'総務/行事.md'`、`fileOfRowId('総務/行事.md#3')` → null。
- ファイルの行に `locked` が付かない。
- `mergeSettings(undefined).settings.gantt.showFileRows` → true。`{ gantt: { showFileRows: 'no' } }` → true・errors 1 件。

**読むカード**: governance-005 の T0・T2・T5（失敗したら T6）。

**参照**: レポートのモック 13（ganttchart のファイルの行）・モック 20（設定タブのガントの見た目）。plan doc-30 の M54・1 章の 4。survey-1129 の 1.1・1.3・5.7（ファイルの行）。ganttchart の TASK-44（読むだけ）。spec doc-20 の 1.2・1.4。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 4 ／ レビュー 5。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: いまの案件（新基幹システム導入）を `{ showFileRows: true }` で作ると、1 行目が `id '案件/社内システム.md#file'`・`isFile: true`・`kind 'group'`・題 `案件/社内システム`・depth 0・parentId null・期間がすべて null、2 行目が案件の行（depth 1・parentId がファイルの行）、3 行目が設計フェーズ（depth 2）で、行の数が引数なしより 1 多い（`tests/unit/bridge-gantt.test.ts`）
- [x] #2 単体: `案件/社内システム.md` の shelf モードでファイルの行は 1 つで、その下に 2 つの案件の行（depth 1）がある。特別なファイルの見出し 1 より前のタスクは、ファイルの行の直下（depth 1・parentId がファイルの行）
- [x] #3 単体: `withFileRows([])` が `[]`、`a.md#1`・`b.md#2`・`a.md#3` の 3 行は id が `a.md#file`・`a.md#1`・`a.md#3`・`b.md#file`・`b.md#2` の順。`fileOfRowId` が `<パス>#file` でパス、`<パス>#3` で null。ファイルの行に `locked` が付かない
- [x] #4 単体: 引数を省いた `toGanttRows` の結果がこの task の前と同じ（既存のテストを変えずに通る）。`mergeSettings(undefined).settings.gantt.showFileRows` が true、`'no'` は true のまま errors 1 件
- [x] #5 静的: `GanttView.ts` が `toGanttRows(…, { showFileRows: settings.gantt.showFileRows })` で呼び、`contextMenu` はファイルの行で `[]`、`onOpen` はファイルの行で `openAtLine(app, <パス>, 0)` を呼ぶ。`setting-tab.ts` の `ganttLook` の最後に `ganttShowFileRows` の `switchRow` がある
- [x] #6 文書: spec doc-20 の 1.2 の表と 1.4 のガントに、ファイルの行と `gantt.showFileRows`（既定 ON）が書いてある
- [x] #7 `npm run check` と `npm run test:unit` が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001 のまま）
1. テスト・ビルド・E2E のコマンドに `|` をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツール（Edit・Write）だけ。sed -i・ヒアドキュメントで書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 35 分（開始 11:21）。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない。会話には「したこと → 次にすること」の 1 行だけ。

## 計画
- 着手の確認: TASK-102 の関数 shelfRows あり（1 件）。ganttchart dist の isFile あり。toGanttRows のシグネチャ（gantt.ts 195 行目）・GanttView の呼び出し（233 行目）・settings の gantt（2 件）を確認。TASK-102 は Implemented（レビュー待ち）。着手の条件は grep で成り立つため、続けて進める。
- 変えるファイル: src/bridge/gantt.ts（GanttRowOptions・toGanttRows の opts・fileRowId・fileOfRowId・withFileRows）、src/settings/settings.ts（gantt.showFileRows・既定 true）、src/obsidian/views/GanttView.ts（toGanttRows の呼び出し・contextMenu・onOpen）、src/obsidian/setting-tab.ts（ganttLook の最後に switchRow）、単体（bridge-gantt.test.ts・settings.test.ts）、spec doc-20（1.2 の表・1.4 のガント）。
- 順番: (1) gantt.ts の純粋関数と toGanttRows の opts → 単体（bridge-gantt.test.ts）→ (2) settings.ts・settings.test.ts → (3) GanttView.ts・setting-tab.ts → check → (4) spec → 単体の全件・check → コミット（名前で add）。
- 注意: 引数を省いたときの結果は変えない。ファイルの行の id は parseTaskKey で読めない形（`#file`）のまま。main.js・styles.css・governance は触らない。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-103）
- 着手時の基準値（TASK-102 のコミット後）: 単体 540 件（38 ファイル）合格。check 終了コード 0。
- 変えたもの: src/bridge/gantt.ts（GanttRowOptions・toGanttRows の第 4 引数 opts（省いたら今と同じ）・fileRowId・fileOfRowId・withFileRows）。src/settings/settings.ts（gantt.showFileRows・既定 true）。src/obsidian/views/GanttView.ts（toGanttRows に showFileRows・contextMenu はファイルの行で []・onOpen はファイルの行で openAtLine(app, パス, 0)。import に fileOfRowId）。src/obsidian/setting-tab.ts（ganttLook の最後に switchRow。id ganttShowFileRows → テストの id は mw-set-ganttShowFileRows）。spec doc-20 の 1.2 の表・1.4 のガント。
- 書き換えたテスト: tests/unit/settings.test.ts の「settings.gantt の全体の一致」に showFileRows: true を足した（期待を弱めず、新しい既定を含める）。
- 追加: bridge-gantt.test.ts に describe「ファイルの行（TASK-103）」6 件、settings.test.ts に AC4 の 1 件。
- 判断: ファイルの行は設定 ON ならどのモードでも出す（仮定 ①）。題は Vault のパスから .md を除いたもの（仮定 ③）。ファイルの行は parseTaskKey が読めない id（<パス>#file）のままで、ロック・期限・書き込みの対象にならない。
- 行番号の差: task の GanttView 196 行目は 233 行目、settings.ts 55 行目は 57 行目、82 行目は 85 行目（TASK-102 の追加などによるずれ）。内容は一致。
- 確かめ: 単体 全件 547 件（38 ファイル）合格（540 + 7）。npm run check 終了コード 0。静的: GanttView.ts・setting-tab.ts の確認は grep で 1 件ずつ。ダブルクリック・右クリック・設定スイッチは E2E（TASK-105）で確かめる。

レビュー-001 合格: withFileRows（#file・depth+1・親・locked なし）・showFileRows 既定 ON・設定タブのスイッチ（ガント見た目の最後）・ファイルの行は右クリック空・ダブルクリックで 0 行目へ。引数なしの結果は変わらず、既存の期待は settings の gantt 全体比較を広げただけ。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## 最終要約（TASK-103）
- したこと: ガントのツリーのいちばん上に、案件の md ファイルの行（id `<パス>#file`・isFile・題は .md を除いたパス）を出し、設定 gantt.showFileRows（既定 ON）と設定タブの欄を足す。ファイルの行は右クリックのメニューなし、ダブルクリックでそのファイルの先頭を開く。
- 確かめ方: bridge-gantt.test.ts（describe「ファイルの行（TASK-103）」6 件）・settings.test.ts（AC4 の 1 件）が合格。全件単体 547 件（38 ファイル）合格。npm run check 終了コード 0。
- 基準とテストの対応: AC1 単体（いまの案件の 1〜3 行目）。AC2 単体（案件ファイルの 2 案件・特別なファイルの直下）。AC3 単体（withFileRows・fileOfRowId・locked なし）。AC4 単体（省いた引数・mergeSettings）。AC5 静的（GanttView の toGanttRows 呼び出し・contextMenu・onOpen、setting-tab の switchRow）。AC6 spec doc-20 の 1.2・1.4。AC7 全件。
- 仕様から外れた判断: 既存 settings テストの gantt の全体の一致に showFileRows を足した（期待を強める形）。
- 残っていること: 設定 showSpecialProjects（TASK-104）、実機の確かめ（TASK-105）。
<!-- SECTION:FINAL_SUMMARY:END -->

## コミュニケーション

- 仮定: ファイルの行は設定 ON なら、どのモード（案件・ファイル・Vault 全体・フォルダ・条件）でも出す（plan doc-30 の 1 章の 4 どおり。推奨の案で実装済み）。
- 仮定: ファイルの行のダブルクリックは、そのファイルの 0 行目を開く（ほかの行の「開く」と同じ動き）。
- 仮定: 題は Vault からのパス（フォルダを含む）から .md を除いたもの（survey 1.3）。
- 判断: 既存の単体テスト（settings.test.ts の gantt の全体の一致）に showFileRows: true を足した。期待を弱めず、新しい既定を含める形。
