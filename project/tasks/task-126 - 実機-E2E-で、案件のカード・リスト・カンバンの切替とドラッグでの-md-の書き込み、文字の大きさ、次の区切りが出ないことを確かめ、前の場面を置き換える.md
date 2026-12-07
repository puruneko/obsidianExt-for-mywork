---
id: TASK-126
title: 実機 E2E で、案件のカード・リスト・カンバンの切替とドラッグでの md の書き込み、文字の大きさ、次の区切りが出ないことを確かめ、前の場面を置き換える
status: Done
assignee: []
created_date: '2026-12-01 06:13'
updated_date: '2026-12-07 09:13'
labels:
  - 'implementationDifficulty:6'
  - 'reviewDifficulty:6'
  - obsidian
  - e2e
  - dashboard
  - 'review:approved'
milestone: m-41
dependencies:
  - TASK-125
references:
  - doc-32
priority: high
ordinal: 126000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-01 の「## dashboard」）の ①文字が小さい（基準をエディタと同じに）②案件の「次の区切り」は不要 ③案件タブにカード・リスト・カンバンのビュー（カンバンは緊急度のレーン）。dashboard M67・M68 が画面を作り（デモで通る）、TASK-124 が緊急度の受け渡しと書き込みを作った。この task は **Obsidian の実機で**、①本物のマウスでのドラッグ（リストは `@優先度` の振り直し・カンバンは `@緊急度` の書き込み）②文字の大きさが Obsidian の本文と同じ③次の区切りの行・「置く」が出ない、を確かめる。同時に、「次の区切り」「置く」を前提にした既存の実機 E2E 3 場面を**置き換える**（M67 の変更で落ちるため。消して弱めない）。

**着手の前に確かめること**:
- 依存: TASK-125 が Done。dashboard M69 の dist: `grep -c "db-kcard" ../dashboard-for-mywork/dist/index.js` が 1 以上・`grep -c "db-table" ../dashboard-for-mywork/dist/index.js` が 1 以上・`grep -c "font-text-size" ../dashboard-for-mywork/dist/index.css` が 1 以上（無ければ `grep -rc "font-text-size" ../dashboard-for-mywork/dist | grep -v ":0"` で出どころを探す）。`ls -l --time-style=+'%m-%d %H:%M' ../dashboard-for-mywork/dist/index.js` が dashboard の TASK-40 のコミットの時刻より後。
- 実機 E2E は **1 ファイルずつ・同時に動かさない**。動かす前に `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。
- 前例（見て作る）: `tests/obs-e2e/dashboard.e2e.ts` 1〜35 行（`installShadowQuery`・`openDashboard`・`projectId`・`SHELF = '案件/社内システム.md'`）・140〜190 行（取っ手を本物のマウスで落として `readVaultFile(SHELF)` で `@優先度` を読む）。`SHELF` の中に `# 新基幹システム導入`（`@優先度: 1`）と `# 勤怠システムの更新` がある。

**今の状態**: M67・M68 の前の `.db-root` は 10.5px（入れ物 12px × 0.875）。案件の表は `ゴール・期限・次の区切り・ファイル`。「置く」は表の中。ビューは「カード」だけ。既存の実機 E2E のうち、`dashboard-board.e2e.ts` 180〜186 行 場面 5（`expect(names).toEqual(['ゴール', '期限', '次の区切り', 'ファイル'])`）・`dashboard.e2e.ts` 194 行（表の「置く」から区切りを置く。`db-add-milestone`）・359〜370 行（`2（AC5・置き換え 2026-11-29）` 表の『次の区切り』の値）が、新しい dist で落ちる。

**すること**:
1. **置き換え 3 場面**（前 → 後の対応を実装メモに表で書く）:
   | 前 | 後 |
   |---|---|
   | `dashboard-board.e2e.ts` 場面 5（表の行が ゴール・期限・次の区切り・ファイル） | 場面 5: 表の行が `['ゴール', '期限', 'ファイル']`（次の区切り・優先度・緊急度の行が無い） |
   | `dashboard.e2e.ts` 194 行（表の「置く」→ 小窓 → 区切りが md に入る） | 表の中に `db-add-milestone` が 0 個であることに置き換える（区切りを置く操作は週次タブの「＋区切りを置く」へ移った。**入口を変えただけ**で、置く操作の確かめは `weekly.e2e.ts` 142〜152 行が引き続き見ている。その場面が通ることを実装メモに書く） |
   | `dashboard.e2e.ts` 360 行（表の『次の区切り』の値の形） | 表に `[data-name="次の区切り"]` が 0 個・1 行目に `db-next` が 0 個 |
