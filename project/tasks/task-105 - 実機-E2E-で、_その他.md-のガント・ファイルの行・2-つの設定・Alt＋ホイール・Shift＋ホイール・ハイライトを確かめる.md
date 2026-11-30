---
id: TASK-105
title: 実機 E2E で、_その他.md のガント・ファイルの行・2 つの設定・Alt＋ホイール・Shift＋ホイール・ハイライトを確かめる
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 02:42'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - e2e
  - 'review:approved'
milestone: m-33
dependencies:
  - TASK-104
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - tests/obs-e2e/gantt.e2e.ts
  - tests/obs-e2e/helpers/shadow-query.ts
priority: high
ordinal: 105000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: TASK-102〜104（特別なファイル・ファイルの行・2 つの設定）と、ganttchart M46・M50（Alt＋ホイールの横スクロール・Shift＋ホイールの縦・案件の名前の張り付き・ハイライト）を、**配布物（`main.js`）を本物の Obsidian で動かして**確かめる（governance-005 の T4）。**Alt などの修飾キーとホイールは、デモで通っても Obsidian の中で効かないことがある**（前回の教訓 4。ganttchart の計画 doc-29 も「Obsidian の中で Alt＋ホイールが効く」をこの task に任せている）。ファイルの行が既定で出るので、既存の `gantt.e2e.ts` の行の数・順の期待が変わる（置き換え）。

**着手の前に確かめること**: TASK-102・103・104 が Done。ganttchart M50 の dist: `grep -c "isFile" ../ganttchart-for-mywork/dist/types.d.ts`・`grep -c "gantt-hl-toggle" ../ganttchart-for-mywork/dist/index.js`・`grep -c "gantt-file-icon" ../ganttchart-for-mywork/dist/index.js` が 1 以上（0 なら止まって指揮 AI に知らせる）。**同じリポジトリで、ほかの AI が実機 E2E を動かしていないこと**。

**今の状態（2026-11-29 に確かめた）**:
- `tests/obs-e2e/gantt.e2e.ts`: 60〜120 行目付近にヘルパー（`openGantt`・`closeGantt`・`rowIds`・`waitRows`・`idOf`）。198 行目〜の場面は、ファイルの行がない前提: 213 行目「新基幹システム導入の中にカーソルを置いて…案件の行と…（8 行）」（`ids.length` が 8・ツリーの最初の題が「新基幹システム導入」）、238 行目「カーソルが案件の外…」（`waitRows(8)`）、247 行目「カーソルが別の案件へ移ると…」（`rowIds().length === 2`・`rowIds()[1]` がタスク）、261 行目「いま開いているファイル」（266〜283 行目が「対象」のメニューの操作の前例: `.mw-gantt-host .mw-scope-host` の Shadow DOM の `mw-scope-button` → `mw-scope-item[data-id="file"]`。範囲の id は `vault`・`folder`・`query`・`file`・`project`）。
- ganttchart の DOM（TASK-41・44〜46。読むだけ）: 横に動く入れ物 `.gantt-body`（`scrollLeft`・`scrollTop`）。ツリーの行 `[data-testid="gantt-tree-row"][data-id]`（ファイルの行は class `gantt-file`・`.gantt-file-icon`・題 `gantt-tree-title`・`data-depth`）。時間の軸の行 `[data-testid="gantt-row"]`。目盛りの 2 行目のセル `gantt-ruler-cell`（`data-start`）、塗る列 `gantt-hl-col`、当たる行 `data-hl="true"`、操作の行の `gantt-hl-label`（「ハイライト：なし」／「ハイライト：11/30（月）」）・スイッチ `gantt-hl-toggle`（`role="switch"`・`aria-checked`・条件がないとき `disabled`）。案件の行は塗らずに上の線（`box-shadow: inset 0 1px 0 var(--mw-line-2)`）。
- テスト用の Vault の `_その他.md`（`# 個人の用事`・3 つの行）。`案件/社内システム.md`（2 つの開いた案件と 1 つの閉じた案件）。
- 修飾キーとホイールを同時に送る前例は、このリポジトリの実機 E2E にない（`grep -rn "performActions" tests/obs-e2e` が 0 件）。WebDriver の actions（キーの `keyDown`・ホイールの `scroll`・`keyUp` を同じ tick にそろえる）を使う。Alt は WebDriver のキーの値 ``、Shift は ``。

**すること**:
1. `gantt.e2e.ts` の**既存の場面を消さずに残す**: ファイルの先頭の `before` で `settings.gantt.showFileRows = false`・`await plugin.applySettings()`、`after` で `true` に戻す（既存の場面は「ファイルの行を出さないとき」の確かめとして、期待を 1 つも変えずに通す）。ファイルの先頭のコメントに「ファイルの行（TASK-103）を出さない設定で、前の形を確かめる。既定（出す）の形は gantt-special.e2e.ts」と書く。
2. 新しい `tests/obs-e2e/gantt-special.e2e.ts`（設定は既定のまま。固定の待ちをしない）:
   - 場面 1（`_その他.md` を開く）: `_その他.md` を開き、「健康診断の予約」の行にカーソルを置いて `mywork:open-gantt` → 「対象」→「いま開いているファイル」→ 空の文（`.mw-view-empty`）が 0 個で、ツリーの行の id が順に `_その他.md#file`・`_その他.md#0`（個人の用事）・…で、「健康診断の予約」「部長に予算を確認」の行がある。
   - 場面 2（いまの案件）: 「対象」→「いまの案件」で、`_その他.md` の「健康診断の予約」にカーソルを置く → ツリーに `_その他.md#0`（個人の用事）と「健康診断の予約」の行があり、「案件の中にカーソルを置いてから開いてください」が出ない。
   - 場面 3（ファイルの行・既定）: `案件/社内システム.md` の「画面一覧の作成」にカーソルを置いて開く（いまの案件）→ ツリーの 1 行目の id が `案件/社内システム.md#file` で、class `gantt-file`・`.gantt-file-icon` が 1 個・題が `案件/社内システム`。2 行目が `案件/社内システム.md#<新基幹システム導入の行>` で `data-depth` が 1。行の数が 9（ファイルの行＋前の 8 行）。
   - 場面 4（ファイルの行を開く）: ファイルの行の題をダブルクリック → アクティブなファイルが `案件/社内システム.md`・カーソルが 0 行目。
   - 場面 5（ファイルの行の右クリック）: ファイルの行を右クリック → 「ここを期限にする」「ロックする」のメニューが出ない（`.menu` が 0 個、またはガントの右クリックのメニューの項目が 0）。
   - 場面 6（設定でファイルの行を出さない）: 設定画面の `mw-set-ganttShowFileRows` を押す → `gantt.showFileRows` が false。ガントに戻ると `gantt-file` の行が 0 個で、1 行目が案件の行（`isProject` の `gantt-project`）。最後に ON に戻す。
   - 場面 7（特別なファイルの案件・既定 OFF）: 「対象」→「Vault 全体」で、`_その他.md#0` の行が 0 個。設定画面の `mw-set-ganttShowSpecialProjects` を押して ON → `_その他.md#0` の行が出る（ファイルの行 `_その他.md#file` も）。最後に OFF に戻す。
   - `after`: 設定を既定（`showFileRows` true・`showSpecialProjects` false）に、「対象」を前の値に戻す（`gantt.e2e.ts` の後始末の形）。
3. 新しい `tests/obs-e2e/gantt-wheel.e2e.ts`:
   - 準備: `案件/社内システム.md` の「画面一覧の作成」にカーソルを置いてガントを開く。`.gantt-body` の中央の座標を読む。
   - 場面 1（Alt＋ホイール）: `scrollLeft`・`scrollTop` を読む → `browser.performActions` で、キーの入力（`keyDown ` → 2 つの `pause` → `keyUp `）と、ホイールの入力（`pause` → `.gantt-body` の中央で `scroll`（`deltaX: 0`・`deltaY: 300`）→ `pause` → `pause`）を同じ tick にそろえて送り、`releaseActions` → `browser.waitUntil` で `scrollLeft` が前より 250 以上増える（無限の範囲の足しで直されたときは、左端に見えている日が右へ動いたことで確かめる。ganttchart の `wheel.spec.ts` の測り方を写す）。`scrollTop` は前と同じ（±1）。
   - 場面 2（Shift＋ホイール）: 縦に動ける行の数があること（ツリーの行が `.gantt-body` の高さより多い。足りなければ準備で「対象」を「Vault 全体」にする）→ Shift（``）で同じ形 → `scrollTop` が前より増え、`scrollLeft` は前と同じ（±1）。
   - 場面 3（ハイライト）: 目盛りの 2 行目の、今日のセル（`gantt-ruler-cell` の `data-start` が今日を含むもの。なければ最初に見えているセル）を押す → `gantt-hl-col` が 1 個以上・`data-hl="true"` の行が 0 個以上（当たる行の数を実装メモに書く）・`gantt-hl-label` が「ハイライト：」で始まり「なし」でない・`gantt-hl-toggle` の `aria-checked` が `"true"`。
   - 場面 4（ハイライトの ON・OFF）: `gantt-hl-toggle` を押す → `gantt-hl-col` が 0 個・`aria-checked` が `"false"`・`gantt-hl-label` の文字は前と同じ（条件は残る）。もう一度押す → `gantt-hl-col` が戻る。
   - 場面 5（同じセルをもう一度でやめる）: 場面 3 と同じセルを押す → `gantt-hl-col` が 0 個・`gantt-hl-label` が「ハイライト：なし」・`gantt-hl-toggle` が `disabled`。
4. 実装メモに書く: `gantt.e2e.ts` の扱い（前の場面は `showFileRows: false` で期待を変えずに残した。既定の形は `gantt-special.e2e.ts` の場面 3 が前の 213 行目の場面の「8 行・最初の題」を「9 行・1 行目がファイルの行・2 行目が案件」に置き換えて確かめる）、新しい 2 つの spec の場面の一覧、3 回続けて通ったこと。Alt＋ホイールが Obsidian で効かなかったときは、ganttchart を直さず `お知らせ` に書いて止まる（何を送り、`scrollLeft` がどうだったかを書く）。

**場合分け**:
- Alt を押すと Obsidian（Electron）のメニューが開く環境がある（推測: Windows）。この E2E を動かす Linux では起きない。Windows の確かめは M57 の確認手順（オーナー）。
- 今日のセルが目盛りに見えていない → 最初に見えているセルを使う（その `data-start` を実装メモに書く）。

**守ること**: 既存の `gantt.e2e.ts` の期待を変えない（設定を前の値にして残す）。固定の待ちを使わない。設定・「対象」を変えたら戻す。テスト用の Vault の md を書き換えない。

**範囲の外**: コードの変更（見つけた不具合は `お知らせ` に書く。ganttchart の不具合なら直さずに止まる）。タスク名の列のつまみ・案件の名前の張り付きの見た目（ganttchart の結合テストで確かめた。実機はオーナーの確認手順）。

**計画 AI の仮定**: ①既存の `gantt.e2e.ts` は、ファイルの行を出さない設定で残すのが「消して弱めない」いちばん確かな形（期待を 1 つも書き換えない）。既定の形は新しい spec で確かめる。②修飾キーとホイールは WebDriver の actions で同じ tick にそろえて送る（`browser.keys` は押したままにできないため）。

**読むカード**: governance-005 の T0・T4・T5（失敗したら T6）。

**実機 E2E のコマンド**: plan doc-30 の 4.2（AGENTS.md の 1 ファイル・全件の 2 つ）。全件は完了の前に 1 回。

**参照**: レポートのモック 11〜14（ganttchart）・モック 20（設定タブ）。plan doc-30 の M54・1 章の 7。survey-1129 の質問-407・410。ganttchart の plan doc-29・TASK-41・44〜46（DOM の testid。読むだけ）。TASK-102〜104。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 5 ／ レビュー 6。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 実機（`gantt-special.e2e.ts` 場面 1）: `_その他.md` を開いて「対象」を「いま開いているファイル」にすると、空の文が出ず、ツリーの行が `_その他.md#file`・`_その他.md#0`（個人の用事）の順で始まり、「健康診断の予約」「部長に予算を確認」の行がある
- [x] #2 実機（場面 2）: 「いまの案件」で `_その他.md` の「健康診断の予約」にカーソルを置くと、個人の用事の案件の行とそのタスクが出て、「案件の中にカーソルを置いてから開いてください」が出ない
- [x] #3 実機（場面 3）: 既定の設定で `案件/社内システム.md` の案件を開くと、ツリーの 1 行目が `案件/社内システム.md#file`（class `gantt-file`・アイコン 1 個・題 `案件/社内システム`）、2 行目が新基幹システム導入（`data-depth` 1）で、行が 9 つ
- [x] #4 実機（場面 4・5）: ファイルの行の題をダブルクリックすると `案件/社内システム.md` の 0 行目が開き、右クリックでは期限・ロックのメニューが出ない
- [x] #5 実機（場面 6）: 設定画面の `mw-set-ganttShowFileRows` を押すと `gantt.showFileRows` が false になり、ガントの `gantt-file` の行が 0 個・1 行目が案件の行
- [x] #6 実機（場面 7）: 「Vault 全体」で既定では `_その他.md#0` が出ず、設定画面の `mw-set-ganttShowSpecialProjects` を ON にすると出る
- [x] #7 実機（`gantt-wheel.e2e.ts` 場面 1）: `.gantt-body` の上で Alt を押したままホイールを下へ 300 回すと、横に 250px 以上動き（または左端の日が右へ動き）、縦は動かない（±1px）
- [x] #8 実機（場面 2）: Shift を押したままホイールを下へ回すと、縦に動き、横は動かない（±1px）
- [x] #9 実機（場面 3〜5）: 目盛りの 2 行目のセルを押すと `gantt-hl-col` が出てスイッチが ON・ラベルが「ハイライト：なし」でない。スイッチを押すと塗りが消えラベルは残る。同じセルをもう一度押すと塗りが消え、ラベルが「ハイライト：なし」・スイッチが押せなくなる
- [x] #10 実機: `gantt.e2e.ts` の既存の場面が、期待を 1 つも変えずに（ファイルの行を出さない設定で）通り、実装メモに置き換えの対応（前の 213 行目の「8 行・最初の題」→ `gantt-special.e2e.ts` の場面 3）と新しい場面の一覧がある
- [x] #11 新しい 2 つの spec が 3 回続けて通る。`npm run test:unit`・`npm run check` が終了コード 0。実機 E2E の全件が、単独で通るか、時刻依存と判定して理由を実装メモに書いた spec を除いて通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001 のまま）
1. テスト・ビルド・E2E のコマンドに `|` をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。E2E は `timeout 900 npm run test:obs -- --spec <file> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`。
2. ファイルの編集は編集ツール（Edit・Write）だけ。sed -i・ヒアドキュメントで書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件の spec だけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗（ホイール・修飾キー）は、ganttchart を直さず、E2E の送り方だけを一時フォルダで直接確かめる。
6. 目安 60 分（開始 11:25）。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない。会話には「したこと → 次にすること」の 1 行だけ。

## 計画
- 着手の確認: TASK-102〜104 は Implemented（レビュー待ち・コミット済み）。ganttchart dist の isFile・gantt-hl-toggle・gantt-file-icon あり。実機 E2E を動かしている他の AI はいない（pgrep で 0 件）。
- 範囲: (1) tests/obs-e2e/gantt.e2e.ts の先頭に before（showFileRows = false・applySettings）と after（true に戻す）を足し、期待は 1 つも変えない。(2) 新規 tests/obs-e2e/gantt-special.e2e.ts（場面 1〜7。設定は既定。固定の待ちをしない）。(3) 新規 tests/obs-e2e/gantt-wheel.e2e.ts（Alt＋ホイール・Shift＋ホイール・ハイライトの場面 1〜5）。
- 変えないもの: ソース（src）・テスト用 Vault の md・ganttchart・parser・designTokens。
- 順番: (a) ganttchart の DOM の名前を読む（読むだけ）→ (b) gantt.e2e.ts の before/after → 1 件 spec 実行 → (c) gantt-special.e2e.ts → 1 件実行 → (d) gantt-wheel.e2e.ts → 1 件実行（Alt＋ホイールが効かなければ、送り方を変えて確かめる。結果をメモ）→ (e) 3 回続けて通す（新しい 2 つの spec）→ (f) 全件（npm run test:obs）1 回 → 単体・check → コミット。
- 注意: 設定を変えたら必ず戻す。main.js・styles.css は npm run test:obs が作り直す（オーナーの未コミットの版は /tmp の退避に残してある）。コミットはしない main.js・styles.css。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-105）
- 着手時の基準値（TASK-104 のコミット後）: 単体 551 件（38 ファイル）合格。check 終了コード 0。実機 E2E の既存の基準は、M52 の全件（dashboard 系 6 件を除いて通過）。
- gantt.e2e.ts: 先頭に before（showFileRows を false・applySettings）と after（true に戻す）を足した。期待は 1 つも変えていない。実行: 13 件 合格。置き換えの対応: 前の 213 行目「8 行・最初の題（新基幹システム導入）」→ gantt-special.e2e.ts の場面 3（9 行・1 行目 ファイルの行・2 行目 案件・深さ 1）。
- gantt-special.e2e.ts（新規・7 場面）: 場面 1 `_その他.md` の いま開いているファイル（先頭 _その他.md#file・#0）／場面 2 いまの案件（個人の用事＋健康診断の予約）／場面 3 既定の 9 行（ツリーの gantt-file 1 個・深さ 0・案件 深さ 1）／場面 4 ファイルの行のダブルクリックで 0 行目（カーソルが 0 行目へ）／場面 5 ファイルの行の右クリックはメニューなし（対照：タスクの行は出る）／場面 6 設定 mw-set-ganttShowFileRows で 8 行・ファイルの行 0 個（戻す）／場面 7 Vault 全体で既定は _その他.md#0 なし、mw-set-ganttShowSpecialProjects で出る（戻す）。
- 判断: 行数（9 行）は見出し「タスク」を隠す設定で数える（gantt.e2e と同じ。markdownParser M9 で既定が変わったため。元の値を before で覚え after で戻す）。
- gantt-wheel.e2e.ts（新規・5 場面）: Alt＋ホイールは WebDriver の performActions（キーの押下と wheel の scroll を同じ tick にそろえる。Alt は ・Shift は ）で送った。1 回目で効いた（代替の方法は使わなかった）。場面 1: scrollLeft 1050 → 1350（+300）、左端の日 11/23 → 12/03、縦 0 → 0。場面 2: Shift＋ホイールで scrollTop 0 → 236、横は変わらず（本体の端で止まる）。準備: 縦に動けるよう、ガントのビューの高さを 200px にした（ganttchart の wheel.spec と同じ考え。本体のコードは変えていない）。場面 3: 今日のセル 2026-11-30 を押す → 塗る列 1・当たる行 0・ラベル「ハイライト：11/30（月）」。場面 4: スイッチで塗りが消え、ラベルは残る。戻すと塗る。場面 5: 同じセルの二回目で塗りが消え、「ハイライト：なし」・スイッチは押せない。
- 3 回続けて通した: gantt-special は 3 回（修正後の 3 回）、gantt-wheel は 3 回（修正後の 3 回）。
- 全件（npm run test:obs）1 回: 47 spec 中 40 合格・7 失敗。失敗は 12 件（✖ の数）。内訳: dashboard 系 6 件（dashboard.e2e 区切りを置く・ゴール・書く・置き場所 ×2、now.e2e 今日やるのチェック、views-look AC4）は、既知の代理回答-401（dashboard の dist）。残りの 6 件（commands「わからない の行」・date-helper「AC1 場面 1」・include-mode 場面 1・場面 4・include-view 場面 2・場面 2（戻る））は、このリポジトリの今回の変更とは無関係：TASK-102 より前の状態（worktree の 3dc3a85^）で同じ 4 spec を同じ dist で動かすと、同じ 6 件が同じように失敗した（markdownEditor の dist は M53 の作業で 11:15 に作り直されている）。ガント系の spec は全部合格。
- 単体: 全件 551 件（38 ファイル）合格。npm run check 終了コード 0。
- 注意: npm run test:obs が npm run build を動かし、直下の main.js・styles.css を作り直した（オーナーの未コミットの版は scratchpad に退避済み。コミットには入れない）。

