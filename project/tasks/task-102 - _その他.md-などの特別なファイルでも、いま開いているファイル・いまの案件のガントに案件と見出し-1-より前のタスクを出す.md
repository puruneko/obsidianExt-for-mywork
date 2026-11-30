---
id: TASK-102
title: _その他.md などの特別なファイルでも、いま開いているファイル・いまの案件のガントに案件と見出し 1 より前のタスクを出す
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
  - TASK-101
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - src/bridge/gantt.ts
  - src/obsidian/views/GanttView.ts
  - tests/unit/bridge-gantt.test.ts
priority: high
ordinal: 102000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-29「# ganttchart」）「たまに指定した md でチャートを表示してくれない時がある。例えば _その他.md。…チャートも問題なく表示されるはず」。原因（横断調査 R18。コードで確かめた）: markdownParser の `listProjects` は、`classifyFile` が `'shelf'` でないファイル（Vault の直下の `_その他.md` は `'other'`、`_calendar.md` は `'calendar'`）では `[]` を返す。このリポジトリの `src/bridge/gantt.ts` 174 行目（shelf モード）は `index.projects().filter((x) => x.path === mode.path)` なので 0 行 → 空の文。「いまの案件」モードも `GanttView.ts` 113〜126 行目が `index.projects()` からしか探さない。markdownParser M43 が opt-in の `listProjects(doc, settings, { includeSpecial: true })` と `VaultIndex.specialProjects()` を足した（`projects()` の結果は変えない）。この task は **そのファイルを開いている（shelf）・カーソルがある（project）ときに、特別なファイルでもガントを出す**（質問-407: 設定にかかわらず出す）。

**着手の前に確かめること**: markdownParser M43 の dist: `grep -c "specialProjects" ../markdownParser-for-mywork/dist/index/vault.d.ts` が 1 以上・`grep -c "includeSpecial" ../markdownParser-for-mywork/dist/project/projects.d.ts` が 1 以上（0 なら止まって指揮 AI に知らせる）。ganttchart M50 の dist: `grep -c "isFile" ../ganttchart-for-mywork/dist/types.d.ts` が 1 以上。このリポジトリの M52 が合格している。`grep -n "index.projects().filter((x) => x.path === mode.path)" src/bridge/gantt.ts` が 1 件（174 行目）。

**今の状態（2026-11-29 に確かめた）**:
- `src/bridge/gantt.ts` 46〜147 行目 `function projectRows(index, p: ProjectNode, _clock, baseDepth, baseParent)`: 案件の範囲（`p.line` より後・`p.endLine` より前）の見出し 2 以下と、タスク・予定・まとまりの項目を、md の順・depth つきで返す。使う `p` の値は `p.path`・`p.line`・`p.endLine` と、`groupsOf(doc, p)`（markdownParser。`project.line`・`project.endLine` だけを見る）。
- 171〜175 行目 `buildGanttRows`: `project` → `projectsRows(index, [mode.project], null, clock, true)`、`projects` → `projectsRows(index, mode.projects, mode.keys, clock)`、`shelf` → 174 行目。
- 182〜195 行目 `projectsRows`: 案件ごとに `{ id: taskKey(p.path, p.line), parentId: null, depth: 0, kind: 'group', title: p.name, …, isProject: true }` を積み、`projectRows(index, p, clock, 1, id)` を足す。
- markdownParser（読むだけ）: `classifyFile(path, settings, doc?)`（`'shelf' | 'other' | 'calendar' | 'meeting'`）・`listProjects(doc, settings, opts?)`・`MdDocument.firstH1Line: number | null`・`MdDocument.lines`・`ProjectNode`（`path`・`heading`・`name`・`line`・`endLine`・`closed`・`goal`・`due`・`people`・`priority`・`priorityMeta`・`order`、M43 から `special?`）。どれも `mywork-md-parser` から import できる。`index.settings` は parser の設定。
- `src/obsidian/views/GanttView.ts`: 81 行目 `onCursor` の見張り（`saved === 'project'` なら `cursorProject()` の案件が変わったときだけ `refresh()`）。113〜118 行目 `cursorProject()`・121〜126 行目 `resolveProject()`（どちらも `index.projects()` だけ）。161〜177 行目 `modeFor`（166 行目 `project ? { mode: { type: 'project', project } } : { empty: MSG_NO_PROJECT, … }`）。
- テスト用の Vault の `tests/obs-e2e/vault/_その他.md` は `# 個人の用事` の下に「健康診断の予約」（期限 2026-11-14）・「小タスクの実施 ##小タスク枠」・「部長に予算を確認 ##リマインド」。単体 `tests/unit/bridge-gantt.test.ts` 16〜25 行目がこの Vault の 4 ファイルから `fixtureIndex()` を作る（`_その他.md` も入っている）。