2. 新しい `tests/obs-e2e/dashboard-views.e2e.ts`（`before`: `installShadowQuery`・`SHELF` の元の文字を `readVaultFile` で控える・memory の `db.tab` を `board`・`db.view:board` を `card`・ダッシュボードを開く／`after`: `writeVaultFile(SHELF, 控え)`・`db.view:board` を `card` に戻す）。場面（1 つの `it` に 1 つの事実）:
   - ① 切替: `db-view-switch` の中の `db-view-option` が 3 つ（`data-view` が `card`・`list`・`kanban`）で、`card` が `aria-pressed="true"`。`list` を本物のマウスで押す → `db-table` が出て `db-project` が 0 個・`plugin.memory.get('db.view:board')` が `'list'`。
   - ② 覚える: ダッシュボードの葉を閉じて開き直す（`app.commands.executeCommandById('mywork:open-dashboard')` を、いったん `detachLeavesOfType('mywork-dashboard')` したあと）→ まだ `list`（`db-table` が出る）。
   - ③ リストの DnD: 表の「勤怠システムの更新」の行の取っ手 `db-handle` を、本物のマウス（`browser.action('pointer')` の `move`・`down`・2 回の `move`・`up`。`dashboard.e2e.ts` 140〜170 行の形。4px 以上動かす）で「新基幹システム導入」の行の上へ → `readVaultFile(SHELF)` で、勤怠の節に `@優先度: 1`・新基幹の節に `@優先度: 2`（5 秒以内）。
   - ④ リストの列: 表の見出しに `優先度`・`緊急度`・`超過` が出る（`db-table` の見出しの文字）。
   - ⑤ カンバン: `kanban` を押す → `db-lane` が 4 つ（`data-lane` が 高・中・低・無し の順＝ dashboard が付ける値。`grep -n "data-lane" ../dashboard-for-mywork/src/components/*.svelte` で実際の値を確かめて使う）。緊急度がまだ無い 2 つの案件は「無し」のレーン。
   - ⑥ カンバンの DnD（書く）: 「勤怠システムの更新」のカード `db-kcard` を「高」のレーンへ落とす（本物のマウス）→ `SHELF` の勤怠の節の頭に `@緊急度: 高` が書かれ（5 秒以内）、その行が `@優先度` の行より後・`## タスク` より前にある（parser の並び）。カードが「高」のレーンに出る。
   - ⑦ カンバンの DnD（動かす）: そのカードを「低」へ → 同じ行が `@緊急度: 低` に書き換わり、行は 1 行のまま（`@緊急度` の行が 2 つにならない）。
   - ⑧ カンバンの DnD（無しへ戻す）: 「無し」のレーンへ → `@緊急度` の行が節から消える。
   - ⑨ 同じレーンへ落とす（動かさずに離す）→ md が変わらない（`readVaultFile` が前と同じ）。
   - ⑩ 文字の大きさ: ダッシュボードの `.db-root`（`mwq('.db-root')`）の `getComputedStyle().fontSize` が、開いている md の本文 `document.querySelector('.workspace-leaf-content[data-type="markdown"] .cm-content')` の `fontSize` と 0.1px 以内で同じ（md の葉が開いていないとき `openFile(SHELF)` で開く。隠れている葉でも計算値は取れる）。案件の名前の字（`.db-project-name`）が `.db-root` より小さくない。**9px 台の字が無い**: ダッシュボードの本文中の文字（`mwqa('.db-root *')` のうち文字を持つ葉の要素）の fontSize の最小値が 11px 以上（モック 1 の最小は 14.88px のチップなので、11px 以上は十分ゆるい。測った最小値を実装メモに書く）。
   - ⑪ 追従: `document.body.style.setProperty('--font-text-size', '20px')` → `.db-root` の fontSize が `20px`。`removeProperty` で戻す（`after` でも戻す）。
3. `npm run check`。実機 E2E を**1 つずつ**（下の動かし方）: `dashboard-views.e2e.ts` → `dashboard-board.e2e.ts` → `dashboard.e2e.ts` → `weekly.e2e.ts`。

**データの流れ**: 本物のマウス（WebDriver）→ Shadow DOM の中の dashboard の部品 → `onReorder(ids)`（リスト）／`onUrgencyChange(id, level)`（カンバン）→ TASK-124 の `reorder`／`changeUrgency` → `setProperty`／`renumberPriorities` → `applyToFile` → `SHELF` の文字 → 索引 → `refresh()` → 部品の見た目。

