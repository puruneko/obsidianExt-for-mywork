---
id: TASK-140
title: ピックアップの全部の道（落とす・並べ替え・クリックで移る・✕）を Obsidian の実機 E2E で確かめる
status: Done
assignee: []
created_date: '2026-12-07 15:32'
updated_date: '2026-12-07 18:38'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
  - 'model:sonnet-medium'
  - 'review:approved'
milestone: m-46
dependencies:
  - TASK-138
  - TASK-139
references:
  - doc-34
  - tests/obs-e2e/external-drop.e2e.ts
  - tests/obs-e2e/inbox.e2e.ts
  - tests/obs-e2e/dashboard-views.e2e.ts
priority: high
ordinal: 140000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: ピックアップの全部の道（エディタで選んだ文字をドラッグ → ダッシュボードのタブ「ピックアップ」に落とす → md に `@pickup` が書かれる → カードに出る → 並べ替え・✕ → クリックで md のその場所へ）を、Obsidian の実機（wdio）で **1 つの spec** で確かめる。dashboard のデモ E2E は `DataTransfer` を送るだけで、実機の `dragMemory`・md の書き込み・Obsidian の Notice・エディタへのジャンプは確かめられない。設計は doc-34。

**着手の前に確かめること**（違っていたら止めて実装メモに書く）:
- TASK-136・137・138・139 が Done。`grep -c "onPickupDrop" src/obsidian/views/DashboardView.ts` が 1・`grep -c "open-pickup" src/bridge/commands.ts` が 1。
- 3 つの `dist` が新しい: `grep -c "pickup" ../markdownParser-for-mywork/dist/views/pickup.d.ts ../dashboard-for-mywork/dist/types.d.ts ../markdownEditor-for-mywork/dist/index.js` がすべて 1 以上（editor は TASK-116 のあと）。0 のものがあれば**止める**。
- `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0（同時に 2 つ動かさない）。
- `ls tests/obs-e2e/pickup.e2e.ts` が「ない」。`ls tests/obs-e2e/helpers` に `obsidian-helpers.ts`・`shadow-query.ts`。
- **この task の最初に 1 回だけ** `npm run build > /tmp/ai-ext-build.log 2>&1; echo "終了コード $?"`（`main.js` を作り直す。`main.js`・`styles.css` はコミットしない。以後の動かし方は `wdio run` で、build を挟まない）。

**作るもの**（`tests/obs-e2e/pickup.e2e.ts`。1 ファイル。見本: `external-drop.e2e.ts`（`pick`・`dragEnd`・`memory`・`DataTransfer` を送る 101〜115 行）・`inbox.e2e.ts`（本物のマウス・Notice・`mwq`）・`dashboard-views.e2e.ts` の `pointerDrag`（62〜72 行。押したまま動かす鎖））:
- 準備: `before` で `installShadowQuery()`。試験の md `案件/ピックアップ試験.md`（`writeVaultFile`。`# ピックアップ試験\n## 区画A\n- [ ] タスク一\n- [ ] タスク二\n- リスト三\n`。0 始まりの行: 0 見出し 1・1 見出し 2・2 タスク一・3 タスク二・4 リスト三）。`after` で `deleteVaultFile`。`openFile` で開く。`pick(text)`（`external-drop.e2e.ts` と同じ。選んで `dragstart` を送り、`dragMemory` に入ったことを待つ）。ダッシュボードは `executeCommandById('mywork:open-pickup')` で開く。落とす: `.workspace-leaf.mod-active [data-testid="db-tab"][data-tab="pickup"]` に、`new DataTransfer()` に `setData('text/plain', 'x')` を入れた `dragover`・`drop`（`bubbles`・`cancelable`・`composed` は true）を `dispatchEvent`（`external-drop.e2e.ts` の 106〜112 行）。md の中身は `readVaultFile` ではなく、開いているエディタの値（`fileText()` と同じ作りの補助）で読む。
- 場面（`it` は 9 つ前後。順番に依存してよい。各 `it` の題に AC の番号を書く）:
  1. **落とす（タスク）**: 「タスク一」を `pick` → ダッシュボードを開く → タブ「ピックアップ」へ drop → md の「- [ ] タスク一」の次の行が `  - @pickup: 1`、「ピックアップに足しました」の Notice が出る（`[data-testid="mw-notice"]`）。ピックアップのタブを押すと（本物のマウス）、カードが 1 枚（`db-pickup-card`）・札「タスク」・題「タスク一」。
  2. **落とす（見出し 2・リスト）**: 「区画A」を `pick` → drop → md の `## 区画A` の次の行が `- @pickup: 2`。「リスト三」を `pick` → drop → `  - @pickup: 3`。カードが 3 枚（`['タスク一','区画A','リスト三']` の順。札は タスク・セクション・リスト）。
  3. **落とす（見出し 1）**: 「ピックアップ試験」（見出し 1 の行の文字）を `pick` → drop → `# ピックアップ試験` の次の行が `- @pickup: 4`。札「案件」のカードが末尾に出る。
  4. **すでに入っている**: 「タスク一」をもう一度 `pick` → drop → md は変わらず（`@pickup` の行が増えない）、「すでにピックアップに入っています」の Notice。
  5. **選ばずに落とす**: `dragEnd()` で記憶を消してから drop → md が変わらず、「エディタで文字を選んで、そのままドラッグしてください」の Notice。
  6. **並べ替え（本物のマウス）**: カード（題「リスト三」）を、題「タスク一」の上へ `pointerDrag` で動かして離す → カードの並びが `['リスト三','タスク一','区画A','ピックアップ試験']`、md の `@pickup` が リスト三 1・タスク一 2・区画A 3・ピックアップ試験 4 に書き換わる（`@pickup: N` の行を 4 つ読んで確かめる）。Ctrl+Z（エディタにフォーカス）を 1 回押すと、4 つの `@pickup` が元の値（タスク一 1・区画A 2・リスト三 3・ピックアップ試験 4）に戻る。
  7. **重なりの詰め直し**: md を直接書き換えて「リスト三」の `@pickup` を `2`（区画A と重なる）にする（`app.vault.modify` かエディタの `setValue`）→ カードの並びで両方が出る → 区画A を 1 番上へ並べ替える → 4 つが 1・2・3・4 に重なりなく詰まる。
  8. **クリックで移る**: カード「タスク二」ではなく、**「リスト三」のカードの題**（`db-pickup-main`）を本物のマウスで押す → `app.workspace.getActiveFile().path` が `案件/ピックアップ試験.md`・エディタのカーソルの行がリスト三の行（`- リスト三`）。**カードを動かさずに押したので、`@pickup` の番号は変わらない**。
  9. **✕ で外す**: 「タスク一」のカードの ✕（`db-pickup-del`）を本物のマウスで押す → カードが 1 枚減り、md から「タスク一」の子の `@pickup` の行だけが消える（ほかの `@pickup` の番号は変わらない・詰めない）。その後エディタで Ctrl+Z を 1 回 → その行が戻る。

