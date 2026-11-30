---
id: TASK-104
title: Vault 全体・フォルダ・条件のガントに、設定 gantt.showSpecialProjects（既定 OFF）が ON なら特別なファイルの案件も出す
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 02:42'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - obsidian
  - unit
  - 'review:approved'
milestone: m-33
dependencies:
  - TASK-103
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - src/bridge/gantt.ts
  - src/obsidian/views/GanttView.ts
  - src/settings/settings.ts
  - src/obsidian/setting-tab.ts
priority: high
ordinal: 104000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-29「# ganttchart」）「特殊 md ファイル内の案件の表示非表示を設定で変更できるようにして。既定値は非表示」。TASK-102 で、特別なファイル（`_その他.md`・`_calendar.md`）は、開いている・カーソルがあるときに出るようになった。この task は **Vault 全体・フォルダ・条件のとき（`projects` モード）に、設定 `gantt.showSpecialProjects`（既定 OFF）が ON なら特別なファイルの案件も足す**（質問-407: 設定はこの 3 つの範囲にだけ効かせる）。

**着手の前に確かめること**: TASK-103 が Done（`grep -c "export function withFileRows" src/bridge/gantt.ts` が 1）。`grep -c "specialProjects" ../markdownParser-for-mywork/dist/index/vault.d.ts` が 1 以上。`grep -n "const projects = scopeProjects(index, scope, clock)" src/obsidian/views/GanttView.ts` が 1 件（170 行目付近）。

**今の状態（2026-11-29 に確かめた）**:
- `src/obsidian/views/GanttView.ts` 161〜177 行目 `modeFor`: 「いまの案件」→ project（TASK-102 で特別なファイルも）、「いま開いているファイル」→ shelf、ほか → `const projects = scopeProjects(index, scope, clock)`（170 行目）。条件（`scope.type === 'query'`）は `keys`（当たるタスク・予定の id `<パス>#<行>`）も作る（171〜174 行目）。Vault 全体・フォルダは `keys: null`（176 行目）。
- markdownParser の `scopeProjects`（`src/scope/scope.ts` 45〜68 行目。読むだけ）は `index.projects()` だけから選ぶ（特別なファイルの案件は入らない）。フォルダの前置きの作り方は 23〜26 行目 `folderPrefix`（`''`・`'/'` は `''`、`/` で終わらなければ `/` を足す。export されていない）。`Scope` の型は `vault`・`folder`（`path`）・`query`・`file`・`project`。
- `VaultIndex.specialProjects()`（markdownParser M43）: 特別なファイルの案件（パスの順 → ファイルの中の順）。`ProjectNode.special` が `'other' | 'calendar'`。
- `projectsRows`（`src/bridge/gantt.ts`）は閉じた案件（`p.closed`）を出さず、`keys` があればタスク・予定の行を絞る（案件の行は残す）。

**すること**:
1. `src/bridge/gantt.ts` に純粋な関数を足す（`Scope` を `mywork-md-parser` から type で import）:
   ```ts
   /**
    * Vault 全体・フォルダ・条件のときに足す、特別なファイルの案件（設定 gantt.showSpecialProjects が ON のときだけ呼ぶ。TASK-104）。
    * 条件のときは、当たる行（keys）を 1 つ以上持つ案件だけ（当たる行のない案件の行だけが出るのを避ける）。いま開いているファイル・いまの案件では使わない
    */
   export function specialProjectsFor(index: VaultIndex, scope: Scope, keys: Set<string> | null): ProjectNode[] {
     const all = index.specialProjects()
     switch (scope.type) {
       case 'vault':
         return all
       case 'folder': {
         const prefix = scope.path === '' || scope.path === '/' ? '' : scope.path.endsWith('/') ? scope.path : `${scope.path}/`
         return all.filter((p) => p.path.startsWith(prefix))
       }
       case 'query': {
         if (keys === null) return []
         const hit = [...keys].map((k) => parseTaskKey(k)).filter((k): k is { path: string; line: number } => k !== null)
         return all.filter((p) => hit.some((k) => k.path === p.path && k.line > p.line && k.line < p.endLine))
       }
       default:
         return []
     }
   }
   ```