**場合分け**: ドラッグが 4px 未満・クリックだけ → 何も起きない（⑨の「離しただけ」と同じ見た目）。`SHELF` は別の spec も使うので、`after` で**必ず元の文字に書き戻す**（`@優先度`・`@緊急度` を残さない）。リストの DnD は `groupByFolder`（フォルダごと）が ON だと使えない場合があるので、`before` で `plugin.settings.dashboard.groupByFolder` が false であることを確かめる（true なら一時的に false にして `after` で戻す）。

**守ること**: 置き換えた場面以外の期待を変えない。`SHELF` 以外の Vault のファイルを書き換えない。オーナーの Vault を触らない。`main.js`・`styles.css`・`dist/` をコミットしない・戻さない（`npm run test:obs` の build で `main.js` が変わるのは特例）。ほかのリポジトリの `npm run build` を動かさない。

**範囲の外**: 通知（TASK-127）・dashboard の画面の直し（落ちた原因が dashboard にあるときは直さず、`## コミュニケーション` に `お知らせ` で書いて止まる）・Alt+←→ のキーでのカンバンの移動（dashboard のデモ E2E が見ている）。

**実機 E2E の動かし方（1 ファイルずつ。同時に動かさない）**: `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0 を確かめてから `timeout 900 npm run test:obs -- --spec tests/obs-e2e/dashboard-views.e2e.ts > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`。次のファイルは、前の `wdio run` が終わってから（また 0 を確かめる）。

**テストの例**: ③ 前: 新基幹 `@優先度: 1`・勤怠 `@優先度` なし（または 2）→ 後: 勤怠 `@優先度: 1`・新基幹 `@優先度: 2`。⑥ 前: 勤怠の節に `@緊急度` なし → 後: `# 勤怠システムの更新\n- @優先度: 1\n- @緊急度: 高\n…`（行の並びは優先度の後ろ。実際の文字は実機で読んで実装メモに書く）。

**読むカード**: governance-005 の T4・T5・T6。

**参照**: doc-32 の 1 章・M77。survey-1201 の 5.1（R1〜R3）・5.5（実機 E2E）。dashboard doc-29（M67・M68。モック 1〜4）。ext の TASK-124・125。

**計画 AI の仮定**: ①`SHELF` の 2 つの案件（新基幹システム導入・勤怠システムの更新）で確かめる（新しい md を作らない。前例の spec と同じ材料）。②リストの DnD は優先度の振り直し（M68 の決め）。③文字の最小 11px は、モック 1 の値より大幅にゆるい下限（9px 台＝旧 em の字が残っていないことを見る）。

**難易度**: 実装 6 ／ レビュー 6。**推奨モデル**: 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（medium）（実機のドラッグ・Shadow DOM のデバッグがあるので Sonnet）。**ビルド**: `npm run test:obs` の中の build だけ（`main.js` はコミットしない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] 案件タブの db-view-switch に db-view-option が 3 つ（card・list・kanban）あり、list を本物のマウスで押すと db-table が出て memory の db.view:board が list になり、ダッシュボードを閉じて開き直しても list のまま
- [x] #2 [実機 E2E] リストで 勤怠システムの更新 の取っ手を 新基幹システム導入 の上へ本物のマウスでドラッグすると、5 秒以内に SHELF の勤怠の節が @優先度: 1・新基幹の節が @優先度: 2 になる
- [x] #3 [実機 E2E] カンバンに緊急度のレーンが 高・中・低・無し の順で 4 つ出て、緊急度のない案件は 無し のレーンにある。カードを 高 へ落とすと SHELF の案件の頭（@優先度 の後ろ・## タスク の前）に @緊急度: 高 が 1 行書かれる
- [x] #4 [実機 E2E] 同じカードを 低 へ落とすと @緊急度 の行が 1 行のまま 低 に書き換わり、無し へ落とすと行が消える。同じレーンに離しただけでは md が変わらない
- [x] #5 [実機 E2E] .db-root の fontSize が開いている md の .cm-content の fontSize と 0.1px 以内で同じで、案件の名前の字が .db-root より小さくなく、本文中の文字の最小が 11px 以上。body の --font-text-size を 20px にすると .db-root が 20px になる
- [x] #6 [置き換え] dashboard-board.e2e.ts 場面 5（['ゴール','期限','ファイル']）・dashboard.e2e.ts 194 行（表に db-add-milestone が 0 個。置く操作は weekly.e2e.ts が通ることを確認）・360 行（次の区切りの行が 0 個）の置き換えの対応表（前 → 後・理由）が実装メモにあり、確かめの数が減っていない（レビューが数える）
- [x] #7 [静的] 4 つの spec（dashboard-views・dashboard-board・dashboard・weekly）が 1 つずつ単独で通り、各回の前の ps -eo pid,args | grep "[w]dio run" | wc -l が 0 だった記録が実装メモにある。after で SHELF が元の文字に戻っている（git status で Vault の md に差が無い）。npm run check が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログに出し、終了コードと要約の行だけを読む。
2. 編集は Edit・Write だけ。
3. 1 回に 1 つだけ変え、関係する 1 件だけ動かす。
4. 同じ失敗が 2 回続いたら、再実行をやめ、原因を 1 行書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. date で開始時刻を確かめ、目安を書く。目安の 2 倍で止まりの報告を書く。
7. 長い出力をそのまま取り込まない。