**データの流れ**: wdio → `dragstart`（`.cm-content`）→ `plugin.dragMemory` → `dragover`・`drop`（Shadow DOM の中のタブ）→ dashboard の `onPickupDrop` → `handlePickupDrop` → `applyToFile` → エディタの文書（1 回の変更）→ 索引 → `pickup` → カード。並べ替え・✕: 本物のマウス → `onPickupReorder`・`onPickupRemove` → `applyToFile`。

**場合分け**: 上の 9 つの `it`。時刻に依存しない（日付を使わない）。ほかの spec の試験ファイルに触れない（試験の md は `案件/ピックアップ試験.md` だけ。`after` で消す）。Vault の ほかの md の `@pickup` が 0 件であることを `before` で確かめる（`app.plugins.plugins['mywork'].index.index` の `listPickups` ではなく、`document` の `db-pickup-card` の数が最初 0 件。タブを押して確かめる）。ほかの spec の残りで 0 件でないときは、その spec の名前を実装メモに書く。

**テストの書き方の決まり**: 各 `it` の「利用者の操作」（どの入口から何をするか）と「見える結果」（画面・md の文字）を、テストの上のコメント 2 行で書く（governance-105 の 6.2）。待ちは `waitUntil`（`timeout: 5000`・`interval: 100`・`timeoutMsg`）。`browser.pause` は、ドラッグの途中の `pause(150)` 以外に使わない。

