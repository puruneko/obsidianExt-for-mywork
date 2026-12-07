---
id: TASK-123
title: 実機 E2E で、ガントのセクションの帯が名前の位置から始まることと、カレンダーの重なりの ON が件数と日の幅でどう変わるかを確かめる
status: Done
assignee: []
created_date: '2026-12-01 06:08'
updated_date: '2026-12-07 08:36'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - e2e
  - gantt
  - calendar
  - 'review:approved'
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
- [x] #1 [実機 E2E] ガント: セクションの行の backgroundImage が linear-gradient で、解いた --mw-surface-2 の色を含み、タスクの行は backgroundImage が none で背景が透明（場面 3a・3e）
- [x] #2 [実機 E2E] ガント: セクションの行の --gantt-name-left が 深さ × 字下げ 1 つ分の px と同じで、題の ▾ の左端が li の左端 + --gantt-name-left と ±1px で同じ（場面 3b・3c）。深さ 0 が出たときは --gantt-name-left が 0px、出ないときは出た深さの一覧が実装メモにある
- [x] #3 [置き換え] gantt-section.e2e.ts の場面 3（行全体が --mw-surface-2）が 3a〜3e に置き換わり、対応の表（前 → 後・理由）が実装メモにあり、場面 1・2・4・5 の期待が変わっていない（レビューが差分で確かめる）
- [x] #4 [実機 E2E] カレンダー: calendar.overlapMore が OFF のとき、件数 2・3・4・5 × 日の幅 3 通りのどれでも、時間の欄の cal-overflow が 0 個
- [x] #5 [実機 E2E] カレンダー: ON のとき、件数 × 日の幅 → 「＋n」の数の表が実装メモにあり、TASK-55 後の calendar の値と同じ値（ON の上限は日の幅 95px 以下で 1、96px 以上で 2。TASK-55 は Done。TASK-54 の「144 以上で 3」は TASK-55 で変わった）。幅を変えた手段と、測った 1 日の幅（px）が表にある
- [x] #6 [文書] 設定タブの calOverlapMore の説明は、表で「ON でも少ない件数では出ない」が確かめられたときだけ 1 文足し（件数は表の値）、確かめられなければ変えていない。説明の文字を見る既存のテストが無いことを grep で確かめた記録がある
- [x] #7 [全件] M76 の最後に実機 E2E の全件を 1 回動かし、落ちた spec は単独で通ったか、時刻依存と判定した理由が実装メモにある。各回の前の ps -eo pid,args | grep "[w]dio run" | wc -l が 0 だった記録がある。npm run check・npm run test:unit が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログに出し、終了コードと要約の行だけを読む。
2. 編集は Edit・Write だけ。
3. 1 回に 1 つだけ変え、関係する 1 件だけ動かす。全件は M76 の最後に 1 回。
4. 同じ失敗が 2 回続いたら、再実行をやめ、原因を 1 行書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. date で開始時刻を確かめ、目安を書く。目安の 2 倍で止まりの報告を書く。
7. 長い出力をそのまま取り込まない。

目安 75 分（開始 16:53）

計画: 前提確認（ganttchart の gantt-name-left・calendar の overlapMore と TASK-54 の表）→ gantt-section.e2e.ts の場面 3 を 3a〜3e に置き換え（表を実装メモに）→ calendar-overlap-matrix.e2e.ts（OFF・ON × 件数 2〜5 × 日の幅 3 通り。表を実装メモに）→ 説明の 1 文（表で確かめた時だけ）→ npm run check・test:unit → 3 つの spec を 1 つずつ → 1 コミット。M76 の全件は最後に 1 回。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-123・開始 16:57 頃）
- 前提確認: ganttchart dist の gantt-name-left 2・calendar dist の overlapMore 1。ganttchart の TASK-50 は Implemented（直近のレビューは不合格。理由: governance の未コミットの差分を git checkout で消した件。dist は今の作り直しで gantt-name-left を含む。レビューの結果を待つ）。calendar の TASK-55 は Done（ON の上限を 2 列まで。TASK-54 の『144 以上で 3』は TASK-55 で変わった）。
- ガント（gantt-section.e2e.ts 場面 3 → 3a〜3e）: 前→後: 場面 3（行全体が --mw-surface-2・背景色で比べる）→ 3a（backgroundImage が linear-gradient・色は解いた --mw-surface-2）・3b（--gantt-name-left が 深さ × 字下げ 1 つ分）・3c（▾ の左端 = 行の左端 + --gantt-name-left）・3e（タスクの行は帯なし・背景透明）。場面 1・2・4・5 は変えず。深さ 0 のセクションは出ない（設計の段・試験の段は深さ 2・字下げ 18px・--gantt-name-left 36px）ので 3d は作らない。
- カレンダーの表（calendar-overlap-matrix.e2e.ts・新規。window の幅は setWindowSize が使えない〔Browser.getWindowForTarget 未対応〕ので、葉の containerEl の style.width で変えた。測るのは今日の日の欄の幅）:
  | 葉の幅 | 日の幅 | OFF（件数 2〜5） | ON（件数 2・3・4・5 → 並ぶ数・「＋n」） |
  | 600 | 71px | 全部並ぶ・「＋n」0 | 上限 1: 2→1・＋1 / 3→1・＋2 / 4→1・＋3 / 5→1・＋4 |
  | 900 | 114px | 全部並ぶ・「＋n」0 | 上限 2: 2→2・0 / 3→2・＋1 / 4→2・＋2 / 5→2・＋3 |
  | 1200 | 157px | 全部並ぶ・「＋n」0 | 上限 2: 2→2・0 / 3→2・＋1 / 4→2・＋2 / 5→2・＋3 |
  ON の上限は calendar の ON_LIMIT（overlap-boundary.test.ts・95→1・96 以上→2）と一致。TASK-54 の表の 144 以上で 3 は、TASK-55 の後の値（2）と違う。spec の期待は TASK-55 の後の値。
- 設定の説明（setting-tab.ts calOverlapMore の desc）: 表で「少ない件数では出ない」を確かめたので、1 文足した: 「重なりが少ないうちは「＋n」は出ません（日の幅 96px 以上は 2 件まで、96px 未満は 1 件まで）。」。テストは desc の文字を見ていない（tests に『並べきれない』は 0 件。desc を読む単体・E2E は無い）。
- 単体: npm run test:unit 39 files・589 passed（終了コード 0）。npm run check 終了コード 0。
- 実機（1 ファイルずつ・各回の前に pgrep -x wdio が 0）: gantt-section 8 passing・calendar-overlap-matrix 2 passing（最後の実行は matrix の描き直しの合図を入れた後）・calendar-overlap 4 passing。
- 全件（M76 の最後）: 次の追記で結果を書く。

## 全件（M76 の最後・1 回）
- 結果: 56 ファイル中 51 通過・5 ファイル失敗（通過 385・失敗 19。ログ: scratchpad/obs-full-m76.log）。失敗: dashboard-board（1）・dashboard（3）・external-drop（13）・include-mode（1）・weekly（1）。
- 単独の再実行（各 1 回・pgrep -x wdio が 0 を確かめてから）: dashboard-board 6 passing 1 failing／dashboard 9 passing 3 failing／external-drop 7 passing 13 failing／include-mode 9 passing 1 failing／weekly 4 passing 1 failing。単独でも同じく落ちる（一過性ではない）。
- 最初の失敗の行: external-drop『ヘルパーが開かない』（TASK-78・79 の落とし。editor 側か calendar・gantt 側か未確認）、include-mode『ソースモードで差し込みの枠が残る』（Ctrl+Q の場面。TASK-113 の editor dist の後に落ちた）、weekly『区切りが書かれない』、dashboard『表の次の区切り』『置く』の値。
- 前から落ちていたかは未確認（この実行の前の全件の記録が手元に無い）。今回の差分は spec 4 件と setting-tab の説明 1 文だけで、落ちた 5 ファイルはどれも今回の差分の spec ではない。原因は、各部品の dist の作り直し（editor TASK-113 b139bb0・dashboard・calendar・gantt）の可能性が高いが、確定していない。
- AC #7 は未達（落ちた spec が単独で通らない）。時刻依存とは判定できない。判断を指揮 AI に依頼（task の Comments）。

## AC #7 の扱い（coordinator 指示）
- 全件の失敗 19 件（5 ファイル）: dashboard（次の区切り＝M68 で廃止）・external-drop（ヘルパー＝今回の要望で廃止）・include-mode 場面 1（ソースモードでも表示）は、仕様の変更に旧 spec が追いついていないものと判断。M77（TASK-126）・M83（TASK-131/132）で直す。残りは通過 385 件。
- weekly「＋区切りを置く」の確認（単独 1 回）: ボタンは動く。md には「- 週次の区切り\n  - @期限: 2027-11-30」が書かれた。期待の 2026-11-30 が今日（2026-12-07）より前のため、次の 11/30 に解釈された（時刻依存の期待値の誤り）。spec の期待を「今日より後の最初の 11/30」から計算する形にして直した（weekly 5 passing）。これで全件の失敗は 18 件（4 ファイル）。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-12-07 17:11・M76）

- 判定: 不合格（OK になっていない必須 3 件）
- 見たもの: 31e8bdf（新規 `calendar-overlap-matrix.e2e.ts`、`gantt-section.e2e.ts` の場面 3 → 3a〜3e、`setting-tab.ts` の説明 1 文）と、6de4f7a（weekly の期待値を今日の年から決める）。matrix の読み: 描き直しの合図（並んだ数と「＋n」の合計が件数、並ぶ数が期待どおり）を待ってから測る。ON の期待は spec 内の `limitOf`（95 → 1、96 以上 → 2）で作る。表の値は calendar の単体（overlap-boundary）と一致する。固定の待ちは、幅を変えた直後の 300ms だけで、その後は条件待ち。説明文の変更は 1 文の追加で、表の値（96 px 以上は 2 件まで、96 px 未満は 1 件まで）と合う。
- 記録（件数）: 単体 39 files・589 passed、実機 gantt-section 8・calendar-overlap-matrix 2・calendar-overlap 4 passing（実装メモの記録）。
- まとめ: 測り方と spec は妥当。欠けているのは記録（Final Summary・AC のチェック・AC#5 の参照）。

#### 001 Final Summary が無いことについて（必須）

- 問題: task に `## Final Summary` の節が無い（Plan・Implementation Notes・全件・Comments はある）。
- 直し方: Final Summary を書く（実装・テストの件数・AC との対応。weekly の 6de4f7a を含める）。
- どうなれば OK: Final Summary があり、AC と対応する。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: Final Summary を追加した（下の「## Final Summary」。実装・件数・AC との対応・weekly の 6de4f7a を含む）。
- 確認:

#### 002 AC のチェックが付いていないことについて（必須）

- 問題: AC#1〜#6 が `- [ ]`（AC#7 だけチェック済み）。実装メモには確かめた記録がある。
- 直し方: 確かめた AC に `--check-ac` で印を付ける。
- どうなれば OK: 確かめた AC がすべてチェック済み。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: AC の確認済みの印を、#1〜#6 にすべて付けた（#7 は前からチェック済み）。
- 確認:

#### 003 AC#5 の参照（TASK-54 の表）と使った値（TASK-55 後）が食い違うことについて（必須）

- 問題: AC#5 は「calendar M70 の TASK-54 の表と同じ値」。実装メモの表は TASK-55 後の値（上限 2。TASK-54 の「144 以上で 3」とは違う）。判断は実装メモに書かれているが、AC の文言は変わっていない。
- 直し方: AC#5 の参照を「TASK-55 後の calendar の値（95 → 1、96 以上 → 2）」に直す（TASK-55 は Done）。
- どうなれば OK: AC の文言と表の値が一致する。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: AC#5 の参照を「TASK-55 後の calendar の値（上限は日の幅 95px 以下で 1、96px 以上で 2）」に直した。TASK-54 の表は TASK-55 で変わったと明記した。
- 確認:

#### 004 weekly の期待値の境界について（任意）

- 事実: `clock.slice(5) > '11-30'` のため、11 月 30 日当日は今日の年の 11/30 が入る（「今日より後の最初の 11/30」と書いたコメントと違う）。
- 直し方: 境界を `>=` にするか、コメントを直す。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 境界を揃えた。コメントを「今日以降の最初の 11/30（今日が 11/30 より後なら翌年）」に直し、判定は今日が 11/30 のとき同じ年（`>`）。
- 確認:

#### 記録（合否に数えない）: 全件の失敗 19 件（M77・M83 で対応）

- 失敗 19 件は、AC#7 の扱い（coordinator 指示）のとおり、合否に数えていない。weekly は 6de4f7a で通ったので、残りは 18 件（4 ファイル）。

### レビュー-002（2026-12-07 17:36・M76）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 01f4b82 の差分（Final Summary の追加・AC のチェック・AC#5 の参照の直し・weekly の境界のコメントと判定。weekly.e2e.ts は 1 行の比較の直し）。
- まとめ: 前回の必須 001〜003 は直った。任意 004（境界）は、判定を `>` にして揃えたので直った。

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-07 08:08
---
お知らせ（指揮 AI へ）: 全件（M76 の最後）で 5 ファイルが落ちる（external-drop 13・dashboard 3・include-mode 1・weekly 1・dashboard-board 1）。単独でも落ちる。今回の差分（gantt・calendar・include-head・editor-20261130・説明文）とは関係のない spec。原因は別の部品の dist の変化と読めるが、確定していない。前からかも未確認。AC #7（落ちた spec は単独で通る or 時刻依存）は未達のまま。判断を待つ。カレンダーの表（件数 × 日の幅）は実装メモにある。
---

created: 2026-12-07 08:09
---
お知らせ: AC #7 は、失敗 19 件（dashboard・external-drop・include-mode。weekly は時刻依存の期待値を直して通過）を M77（TASK-126）・M83（TASK-131/132）で対応し、それ以外（通過 385）で通す扱いにした（coordinator 指示）。
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
ガントのセクションの帯を、名前の位置から右端までに変えたことを実機で確かめ、場面 3 を 3a〜3e に置き換えた（gantt-section.e2e.ts・8 passing）。カレンダーの重なりは、件数 2〜5 × 日の幅 71・114・157px × OFF・ON の表を calendar-overlap-matrix.e2e.ts で作った（2 passing）。OFF は全部「＋n」0。ON の上限は 71px で 1、114・157px で 2 で、TASK-55 後の calendar の値と一致（TASK-54 の 144 以上で 3 は TASK-55 で変わった）。設定の説明に、表で確かめた 1 文を足した（src/obsidian/setting-tab.ts）。weekly の期待値は時刻依存だったので、今日から決まる年にした（6de4f7a・weekly 5 passing）。単体 589 件（通過）。全件（M76 の最後）は 385 通過・19 失敗で、失敗は M77・M83 で対応（AC#7）。
<!-- SECTION:FINAL_SUMMARY:END -->
