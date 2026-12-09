---
id: TASK-149
title: ダッシュボードの実機 E2E を、優先度のレーン・ファイル行なしに置き換える（弱めない）
status: To Do
assignee: []
created_date: '2026-12-09 04:20'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - obsidianExt
  - test
  - 'model:sonnet-medium'
milestone: m-49
dependencies:
  - TASK-147
references:
  - doc-35
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261209/改修プランレポート_20261209.html
  - ~/workspace/for-mywork/__workspace/project/docs/specs/20261209/要望.txt
  - tests/obs-e2e/dashboard-views.e2e.ts
  - tests/obs-e2e/dashboard-board.e2e.ts
priority: high
ordinal: 149000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: dashboard の M102（案件の表から「ファイル」を消す・カンバンを優先度のレーンに）と ext の TASK-146・147 が、本物の Obsidian で md に書き込めることを確かめる。今ある実機 E2E のうち、**緊急度のレーンを前提にしている分と、「ファイル」の行を前提にしている分**を置き換える（消して弱めない）。設計は doc-35 の 1・4 章。

**着手の前に確かめること**（違っていたら止めて実装メモに書く）:
- dashboard の M102 が Done で `dist` ができている（`[ ../dashboard-for-mywork/dist/index.js -nt ../dashboard-for-mywork/src/styles.css ]` が真・`grep -c "onPriorityChange" ../dashboard-for-mywork/dist/types.d.ts` が 1 以上）。TASK-146・147 が Done。TASK-148 の最初のビルドがあるか（`main.js` が `src` より新しい: `[ main.js -nt src/obsidian/views/DashboardView.ts ]` が真）。なければ `timeout 600 npm run build > /tmp/ai-build.log 2>&1` を 1 回。
- `ps -eo args | awk '/[w]dio run/'` が空。
- `grep -n "ファイル" tests/obs-e2e/dashboard-board.e2e.ts` が 106・180〜189 行（`場面 5（表）`。`expect(names).toEqual(['ゴール', '期限', 'ファイル'])`・189 行 `data-name="ファイル"` の値）。
- `grep -n "⑤\|⑥\|⑦\|⑧\|⑨\|⑩" tests/obs-e2e/dashboard-views.e2e.ts | cut -c1-120` が 265〜310 行付近（`⑤ カンバン: 緊急度のレーンが 高・中・低・無し の順で 4 つ…`・`⑥ カンバンの書き込み: 勤怠のカードを 高 のレーンへ…@緊急度: 高`・`⑦ 動かす…低`・`⑧ 無しへ戻す`・`⑨ 同じレーンへ離す`）。`grep -n "async function dragCard" -A8 tests/obs-e2e/dashboard-views.e2e.ts` が 119 行付近。`grep -n "SHELF\|KINTAI" tests/obs-e2e/dashboard-views.e2e.ts | head -6`（`SHELF = '案件/社内システム.md'`・`KINTAI` は案件名）。`grep -n "勤怠\|優先度" tests/obs-e2e/vault/案件/社内システム.md | head`（勤怠システムの更新の節に `@優先度` があるか。**なければ（優先度なし）、勤怠は none のレーン**）。
- 見本の補助: `sectionOf(text, name)`（136 行）・`waitShelf(pred, msg)`（143 行）・`laneNames(lane)`（127 行）。