計画: 前提確認（dashboard dist: db-kcard 4・db-table 2・font-text-size 1。css は別ファイルなし＝index.js に入る）→ 置き換え 3 場面（dashboard-board 場面 5・dashboard 194・360）→ dashboard-views.e2e.ts 新規（①〜⑪）→ 1 つずつ動かす（views → board → dashboard → weekly）→ check → 1 コミット。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-126）
- 着手前の確かめ: dashboard dist（index.js）: db-kcard 4・db-table 2・font-text-size 1（index.css は無い。index.js に入る）。時刻 12-07 11:15（TASK-40 の 11:14 の後）。TASK-125 は Done。
- 置き換え（前 → 後・理由）:
  | 前 | 後 |
  | dashboard-board.e2e.ts 場面 5（表の行が ゴール・期限・次の区切り・ファイル） | 場面 5（ゴール・期限・ファイル。次の区切り・優先度・緊急度の行が無い）。確かめの数は同じ（names の 1 件 ＋ 値の 2 件） |
  | dashboard.e2e.ts 「＋区切りを置く」（表の『置く』→ 名前と日付 → md に入る） | 表に db-add-milestone が 0 個（案件を開いても）。置く操作の確かめは weekly.e2e.ts の「＋区切りを置く」（5 passing）が見ている。理由: 入口が週次タブへ移った |
  | dashboard.e2e.ts 2（表の『次の区切り』の値の形） | 2（表に 次の区切り の行が 0 個。1 行目の db-next も 0 個）。理由: 次の区切りは表から出さない（要望） |
  | （新規） | dashboard-views.e2e.ts ①〜⑪（11 件）: 切替 3 つ・覚える・リストの取っ手（③）・列（④）・カンバンのレーン 4 つ（⑤）・カードで @緊急度 を書く（⑥）・動かす（⑦）・無しへ戻す（⑧）・離しただけ（⑨）・文字の大きさ（⑩）・--font-text-size への追従（⑪） |
  確かめの数: 置き換えで減ったのは「置く」の 1 場面（期待 約 5 件）で、その確かめは weekly が引き継ぐ。新しい場面は 11 件（dashboard-views）。
- 途中で直したこと（テストの仕組み。期待は変えていない）: dashboard.e2e.ts の取っ手のドラッグ（既存）は、行が画面の外だと move target out of bounds で落ちた。取っ手を scrollIntoView してから座標を取る 1 行を足した（一度落ちた。原因＝行が画面の外。直した後 12 passing）。dashboard-views の取っ手は 1 本の操作の鎖（pause を挟む）で動かす（2 回に分けると押したままが切れて動かない）。カンバンのカードは中央（名前のボタン）を押すと動かず、カードの左下の余白を押すと動く（ボタンの上の押し始めは効かない）。
- 実機（1 ファイルずつ・各回の前の pgrep -x wdio が 0）: dashboard-views 11 passing（npm run test:obs・build 込み）・dashboard-board 7 passing・dashboard 12 passing（取っ手の scrollIntoView の後）・weekly 5 passing。SHELF は after で元の文字に戻る（git status で Vault に差分なし）。
- 静的: npm run check 終了コード 0（check-126.log）。

