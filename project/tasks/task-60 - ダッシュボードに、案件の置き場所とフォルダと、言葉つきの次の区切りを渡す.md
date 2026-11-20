---
id: TASK-60
title: ダッシュボードに、案件の置き場所とフォルダと、言葉つきの次の区切りを渡す
status: Done
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 23:55'
labels:
  - dashboard
  - 'review:approved'
milestone: m-15
dependencies:
  - TASK-59
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/bridge/dashboard.ts
  - src/obsidian/views/DashboardView.ts
  - src/settings/settings.ts
priority: medium
ordinal: 60000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの決定（2026-11-16・コメント C-007）: 「特殊フォルダは廃止…案件がとっ散らかる問題へは、ダッシュボードをもっと充実度を上げることで対処する」。dashboard の M9 で、案件の行に、置き場所（`ProjectVM.location`）・フォルダごとのまとめ（`ProjectVM.folder`・`groupByFolder`）・言葉つきの次の区切り（`nextMilestone.text` をそのまま出す）ができた。このリポジトリは、その中身を作って渡す。改修プラン（版 2）の 7 章「置き場所が自由になることへの対処」と、D1 の表・モック 11 の注記 6。

**今の状態（2026-11-16 に確かめた）**: `src/bridge/dashboard.ts` の `toBoardVM(index, clock, settings)`（157 行目〜）が、案件ごとの `ProjectVM` を作る。`nextMilestone` は `{ text, title, overdue, target }`（`text` の今の形は、`toBoardVM` の中と、markdownParser の `nextMilestoneOf`・`boardHint` を読んで確かめる。改修プランの調べでは、日付だけ「11/20」）。`location`・`folder` は入れていない。`src/obsidian/views/DashboardView.ts` の `buildProps()` は、`groupByFolder` を渡していない。設定の `dashboard` は `{ sortMode, views, currentView }`。

**変えること**:

1. **置き場所とフォルダ**（`toBoardVM` の、案件ごとの所）:
   - `location: { text: <案件ファイルのパス>, target: { path: <パス>, line: 0 } }`。`text` は、Vault からのパス（`総務/行事.md`。拡張子つき）。
   - `folder: <パスの、最後の '/' より前>`（`総務/行事.md` → `総務`。`総務/2026/行事.md` → `総務/2026`。Vault の直下の `行事.md` → `''`）。
2. **次の区切りの文字**（`nextMilestone.text`）: 新しい関数 `nextMilestoneText(date: string, today: string): string`（`src/bridge/dashboard.ts`。単体テストする）。`date` は区切りの期限（`YYYY-MM-DD`）。

   | 期限と今日 | 文字 |
   |---|---|
   | 期限が、今日より 2 日以上あと（5 日あと） | `次の区切り 11/20 ・ あと 5 日` |
   | 期限が、あした | `次の区切り 11/17 ・ あした` |
   | 期限が、今日 | `次の区切り 11/16 ・ 今日` |
   | 期限が、過ぎた（3 日前） | `次の区切り 11/13 ・ 3 日超過`（`overdue: true` は、今のまま） |
   - 日付の文字は、`M/D`（月・日の頭の 0 を付けない。今の `monthDay` の形）。年をまたいでも、年は出さない（今の決まりのまま）。
   - `title`（重ねたときの文字）・`target`・`overdue` は、今のまま。
3. **フォルダごとにまとめる**: 設定の `dashboard` に `groupByFolder: boolean`（既定 false）を足す。`buildProps()` に、`groupByFolder: settings.dashboard.groupByFolder` と、`onGroupByFolderChange: (on) => { settings.dashboard.groupByFolder = on; void plugin.saveAll(); this.refresh() }` を渡す。
   - `groupByFolder` が true のとき、`board.projects` の並びを、**フォルダの名前の順（文字コードの順。`''` が最初）→ その中は、今の並び（`sortMode`）の順**にしてから渡す（部品は、渡された順に、フォルダの見出しを付ける）。並べ替えは、新しい関数 `orderByFolder(projects: ProjectVM[]): ProjectVM[]`（安定な並べ替え。単体テストする）。
   - まとめているあいだは、`sortable: false`（ドラッグでの並べ替えを止める）にして渡す。
4. **状況の「待ち」の行**: markdownParser の M10 で、`projectStatus().waiting` の文字が、`題（関係者）` の形に変わった。このリポジトリで、その文字を作り直していれば（`grep -rn "催促した\|返事：" src`）、消す（parser の文字を、そのまま渡す）。

