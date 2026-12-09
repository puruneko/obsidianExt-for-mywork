---
id: TASK-148
title: ガントの sticky・今日ボタン・スクロールバー・週月の目盛りを、実機 E2E 1 本（gantt-sticky.e2e.ts）で確かめる
status: Done
assignee: []
created_date: '2026-12-09 04:20'
updated_date: '2026-12-09 14:07'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:5'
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
  - tests/obs-e2e/gantt-sticky.e2e.ts
  - tests/obs-e2e/gantt-section.e2e.ts
  - tests/obs-e2e/gantt-wheel.e2e.ts
priority: high
ordinal: 148000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: ganttchart の M100（sticky・今日ボタン）・M101（スクロールバーの読み足しの停止・日週月の目盛り）が、本物の Obsidian（Shadow DOM の中・Obsidian の CSS が当たる中）で働くことを確かめる。Playwright のデモ（ganttchart の E2E）では分からない所（Obsidian の CSS が `div`/`ul` に余白を足さないか・sticky が Obsidian のスクロールの入れ物で止まるか・Ctrl＋ホイールが Obsidian に奪われないか）を確かめる。設計は doc-35 の 3・4 章。

**着手の前に確かめること**（違っていたら止めて実装メモに書く）:
- ganttchart の M100・M101 が Done で、`dist/` ができている: `[ ../ganttchart-for-mywork/dist/index.js -nt ../ganttchart-for-mywork/src/styles.css ]` が真、`grep -c "gantt-sticky-head" ../ganttchart-for-mywork/dist/index.js` が 1 以上、`grep -c "gantt-today-button" ../ganttchart-for-mywork/dist/index.js` が 1 以上。
- TASK-146・147 が Done。`ps -eo args | awk '/[w]dio run/'` が空（A の計画の実機 E2E が動いていない。動いていれば終わるまで待つ）。
- この task の最初に `timeout 600 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"` を **1 回だけ**（`main.js`・`styles.css`・`manifest.json` はコミットしない）。`test:obs` は毎回ビルドするので、`--spec` で 1 本ずつ動かす間は `npm run test:obs` ではなく `timeout 900 npx wdio run wdio.conf.mts --spec tests/obs-e2e/gantt-sticky.e2e.ts` でもよい（`AGENTS.md` 75 行は `npm run test:obs -- --spec …`。どちらでもよいが、**同じ形で通して**実装メモに書く）。
- 見本: `tests/obs-e2e/gantt-section.e2e.ts`（`before` で `writeVaultFile` → `open` → `openGantt` → `pickScope('file')`・`ROW(id)`・`idOf(path, title)`・`closeGantt`・`resetScope`・後始末の `deleteVaultFile`）と `tests/obs-e2e/gantt-wheel.e2e.ts`（Ctrl・Alt＋ホイールを WebDriver の `performActions` で送る作り。`ALT`・`SHIFT` の定数・`before` の `hiddenHeadings` の控えと戻し）。`grep -n "performActions" tests/obs-e2e/gantt-wheel.e2e.ts | head -3`。
- ガントの要素の探し方: `mwq('.mw-gantt-host [data-testid="…"]')`（`helpers/shadow-query.ts`）。スクロールの入れ物は `.mw-gantt-host .gantt-body`。