2. `GanttView.ts` の `modeFor`: 170 行目の後ろで `const extra = this.plugin.settings.gantt.showSpecialProjects ? specialProjectsFor(index, scope, keys) : []` を作り、`projects` モードに渡す配列を `[...projects, ...extra]` にする（条件のときは `keys` を作った後で呼ぶ。Vault 全体・フォルダは `keys` が null）。順は「ふつうの案件 → 特別なファイルの案件」。
3. `src/settings/settings.ts`: `gantt` の型に `showSpecialProjects: boolean`、既定に `showSpecialProjects: false`（`showFileRows: true` の後ろ）。
4. `src/obsidian/setting-tab.ts` の `ganttLook` の最後（TASK-103 の `ganttShowFileRows` の後ろ）に `this.switchRow(el, { id: 'ganttShowSpecialProjects', name: '特別なファイル（_その他・_calendar）の案件を出す', desc: 'Vault 全体・フォルダ・条件で見るときに、_その他.md・_calendar.md の見出し 1 も案件として出します。そのファイルを開いて見るときは、OFF でも出ます', value: this.s.gantt.showSpecialProjects, apply: (on) => (this.s.gantt.showSpecialProjects = on) })`。
5. 単体（`tests/unit/bridge-gantt.test.ts`・`tests/unit/settings.test.ts`）に下のテストの例を足す。
6. spec doc-20: 1.2 の表の「ガントの見た目」に「・特別なファイルの案件を出す（`gantt.showSpecialProjects`。既定 OFF。Vault 全体・フォルダ・条件にだけ効く。2026-11-29）」、1.4 のガントの箇条に同じ決まりを 1 行足す。

**データの流れ**: 設定タブのスイッチ → `plugin.settings.gantt.showSpecialProjects` → `commit()`（`refresh()`）→ `modeFor` → `specialProjectsFor` → `{ type: 'projects', projects: [...ふつう, ...特別], keys }` → `toGanttRows`（ファイルの行は TASK-103 のとおり）→ ganttchart。

**場合分け**:
- 設定 OFF（既定）→ 今と同じ（`specialProjectsFor` を呼ばない）。
- Vault 全体・ON → 特別なファイルの閉じていない案件が後ろに出る（閉じた案件は `projectsRows` が出さない）。
- フォルダ `案件`・ON → `_その他.md`（Vault の直下）は前置き `案件/` に当たらないので出ない。フォルダ `''`（Vault の直下）→ 出る。
- 条件・ON → 当たる行が特別なファイルの案件の中にあれば、その案件だけ。当たる行が見出し 1 より前だけ → 出ない（見出し 1 より前の行は `projects` モードでは出さない）。
- いま開いているファイル・いまの案件 → この関数は使わない（`default: []`。TASK-102 のとおり設定にかかわらず出る）。
- 特別なファイルに見出し 1 がない → `specialProjects()` が案件を返さないので何も足さない。

**守ること**: `scopeProjects` の結果（ふつうの案件）を変えない。ガント以外のビューは変えない。`specialProjectsFor` は Obsidian に触れない（単体で確かめる）。ほかのリポジトリの `npm run build` を動かさない。

**範囲の外**: 特別なファイルの見出し 1 より前の行を Vault 全体で出すこと（いま開いているファイルのときだけ。TASK-102）。実機の確かめ（TASK-105）。

**計画 AI の仮定**: ①条件のときは、当たる行のある特別なファイルの案件だけを足す（ふつうの案件の `scopeProjects` の「当たるタスクを持つ案件」と同じ考え）。②フォルダの前置きは markdownParser の `folderPrefix` と同じ書き方を写す（export されていないため）。

