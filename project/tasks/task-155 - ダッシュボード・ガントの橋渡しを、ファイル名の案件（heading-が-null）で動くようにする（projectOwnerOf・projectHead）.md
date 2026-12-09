---
id: TASK-155
title: ダッシュボード・ガントの橋渡しを、ファイル名の案件（heading が null）で動くようにする（projectOwnerOf・projectHead）
status: To Do
assignee: []
created_date: '2026-12-09 04:21'
labels:
  - obsidian
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - 'model:sonnet-medium'
milestone: m-52
dependencies: []
references:
  - doc-36
priority: medium
ordinal: 155000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: parser の M97 で、**H1 の無いファイルはファイル名が案件**になり、`ProjectNode.heading` が `number | null`・`file: boolean` になった。このリポジトリで `p.heading` や「案件の行は見出し 1」を前提にしている**橋渡し（ダッシュボード・ガント）**を、ファイル名の案件で動くようにする。ダッシュボード・ガントのリポジトリ自体は変えない（渡す形 `ProjectVM`・`GanttRow` は同じ。案件の名前がファイル名になるだけ）。**推奨モデル**: Sonnet 5.5（medium）。**ビルド**: しない。

**前提**: parser の dist が作り直されている（`grep -c "file: boolean" ../markdownParser-for-mywork/dist/project/projects.d.ts` が 1 以上・`grep -c "projectHead" ../markdownParser-for-mywork/dist/project/projects.d.ts` が 1 以上）。`npm run check` が、この task の前に **型エラーを出す**（`heading` の型が変わったため）。**この task が直す場所の一覧はその出力**（次の表と合うことを確かめる。合わない場所は実装メモに）。

**着手の前に確かめること**:
- `npm run check` の失敗の場所（ログのファイルへ。`> /tmp/ai-chk.log 2>&1`・パイプなし）。`grep -rnE "\.heading\b|heading: -1" src | grep -v "item.heading\|e.heading\|menu.heading"` で、`ProjectNode` の `heading` を使う場所を確かめる。
- `grep -n "projectHead\|ProjectNode" ../markdownParser-for-mywork/dist/project/projects.d.ts`。`sed -n 228,250p src/bridge/dashboard.ts`・`sed -n 47,70p src/bridge/gantt.ts`・`sed -n 165,185p src/bridge/gantt.ts`・`sed -n 261,270p src/bridge/gantt.ts`・`sed -n 296,306p src/bridge/gantt.ts`。

**変える場所（前 → 後）**:
| 場所 | 前 | 後 |
|---|---|---|
| 新しい `src/features/project-owner.ts` | – | `export function projectOwnerOf(p: Pick<ProjectNode, 'heading'>): MetaOwner`（`p.heading === null ? { file: true } : { heading: p.heading }`）。純粋・単体テストする。`MetaOwner` は `mywork-md-parser` から |
| `src/bridge/dashboard.ts:233`（`projectProps`） | `index.doc(p.path)?.headings[p.heading]?.metas ?? []` | `const doc = index.doc(p.path); const metas = doc ? (projectHead(doc, p)?.metas ?? []) : []`。ファイル名の案件でも「案件のプロパティの表」が出る |
| `src/bridge/dashboard.ts:212`（`projectTaskRefs`） | `t.project.heading === p.heading` | 型は通る（null どうしも一致）。ただし `t.project === p`（同じ索引の同じ案件）でも同じ結果なので、そのまま変えない。**H1 より前のタスクがファイル名の案件に入る**ことを単体で確かめる |
| `src/bridge/gantt.ts:60`（`projectRows` の見出し） | `h.line > p.line` | `(p.file ? h.line >= p.line : h.line > p.line)`（ファイル名の案件は 0 行目から中身。H1 の案件は見出し 1 の行自身を含めない） |
| `src/bridge/gantt.ts:63`（同・項目） | `item.line <= p.line` で飛ばす | `(p.file ? item.line < p.line : item.line <= p.line)` で飛ばす |
| `src/bridge/gantt.ts:169`（`range`。ファイル単位の仮の案件） | `heading: -1, … order: -1` | `heading: null, file: false, … order: -1`（`ProjectNode` の新しい欄。ほかの値はそのまま） |
| `src/bridge/gantt.ts:267`（`projectsRows` の案件の想定期間） | `index.doc(p.path)?.headings[p.heading]?.props ?? {}` | `const doc = index.doc(p.path); doc ? (projectHead(doc, p)?.props ?? {}) : {}` |
| `src/bridge/gantt.ts:305`（`specialProjectsFor` の query） | `k.line > p.line` | 特別なファイルの案件は H1 のみ（ファイル名の案件は作られない）ので**変えない**。ただし `p.file` の案件にも通るよう `(p.file ? k.line >= p.line : k.line > p.line)` に揃える |
| `src/obsidian/views/DashboardView.ts:296〜302`（緊急度の書き込み） | `doc.headings.findIndex((h) => h.line === project.line)`・`{ heading }` | `setProperty(doc, projectOwnerOf(project), 'urgency', urgencyRaw(level))`。ファイル名の案件でも書ける（先頭の `- @緊急度:`）。**`heading < 0` で黙って return する行は消す** |
| `src/obsidian/views/DashboardView.ts:368〜370`（`writeGoal`：案件へ移りプロパティパネルを開く） | `openPropertyPanel(cm, project.line)` | `project.file` のときは、**ファイルの 0 行目へ移るだけ**（パネルを開かない。パネルは見出し・項目の行用。仮定-X3。実装メモに書く） |
| `src/bridge/dashboard.ts`・`gantt.ts` のコメント「案件の行＝見出し 1」 | – | ファイル名の案件では 0 行目、と 1 行で直す |
`priority`（優先度）の書き込み（B の M100 以降の「優先度でレーン分け」。別の task）が `projectOwnerOf` を使えるよう、`src/features/project-owner.ts` を先に作っておく（B の task が同じ関数を使う。`src/obsidian/views/DashboardView.ts` は B の task と同じファイル。**局所の変更**にとどめ、無関係な整形をしない）。