**作るもの**（新しい `tests/obs-e2e/gantt-sticky.e2e.ts`。1 ファイル。`describe` を 4 つ。**弱めず、1 本ずつ動かす**）:
- 共通の `before`: `installShadowQuery()`・ガントを閉じる・`writeVaultFile('ガントの確かめ20261209.md', …)`。中身は、案件 1 つ（`# 確かめ案件`）の下に、セクション 2 つ（`## 前の段`・`## 後の段`）。**各セクションに 12 個のタスク**（`- [ ] 前の段のタスク 1`〜、`  - @想定期間: <今日>/<今日 +3 日>` を付ける。行が多く縦にスクロールできるようにする。`gantt-section.e2e.ts` の `task()` の作り）。`open` → `openGantt` → `pickScope('file')`。ガントのビューの高さが足りず縦にスクロールできないときのために、`browser.setWindowSize(1400, 600)` で窓を小さくし、`after` で元の大きさに戻す（`browser.getWindowSize()` で控える）。`after`: `closeGantt`・`resetScope`・`deleteVaultFile`。
1. **sticky（モック 30）**:
   - `実機 AC1: 前の段の 6 つ目のタスクが上の端に来るまで縦に動かすと、案件の行とセクション「前の段」の行が見出しの直下に重なって止まる`: `.gantt-body` の `scrollTop` を、6 つ目のタスクの行の `offsetTop` に合わせる。`gantt-sticky-head` の中の `gantt-tree-row[data-id=案件の id]` の `getBoundingClientRect().top` が `.gantt-tree-header` の `bottom`（±1px）・「前の段」が `+ 行の高さ`（±1px）。
   - `実機 AC2: 次のセクション「後の段」まで動かすと、「前の段」は押し上げられて見出しの下に残らず、「後の段」が案件の 1 行下に止まる`。
   - `実機 AC3: 止まっている行の背景は不透明で、下を通るタスク行の文字が透けない`: `getComputedStyle(head).backgroundColor` が `rgba(0, 0, 0, 0)` でない（`--mw-bg` を解いた色）。
   - `実機 AC4: タスクの行は止まらない`: 動かしたあと、最初のタスクの行の `top` が `.gantt-tree-header` の `bottom` より上。
2. **今日ボタン（モック 31）**: `実機 AC5: 「今日」のボタンがあり、右へ 1500px 動かして押すと、今日の線が見えている幅の中央（±1 マス）に戻る`（`gantt-today-button`・`gantt-today` の `getBoundingClientRect`）。`実機 AC6: 縦のスクロール量は変わらない`。
3. **日・週・月（モック 33）**: `実機 AC7: Ctrl＋ホイールで縮めると、2 段目が週（M/D）→ 月（N月）に変わり、上の段が年になる。もっと縮めても 3px より縮まない。広げると日の数字に戻る`: `performActions` で Control を押したまま `wheel`（`deltaY: 100` を 1 回ずつ。回数は `gantt-grid-cell` の幅を読んで決める。`browser.waitUntil` で待つ）。`gantt-ruler-group` の `data-level`（`week`・`month`）と文字を読む。最後に必ず Control を離す（`releaseActions`）。**Obsidian に Ctrl＋ホイールを奪われて縮まないとき**は、実装メモに書き、この AC は確認手順（TASK-150。項目 204）に回す（`it.skip` にせず、`it` を消してメモに理由を書く）。`実機 AC8: 週のセルを押すと、操作の行に「…（月）の週」が出て、もう一度押すと消える`。
4. **スクロールバーの読み足し（モック 32）**: `実機 AC9: .gantt-body そのものへの pointerdown のあと右端へ動かしても、範囲（gantt-grid-cell の先頭・末尾の data-start・セル数）が変わらず、pointerup のあとに 1 回だけ足される`: `browser.execute` の中で `body.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }))`（target が `.gantt-body` になる）→ `body.scrollLeft = body.scrollWidth` → `await browser.pause(400)` → 範囲を読む → `window.dispatchEvent(new PointerEvent('pointerup'))` → `await browser.pause(400)` → 範囲を読む。本物のマウスでスクロールバーをつかむ確かめは確認手順（項目 203）。

**場合分け**: 窓が小さくて縦にスクロールできない → `setWindowSize` で小さくする。Obsidian のウィンドウが前に出ていない → `openGantt` の 3 回の試し（見本の関数）。ガントの絞り・スコープが前のテストの残り → `resetScope`。確かめの途中で落ちても `after` で窓の大きさ・ファイル・スコープを戻す。

**守ること**: 実機 E2E は 1 本ずつ・同時に動かさない。2 回続けて同じ失敗なら原因を 1 行書いてから直す。**既存の spec は変えない**（`gantt-section.e2e.ts`・`gantt-wheel.e2e.ts` が今のまま通ることを、最後に 1 本ずつ動かして確かめる。`gantt-wheel.e2e.ts` 195 行は `.gantt-ruler-cell` を読むので、日の段のままなら通る）。E2E で見つけた製品の不具合は、直さず `## コミュニケーション` に書く（ganttchart の task を足す必要があれば、その旨を書く）。`manifest.json`・`main.js`・`styles.css`・`dist/` をコミットしない。

