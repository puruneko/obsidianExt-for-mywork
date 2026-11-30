---
id: TASK-106
title: ダッシュボードの案件の VM に、優先度・5 つの数・プロパティの表・超過・待ち・進行中のプレビューを入れる
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 03:36'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - unit
  - 'review:approved'
milestone: m-34
dependencies:
  - TASK-105
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - src/bridge/dashboard.ts
  - tests/unit/bridge-dashboard.test.ts
priority: high
ordinal: 106000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-29「# dashboard」の案件タブ）「優先度のついている案件は既定で展開」「1 行目は『優先度 N』『超過 N』『待ち N』『進行中 N』『未着手 N』『完了 N』」「案件プロパティ情報はエディタのプレビューのように見やすい表形式」「超過・待ち・進行中について、md の記載順に配下要素も含めてプレビュー表示」。dashboard M47・M51・M55 が `ProjectVM` に任意の項目 `priority?`・`counts?`・`props?`・`preview?` を足し、描く（`props`・`preview` がないときは前の形）。**このリポジトリが parser の結果からこの 4 つを埋める**（横断調査 1.5・質問-413 C）。

**着手の前に確かめること**: dashboard M55 が合格し dist がある: `grep -c "PreviewLineVM" ../dashboard-for-mywork/dist/types.d.ts`・`grep -c "ProjectCounts" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上（0 なら止まって指揮 AI に知らせる）。このリポジトリの M54 が合格している。`grep -n "^function toProjectVM" src/bridge/dashboard.ts` が 1 件（186 行目付近）。

**今の状態（2026-11-29 に確かめた）**:
- `src/bridge/dashboard.ts` 185〜214 行目 `function toProjectVM(index, row: BoardRow, clock, settings): ProjectVM`: `id`・`name`・`target`・`location`・`folder`・`chips`・`nextMilestone`（`nextMilestoneText(firstDate(m.due), clock.today)` = `次の区切り 11/20 ・ あと 10 日` の形。67〜71 行目）・`goal`・`tasks`・`moreCount`・`status`・`copyText`・`sortable` を入れる。157〜163 行目 `hintToneOf`（期限が過ぎたかの判定の前例: `due && typeof due === 'object' && 'type' in due && isOverdue(due, clock)`）。166〜183 行目 `toTaskVM`（`shape: KINDS[item.kind]`・`hint: boardHint(item, clock)`）。
- dashboard の型（dashboard の plan doc-28 の「型」。読むだけ）: `ProjectCounts { overdue; waiting; doing; todo; done }`・`ProjectPropVM { name: string; value: string; tone?: 'overdue' }`・`PreviewLineVM { depth: number; type: 'task' | 'item' | 'meta' | 'text'; state?: StateId; shape?: ShapeSpec; title: string; chips?: string[]; overdue?: boolean; target: JumpTarget }`。`ProjectVM` に `priority?: number | null; counts?: ProjectCounts; props?: ProjectPropVM[]; preview?: PreviewLineVM[]`。
- dashboard の申し送り（doc-28 の「obsidianExt の M56 への申し送り」）: ①`props` の並びは「見出し 1 のメタ行の md の順 → `次の区切り` → `ファイル`」。`優先度` は入れない（1 行目の札と重なる）。②`preview` の `type: 'meta'` の `title` は `名前: 値`（`@` なし）。③`counts` は survey 1.5 のとおり。dashboard の `propRows`（TASK-23）は、`props` があればそれを使い、`goal === null` なら「ゴール まだ空です・書く」、`nextMilestone === null` なら「次の区切り なし・置く」を後ろに足す（`goal`・`nextMilestone`・`location` は今のまま入れる）。
- parser（読むだけ。`mywork-md-parser` から import できる）: `index.tasks({ includeClosed: true })`（`TaskRef { path; doc; item; project }`）・`doc.headings[p.heading].metas`（見出し 1 の直下のメタ行。`MetaLine { line; name; prop; raw; value; … }`）・`ItemNode { line; role: 'task' | 'meta' | 'unknown' | 'item'; state; title; kind; children: number[]（doc.items の添字）; metas: MetaLine[]; props; empty }`・`dueChip(v, clock)`（`{ text: '期限 11/8 ・ 2 日超過', overdue }`）・`scheduleChip(v, clock)`・`boardHint(item, clock)`・`isOverdue(due, clock)`。
- テスト用の Vault の `案件/社内システム.md` を今日 2026-11-10・いま 15:10 で読んだ値（2026-11-29 に parser の src で確かめた）: 新基幹システム導入のタスクは 帳票レイアウト確認（todo・期限 11/06）・画面一覧の作成（doing）・Bさんに見積を依頼（waiting）・要件の確認（done）・Aさんにお礼を言う（todo）・締め日を経理に確認（todo）。見出し 1 のメタ行は ゴール・期限（2027-03-31）・優先度（1）。`dueChip` の期限の文字は `期限 2027/3/31 ・ あと 141 日`。`boardHint(帳票レイアウト確認)` は `4 日超過`。画面一覧の作成の子は 4 行（14・15 行目 meta・16 行目 item「画面は全部で 10 枚。6 枚まで済み」・17 行目 unknown（題は空。行の文字は `    - わからない：送料の扱い`））。

**すること（`src/bridge/dashboard.ts`）**:
1. import に `dueChip`・`scheduleChip` を足す（`boardHint`・`isOverdue` は既にある）。dashboard の型 `ProjectCounts`・`ProjectPropVM`・`PreviewLineVM` を `svelte-dashboard-lib` から type で import。
2. 新しい関数（どれも export して単体で確かめる。Obsidian に触れない）:
   - `export function projectTaskRefs(index: VaultIndex, p: ProjectNode): TaskRef[]` — `index.tasks({ includeClosed: true })` のうち `t.project !== null && t.project.path === p.path && t.project.heading === p.heading && !t.item.empty`。
   - `function isOverdueItem(item: ItemNode, clock: Clock): boolean` — 状態が `done`・`cancelled` でなく、`@期限` の値が時間の値で `isOverdue` が true（`hintToneOf` の判定を写す）。
   - `export function projectCounts(refs: TaskRef[], clock: Clock): ProjectCounts` — `overdue` = `isOverdueItem` の数（状態を問わず。ほかと重なる）、`waiting` = state `waiting`、`doing` = `doing`、`todo` = `todo`＋`planning`＋`later`、`done` = `done`。`cancelled` はどこにも数えない（質問-414）。
   - `export function projectProps(index: VaultIndex, p: ProjectNode, row: BoardRow, clock: Clock): ProjectPropVM[]` — 見出し 1 の `metas` を md の順に。`m.prop === 'priority'` は飛ばす。`name` は `m.name`。`value` は: `m.prop === 'due'` で値が時間の値なら `dueChip(v, clock).text` の頭の `期限 ` を除いた文字（過ぎていれば `tone: 'overdue'`）、`'plan'`・`'schedule'` で時間の値なら `scheduleChip(v, clock)`、ほかは `m.raw`。そのあと `row.nextMilestone` があれば `{ name: '次の区切り', value: `${m.title} ・ ${nextMilestoneText(firstDate(m.due), clock.today).replace(/^次の区切り /, '')}` }`（過ぎていれば `tone: 'overdue'`）、最後に `{ name: 'ファイル', value: p.path }`。
   - `export function projectPreview(index: VaultIndex, p: ProjectNode, refs: TaskRef[], clock: Clock): PreviewLineVM[]` — 根: `refs` のうち状態が閉じていない（`done`・`cancelled` でない）で、`isOverdueItem` か state が `waiting` か `doing` のもの、行の順。根ごとに、根（depth 0）と子孫（`item.children` をたどる。depth は根からの深さ）を md の順に出す。1 度出した項目（`id`）は 2 度出さない（根が別の根の子孫なら、子孫として 1 回だけ）。行の形:
     - role `task`: `{ depth, type: 'task', state: item.state ?? 'todo', shape: KINDS[item.kind], title: item.title, chips: hint ? [hint] : [], overdue: isOverdueItem(item, clock), target }`（`hint = boardHint(item, clock)`。`overdue` が false ならキーごと付けないでよい）。
     - role `meta`: 親の `metas` の中の同じ行の `MetaLine` を探し、`{ depth, type: 'meta', title: `${m.name}: ${m.raw}`, target }`。見つからなければ行の文字（`doc.lines[line].text`）の前後の空白と頭の `- `・`@` を除いたもの。
     - role `item`: `{ depth, type: 'item', title: item.title, target }`。
     - role `unknown`: `{ depth, type: 'text', title: <行の文字の前後の空白と頭の `- ` を除いたもの>, target }`。
     - `target` は `{ path: p.path, line: item.line }`。
3. `toProjectVM` で `const refs = projectTaskRefs(index, p)` を作り、戻り値に `priority: p.priority`・`counts: projectCounts(refs, clock)`・`props: projectProps(index, p, row, clock)`・`preview: projectPreview(index, p, refs, clock)` を足す（今の項目は全部残す）。
4. spec doc-20 の 1.4 の「ダッシュボード」の箇条に「案件の VM に `priority`（`@優先度`）・`counts`（超過・待ち・進行中・未着手＝まだ＋計画中＋後回し・完了。中止は数えない）・`props`（見出し 1 のメタ行の md の順 → 次の区切り → ファイル。優先度は入れない）・`preview`（超過・待ち・進行中のタスクと配下の行、md の順・重なりなし）を入れる（2026-11-29 の要望）」を足す。

**データの流れ**: `toBoardVM` → `toProjectVM` → parser の索引（タスク・見出しのメタ行・項目の子）→ 4 つの項目 → dashboard の `ProjectRow`（1 行目の札と数・既定の展開・表・プレビュー。dashboard M47・M51）。

**場合分け**:
- `@優先度` がない → `priority: null`（dashboard は札を出さず、既定で開かない）。値が数でない（`@優先度: 高`）→ parser の `p.priority` が null なので null。
- タスクが 0 → `counts` が全部 0・`preview` が `[]`。
- 超過かつ作業中 → `counts.overdue` と `counts.doing` の両方に数える。`preview` では 1 回だけ（根として）。
- 子のタスクが待ち（根の子孫で、自分も根の条件に当たる）→ 子孫として 1 回だけ。
- 見出し 1 にメタ行がない → `props` は `次の区切り`（あれば）・`ファイル` だけ。
- `@期限` が読めない値（`@期限: いつか`）→ `m.raw`（`いつか`）をそのまま。空（`@期限:`）→ `''`。
- 閉じた案件（`##終了`）→ `toBoardVM` が `toProjectVM` を呼ばない（今のまま）。

