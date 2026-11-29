---
id: TASK-105
title: 実機 E2E で、_その他.md のガント・ファイルの行・2 つの設定・Alt＋ホイール・Shift＋ホイール・ハイライトを確かめる
status: To Do
assignee: []
created_date: '2026-11-29 15:10'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - e2e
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
- [ ] #1 実機（`gantt-special.e2e.ts` 場面 1）: `_その他.md` を開いて「対象」を「いま開いているファイル」にすると、空の文が出ず、ツリーの行が `_その他.md#file`・`_その他.md#0`（個人の用事）の順で始まり、「健康診断の予約」「部長に予算を確認」の行がある
- [ ] #2 実機（場面 2）: 「いまの案件」で `_その他.md` の「健康診断の予約」にカーソルを置くと、個人の用事の案件の行とそのタスクが出て、「案件の中にカーソルを置いてから開いてください」が出ない
- [ ] #3 実機（場面 3）: 既定の設定で `案件/社内システム.md` の案件を開くと、ツリーの 1 行目が `案件/社内システム.md#file`（class `gantt-file`・アイコン 1 個・題 `案件/社内システム`）、2 行目が新基幹システム導入（`data-depth` 1）で、行が 9 つ
- [ ] #4 実機（場面 4・5）: ファイルの行の題をダブルクリックすると `案件/社内システム.md` の 0 行目が開き、右クリックでは期限・ロックのメニューが出ない
- [ ] #5 実機（場面 6）: 設定画面の `mw-set-ganttShowFileRows` を押すと `gantt.showFileRows` が false になり、ガントの `gantt-file` の行が 0 個・1 行目が案件の行
- [ ] #6 実機（場面 7）: 「Vault 全体」で既定では `_その他.md#0` が出ず、設定画面の `mw-set-ganttShowSpecialProjects` を ON にすると出る
- [ ] #7 実機（`gantt-wheel.e2e.ts` 場面 1）: `.gantt-body` の上で Alt を押したままホイールを下へ 300 回すと、横に 250px 以上動き（または左端の日が右へ動き）、縦は動かない（±1px）
- [ ] #8 実機（場面 2）: Shift を押したままホイールを下へ回すと、縦に動き、横は動かない（±1px）
- [ ] #9 実機（場面 3〜5）: 目盛りの 2 行目のセルを押すと `gantt-hl-col` が出てスイッチが ON・ラベルが「ハイライト：なし」でない。スイッチを押すと塗りが消えラベルは残る。同じセルをもう一度押すと塗りが消え、ラベルが「ハイライト：なし」・スイッチが押せなくなる
- [ ] #10 実機: `gantt.e2e.ts` の既存の場面が、期待を 1 つも変えずに（ファイルの行を出さない設定で）通り、実装メモに置き換えの対応（前の 213 行目の「8 行・最初の題」→ `gantt-special.e2e.ts` の場面 3）と新しい場面の一覧がある
- [ ] #11 新しい 2 つの spec が 3 回続けて通る。`npm run test:unit`・`npm run check` が終了コード 0。実機 E2E の全件が、単独で通るか、時刻依存と判定して理由を実装メモに書いた spec を除いて通る
<!-- AC:END -->