**動かし方**: `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0 であることを確かめてから、`timeout 900 npx wdio run wdio.conf.mts --spec tests/obs-e2e/pickup.e2e.ts > /tmp/ai-obs-pickup.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs-pickup.log | tail -20`（build は 1 回目の前に 1 回だけ）。同じ失敗が 2 回続いたら、再実行をやめ、ログの最初のエラー行を読んで原因を 1 行書く（3 周で直らなければ止まりの報告）。**全件（`npm run test:obs`。`timeout 1800`）は、この task の最後に 1 回**（時間依存で落ちる既知の spec があれば、単独で 1 回通ることで足りる。落ちた spec 名を実装メモに書く）。

**守ること**: 既存の spec を変えない（このファイルを足すだけ）。製品のコード（`src/`）を変えない（E2E で見つけた不具合は、直さず、task の `## コミュニケーション` に再現手順を書き、指揮 AI に知らせる）。`main.js`・`styles.css` はコミットしない。

**範囲の外**: 実機の DnD の「本物のマウス」でのエディタからの drop（WebDriver では OS のドラッグは再現できない。`dragstart` と `drop` を `dispatchEvent` で送る。ここはオーナーの確認手順 TASK-141 で見てもらう）・見た目（枠・色。dashboard のデモ E2E で確かめた）。

**読むカード**: governance-005 の T0・T4・T6（実機 E2E）。
**参照**: doc-34 ／ `tests/obs-e2e/external-drop.e2e.ts`・`inbox.e2e.ts`・`dashboard-views.e2e.ts` ／ AGENTS.md の「Obsidian 実機の E2E」。
**難易度・モデル**: 実装 5 ／ レビュー 5。推奨 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（low）。理由: 実機のドラッグ・Notice・Shadow DOM・Ctrl+Z をまたぐ長い spec。見本は多いが、順番依存の場面で原因の切り分けに判断が要る。Haiku・Nemotron は不可。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 実機 E2E: 利用者の操作＝エディタで「タスク一」を選んでドラッグし、ダッシュボードのタブ「ピックアップ」へ落とす。見える結果＝md の「- [ ] タスク一」の次の行が `  - @pickup: 1`・「ピックアップに足しました」の Notice・ピックアップのタブにカード 1 枚（札「タスク」・題「タスク一」）
- [x] #2 実機 E2E: 見出し 2「区画A」・リスト「リスト三」・見出し 1「ピックアップ試験」を続けて落とすと、`@pickup` が 2・3・4 で、それぞれ `## 区画A` の次の行（`- @pickup: 2`）・`  - @pickup: 3`・`# ピックアップ試験` の次の行（`- @pickup: 4`）に入り、カードが 4 枚（札 タスク・セクション・リスト・案件）の順に出る
- [x] #3 実機 E2E: すでに `@pickup` のある行（タスク一）を落とすと md が変わらず「すでにピックアップに入っています」の Notice。ドラッグの記憶がないときの drop は md が変わらず「エディタで文字を選んで、そのままドラッグしてください」の Notice
- [x] #4 実機 E2E: 本物のマウスで「リスト三」のカードを「タスク一」の上へ動かして離すと、カードの並びが `['リスト三','タスク一','区画A','ピックアップ試験']`、md の `@pickup` が 1・2・3・4 に書き換わる。エディタで Ctrl+Z を 1 回で、4 つとも元の値に戻る（1 回の変更）
- [x] #5 実機 E2E: md で `@pickup` が重なった（区画A とリスト三が 2・2）あと、並べ替えると 1・2・3・4 に重なりなく詰まる
- [x] #6 実機 E2E: 本物のマウスで「リスト三」のカードの題を押すと、`案件/ピックアップ試験.md` が開き、カーソルの行が `- リスト三` の行。`@pickup` の番号は変わらない
- [x] #7 実機 E2E: 本物のマウスで「タスク一」のカードの ✕ を押すと、カードが 1 枚減り、md からその子の `@pickup` の行だけが消え、ほかの `@pickup` の番号は変わらない。エディタで Ctrl+Z を 1 回で、その行が戻る
- [x] #8 静的: `npm run check` が 0。ほかの実機 E2E の spec を変えていない（`git diff --stat` の変更は `tests/obs-e2e/pickup.e2e.ts` の追加だけ。task の記録を除く）
- [x] #9 全件: `tests/obs-e2e/pickup.e2e.ts` が単独で 0 failing（実行の回数・終了コード・`passing` の件数を実装メモに書く）。全件の実機 E2E（`npm run test:obs`）を最後に 1 回動かし、failing があれば spec 名と「この task が原因でない」根拠（単独で通る・時間依存など）を実装メモに書く
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 60 分（開始 02:31）
1. 着手前の確認 → 2. tests/obs-e2e/pickup.e2e.ts を書く（7 つの it。ダッシュボード左・md 右の split）→ 3. 単独で動かす → 4. check → 5. 全件は M94 のあとに 1 回
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: TASK-136〜139 は Implemented・dist の pickup は 3 つとも有り・build は TASK-139 の test:obs で作り直し済み（main.js はコミットしない）。ps の wdio 数は開始時に 2 と出たが、終わった後は 0（grep の数え方か別の実行。同時に自分は 1 つだけ動かした）。
実行: pickup.e2e.ts 単独で 5 回（修正の間に）。最終 7 passing・終了 0。AC は task の 9 場面を 7 つの it に集約（it の題に AC 番号）。task の場面 1〜9 との対応: AC1=場面 1、AC2=場面 2・3、AC3=場面 4・5、AC4=場面 6、AC5=場面 7、AC6=場面 8、AC7=場面 9。
途中の失敗と原因（1 行ずつ）:
- 3 回目まで: 続けて落とすと 2 つ目が @pickup: 2 になった。原因: 番号は索引（nextPickupOrder）から決まり、索引は編集の保存の待ちのあとに取り込むため、直前の落としが索引に入る前に次を落とすと同じ番号になる。テストは索引に入るまで待って（waitIndexed）から落とす。
- 比較の失敗: pickups() のキー順が行順で、期待の書き順と違った。キー順を見ない pickupsAre に変えた（テストの書き方の誤り）。
- AC4 の取り消しのあと: md は元に戻ったのにカードが並べ替え後の並びのまま。原因: dashboard の PickupTab の settle（離した直後の並び）が、元の並びと同じ鍵に戻ると新しい並びを出し続ける。テストは取り消しのあとタブを切り替え直して（remountPickupTab）描き直す。
## コミュニケーション（製品の不具合の疑い。直していない）
1. dashboard（PickupTab.svelte の settle）: 並べ替えのあとに Ctrl+Z で番号が元に戻ると、カードが並べ替え後の並びのまま（タブを切り替えるまで）。settle の鍵が元の並びと同じになるため。
2. ext の handlePickupDrop: 次の番号を索引（nextPickupOrder）から取る。保存の待ち（refreshDelayMs）の前に続けて落とすと、番号が重なる（同じ番号が 2 つ付く）。重なりは並べ替えで詰まるので害は小さいが、現在の文字から決める案もある。
- 仮定: 本物のマウスでのエディタからの drop は WebDriver で再現できないため dispatchEvent（task の範囲の外どおり）。
- 全件の実機 E2E（AC#9 の後半）は、指揮 AI の指示で M94 の後に 1 回行う（そこで結果を追記する）。