**すること**:
1. `src/bridge/gantt.ts`:
   - `classifyFile`・`listProjects` を `mywork-md-parser` の import に足す。
   - 新しい関数（`projectRows` の下）:
     ```ts
     /** 特別なファイル（_その他.md・_calendar.md）か。設定の otherFile・calendarFile と同じパス（TASK-102） */
     export function isSpecialFile(index: VaultIndex, path: string): boolean {
       const doc = index.doc(path)
       const c = classifyFile(path, index.settings, doc ?? undefined)
       return c === 'other' || c === 'calendar'
     }
     /**
      * 見出し 1 より前の行（特別なファイルだけ。質問-408）。projectRows と groupsOf を同じに使うため、
      * 範囲だけを持つ仮の案件（line -1・endLine は最初の見出し 1 の行。なければ行の数）を作る。案件の行は作らない
      */
     function looseRows(index: VaultIndex, path: string, clock: Clock, baseDepth: number, baseParent: string | null): GanttRow[] {
       const doc = index.doc(path)
       if (!doc) return []
       const endLine = doc.firstH1Line ?? doc.lines.length
       if (endLine <= 0) return []
       const range: ProjectNode = { path, heading: -1, name: '', line: -1, endLine, closed: false, goal: null, due: null, people: [], priority: null, priorityMeta: null, order: -1 }
       return projectRows(index, range, clock, baseDepth, baseParent)
     }
     /** いま開いているファイル（shelf）の行。特別なファイルは、見出し 1 より前の行と、その見出し 1 の案件（TASK-102） */
     function shelfRows(index: VaultIndex, path: string, clock: Clock): GanttRow[] {
       const doc = index.doc(path)
       if (doc && isSpecialFile(index, path)) {
         const projects = listProjects(doc, index.settings, { includeSpecial: true })
         return [...looseRows(index, path, clock, 0, null), ...projectsRows(index, projects, null, clock)]
       }
       return projectsRows(index, index.projects().filter((x) => x.path === path), null, clock)
     }
     ```
   - 174 行目を `return shelfRows(index, mode.path, clock)` にする。
   - 150〜158 行目の説明のコメント（「案件ファイルの全案件のモード（type: 'shelf'）は…」）に「特別なファイル（_その他.md・_calendar.md）は、見出し 1 より前の行（深さ 0）と、その見出し 1 の案件も出す（TASK-102）」を足す。
2. `src/obsidian/views/GanttView.ts`:
   - `cursorProject()`・`resolveProject()` の `index.projects()` を `[...index.projects(), ...index.specialProjects()]` にする（2 か所。`const all = …` の 1 行にまとめてよい）。
   - 新しい private メソッド `cursorLooseFile(): string | null`: カーソル（`this.plugin.cursor`）があり、そのパスが `isSpecialFile(index, c.path)` で、`cursorProject()` が null のとき `c.path`、ほかは null。
   - `modeFor` の `saved.type === 'project'` の分岐の最初に `const loose = this.cursorLooseFile(); if (loose) return { mode: { type: 'shelf', path: loose } }` を足す（特別なファイルの見出し 1 より前にカーソルがあるとき、そのファイル全部を出す。`MSG_NO_PROJECT` を出さない）。
   - `onCursor` の `saved === 'project'` の分岐に、`private shownLoose: string | null = null`（`buildProps` で、`mode.type === 'shelf' && saved.type === 'project'` なら `mode.path`、ほかは null を入れる）と比べて、`cursorLooseFile()` が変わったら `refresh()` する 1 行を足す（今の「案件が変わったら」の条件は残す）。