**守ること**: 今の VM の項目（`chips`・`location`・`goal`・`nextMilestone`・`tasks`・`moreCount`・`status`・`copyText`・`sortable`）を変えない・消さない（dashboard が古い形も読むため。質問-412）。parser の結果をそのまま使い、md を独自に解析しない（行の文字から `- ` を除くのは表示の文字の整形だけ）。既存の `bridge-dashboard.test.ts` の期待を変えない。ほかのリポジトリの `npm run build` を動かさない。

**範囲の外**: 実機での見た目（TASK-109）。いま・マイビュー・週次の VM（dashboard M55 は VM の形を変えない）。

**計画 AI の仮定**: ①`counts` は案件の中のすべてのタスク（`includeClosed: true`。`##終了` の範囲の中も状態で数える）。②`preview` の根は閉じていない状態のタスクだけ。子孫は状態を問わず出す（配下の完了の行も見える）。③`chips` は parser の `boardHint` の 1 つ（期限が過ぎていれば `4 日超過`、ほかは実施日時や関係者の文字）。dashboard の申し送りの「先頭は日時のチップ」は、期限・実施日時があるタスクでは当たる。④メタ行の値の文字は、期限は「期限 」を除いた `dueChip`、想定期間・実施日時は `scheduleChip`、ほかは md の値そのまま（`raw`）。⑤子の行のうち、項目でない行（字下げした文だけの行）は parser の `children` に入らないので出さない。

**テストの例**（`tests/unit/bridge-dashboard.test.ts` に足す。`makeIndex()`・`clock`（11/10 15:10）は既存のもの）:
- 新基幹システム導入の VM: `priority` が 1、`counts` が `{ overdue: 1, waiting: 1, doing: 1, todo: 3, done: 1 }`。勤怠システムの更新: `priority` が null。
- `props` の `[name, value]` が `[['ゴール', '3 月に新システムで受注が回っている'], ['期限', '2027/3/31 ・ あと 141 日'], ['次の区切り', '設計フェーズ ・ 11/20 ・ あと 10 日'], ['ファイル', '案件/社内システム.md']]`。どれにも `tone` がない。`優先度` の行がない。
- `preview` の `[depth, type, title]` が次の 13 行:
  `[0,'task','帳票レイアウト確認']`・`[1,'meta','期限: 2026-11-06']`・`[0,'task','画面一覧の作成']`・`[1,'meta','想定期間: 2026-11-05/2026-11-12']`・`[1,'meta','実施日時: 2026-11-10T10:30/12:00']`・`[1,'item','画面は全部で 10 枚。6 枚まで済み']`・`[1,'text','わからない：送料の扱い']`・`[0,'task','Bさんに見積を依頼']`・`[1,'meta','関係者: Bさん']`・`[1,'meta','実施日時: 2026-11-12T10:00']`・`[1,'item','2026-11-05 15:00 依頼した：11/10 までにお願い']`・`[1,'item','2026-11-10 09:30 催促した：']`・`[1,'item','2026-11-10 09:40 返事：11/12 までに出す']`。
  1 行目は `state: 'todo'`・`overdue: true`・`chips: ['4 日超過']`・`target: { path: '案件/社内システム.md', line: 11 }`。3 行目は `state: 'doing'`。