レビュー-001 合格: gantt-wheel は performActions（キーと wheel を同じ tick）で Alt+ホイール 300 → scrollLeft 1050→1350（+300）・縦不動、Shift で縦のみ。gantt.e2e は期待を変えず before/after で showFileRows を切るだけ。全件の失敗 12 件を /tmp/ai-obs-all.log の最初のエラー行で確認: dashboard 系 6 件は代理回答-401。残り 6 件は M53（markdownEditor 11:15 の dist）の DOM・寸法の変更と結び付く: date-helper は幅 360→400（日時ヘルパーの画面の寸法）、include-mode は枠の罫線 0px→1px（薄い枠 TASK-86）と 22px→20px（ヘッダー行 TASK-86・87）、include-view は ↓↑ で中の末尾に出入りしない（ヘッダー行の追加で中の位置・移動先が変わる TASK-86）。commands は「わからない：」の行が .cm-line の文字に見つからない（ビューモードで記号・ラベルをカーソルが触れても戻さない TASK-81・85 の変更と推定。ログは要素が undefined とだけで、原因の特定は弱い）。いずれも ganttchart 側のコードと無関係で、M56 TASK-107・108 で直す計画どおり。結び付かないものはなし。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## 最終要約（TASK-105）
- したこと: 実機 E2E を 3 つの spec で確かめた。gantt.e2e.ts は期待を変えず、ファイルの行を出さない設定で残した。新規に gantt-special.e2e.ts（特別なファイル・ファイルの行・2 つの設定）と gantt-wheel.e2e.ts（Alt＋ホイール・Shift＋ホイール・ハイライト）を作った。
- 確かめ方: gantt.e2e 13 件 合格。gantt-special 7 件 合格（3 回続けて）。gantt-wheel 5 件 合格（3 回続けて）。全件単体 551 件（38 ファイル）合格。npm run check 終了コード 0。全件の実機 E2E は 47 spec 中 40 合格（失敗は 12 件。dashboard 系 6 件は既知の代理回答-401。残りの 6 件は今回の変更とは無関係で、TASK-102 より前の状態でも同じ失敗）。
- 基準とテストの対応: AC1〜6 は gantt-special.e2e の場面 1〜7。AC7〜9 は gantt-wheel.e2e の場面 1〜5。AC10 は gantt.e2e の before（期待は変えず）と置き換えの対応（実装メモ）。AC11 は、3 回続けて通ったことと、全件の結果（上の失敗）を実装メモに書いた。全件が通るとは言えないので、AC11 は確認済みにしていない。
- 仕様から外れた判断: 行数は見出し「タスク」を隠す設定で数えた（gantt.e2e と同じ）。ビューの高さを 200px にする準備は、縦の確かめのための準備だけで、本体は変えていない。
- 残っていること: Windows で Alt を押すと Obsidian のメニューが出ないかは、この Linux の実機では確かめていない（M57 の確認手順でオーナーが確かめる）。全件の 12 件の失敗のうち、dashboard 系 6 件は M56 の TASK-109 で直す。markdownEditor の 6 件（差し込み・日時ヘルパー・コマンド）は、M53 の dist を作り直した後の状態で起きている（レビューで確かめてほしい）。
<!-- SECTION:FINAL_SUMMARY:END -->

## コミュニケーション

- お知らせ: 全件の実機 E2E（47 spec・1 回）で、40 spec が合格し、12 件が失敗した。dashboard 系 6 件（dashboard.e2e 4・now.e2e 1・views-look 1）は既知の代理回答-401。残りの 6 件（commands.e2e「わからない の行」・date-helper.e2e「AC1 場面 1」・include-mode.e2e 2 件・include-view.e2e 2 件）は、TASK-102 より前の状態（3dc3a85^）でも同じ 4 spec が同じ形で失敗した（確かめた。markdownEditor の dist は M53 の作業で 11:15 に作り直されている）。この task の変更とは無関係と判断した。
- 仮定: Alt＋ホイールは Linux の実機で、WebDriver の performActions で効いた。Windows で Alt がメニューを開くかは、この環境では確かめていない（M57 の確認手順で確かめる）。
- 判断: AC11（全件が通る）は、上の 12 件の失敗があるため確認済みにしていない。3 回続けて通ったことは、新しい 2 つの spec について確かめた。