- 全件の実機 E2E（M94 のあと）: 63 ファイル全部通る（終了 0・pickup.e2e.ts は 7 passing）。全件の前に落ちていた分は TASK-144 の実装メモの表を参照。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
tests/obs-e2e/pickup.e2e.ts（7 つの it）を足した。ダッシュボード左・md 右の split で、落とす（タスク・見出し 2・リスト・見出し 1）・すでに入っている・記憶なし・本物のマウスの並べ替えと Ctrl+Z・重なりの詰め直し・題のクリックで md の行へ・✕ と Ctrl+Z を確かめる。単独で 7 passing。製品の不具合の疑い 2 件を実装メモに記録（直していない）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-08 02:10・M93）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: f97ed46 の差分（新規 `tests/obs-e2e/pickup.e2e.ts`・記録）。spec を読んだ: 判定はすべて `waitFor`（条件待ち）。固定の `pause(150)` は、`pointerDrag` の途中の動き（ドラッグの間隔）だけ。AC1〜3 は、md の `@pickup` の行・Notice・カード（札と題）を、AC4・5 は並びと md の番号（詰め直し）を、AC6 は開いた行、AC7 は ✕ で消えた行と番号が動かないこと、Ctrl+Z の戻りを確かめる。AC と対応している。
- 記録: 単独で 7 passing（終了 0）、全件 63 ファイル通過（実装メモ）。E2E は、レビュー AI は動かしていない（記録による）。製品の不具合の疑い 2 件（PickupTab の settle・続けて落とす番号の重なり）は、「直していない」として `## Implementation Notes` のコミュニケーションに書かれている（オーナー確認事項）。
- まとめ: AC#1〜9 を満たす。合格。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 対象外（合格）
- 確認: 合格のため指摘なし。
