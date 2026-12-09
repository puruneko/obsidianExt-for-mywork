---
id: TASK-149
title: ダッシュボードの実機 E2E を、優先度のレーン・ファイル行なしに置き換える（弱めない）
status: Done
assignee: []
created_date: '2026-12-09 04:20'
updated_date: '2026-12-09 14:07'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - obsidianExt
  - test
  - 'model:sonnet-medium'
  - 'review:approved'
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
- [x] #1 実機 E2E: dashboard-views.e2e.ts ⑤〜⑨ が、レーン p1・p2・p3・p4・none の 5 つ・勤怠を p3／p1／none へ落としたときの md の @優先度（1 行・ほかの案件は変わらない・行が消える）・同じレーンでは変わらない、で通る
- [x] #2 実機 E2E: p4 のレーンへ落とすと @優先度: 4 が書かれ、p4 のカードに「#優先度」の札が出る。@緊急度 のある案件に緊急度の札が出る
- [x] #3 実機 E2E: dashboard-board.e2e.ts 場面 5 の表の行が ゴール・期限 の順で、ファイルの行がない
- [x] #4 静的: 置き換えの前 → 後が実装メモの表にあり、確かめの数が減っていない。緊急度のレーンを見ている spec が tests/obs-e2e に残っていない（grep 0 件）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 90 分（開始 19:06）
1. dashboard-views ⑤〜⑨ → 2. dashboard-board 場面 5 → 3. dashboard（TASK-157 の parser M97 分）→ 4. 1 本ずつ
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: dashboard dist の onPriorityChange=1・TASK-146・147 Implemented・build 済み（npm run test:obs の最初）。fixture の勤怠は @優先度 なし。ただし ③ が 勤怠 @優先度: 1・新基幹 2 を書くので、⑤ の時点では 勤怠 p1・新基幹 p2。
実機: dashboard-views 11 → 13 passing（⑨b・⑨c を足した）・dashboard-board 7 passing（変わらず）・dashboard 12 passing（変わらず）。いずれも 1 本ずつ・終了 0。
置き換えの前 → 後:
| spec・場面 | 前 | 後 |
|---|---|---|
| views ⑤ | レーン 高・中・低・無し の 4 つ・勤怠が none | 5 つ p1〜p4・none。勤怠が p1・新基幹が p2（③ の結果） |
| views ⑥ | 勤怠を high へ → @緊急度: 高 が 1 行・@優先度 の後・## タスク の前 | 勤怠を p3 へ → @優先度: 3 が 1 行・## タスク の前・@緊急度 の数が増えない |
| views ⑦ | low へ → @緊急度: 低 に書き換わり 1 行 | p1 へ → @優先度: 1 に書き換わり 1 行・勤怠以外の節の文字が不変 |
| views ⑧ | none へ → @緊急度 が消える | none へ → @優先度 が消える |
| views ⑨ | 同じレーン（none）へ → md 不変 | 同じ |
| views ⑨b（足した） | – | p4 へ → @優先度: 4・p4 のカードに「#優先度 4」の札・@緊急度 を足すと緊急度の札（db-kurg） |
| views ⑨c（足した） | – | SHELF が元の文字に戻る・@緊急度 が残らない |
| board 場面 5 | ゴール・期限・ファイル | ゴール・期限（ファイルの行がない） |
| dashboard 案件名の一覧 | 勤怠・新基幹・旧案件 | ＋ 無題・社内システム（parser M97。ファイル名の案件） |
| dashboard AC4（TASK-60） | 開くと 表の『ファイル』の値が 案件/社内システム.md | 『ファイル』の行がない |
- テストの直し（旧期待の弱めでない）: (1) 5 つのレーンは窓（1024px）に収まらないので、⑤ で左右のサイドバーを閉じ（after で戻す）、レーンの右端「無し」へ本物のマウスで落とせるようにした。(2) dashboard.e2e の取っ手のドラッグは、案件が 5 つになって取っ手と落とす先が窓に入らなくなったので、取っ手を窓の下へスクロール（block: end）。(3) openProject は、直前の書き込みの再描画で閉じ直されることがあり、1 秒待って開いていなければもう一度押す。
- 緊急度のレーンを見ている spec は残っていない（grep の 1 件は置き換えを説明するコメント）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
dashboard の実機 E2E 3 本を、緊急度のレーン→優先度のレーン・ファイルの行の廃止・ファイル名の案件（parser M97）に置き換え、dashboard-views は 11 → 13 passing（⑨b・⑨c を足した）。3 本とも 1 本ずつ通る。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-09 23:06・obsidianExt 12/09）

- 判定: 合格（必須の指摘なし）
- 見たもの: コミット 47891d7（署名 Co-Authored-By: Claude Opus 5.5 を確認）。tests/obs-e2e/dashboard-views.e2e.ts（⑤〜⑨・⑨b・⑨c）と dashboard-board.e2e.ts 場面 5 を読んだ。実機は読むだけで再実行していない。
- 静的: 緊急度のレーンを見ている場所は、コメントの 1 件だけ（有効な確かめは 0 件）。前後の表が実装メモにあり、確かめの数は減っていない（置き換え）。
- まとめ: AC#1〜#4 を満たす（実機の結果は実装メモの記録）。