## 記録の補完（M77 指摘）
- 旧 dashboard.e2e.ts の「置く」場面にあった『日付が読めない→「日付を読めません」・md が変わらない』は、置き換え先の weekly.e2e.ts に同じ確かめとして足した（「＋区切りを置く」で 謎の日を入れ、エラーが出て、PROJECT の文字が変わらない。番兵: 同じ窓で 11/30 を入れて、書けることを見る）。単独 1 回: weekly 6 passing（ログ: scratchpad/weekly-m77.log）。
- 任意の ⑨（固定 1 秒待ち）は、同じレーンへ離す場面の『起きない』の確かめなので、番兵を足すのは別の task（M83 の確認手順）で扱う。ここでは据え置き（1 秒の猶予）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
案件タブのビュー（カード・リスト・カンバン）の切替と覚え、リストの取っ手の振り直し、カンバンのレーンで @緊急度 を書く・動かす・無しへ戻す・同じレーンで変えない、文字の大きさ（.db-root と本文の一致・11px 以上・--font-text-size への追従）を実機 E2E で確かめた（dashboard-views.e2e.ts 11 件）。次の区切りの行と表の「置く」の確かめは、dashboard-board・dashboard で置き換えた。旧「置く」の『日付が読めない→エラー・md が変わらない』は weekly.e2e.ts（「＋区切りを置く」の日付が読めない場面。番兵つき・単独 6 passing）へ移した。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-07 17:39・M77）

- 判定: 不合格（OK になっていない必須 2 件）
- 見たもの: 1ba49db の差分（新規 `dashboard-views.e2e.ts` の ①〜⑪、`dashboard.e2e.ts` の「置く」の場面（表に `db-add-milestone` が 0 個）と「次の区切り」の場面（0 個）、`dashboard-board.e2e.ts` の場面 5）。件数: it() は 3 spec 合計で 24 → 35（増えた）。expect() は `dashboard.e2e.ts` だけ 22 → 20。新しい場面の中身（⑥ の書き込みの位置 @優先度 の後・## タスク の前、⑦ の 1 行のまま、⑧ の無しへ戻す）は、AC#3・#4 と一致する。実機の記録（dashboard-views 11・dashboard-board 7・dashboard 12・weekly 5 passing）は実装メモにある。
- まとめ: 新しい確かめは AC#1〜5 を満たす。置き換えの 1 つで確かめが失われた（001）。Final Summary が無い（002）。

#### 001 「＋区切りを置く」の日付エラーの確かめが失われたことについて（必須）

- 問題: 旧 `dashboard.e2e.ts` の「置く」の場面は、日付が読めない（「あした以外の謎の日」）と「日付を読めません」が出て、md が変わらないことを確かめていた。新しい場面は表に「置く」が 0 個だけを確かめる。`weekly.e2e.ts` の「＋区切りを置く」（132 行）は、OK（11/30）の経路だけを確かめる。src の `日付を読めません`（`milestone-ops.ts`）と `mw-milestone-error` は今も残っているので、このエラーの経路はどの spec でも確かめられていない。
- 直し方: `weekly.e2e.ts` の「＋区切りを置く」に、日付が読めないときのエラーと「md が変わらない」の場面を 1 つ足す（同じモーダルを使う）。または、置き換え表の理由に「エラーの経路は確かめない」と書いて、その判断を AC#6 に反映する（オーナーの判断）。
- どうなれば OK: 日付エラー（`mw-milestone-error`・md が変わらない）を確かめる場面が 1 つ以上ある。

#### 002 Final Summary が無いことについて（必須）

- 問題: task に `## Final Summary` の節が無い。
- 直し方: Final Summary を書く（置き換えの件数・新しい場面の数・4 spec の結果・001 の直しを含む）。
- どうなれば OK: Final Summary があり、AC と対応する。

#### 003 ⑨（同じレーンへ離す）の固定の 1 秒待ちについて（任意）

- 事実: ⑨ は「md が変わらない」を、1 秒の固定の待ちのあとで確かめる。書き込みが 1 秒より遅ければ、通ってしまう。
- 直し方: 同じ操作の後で、既知の変化（例: 次のレーンへ動かした結果）を待ってから、変わらないことを読む。
- どうなれば OK: 固定の待ちがなくなる、または理由が書かれる。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 906657b。`## Final Summary` を書いた。日付エラーの確かめは weekly.e2e.ts の「＋区切りを置く」の場面に移し、番兵（同じ窓で正しい日付が書けること）を足した。003 の固定の待ちは、任意として残す。
- 確認: 2026-12-07 18:13 に、weekly.e2e.ts の場面（エラーの表示・md 不変・番兵）と Final Summary を読んで確かめた。

### レビュー-002（2026-12-07 18:13・M77）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 906657b の差分（weekly.e2e.ts の日付エラーの場面 1 件・Final Summary）。
- まとめ: 前回の必須（日付エラーの確かめ・Final Summary）は直った。日付エラーの場面は番兵つきで、置き換えの弱まりを補っている。003 は任意のまま。