**置き換え（前 → 後。実装メモに表で書く）**:
`tests/obs-e2e/dashboard-board.e2e.ts` 180〜189 行（場面 5）:
| 前 | 後 |
|---|---|
| コメント「置き換え（TASK-126）: 次の区切りは…」 | 1 行足す: `// 置き換え（2026-12-09）: ファイルの行も出さない。前: ゴール・期限・ファイル → 後: ゴール・期限` |
| `it('場面 5（表）: 新基幹システム導入の表の行は ゴール・期限・ファイル の順。…ゴールとファイルの値は md のとおり'…` と `expect(names).toEqual(['ゴール', '期限', 'ファイル'])`・`textsIn(MAIN, '…data-name="ファイル"…')` の 1 行 | 題 `'場面 5（表）: …の表の行は ゴール・期限 の順。ファイル・次の区切り・優先度・緊急度の行はない。ゴールの値は md のとおり'`・`toEqual(['ゴール', '期限'])`・ファイルの値の行は `expect(names).not.toContain('ファイル')` に |
`tests/obs-e2e/dashboard-views.e2e.ts` ⑤〜⑨（265〜310 行）— 緊急度のレーンの確かめを、優先度のレーンに:
| 前 | 後 |
|---|---|
| ⑤ レーンが `['high','mid','low','none']` の 4 つ・勤怠が `none` | レーンが `['p1','p2','p3','p4','none']` の 5 つ（`mwqa(…db-lane).length === 5`）。勤怠（優先度なしなら）が `none`。`@優先度` のある案件（新基幹システム導入）が、その値のレーン（`p1`〜`p4` のどれか。値は md を読んで決める。`await laneNames('p1')` に含まれる等） |
| ⑥ 勤怠を `high` へ落とす → 節に `@緊急度: 高` が 1 行・`@優先度` の後・`## タスク` の前 | 勤怠を `p3` のレーンへ落とす → 勤怠の節に `@優先度: 3` が 1 行（`sec.split('@優先度').length - 1` が 1）・`## タスク` の前・`@緊急度` の行が**増えない**（落とす前後で `@緊急度` の数が同じ）。`laneNames('p3')` に勤怠 |
| ⑦ `low` へ → `@緊急度: 低` に書き換わり 1 行 | `p1` のレーンへ → `@優先度: 1` に書き換わり 1 行のまま。**ほかの案件の `@優先度` は変わらない**（落とす前後で、勤怠以外の節の文字が同じ。`SHELF` 全体から勤怠の節を除いた文字を比べる） |
| ⑧ `none` へ → 節から `@緊急度` が消える | `none` のレーンへ → 勤怠の節から `@優先度` の行が消える。`laneNames('none')` に勤怠 |
| ⑨ 同じレーンへ離す → md が変わらない | 同じ（`none` のまま `none` へ。md が変わらない） |
- 足す（同じ `describe` の中）: `⑨b p4 のレーン: 勤怠を p4 へ落とすと @優先度: 4 が書かれ、カードに「#優先度 4」の札（db-kpriority）が出る`（`p4` のレーンのカードだけ札が出る確かめ。`db-kurg`（緊急度の札）が `@緊急度` のある案件に出ることも 1 つ）。`⑨c 後始末: SHELF は before で控えた元の文字に戻す`（既存の `after` の戻しが、`@優先度`・`@緊急度` を残さない形のまま働くこと。7 行目のコメント参照）。
- `grep -rn "onUrgencyChange\|緊急度のレーン\|data-lane=\"high\"\|'high'" tests/obs-e2e | cut -d: -f1,2` が、置き換えのあと 0 件になること（ほかの spec が緊急度のレーンを見ていないか確かめる。見つかったら同じ要領で置き換え、実装メモに書く）。

**場合分け**: 勤怠が元から優先度を持つ・持たない（vault の fixture は変えない。`tests/obs-e2e/vault/案件/社内システム.md` は parser の fixture と同じ内容で、`build.test.ts` が突き合わせている。**触らない**）。ドラッグは `dragCard`（`pointerDrag`）の既存の作りのまま。書き込みは Obsidian の自動保存を待つ（`waitShelf`）。

**守ること**: 実機 E2E は 1 本ずつ・同時に動かさない・2 回続けて同じ失敗なら原因を 1 行書いてから直す。**置き換えで確かめの数を減らさない**（⑤〜⑨ は 5 つ → 5 つ＋足した 2 つ以上）。E2E で見つけた製品の不具合は直さず `## コミュニケーション` に書く。最後に `dashboard-views.e2e.ts`・`dashboard-board.e2e.ts` を 1 本ずつ動かして 0 failing。`manifest.json`・`main.js`・`styles.css`・`dist/` をコミットしない。

**範囲の外**: ガントの E2E（TASK-148）・確認手順（TASK-150）・vault の fixture の変更・製品コードの修正。

**読むカード**: governance-005 の T0・T4・T5・T6。**難易度・モデル**: 実装 4 ／ レビュー 4。推奨 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（low）。理由: 既存の spec の置き換えが中心。書いてある表のとおり。判断が要るのは、勤怠の fixture の優先度の有無。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 実機 E2E: dashboard-views.e2e.ts ⑤〜⑨ が、レーン p1・p2・p3・p4・none の 5 つ・勤怠を p3／p1／none へ落としたときの md の @優先度（1 行・ほかの案件は変わらない・行が消える）・同じレーンでは変わらない、で通る
- [ ] #2 実機 E2E: p4 のレーンへ落とすと @優先度: 4 が書かれ、p4 のカードに「#優先度」の札が出る。@緊急度 のある案件に緊急度の札が出る
- [ ] #3 実機 E2E: dashboard-board.e2e.ts 場面 5 の表の行が ゴール・期限 の順で、ファイルの行がない
- [ ] #4 静的: 置き換えの前 → 後が実装メモの表にあり、確かめの数が減っていない。緊急度のレーンを見ている spec が tests/obs-e2e に残っていない（grep 0 件）
<!-- AC:END -->