**場合分け**:
- Vault の直下の案件ファイル: `location.text` が `行事.md`、`folder` が `''`（部品が `（Vault の直下）` と出す）。
- 1 つのファイルに案件が 3 つ: 3 つとも、同じ `location`・`folder`。
- 区切りのない案件: `nextMilestone: null`（今のまま。部品が「区切りがない」を出す）。
- 「対象」で絞っている（TASK-53）: 絞ったあとの案件に、同じ決まり。
- `groupByFolder` が true で、`sortMode` が `priority`: フォルダの順 → 優先度の順。

**守ること**: 案件の id（`projectKey`）・タスクの VM・コピーの文字（`copyText`・`allCopyText`）を変えない。設定の値は、`plugin.settings.dashboard` の 1 か所だけに持つ。

**範囲の外**: 案件の行の見た目（dashboard の M9）。

**期待が変わる既存のテスト**: `tests/unit/bridge-dashboard.test.ts` の、`nextMilestone.text` の期待（日付だけ → 言葉つき）。`tests/obs-e2e/dashboard.e2e.ts` の、次の区切りの文字を確かめているもの。

**テストの例**（`tests/unit/bridge-dashboard.test.ts`。今日は 2026-11-16）:
- `nextMilestoneText('2026-11-20', '2026-11-16')` → `次の区切り 11/20 ・ あと 4 日`
- `nextMilestoneText('2026-11-17', '2026-11-16')` → `次の区切り 11/17 ・ あした`
- `nextMilestoneText('2026-11-16', '2026-11-16')` → `次の区切り 11/16 ・ 今日`
- `nextMilestoneText('2026-11-13', '2026-11-16')` → `次の区切り 11/13 ・ 3 日超過`
- `総務/行事.md` の案件 → `location.text` が `総務/行事.md`、`folder` が `総務`。`行事.md` → `folder` が `''`。
- `orderByFolder`: フォルダが `経理`・`総務`・`''`・`総務` の順の 4 件 → `''`・`経理`・`総務`（元の 2 番目）・`総務`（元の 4 番目）。

**E2E の場面**（`tests/obs-e2e/dashboard.e2e.ts` に足す）:
1. ダッシュボードの案件のタブで、案件の名前の右に、置き場所（例 `案件/総務.md`）が、灰色で出る。押すと、そのファイルが開く。
2. 区切りのある案件の右端の文字が、`次の区切り ` で始まり、`あと`・`あした`・`今日`・`超過` のどれかを含む。
3. 「見え方 ▾」→「フォルダごとにまとめる」→ フォルダの見出しが出る。開き直しても、まとめたまま。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 案件の VM に、`location`（パスと、開く先）と `folder`（フォルダの名前。Vault の直下は `''`）が入る（単体）
- [x] #2 `nextMilestoneText` が、説明の表の 4 つの形の文字を返す（単体）
- [x] #3 `orderByFolder` が、フォルダの名前の順に、元の順を保って並べる（単体）
- [x] #4 実機で、案件の行に置き場所が出て、押すとその案件ファイルが開く（実機の E2E）
- [x] #5 実機で、次の区切りが `次の区切り M/D ・ …` の形で出る（実機の E2E）
- [x] #6 「フォルダごとにまとめる」が、設定（`dashboard.groupByFolder`）に覚えられ、開き直しても同じ（実機の E2E）
- [x] #7 doc-20・doc-21 の、ガントの案件の行・見た目の設定・カレンダーの設定・ダッシュボードの置き場所を書くべき節を直し、節の番号を最終要約に書いてある
- [x] #8 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】
1. テスト・ビルド・E2E のコマンドに `|`（パイプ）をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。
2. ファイルの編集は編集ツール（edit / write）だけ。sed -i・cat >・python ヒアドキュメントで書かない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 実装開始時に date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まる。
7. 長い出力をそのまま取り込まない。
目安 60 分（開始 08:41）
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（TASK-60）
- bridge/dashboard.ts: nextMilestoneText（区切りの期限 firstDate(due) と今日から。M/D は頭の 0 なし）・folderOf・orderByFolder（安定。folder がなければ ''）。案件の VM に location（text=パス・target=line 0）と folder。nextMilestone.text は言葉つき（title・target・overdue は今のまま）。
- DashboardView: groupByFolder と onGroupByFolderChange（settings.dashboard.groupByFolder の 1 か所）。ON のとき、「対象」で絞ったあとの案件を orderByFolder し sortable: false にして渡す。allCopyText・copyText は変えない。
- 状況の「待ち」: grep で「催促した」「返事：」は src に無し。parser の文字をそのまま渡している（直す所なし）。
- 期待が変わった既存のテスト: bridge-dashboard.test.ts の nextMilestone.text（'次の区切り 11/20 ・ あと 10 日'）。jump.e2e.ts（案件ジャンプの次の区切り）は別の作りで、変更なし。
- E2E: dashboard.e2e.ts に 3 件（置き場所・次の区切りの言葉・フォルダごとにまとめる。開き直しても同じ）。全件 31 spec 通った。
- AC7 の最終要約（直した節）: doc-20 の 1.2（設定の表：ガント・カレンダー・ダッシュボードの見た目の 3 行）・1.4（カレンダー：見出しの深さ・土日・線の時刻・設定の小窓／ガント：案件の行・見た目の設定／ダッシュボード：置き場所・次の区切りの言葉・フォルダごとにまとめる）。doc-21 の 3.2（MyworkSettings に gantt.look・calendar・dashboard.groupByFolder、設定の 1 か所の原則）・3.4（calendar-settings.ts・gantt.ts・dashboard.ts の関数）。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-11-18 08:55・M16）