**テストの例**（`specialProjects()` が使える索引: テスト用の Vault の 4 ファイル。`_その他.md` の案件は `個人の用事`）:
- `specialProjectsFor(index, { type: 'vault' }, null).map((p) => p.name)` → `['個人の用事']`
- `{ type: 'folder', path: '案件' }` → `[]`、`{ type: 'folder', path: '' }` → `['個人の用事']`
- `{ type: 'query', name: 'q', conditions: <何でも> }` と `keys = new Set([taskKey('_その他.md', <健康診断の予約の行>)])` → `['個人の用事']`、`keys = new Set([taskKey(SHELF, lineOf('帳票レイアウト確認'))])` → `[]`、`keys = null` → `[]`
- `{ type: 'file', path: '_その他.md' }`・`{ type: 'project', path: '_その他.md', name: '個人の用事' }` → `[]`
- `toGanttRows(index, { type: 'projects', projects: [...index.projects(), ...specialProjectsFor(index, { type: 'vault' }, null)], keys: null }, clock)` の最後の案件の行が `個人の用事`（depth 0・`isProject`）
- `mergeSettings(undefined).settings.gantt.showSpecialProjects` → false。`{ gantt: { showSpecialProjects: true } }` → true・errors `[]`

**読むカード**: governance-005 の T0・T2・T5（失敗したら T6）。

**参照**: レポートのモック 20（設定タブのガントの見た目）。plan doc-30 の M54。survey-1129 の 1.1・1.4・質問-407・5.7（M54 ガント）。markdownParser `src/scope/scope.ts`（読むだけ）。spec doc-20 の 1.2・1.4。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 3 ／ レビュー 4。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: テスト用の Vault の索引で `specialProjectsFor(index, { type: 'vault' }, null)` の名前が `['個人の用事']`、フォルダ `案件` で `[]`、フォルダ `''` で `['個人の用事']`（`tests/unit/bridge-gantt.test.ts`）
- [x] #2 単体: 条件のとき、`keys` に `_その他.md` の「健康診断の予約」の id があれば `['個人の用事']`、`案件/社内システム.md` の行だけなら `[]`、`keys` が null なら `[]`。`file`・`project` の範囲では `[]`
- [x] #3 単体: Vault 全体の `projects` に特別なファイルの案件を足して `toGanttRows` を作ると、最後の案件の行が `個人の用事`（depth 0・`isProject`）
- [x] #4 単体: `mergeSettings(undefined).settings.gantt.showSpecialProjects` が false で、true は読み errors が空
- [x] #5 静的: `GanttView.ts` の `modeFor` は `settings.gantt.showSpecialProjects` が true のときだけ `specialProjectsFor` を呼び、結果を `scopeProjects` の結果の後ろに足す。`setting-tab.ts` の `ganttLook` の最後に `ganttShowSpecialProjects` の `switchRow` がある
- [x] #6 文書: spec doc-20 の 1.2 の表と 1.4 のガントに `gantt.showSpecialProjects`（既定 OFF・Vault 全体・フォルダ・条件にだけ効く）が書いてある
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
6. 目安 25 分（開始 11:23）。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない。会話には「したこと → 次にすること」の 1 行だけ。

## 計画
- 着手の確認: TASK-103 の withFileRows あり（1 件）。markdownParser の dist に specialProjects あり。GanttView の scopeProjects 呼び出しあり（206 行目付近）。TASK-103 は Implemented（レビュー待ち）。
- 変えるファイル: src/bridge/gantt.ts（specialProjectsFor を足す。Scope を type で import）、src/obsidian/views/GanttView.ts（modeFor の projects 分岐に、設定 ON のときだけ足す）、src/settings/settings.ts（gantt.showSpecialProjects・既定 false）、src/obsidian/setting-tab.ts（ganttLook の最後に switchRow）、tests/unit/bridge-gantt.test.ts・tests/unit/settings.test.ts（新しい describe・既存の gantt 全体の一致に showSpecialProjects: false を足す）、spec doc-20（1.2 の表・1.4）。
- 順番: (1) specialProjectsFor と単体 → (2) settings と settings.test.ts → (3) GanttView と setting-tab → check → (4) spec → 全件（単体・check）→ コミット（名前で add）。
- 注意: ふつうの案件の scopeProjects の結果は変えない。いま開いているファイル・いまの案件では使わない（default で []）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-104）
- 着手時の基準値（TASK-103 のコミット後）: 単体 547 件（38 ファイル）合格。check 終了コード 0。
- 変えたもの: src/bridge/gantt.ts（Scope を type で import。specialProjectsFor を足す。vault は全部、folder は前置き（末尾 / ・ と / は Vault 全体）、query は keys に当たる行を持つ案件だけ、ほかは []）。src/obsidian/views/GanttView.ts（modeFor の projects 分岐に withSpecial。設定 ON のときだけ specialProjectsFor を後ろに足す。keys は query のときだけ作る）。src/settings/settings.ts（gantt.showSpecialProjects・既定 false）。src/obsidian/setting-tab.ts（ganttLook の最後に switchRow。id ganttShowSpecialProjects → mw-set-ganttShowSpecialProjects）。spec doc-20 の 1.2 の表・1.4。
- 書き換えたテスト: tests/unit/settings.test.ts の「settings.gantt の全体の一致」に showSpecialProjects: false を足した（TASK-103 の showFileRows と同じ形。期待を弱めていない）。
- 追加: bridge-gantt.test.ts に describe「specialProjectsFor」3 件、settings.test.ts に AC4 の 1 件。
- 判断: 条件の query は、特別なファイルの案件を、当たる行が案件の見出し 1 と endLine の間にあるものだけに絞る（ふつうの案件の scopeProjects の「当たるタスクを持つ案件」と同じ考え）。
- 確かめ: 単体 全件 551 件（38 ファイル）合格（547 + 4）。npm run check 終了コード 0。静的: GanttView の scopeProjects 呼び出しは 1 件のまま、specialProjects は gantt.ts と GanttView.ts だけ。
- 残り: 実機での確かめ（TASK-105 の gantt-special.e2e.ts 場面 7）。

レビュー-001 合格: showSpecialProjects 既定 OFF。Vault 全体・フォルダ（前置きは末尾 / で '案件部' に誤当たりしない）・条件（keys の行が案件の範囲内）だけに足し、shelf・project は設定に従わず出す（質問-407）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## 最終要約（TASK-104）
- したこと: Vault 全体・フォルダ・条件のガントに、設定 gantt.showSpecialProjects（既定 OFF）が ON のとき、特別なファイル（_その他.md・_calendar.md）の案件を後ろに足す。設定タブのガントの見た目の最後にスイッチを置く。
- 確かめ方: bridge-gantt.test.ts の specialProjectsFor 3 件・settings.test.ts の AC4 1 件が合格。全件単体 551 件（38 ファイル）合格。npm run check 終了コード 0。
- 基準とテストの対応: AC1・AC2・AC3 は単体（specialProjectsFor の 3 件）。AC4 は単体（settings の AC4）。AC5 は静的（modeFor の withSpecial・setting-tab の switchRow）。AC6 は spec doc-20 の 1.2・1.4。AC7 は全件の単体と check。
- 仕様から外れた判断: なし（設定の既定 OFF・いま開いているファイル・いまの案件は設定にかかわらず出す、を守った）。
- 残っていること: 実機での確かめ（TASK-105）。
<!-- SECTION:FINAL_SUMMARY:END -->

## コミュニケーション

- 仮定: 条件（query）のときは、当たる行を持つ特別なファイルの案件だけを足す（ふつうの案件の scopeProjects と同じ考え。推奨の案で実装済み）。
- 仮定: フォルダの前置きは markdownParser の folderPrefix と同じ書き方（'' と '/' は Vault 全体。末尾は '/'）を、gantt.ts に写した（export されていないため）。
- 判断: settings.test.ts の gantt の全体の一致に showSpecialProjects: false を足した（TASK-103 の showFileRows と同じ形）。