**場合分け・テストの例**（`tests/unit/bridge-dashboard.test.ts`・`bridge-gantt.test.ts`・新しい `tests/unit/project-owner.test.ts`。`VaultIndex` に md を入れる作り方は、既存のテストの先頭を `sed -n 1,40p` で写す）:
- `projectOwnerOf({ heading: 3 })` → `{ heading: 3 }`、`projectOwnerOf({ heading: null })` → `{ file: true }`。
- 索引に `案件/新基幹.md`＝`- @ゴール: 年内\n- @期限: 2026-12-31\n- [ ] 画面を決める\n## 設計\n- [ ] 構成\n` を入れる:
  - ダッシュボード: 案件の VM が 1 つ。`name` が `新基幹`・`id`（`projectKey`）が `案件/新基幹.md:0` の形（`taskKey(path, 0)`）・目標（`target`）が line 0・タスク 2 件・案件のプロパティの表に `ゴール: 年内`・`期限` が出る。
  - ガント: 行が `案件`（group・`isProject`・title `新基幹`・`plan` null・`due` が 2026-12-31）→ タスク `画面を決める`（depth 1）→ まとまり `設計`（depth 1）→ `構成`（depth 2）の順。**0 行目が見出し 2 のファイル**（`## 設計\n- [ ] 構成\n`）でも、`設計` の行が出る（`h.line >= p.line` の確かめ）。
- `案件/社内.md`＝`- @ゴール: 全体\n- [ ] 月次\n# 別件\n- @ゴール: 別\n- [ ] 作業\n`: ダッシュボードの案件の VM が 2 つ（`社内`・`別件`）。ガントの案件の行が 2 つで、`月次` は `社内` の下・`作業` は `別件` の下。
- 既存のテストが、置き換えなしで通る（H1 から始まる md の案件の `id`・行・順は変わらない）。

**範囲の外**: 案件を閉じる・移す・分ける・区切りを足す・差し込みの見出しの一覧・会議のリンク（次の task）。実機 E2E（次の task）。ダッシュボード・ガントのリポジトリ。B の M100 以降の変更（優先度のレーン・sticky・今日ボタンなど）。

**推奨モデル**: 実装 Sonnet 5.5（medium）／レビュー Sonnet 5.5（medium）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 [単体] `projectOwnerOf`: `{heading:3}`→`{heading:3}`、`{heading:null}`→`{file:true}`（tests/unit/project-owner.test.ts）
- [ ] #2 [単体] ダッシュボード: `案件/新基幹.md`（H1 なし）で案件の VM が 1 つ（name 新基幹・id が `taskKey(path, 0)`・target が line 0・H1 より前のタスクを含む・案件のプロパティの表にゴール・期限）。途中に H1 がある `案件/社内.md` では VM が 2 つ（tests/unit/bridge-dashboard.test.ts）
- [ ] #3 [単体] ガント: ファイル名の案件の行（group・isProject・title・due）→ タスク → まとまりの順。0 行目が `##` の見出しのファイルでも、その見出しの行が出る。途中に H1 があるファイルで 2 つの案件の行にタスクが正しく分かれる（tests/unit/bridge-gantt.test.ts）
- [ ] #4 [単体] 既存の bridge-dashboard・bridge-gantt・bridge-gantt-lock のテストが置き換えなしで通る
- [ ] #5 [静的] `npm run check`（型エラー 0・`heading: -1` が残っていない）・`npm run test:unit` が終了コード 0
- [ ] #6 [確認] 実装メモに、変えた場所の 前 → 後の表（上の表との差があれば理由）と、仮定-X3（ファイル名の案件では案件のパネルを開かない）がある
<!-- AC:END -->