- 判定: 合格（必須 0 件）
- 見たもの: 実装メモ・最終要約まで。`git diff b87bf84..716610f`（`src/bridge/dashboard.ts`・`src/obsidian/views/DashboardView.ts`・`src/settings/settings.ts`・テスト・doc-20・doc-21）。dashboard ライブラリの `BoardTab.svelte`（取っ手と `sortable`）、markdownParser の `diffDays`（`a - b`）と `sortBoardRows`（sortMode の順）を読んだ。テスト: `npm run test:unit` 457 件すべて通る（35 files）。`npm run check` 終了コード 0。`npm run test:obs -- --spec tests/obs-e2e/dashboard.e2e.ts` 終了コード 0・10 passing（ログは scratchpad の obs-dashboard.log）。
- まとめ: AC1〜AC8 を満たす。`nextMilestoneText` の 4 つの形、`orderByFolder` の安定な並び（sortMode の順のあとに適用）、`location`・`folder` の値は単体で確かめた。置き場所を押すとファイルが開くこと、次の区切りの文字、「フォルダごとにまとめる」の開き直しは E2E で確かめた。「待ち」の文字は parser の値をそのまま渡しており、作り直しはない（grep で確認）。`groupByFolder` は `plugin.settings.dashboard` の 1 か所だけで、写しはない（`memory` の `db.groupByFolder` は部品の既定の口で、このリポジトリは使わない）。doc-20 の 1.2・1.4、doc-21 の 3.2・3.4 は task の内容と合っている。まとめているあいだのドラッグ止めは、実装（`sortable: false`）と部品（取っ手を出さない）の両方で止まっていることを確かめた。指摘は任意のみ。実装 AI が報告した 7 か条の違反 2 件は、task にも差分にも記録がなく、書き方を確かめられない。合否には数えず、記録だけにする。

#### 001 ドラッグ止めを確かめるテストがないことについて（任意）

- 事実: まとめているとき `sortable: false` を渡すのは `src/obsidian/views/DashboardView.ts`（`shownBoard`）。部品も、まとめているとき取っ手を出さない（dashboard の `BoardTab.svelte` の `showHandle={!grouped}`）。二重に止まっている。ただし、単体テストも E2E（`tests/obs-e2e/dashboard.e2e.ts` の 3）も、取っ手が出ないことは確かめていない。
- 影響: 今の実装では止まっている。テストがないので、後で壊れても気づきにくい。
- 直し方（任意）: E2E の 3 に「まとめているあいだは、案件の取っ手（`db-handle`）が出ない」を 1 件足す。
- OK の条件: 取っ手がないことを E2E で確かめる。または、見送りの理由。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
- 反映:
- 確認:

#### 002 次の区切りの言い回しを、parser の関数と別に作っていることについて（任意）

- 事実: markdownParser の `display/chips.ts` の `nextMilestoneText`（`11/20 あと 10 日`）と、このリポジトリの `nextMilestoneText`（`次の区切り 11/20 ・ あと 10 日`）は、日数の数え方（`diffDays`）を共有し、言い回しは別。task が、このリポジトリの関数として指定している。
- 影響: 今は食い違わない。parser の言い回しや日数の決まりを変えても、このリポジトリの文は追従しない。
- 直し方（任意）: 今のままでよい（task の指定どおり）。見送ってよい。
- OK の条件: 見送りの理由を書けば OK。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
- 反映:
- 確認:
