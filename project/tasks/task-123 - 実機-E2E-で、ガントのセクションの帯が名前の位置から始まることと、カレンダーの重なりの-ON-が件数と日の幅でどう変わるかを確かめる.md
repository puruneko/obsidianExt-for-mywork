---
id: TASK-123
title: 実機 E2E で、ガントのセクションの帯が名前の位置から始まることと、カレンダーの重なりの ON が件数と日の幅でどう変わるかを確かめる
status: To Do
assignee: []
created_date: '2026-12-01 06:08'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - e2e
  - gantt
  - calendar
milestone: m-40
dependencies:
  - TASK-122
references:
  - doc-32
priority: high
ordinal: 123000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-01）の ①ガント「セクションの帯を、名前の開始位置から右の端までだけ塗る」（ganttchart M71。デモで通る）②カレンダー「重なりを＋nにまとめるを ON にしても機能しない」（calendar M70。コードの欠陥は見つからなかったが、重なりが 2〜3 件では ON でも「＋n」が出ない設計が本命の理由。survey-1201 の 5.3 の推測 H1）。**実機でしか決まらない**もの（Shadow DOM の中の帯の実寸・実際の 1 日の幅での「＋n」の出方）を実機 E2E で確かめる。M71 の変更で、前回の `gantt-section.e2e.ts` 場面 3（行全体が `--mw-surface-2`）は**必ず落ちる**ので、置き換える（消して弱めない）。