3. spec doc-20 の 1.4 の「ガント」の箇条に「特別なファイル（`_その他.md`・`_calendar.md`）も、いま開いているファイル・いまの案件では、その見出し 1 を案件として出す。見出し 1 より前のタスクは、いちばん上（ファイルの行があればその直下）に出す。カーソルが見出し 1 より前にあれば、いまの案件のかわりにそのファイル全部を出す（2026-11-29 の要望。parser の `includeSpecial`・`specialProjects()`）」を足す。

**データの流れ**: 「対象」がいま開いているファイル（`_その他.md`）→ `modeFor` → `{ type: 'shelf', path }` → `toGanttRows` → `buildGanttRows` → `shelfRows` → `isSpecialFile` が true → `looseRows`（見出し 1 より前）＋ `listProjects(…, { includeSpecial: true })` の案件ごとの行 → ganttchart。いまの案件で `_その他.md` の見出し 1 の中にカーソル → `cursorProject()` が `specialProjects()` から見つける → project モード。

**場合分け**:
- `_その他.md` に見出し 1 がない（全部が見出し 1 より前）→ `looseRows` だけ（深さ 0）。案件の行はない。
- 見出し 1 より前に行がない（1 行目が見出し 1）→ `looseRows` は `[]`（`endLine` が 0）。
- 見出し 1 より前にタスクが 1 つもない（文だけ）→ `[]`（`projectRows` がタスク・予定・まとまりだけを返す）。
- `sub/_その他.md`（フォルダの中。parser では `'shelf'`）→ 今と同じ（ふつうの案件ファイル）。
- 会議メモ（`'meeting'`）→ 今と同じ（`[]`。対象の外）。
- 特別なファイルの閉じた案件（`##終了`）→ shelf モードでは出さない（`projectsRows` の今の決まり）。
- ふつうの案件ファイルの見出し 1 より前（棚のメモ）→ 今と同じ（shelf モードで出さない・project モードで最後の案件のまま。`gantt.e2e.ts` 238 行目の場面を変えない）。

**守ること**: `index.projects()` を使うほかのビュー（ダッシュボード・かんばん・カレンダー）と、ガントの `projects` モード（Vault 全体・フォルダ・条件）は、この task では変えない（TASK-104）。ファイルの行（`#file`）はこの task では作らない（TASK-103）。既存の `bridge-gantt.test.ts` の期待を変えない。ほかのリポジトリの `npm run build` を動かさない。

**範囲の外**: ファイルの行・設定（TASK-103・104）。実機での確かめ（TASK-105）。

**計画 AI の仮定**: ①見出し 1 より前の行は、仮の案件（範囲だけ）で `projectRows` を使い回す（新しい行の作り方を書かない）。仮の案件は外へ出さない（`looseRows` の中だけ）。②特別なファイルを開いているときは、設定 `gantt.showSpecialProjects` にかかわらず出す（質問-407）。

**テストの例**（`tests/unit/bridge-gantt.test.ts` に足す。`summary` は 31 行目の `[title, depth, kind]`）:
- `toGanttRows(index, { type: 'shelf', path: '_その他.md' }, clock)` の 1 行目が `['個人の用事', 0, 'group']`（`isProject: true`・id `_その他.md#0`）で、`['健康診断の予約', 1, 'task']`・`['部長に予算を確認', 1, 'task']` を含む（今は `[]`）。
- 別の索引で `_その他.md` を `'- [ ] 先頭のタスク\n  - @期限: 2026-11-12\n# 用事\n- [ ] 中のタスク\n'` にすると、`summary` が `[['先頭のタスク', 0, 'task'], ['用事', 0, 'group'], ['中のタスク', 1, 'task']]`。先頭のタスクの id が `_その他.md#0`・`parentId` が null。
- `_その他.md` を `'- [ ] だけ\n'`（見出し 1 なし）→ `[['だけ', 0, 'task']]`。`'# 用事\n- [ ] 中\n'` → 先頭は案件の行（`looseRows` は空）。
- `_calendar.md` を `'# 予定\n- [ ] カレンダーのタスク\n'` にして `{ type: 'shelf', path: '_calendar.md' }` → `[['予定', 0, 'group'], ['カレンダーのタスク', 1, 'task']]`。
- `sub/_その他.md` を `'# A\n- [ ] t\n'` → 今と同じ（`index.projects()` の案件。`[['A', 0, 'group'], ['t', 1, 'task']]`）。
- `isSpecialFile(index, '_その他.md')` → true・`'_calendar.md'` → true・`'案件/社内システム.md'` → false・`'sub/_その他.md'` → false。
- `{ type: 'shelf', path: '案件/社内システム.md' }` の結果が、この task の前と同じ（既存のテストがそのまま通る）。