**範囲の外**: 確認手順（TASK-150）・ダッシュボードの E2E（TASK-149）・実機のスクロールバーを本物のマウスでつかむこと。

**読むカード**: governance-005 の T0・T4・T5・T6。**難易度・モデル**: 実装 5 ／ レビュー 5。推奨 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（medium）。理由: 実機でスクロール・ホイール・位置を読む長い spec。落ちる場所が Obsidian の側にあることがある（上の「奪われる」場合）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 実機 E2E: 案件・セクションが見出しの直下に重なって止まり（案件が直下・セクションが 1 行下。±1px）、次のセクションで押し上げられる。背景は不透明。タスク行は止まらない
- [x] #2 実機 E2E: 「今日」のボタンがあり、遠くへ動かして押すと今日の線が見えている幅の中央（±1 マス）に戻る。縦は変わらない
- [x] #3 実機 E2E: Ctrl＋ホイールで縮めると 2 段目が週 → 月に変わり、上の段が年。3px で止まり、広げると日に戻る。奪われる場合は実装メモに理由を書き、確認手順 204 に回す
- [x] #4 実機 E2E: .gantt-body の pointerdown のあと右端へ動かしても範囲が変わらず、pointerup のあとに 1 回だけ足される
- [x] #5 実機 E2E: gantt-section.e2e.ts・gantt-wheel.e2e.ts が変更なしで通る。gantt-sticky.e2e.ts が単独で 0 failing
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 90 分（開始 19:13）
1. gantt-sticky.e2e.ts（sticky・今日・日週月・読み足し）→ 2. 単独 → 3. gantt-section・gantt-wheel の回帰
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: ganttchart dist に gantt-sticky-head・gantt-today-button がある。build は TASK-149 の最初の test:obs で済み（main.js は src より新しい）。wdio は 1 つずつ（npx wdio run --spec の形で通した）。
実機: gantt-sticky.e2e.ts 単独で 8 passing（AC1〜AC9。AC2・AC5〜6・AC8 は計測の直し 1〜2 回）・gantt-section 8 passing・gantt-wheel 5 passing（どちらも変更なし）。
実機で分かったこと（task との差）: (1) Electron は getWindowSize 未対応なので窓の大きさは変えず、各セクションのタスクを 20 個にして縦にスクロールできるようにした。(2) 今日ボタンの「中央」は、ツリーの右端〜入れ物の右端の中央（時間の軸の見えている幅）で測る（.gantt-body の中央ではない）。(3) 読み足しは、足されるとき左を捨てるので、セル数でなく末尾の日が先へ進むことで見た（pointerdown 中は範囲が同じ・pointerup のあとに増える）。(4) Ctrl＋ホイールは Obsidian に奪われず、日 30px → 週 → 月（5px）に縮み、3px 以上で止まり、広げると日に戻る（確認手順 204 に回す必要なし）。(5) 週のセルを押すと「ハイライト：12/7（月）の週」が出て、もう一度押すと「ハイライト：なし」に戻る。
- 製品の不具合は見つからなかった。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
tests/obs-e2e/gantt-sticky.e2e.ts（8 場面）を足し、sticky（案件・セクションが見出しの直下に止まり・押し上げられ・背景が不透明・タスク行は止まらない）・今日ボタン・Ctrl＋ホイールの日週月・週のセル・スクロールバーの読み足しの停止を本物の Obsidian で確かめた。単独で 8 passing。gantt-section・gantt-wheel は変更なしで通る。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-09 23:06・obsidianExt 12/09）

- 判定: 合格（必須の指摘なし）
- 見たもの: コミット 4c6e484（署名 Co-Authored-By: Claude Opus 5.5 を確認）。tests/obs-e2e/gantt-sticky.e2e.ts（8 場面）を読んだ。実機 spec は読むだけで再実行していない。実装メモの実機の記録（gantt-sticky 8 passing・gantt-section 8・gantt-wheel 5。section・wheel は変更なし）を確認。
- まとめ: AC#1〜#5 は、場面と実機の記録で対応している。AC#3 の Ctrl＋ホイールは、実装メモ (4) のとおり Obsidian に奪われず動いた（確認手順 204 へ回す必要なし）。