**着手の前に確かめること**:
- 依存: TASK-122 が Done。ganttchart M71（TASK-49・50。TASK-50 でビルド）が Done: `grep -c "gantt-name-left" ../ganttchart-for-mywork/dist/index.js` が 1 以上・`ls -l --time-style=+'%m-%d %H:%M' ../ganttchart-for-mywork/dist/index.js` が ganttchart の TASK-50 のコミットの時刻より後。calendar M70（TASK-54・55）が Done: `grep -c "overlapMore" ../calendar-for-mywork/dist/types.d.ts` が 1 以上・calendar の TASK-54 の実装メモに「件数 × 日の幅」の表があるか確かめる（`grep -n "日の幅" ../calendar-for-mywork/project/tasks/task-54*`）。
- 実機 E2E は 1 ファイルずつ・同時に動かさない。`ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。
- 前例: `tests/obs-e2e/gantt-section.e2e.ts` 110 行 `rowBg`・159 行 場面 3（置き換える）・177 行 場面 4（題の左端。残す）・190 行 場面 5。`calendar-overlap.e2e.ts` 142 行〜（設定タブのトグル・歯車の小窓・`DAY_OVERFLOW`・`waitCount`）。

**すること**:
1. **ガント**（`gantt-section.e2e.ts` の場面 3 を置き換える。場面 1・2・4・5 は変えない）。材料は今の md のまま（設計の段・試験の段＝見出し 2 のセクション）。新しい場面 3a〜3e（1 つの `it` に 1 つの事実）:
   - 3a 帯の指定: `getComputedStyle(li).backgroundImage` が `linear-gradient` を含み、解いた `--mw-surface-2`（場面 3 の `probe` と同じ作り方）の色を含む。
   - 3b 帯の左端: `li` の `style.getPropertyValue('--gantt-name-left')` が `<depth × indentPx>px`（`depth` は `li.dataset.depth`・`indentPx` は題の字下げの 1 つ分＝`.gantt-indent` の幅）と同じ。
   - 3c 名前の位置と帯の左端が同じ: `gantt-tree-title` の `getBoundingClientRect().left` から ▾（`.gantt-toggle`）の幅を引いた位置 ＝ `li` の左端 ＋ `--gantt-name-left`（±1px。名前の行の左端＝▾ の左端で測る）。
   - 3d 深さ 0 のセクションは行全体（`--gantt-name-left` が `0px`）。md に見出し 1 直下の見出し 2 しかなければ深さ 0 は出ないので、**出た深さの一覧**を実装メモに書き、深さ 0 が無ければこの場面は「出ない」と書いて飛ばす（空の `it` を作らない）。
   - 3e タスクの行（`ids.first`）は `backgroundImage` が `none`（帯なし）で、`backgroundColor` が透明。
   置き換えの対応を実装メモに表で書く（場面 3 → 3a〜3e。理由: 行全体の塗りから「名前の位置から右」の帯に変わった）。画面の写し `tests/obs-e2e/screenshots/task-112-gantt-section.png` は場面 5 で残る（上書きでよい）。
2. **カレンダーの ON の診断**（新しい `tests/obs-e2e/calendar-overlap-matrix.e2e.ts`。既存の `calendar-overlap.e2e.ts` は変えない）。今週の 1 日の 10:00〜11:00 に **n 件**（n = 2・3・4・5）の `@実施日時` の予定を書き、設定 `calendar.overlapMore` を OFF／ON にして、カレンダーの週ビューで時間の欄の `[data-testid="cal-day"] [data-testid="cal-overflow"]` の数を数える（終日欄の `cal-overflow` を数えない）。**日の幅を変える**: `browser.setWindowSize(w, 900)`（w = 900・1200・1600。効かないときは、カレンダーの葉の `containerEl` の `style.width` を変える。使った手段を実装メモに書く）。測るのは、その時の 1 日の幅（`[data-testid="cal-day"]` の `getBoundingClientRect().width`）。出力: 表 `件数 × 日の幅 × (OFF/ON) → 「＋n」の数・並んだ予定の数` を `console.log` と実装メモに残す。
   - 期待: **OFF は、どの件数・幅でも「＋n」が 0 個**（要望の既定。確実）。**ON は、calendar M70 の TASK-54 の表（`grep -n "日の幅" ../calendar-for-mywork/project/tasks/task-54*` の実装メモ）の値**と一致（その表の値を spec の定数にして、出どころを 1 行のコメントに書く）。表が無いとき（M70 が表を残さなかった）は、「ON・5 件・いちばん狭い幅で 1 個以上」だけを期待にして、測った表を実装メモの正にする。
   - 材料は `before` で書き、`after` で消す。設定は `after` で元に戻す（`overlapMore` を false）。
3. **設定タブの説明の 1 文（結果しだい）**: 2 の表で「ON でも 2〜3 件では出ない」が確かめられたら、`src/obsidian/setting-tab.ts` の `calOverlapMore` の `desc`（`grep -n "calOverlapMore" src/obsidian/setting-tab.ts`。目印の文字 `OFF（既定）は、時間の欄で重なった予定を全部並べます。`）の最後に、**表で確かめた件数**を 1 文で足す（例: 「重なりが少ないうちは変わりません（日の幅が広いと 4 件目から、狭いと 3 件目から。表の値に合わせる）」。件数は書き写さずに表から決める）。表で出ないことが確かめられなければ**説明は変えない**。`calendar-overlap.e2e.ts` は説明の文字を見ていない（`grep -n "並べきれない" tests` が 0 件）。
4. `npm run check`・`npm run test:unit`（設定の単体が説明の文字を見ていないことの確かめ）。実機 E2E を**1 ファイルずつ**: `gantt-section.e2e.ts`・`calendar-overlap-matrix.e2e.ts`・`calendar-overlap.e2e.ts`。**M76 の最後に、実機 E2E の全件を 1 回**（`timeout 1800 npm run test:obs > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`）。落ちた spec は単独で通るか、時刻依存と判定してその理由（どの時刻の値が重なるか）を実装メモに書く（`meeting.e2e.ts`・`now-tick.e2e.ts`・`refresh-speed.e2e.ts` の前例）。

**データの流れ**: ガント: 見出し 2 の md → ガントのツリー → `<li class="gantt-tree-row gantt-section" style="--gantt-name-left: …px">` → CSS のグラデーション。カレンダー: 設定 `calendar.overlapMore` → `CalendarView.ts` 182 行の `overlapMore` → calendar の `layoutDay`（`columnLimit`）→ `cal-overflow`。

**場合分け**: 窓の幅が変わらない → 別の手段（葉の `containerEl` の幅）。ON で「＋n」が 0 個（件数が少ない）→ 表に 0 として書く（落ちではない）。設定の窓が開いたまま残る → `after` で閉じる（`calendar-overlap.e2e.ts` の前例）。

**守ること**: `gantt-section.e2e.ts` の場面 1・2・4・5 と `calendar-overlap.e2e.ts` の期待を変えない。`main.js`・`styles.css`・`dist/` をコミットしない。オーナーの Vault を触らない。ほかのリポジトリの `npm run build` を動かさない。ON の動かし方・上限の列の数を ext で変えない（変えるなら calendar の質問-613 をオーナーが決めてから）。

**範囲の外**: ガント・カレンダーの部品の直し（落ちた原因が部品にあるときは直さず、`## コミュニケーション` に `お知らせ` で書いて止まる）・オーナーの実際の重なりの件数と画面の幅を聞くこと（最終報告に回る）。