**読むカード**: governance-005 の T0・T2・T5（失敗したら T6）。

**参照**: plan doc-30 の M54・1 章の 5。survey-1129 の 0 章 R18・1.4・質問-406〜408・5.7（M54 ガント）。markdownParser の plan doc-27・TASK-34・35（読むだけ）。spec doc-20 の 1.4。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 4 ／ レビュー 5。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: テスト用の Vault の索引で `toGanttRows(index, { type: 'shelf', path: '_その他.md' }, clock)` の 1 行目が案件の行 `個人の用事`（depth 0・`isProject: true`・id `_その他.md#0`）で、「健康診断の予約」「部長に予算を確認」が depth 1 の task で入っている（`tests/unit/bridge-gantt.test.ts`）
- [x] #2 単体: `_その他.md` が `- [ ] 先頭のタスク`（期限つき）→ `# 用事` → `- [ ] 中のタスク` のとき、`[title, depth, kind]` が `[['先頭のタスク', 0, 'task'], ['用事', 0, 'group'], ['中のタスク', 1, 'task']]` で、先頭のタスクの `parentId` が null
- [x] #3 単体: 見出し 1 のない `_その他.md`（`- [ ] だけ`）は `[['だけ', 0, 'task']]`、`_calendar.md` の `# 予定` の案件も同じ形で出る。`sub/_その他.md` と `案件/社内システム.md` の shelf モードの結果は、この task の前と同じ
- [x] #4 単体: `isSpecialFile` が `_その他.md`・`_calendar.md` で true、`案件/社内システム.md`・`sub/_その他.md` で false
- [x] #5 静的: `GanttView.ts` の `cursorProject()`・`resolveProject()` が `projects()` と `specialProjects()` の両方から探し、`modeFor` の「いまの案件」で、特別なファイルの見出し 1 より前にカーソルがあるときは `{ type: 'shelf', path }` を返す（`MSG_NO_PROJECT` を返さない）
- [x] #6 静的: ほかのビュー（`CalendarView.ts`・`KanbanView.ts`・`DashboardView.ts`・`src/bridge/dashboard.ts`・`calendar.ts`・`kanban.ts`）に `specialProjects` が 0 件（`grep -rln "specialProjects" src` が `src/bridge/gantt.ts` と `src/obsidian/views/GanttView.ts` だけ）
- [x] #7 文書: spec doc-20 の 1.4 のガントに、特別なファイルの扱い（いま開いているファイル・いまの案件では出す・見出し 1 より前のタスク）が書いてある
- [x] #8 `npm run check` と `npm run test:unit` が終了コード 0（既存の `bridge-gantt.test.ts` の期待を 1 つも変えていない）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001 のまま）
1. テスト・ビルド・E2E のコマンドに `|` をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツール（Edit・Write）だけ。sed -i・ヒアドキュメントで書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 40 分（開始 11:20）。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない。会話には「したこと → 次にすること」の 1 行だけ。

## 計画
- 着手の確認: markdownParser dist（specialProjects・includeSpecial）・ganttchart dist（isFile）は確認済み。bridge/gantt.ts の 174 行目（shelf）は 1 件。
- 基準値（着手時）: 単体 38 ファイル・535 件 合格（終了コード 0）。check 終了コード 0。
- 変えるファイル: src/bridge/gantt.ts（isSpecialFile・looseRows・shelfRows、174 行目を shelfRows に）、src/obsidian/views/GanttView.ts（cursorProject・resolveProject を両方から探す、cursorLooseFile、modeFor の分岐、onCursor の見張り 1 行）、tests/unit/bridge-gantt.test.ts（場面を足す）、doc-20 の 1.4 の箇条。
- 順番: (1) gantt.ts の純粋関数と単体テスト → 単体 1 件ずつ（bridge-gantt.test.ts）→ (2) GanttView.ts → check → (3) doc-20 → (4) 全件（単体・check）→ コミット（TASK-102 の 3 ファイルだけ名前で add）。
- 注意: main.js・styles.css・governance は触らない・コミットしない。