- 別の索引 `'# P\n- [>] 親\n  - [!] 子\n# Q\n'` → P の `preview` が `[[0,'task','親'], [1,'task','子']]`（子は 2 度出ない）・`counts` が `{ overdue: 0, waiting: 1, doing: 1, todo: 0, done: 0 }`。
- `'# P\n- @期限: 2026-11-08\n- [-] 中止\n- [ ] 期限切れ\n  - @期限: 2026-11-01\n'` → `props[0]` が `{ name: '期限', value: '11/8 ・ 2 日超過', tone: 'overdue' }`（parser の `dueChip` は今日 11/10 で `期限 11/8 ・ 2 日超過` を返す。2026-11-29 に parser の src で確かめた）・`counts.todo` が 1（中止は数えない）・`counts.overdue` が 1。
- `'# P\n'`（タスクなし・メタなし）→ `counts` が全部 0・`preview` が `[]`・`props` が `[['ファイル', <パス>]]`。

**読むカード**: governance-005 の T0・T2・T5（失敗したら T6）。

**参照**: レポートのモック 15〜17（dashboard の案件の 1 行目・表・プレビュー）。plan doc-30 の M56・1 章の 6。survey-1129 の 1.5・質問-412〜414。dashboard の plan doc-28（「型」「obsidianExt の M56 への申し送り」）・TASK-23（`propRows`）・TASK-27（プレビューの描き方。読むだけ）。spec doc-20 の 1.4。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 4 ／ レビュー 5。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: テスト用の Vault（今日 11/10 15:10）の新基幹システム導入の VM の `priority` が 1・`counts` が `{ overdue: 1, waiting: 1, doing: 1, todo: 3, done: 1 }`、勤怠システムの更新の `priority` が null（`tests/unit/bridge-dashboard.test.ts`）
- [x] #2 単体: 新基幹システム導入の `props` の `[name, value]` が `ゴール`・`期限`（`2027/3/31 ・ あと 141 日`）・`次の区切り`（`設計フェーズ ・ 11/20 ・ あと 10 日`）・`ファイル`（`案件/社内システム.md`）の 4 行で、`優先度` の行がない
- [x] #3 単体: 新基幹システム導入の `preview` の `[depth, type, title]` が説明の 13 行のとおりで、1 行目が `state: 'todo'`・`overdue: true`・`chips: ['4 日超過']`・`target.line` 11
- [x] #4 単体: 親（作業中）の子（待ち）は `preview` に 1 回だけ（子孫として）出て、`counts` は `waiting` 1・`doing` 1。過ぎた `@期限` のメタ行は `tone: 'overdue'` で値が `11/8 ・ 2 日超過`、中止のタスクはどの数にも入らない
- [x] #5 単体: タスクもメタ行もない案件は `counts` が全部 0・`preview` が `[]`・`props` が `ファイル` の 1 行
- [x] #6 静的: `toProjectVM` の今の項目（`chips`・`location`・`goal`・`nextMilestone`・`tasks`・`moreCount`・`status`・`copyText`・`sortable`）が残り、既存の `bridge-dashboard.test.ts` の期待を変えずに通る
- [x] #7 文書: spec doc-20 の 1.4 のダッシュボードに 4 つの項目の決まりが書いてある
- [x] #8 `npm run check` と `npm run test:unit` が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し終了コードを見て要約の行だけ読む。2. ファイル編集は編集ツールだけ（sed -i・ヒアドキュメント不可）。3. 1 回に 1 つ変えて関係するテストだけ動かす。全件は完了前に 1 回。4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。5. 別のプログラムが絡む失敗は一時フォルダで直接確かめる。6. date で時刻を確かめ、目安を書く。目安の 2 倍で止まる。7. 長い出力を取り込まない（head・grep -c・git diff --stat を使う）。
目安 60 分（開始 11:43）
計画: 変えるファイル = src/bridge/dashboard.ts（toProjectVM に priority・counts・props・preview を足す。新規 export 関数 projectTaskRefs・projectCounts・projectProps・projectPreview）、tests/unit/bridge-dashboard.test.ts（単体を足す）、project/docs/specs/doc-20 spec の 1.4 に 4 項目の決まりを書く。順番: (1) 着手前 grep と今の VM・テストを読む (2) 純粋関数を書く (3) toProjectVM に項目を足す (4) 単体を足し、関係するファイルだけ動かす (5) spec の文 (6) npm run check と全件の単体。確かめ方: 単体のテスト（受け入れ基準 #1〜#6）と文書の確認（#7）と check・単体の全件（#8）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（実装 AI・開始 11:43）
- 変えたファイル: src/bridge/dashboard.ts（projectTaskRefs・projectCounts・projectProps・projectPreview を export。isOverdueItem・isTimeValue・previewLineOf・bodyTextOf を足し、toProjectVM に priority・counts・props・preview を足した。今の項目は残す）・tests/unit/bridge-dashboard.test.ts（TASK-106 の describe に 8 件を足した。既存の期待は変えていない）・project/docs/specs/doc-20 spec-001 の 1.4 のダッシュボードの箇条に 4 項目の決まりを書いた。
- 判断: props の期限は dueChip の「期限 」を除いた値。想定期間・実施日時は scheduleChip。ほかは md の値（raw）。preview の meta の題は、親の item の metas から「名前: raw」。見つからなければ行の文字（前後の空白と頭の - を除く）。preview の task の overdue は true のときだけキーを付ける。
- 型: VM の props・preview・counts は任意項目なので、単体テストでは非 null 断言（!）で読む。
- 着手時の件数: 単体 551 通過・npm run check 0 エラー 1 警告（既存の tsconfig の警告）。
- 終わった時の件数: 単体 559 通過（+8）・npm run check 0 エラー 1 警告（変化なし）。

レビュー-001 合格: priority・counts・props・preview は dashboard の dist の types.d.ts（ProjectVM の priority?・counts?・props?・preview?）と一致。既存の項目・期待は不変。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
- 案件の VM に priority・counts（超過・待ち・進行中・未着手・完了。中止は数えない）・props（メタ行の md の順 → 次の区切り → ファイル。優先度なし）・preview（超過・待ち・進行中の根と配下。2 度出さない）を入れた。
- 確かめ方: 単体 tests/unit/bridge-dashboard.test.ts の TASK-106 の 8 件（AC1〜AC6 と projectTaskRefs）。npm run check（0 エラー）。npm run test:unit（559 通過）。
- AC との対応: #1 counts・priority / #2 props / #3 preview 13 行と 1 行目 / #4 親子の 1 回・dueChip の tone・中止 / #5 空の案件 / #6 既存の項目が残る（toHaveProperty）/ #7 spec doc-20 の 1.4 / #8 check・単体ともに終了コード 0。
- 残っていること: 実機の見た目は TASK-109 で確かめる。
<!-- SECTION:FINAL_SUMMARY:END -->