**実機 E2E の動かし方（1 ファイルずつ。同時に動かさない）**: `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0 を確かめてから `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`。

**読むカード**: governance-005 の T4・T5・T6・T7 の 6（壊して確かめる。マイルストーンの最後）。

**参照**: doc-32 の 1 章・M76。survey-1201 の 5.3（R9。H1〜H4）・5.4（R10）。モック 9（calendar）・10（ganttchart）。ext の TASK-112（前回の同じ spec）。

**計画 AI の仮定**: ①ガントの深さ 0 のセクションは稀（出れば測る）。②カレンダーの ON の診断は、ext では**表を作るところまで**（直すのは calendar M70 の範囲）。③説明の 1 文は表で確かめられたときだけ足す。

**難易度**: 実装 4 ／ レビュー 5。**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。ただし 2 の「幅を変える手段」で詰まったら Sonnet 5.5（low）に替える。**ビルド**: `npm run test:obs` の中の build だけ（`main.js` はコミットしない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 [実機 E2E] ガント: セクションの行の backgroundImage が linear-gradient で、解いた --mw-surface-2 の色を含み、タスクの行は backgroundImage が none で背景が透明（場面 3a・3e）
- [ ] #2 [実機 E2E] ガント: セクションの行の --gantt-name-left が 深さ × 字下げ 1 つ分の px と同じで、題の ▾ の左端が li の左端 + --gantt-name-left と ±1px で同じ（場面 3b・3c）。深さ 0 が出たときは --gantt-name-left が 0px、出ないときは出た深さの一覧が実装メモにある
- [ ] #3 [置き換え] gantt-section.e2e.ts の場面 3（行全体が --mw-surface-2）が 3a〜3e に置き換わり、対応の表（前 → 後・理由）が実装メモにあり、場面 1・2・4・5 の期待が変わっていない（レビューが差分で確かめる）
- [ ] #4 [実機 E2E] カレンダー: calendar.overlapMore が OFF のとき、件数 2・3・4・5 × 日の幅 3 通りのどれでも、時間の欄の cal-overflow が 0 個
- [ ] #5 [実機 E2E] カレンダー: ON のとき、件数 × 日の幅 → 「＋n」の数の表が実装メモにあり、calendar M70 の TASK-54 の表と同じ値（表が無ければ、ON・5 件・いちばん狭い幅で 1 個以上）。幅を変えた手段と、測った 1 日の幅（px）が表にある
- [ ] #6 [文書] 設定タブの calOverlapMore の説明は、表で「ON でも少ない件数では出ない」が確かめられたときだけ 1 文足し（件数は表の値）、確かめられなければ変えていない。説明の文字を見る既存のテストが無いことを grep で確かめた記録がある
- [ ] #7 [全件] M76 の最後に実機 E2E の全件を 1 回動かし、落ちた spec は単独で通ったか、時刻依存と判定した理由が実装メモにある。各回の前の ps -eo pid,args | grep "[w]dio run" | wc -l が 0 だった記録がある。npm run check・npm run test:unit が終了コード 0
<!-- AC:END -->