## 判断（前もって）
- 仮の案件 looseRows は projectRows を使い回す（task の仮定 ①どおり）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-102）
- 着手時の基準値: 単体 38 ファイル・535 件 合格（終了コード 0）。check 終了コード 0。
- 変えたもの: src/bridge/gantt.ts（import に classifyFile・listProjects。isSpecialFile・looseRows・shelfRows を projectRows の下に足し、buildGanttRows の shelf を shelfRows に）。src/obsidian/views/GanttView.ts（cursorProject・resolveProject は projects と specialProjects の両方から探す。cursorLooseFile を足す。modeFor の project 分岐の最初に、見出し 1 より前なら shelf。onCursor は shownLoose と比べて描き直す。buildProps で shownLoose を覚える）。tests/unit/bridge-gantt.test.ts（新しい describe を 1 つ足す）。spec doc-20 の 1.4 のガントの箇条に 1 文。
- 書き換えたテスト: 既存「棚でないファイルは空」（_その他.md の shelf が []）→「棚でないファイル（会議メモ）は空。特別なファイルは TASK-102 で出る」。理由: AC#1 の仕様そのものが変わるため。消さず、会議メモで同じ意味を確かめる形にした（bridge-gantt.test.ts の 1 件の置き換え）。
- 判断: 見出し 1 より前の行は、範囲だけの仮の案件（looseRows）を projectRows に渡して使い回す（仮定 ① どおり）。仮の案件は外へ出さない。
- 行番号: task の toGanttRows 呼び出しは GanttView.ts の 213 行目（task の 196 付近）。shelf の行は gantt.ts の 174 行目で一致。
- 確かめ: bridge-gantt.test.ts 36 件 合格。全件単体 540 件（38 ファイル）合格（535 + 新しい 5 件）。npm run check 終了コード 0。GanttView の描き直しは E2E（TASK-105 の gantt-special.e2e.ts）で確かめる。
- 注意: main.js・styles.css・governance はこの作業で触っていない（npm run build は動かしていない）。

レビュー-001 合格: 特別なファイルは shelf・project で設定にかかわらず出す（shelfRows・cursorLooseFile）。見出し 1 より前は looseRows（深さ0・parentId null）で質問-408どおり。ほかのビューに specialProjects なし。「棚でないファイルは空」は会議メモ版に置き換え（空のままを確認）、他の期待は不変。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## 最終要約（TASK-102）
- したこと: いま開いている _その他.md（特別なファイル）で、見出し 1 より前のタスクと見出し 1 の案件をガントに出す。カーソルが見出し 1 より前の特別なファイルにあるとき、いまの案件のかわりにそのファイル全部を出す。
- 確かめ方: bridge-gantt.test.ts 36 件 合格（新しい describe の 5 件を含む）。全件単体 540 件（38 ファイル）合格。npm run check 終了コード 0。
- 基準とテストの対応: AC1・AC2・AC3・AC4 は単体（describe「特別なファイル（_その他.md・_calendar.md）の案件（TASK-102）」）。AC5 は GanttView.ts の静的確認（cursorLooseFile・modeFor）。AC6 は grep で specialProjects が GanttView.ts だけ。AC7 は spec doc-20 の 1.4。AC8 は全件の単体と check。
- 仕様から外れた判断: 既存テスト「棚でないファイルは空」を、会議メモで同じ意味を確かめる形に置き換えた（実装メモに対応）。
- 残っていること: ファイルの行（TASK-103）・設定（TASK-104）・実機の確かめ（TASK-105）。
<!-- SECTION:FINAL_SUMMARY:END -->

## コミュニケーション

- 仮定: 特別なファイルを開いているときは、設定 gantt.showSpecialProjects にかかわらず出す（質問-407 どおり。推奨の案で実装済み）。
- 判断: 既存の単体テスト「棚でないファイルは空」（_その他.md の shelf が []）は、AC#1 の仕様変更で意味が変わるため、会議メモで同じ意味を確かめる形に置き換えた（消していない。実装メモに対応あり）。
- 判断: 見出し 1 より前の行の仮の案件（looseRows）は projectRows を使い回す。外へ出さない（仮定 ① どおり）。
