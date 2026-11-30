---
id: TASK-112
title: 実機 E2E で、カレンダーの重なりが既定で全部並び設定タブ・歯車で「＋n」に切り替わることと、ガントのセクションの行の帯と太さを確かめる
status: Done
assignee: []
created_date: '2026-11-30 09:53'
updated_date: '2026-11-30 11:14'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - e2e
  - ui
  - 'review:approved'
milestone: m-36
dependencies:
  - TASK-111
references:
  - doc-31
priority: high
ordinal: 112000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-30）の calendar「予定重なったら＋NはデフォルトではOFF（設定で変えられるように）」と ganttchart「セクションなのかタスクなのかツリー上の表示がわからない（アイコンで幅をとらない）」を、**Obsidian の実機で、利用者の操作（設定タブのトグル・歯車の小窓のスイッチ・ガントを開く）から**確かめる。部品の中身（calendar M58・ganttchart M62）はデモで確かめ済みだが、Obsidian の中で設定から props が届くか・Obsidian の CSS の中で帯と太さが効くかは実機でしか分からない（20261129 の教訓 4）。見た目の正は **モック 1（カレンダーの時間の欄）・モック 2・7（設定）・モック 6（ガントのツリー）**。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- TASK-111 が Done（`backlog task view TASK-111 --plain` の Status）。
- calendar の dist: `grep -c "overlapMore" ../calendar-for-mywork/dist/types.d.ts` が 1 以上。ganttchart の dist: `grep -c "isSectionRow" ../ganttchart-for-mywork/dist/index.d.ts` が 1 以上・`grep -c "gantt-section" ../ganttchart-for-mywork/dist/index.js` が 1 以上。
- testid（calendar の src で確かめた事実）: 時間の欄の「＋n」は `MorePopover.svelte` 36 行の `data-testid="cal-overflow"`（外側の `.cal-more` は **class で testid ではない**）。終日欄の帯の「＋n」も `AllDay.svelte` 431 行で **同じ testid `cal-overflow`**。日の欄は `TimeGrid.svelte` 146 行 `data-testid="cal-day"`（`data-date` つき）。予定は `EventBlock.svelte` 115 行 `data-testid="cal-block"`（`data-id`・`data-column` つき）。`grep -n 'data-testid="cal-overflow"' ../calendar-for-mywork/src/components/*.svelte` が 2 行。
- 写す元: `tests/obs-e2e/calendar-sections.e2e.ts` の `today`（29 行）・`count`／`waitCount`（41〜45 行）・`calNow`（52 行）・`showCalendar`（66 行）・`clickSettingsSwitch`（107 行。設定の窓は別の窓に出る）・`openSettings`（135 行）・`onoffText`（156 行）と `GEAR`（`cal-settings-open`）・`GEAR_WINDOW`（`cal-settings`）。`tests/obs-e2e/gantt-special.e2e.ts` の `open`（48 行）・`openGantt`（87 行）・`closeGantt`（105 行）・`pickScope`（122 行）・`resetScope`（140 行）・`idOf`（80 行）。
- ほかの AI が実機 E2E を動かしていない: `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0（`[w]` で自分の grep を除く。`pgrep -fa "wdio run"` は動かしたシェル自身に一致して 0 にならないので使わない。markdownEditor の TASK-93 がこのリポジトリで下書きの spec を動かすことがある。動いていたら終わるまで待つ。30 分待っても終わらなければ止まって報告）。

**すること**（この順）:
1. 新しい spec `tests/obs-e2e/calendar-overlap.e2e.ts`（下の「カレンダーの場面」）を書き、単独で動かす。
2. 新しい spec `tests/obs-e2e/gantt-section.e2e.ts`（下の「ガントの場面」）を書き、単独で動かす。
3. 実機 E2E の全件を 1 回（doc-31 の 5.2 のコマンド）。落ちた spec は doc-31 の 5.3 のとおり扱う（`check-cycle.e2e.ts`・`include-mode.e2e.ts` の場面 1 が、markdownEditor の dist が M61 の後のために落ちたときは、M64 の置き換えの対象として実装メモに書き、合否に数えない）。
4. 「壊して確かめる」（T7 の 6）: `src/obsidian/views/CalendarView.ts` の `overlapMore: settings.calendar.overlapMore,` の行を一時的に消して `calendar-overlap.e2e.ts` の場面 2 が落ちることを 1 回確かめ、元に戻す（戻したことを `git diff --stat src` で確かめる）。

**カレンダーの場面**（`calendar-overlap.e2e.ts`。md は `重なりの確かめ.md`。before で書き、after で消す。設定は before で `calNow()` を控え、after で `overlapMore` を控えの値に戻して `applySettings()`）:
- 準備: 今日（`today()`）の 10:00〜11:00 に 5 件 `- [ ] 重なり一`〜`- [ ] 重なり五`（各行の下に `  - @実施日時: <今日>T10:00/11:00`）。`mywork:open-calendar` でカレンダーを開き、`showCalendar('week', <今日>)`。時間の欄の今日の日 `DAY = '.workspace-leaf.mod-active [data-testid="cal-day"][data-date="<今日>"]'`。
- 場面 1（既定）: 設定 `overlapMore` が false のまま。`DAY [data-testid="cal-block"]` のうち `data-id` が `重なりの確かめ.md#` で始まるものが 5 個、`data-column` が 0〜4 の 5 種類。**時間の欄全体の「＋n」 `.workspace-leaf.mod-active [data-testid="cal-day"] [data-testid="cal-overflow"]` が 0 個**。
- 場面 2（設定タブで ON）: 利用者の操作＝Obsidian の設定を開き（`openSettings`）、「重なった予定を「＋n」にまとめる」のトグル（`mw-set-calOverlapMore`）を押す（`clickSettingsSwitch`）。見える結果＝`mw-onoff-calOverlapMore` の字が `ON`・`calNow().overlapMore === true`・`DAY [data-testid="cal-overflow"]` が 1 個で字が `＋` で始まり、`DAY` の中のこの md の `cal-block` が 5 個より少ない（ON のときの列の上限は 3 以下なので、5 件は必ずはみ出す）。設定の窓を閉じる。
- 場面 3（歯車の小窓で OFF）: 利用者の操作＝カレンダーの歯車（`cal-settings-open`）を押して小窓（`cal-settings`）を開き、9 行目 `[data-key="overlapMore"] [role="switch"]` を押す。見える結果＝そのスイッチの `aria-checked` が `false`・`calNow().overlapMore === false`・時間の欄の `cal-overflow` が 0 個に戻り、この md の `cal-block` が 5 個。設定の窓を開き直すと `mw-onoff-calOverlapMore` が `OFF`。
- 場面 4（小窓の並び）: 小窓の `[data-testid="cal-set-row"]` が 9 個で、最後の行の `data-key` が `overlapMore`・字が「重なりを＋nにまとめる」を含む。
- ログ: 場面 1・2 の、この md の `cal-block` の `data-column` の配列と、今日の日の欄の幅を `console.log('[TASK-112 カレンダー] …')` で出す（推測の確かめ: 5 列のとき 1 列の幅が狭くなる。実装メモに写す）。

**ガントの場面**（`gantt-section.e2e.ts`。md は `セクションの確かめ.md`。before で書き、after で消してガントを閉じ、対象を戻す）:
- md（今日 `t`・3 日後 `t3`）: `# セクションの確かめ案件` / `- [ ] 先頭のタスク` / `  - @想定期間: <t>/<t3>` / `## 設計の段` / `- [ ] 画面を描く` / `  - @想定期間: <t>/<t3>` / `## 試験の段` / `- [ ] 結合の試験` / `  - @想定期間: <t>/<t3>`。
- 準備: その md を開き（`open`）、ガントを開き（`openGantt`）、対象を「いま開いているファイル」（`pickScope('file')`）。行の id は `idOf(path, 題)`（`<パス>#<0 始まりの行>`）。ツリーの行 `.mw-gantt-host [data-testid="gantt-tree-row"][data-id="<id>"]`（Shadow DOM。`mwq`）。
- 場面 1: 「設計の段」「試験の段」の行に class `gantt-section` がある。「先頭のタスク」「画面を描く」「結合の試験」の行と、案件の行（`#0`）・ファイルの行（`#file`）には無い。
- 場面 2: セクションの行の題（`gantt-tree-title`）の `getComputedStyle(...).fontWeight` が `'700'`、タスクの行の題が `'400'`。
- 場面 3: セクションの行（`li`）の `backgroundColor` が `rgba(0, 0, 0, 0)` でなく、ガントの Shadow DOM の中に一時的に置いた `<div style="background: var(--mw-surface-2)">` の `backgroundColor` と同じ（確かめたら消す）。タスクの行の `backgroundColor` はセクションの行と違う。
- 場面 4（幅を増やさない）: 同じ深さの「先頭のタスク」と「設計の段」の題の `getBoundingClientRect().left` の差が 1px 以下（▾ とタスクの空き `gantt-toggle-space` が同じ幅）。
- 場面 5: 時間の軸の行（`[data-testid="gantt-row"]`）には class `gantt-section` が 1 つも無い。
- スクリーンショット: `browser.saveScreenshot('tests/obs-e2e/screenshots/task-112-gantt-section.png')`（コミットしない。実装メモにモック 6 と見比べた 1 行を書く）。

**場合分け**: ON にしても `cal-overflow` が出ない → calendar の dist が古いか props が届いていない（`grep -c overlapMore` と CalendarView の行を確かめ、1 行で原因を書く）。帯の色が透明 → ganttchart の dist が古い。どちらも src を直さず止まって報告。

**守ること**: 時間の欄の「＋n」は必ず `[data-testid="cal-day"] [data-testid="cal-overflow"]` で数える（`cal-more` を testid として使わない。終日欄の「＋n」を数えない）。操作は利用者の入口（設定タブのトグル・歯車の小窓・ガントの「対象」）で行い、設定の値の直書きは準備と後片付けだけ（governance-105 の 6.2）。固定の待ち（`pause`）で結果を待たない（`waitUntil`）。既存の spec（`calendar-sections.e2e.ts`・`gantt.e2e.ts`・`gantt-special.e2e.ts`）は変えない。`main.js`・`styles.css` はコミットしない（`test:obs` のビルドで変わる）。ほかのリポジトリを直さない。

**範囲の外**: 列の幅・題の省き方・色の明暗の値（calendar・ganttchart の結合テスト）。終日欄の帯の「＋n」・月の「ほか n 件」（質問-502）。確認手順（TASK-116）。

**テストの例**（期待）: 場面 1 の `data-column` が `[0,1,2,3,4]`（順不同）・`cal-overflow` 0 個。場面 2 の `cal-overflow` の字が `＋2` か `＋3`（日の幅で上限が 3 か 2）・この md の `cal-block` が 3 個か 2 個。ガントの場面 2 が `'700'`／`'400'`・場面 4 の差が 0〜1px。

**読むカード**: governance-005 の T0・T4・T5・T6（媒体は governance-105 の 8 章）。

**参照**: モック 1・2・6・7。doc-31 の 1 章・M63・5.3。calendar doc-29 の 1 章（testid の注意）・ganttchart doc-30 の 1 章。TASK-101（`calendar-sections.e2e.ts`）・TASK-105（`gantt-special.e2e.ts`）。

**計画 AI の仮定**: ①カレンダーの確かめは今日の日付で書く（週の表示の中に必ず入る。日付が変わる 23:59 前後は時刻依存として doc-31 の 5.3 で扱う）。②ガントの帯の色は、実機のテーマの値を一時的な要素で解いて比べる（16 進の値を決め打ちしない。ライト・ダークどちらでも通る）。③既存の `gantt.e2e.ts` の期待は帯で変わらない見込み（推測。確かめ方: すること 3 の全件）。

**難易度**: 実装 4 ／ レビュー 5。**推奨モデル**: 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）（画面の実機 E2E）。**ビルド**: ほかのリポジトリはしない。このリポジトリは `test:obs` の中の `npm run build` だけ（`main.js`・`styles.css` はコミットしない・戻さない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] 既定（overlapMore false）のまま、今日の 10:00〜11:00 に 5 件書いた md を開いて週の表示にすると、今日の日の欄にその 5 件の cal-block が出て data-column が 0〜4 の 5 種類
- [x] #2 [実機 E2E] 同じ状態で、時間の欄の「＋n」（[data-testid="cal-day"] [data-testid="cal-overflow"]）が 0 個
- [x] #3 [実機 E2E] 歯車の小窓の行（cal-set-row）が 9 個で、最後の行が data-key overlapMore・「重なりを＋nにまとめる」
- [x] #4 [実機 E2E] 見出し 2 から作ったガントのツリーのセクションの行（設計の段・試験の段）にだけ class gantt-section があり、タスク・案件・ファイルの行と時間の軸の行（gantt-row）には無い
- [x] #5 [実機 E2E] 同じ深さの「先頭のタスク」と「設計の段」の題の左端の差が 1px 以下（幅を増やしていない）
- [x] #6 [全件] 実機 E2E の全件を 1 回動かし、落ちた spec は単独で通るか時刻依存かを、doc-31 の 5.3 のとおり実装メモに書いた（M64 の置き換えの対象の check-cycle・include-mode 場面 1 は合否に数えない）。壊して確かめた結果（overlapMore の行を外すと場面 2 が落ちた）も書いた
- [x] #7 [実機 E2E] 利用者が設定タブの「重なった予定を「＋n」にまとめる」のトグル（mw-set-calOverlapMore）を押すと、mw-onoff-calOverlapMore の字が ON になる
- [x] #8 [実機 E2E] そのトグルで ON にした後、今日の日の欄（[data-testid="cal-day"][data-date=今日]）に cal-overflow が 1 個出て、字が＋で始まる
- [x] #9 [実機 E2E] ON にした後、今日の日の欄のその md の cal-block が 5 個より少ない
- [x] #10 [実機 E2E] 歯車の小窓で OFF にした後、設定の窓を開き直すと mw-onoff-calOverlapMore の字が OFF
- [x] #11 [実機 E2E] セクションの行の題の fontWeight が 700、タスクの行の題が 400
- [x] #12 [実機 E2E] セクションの行の背景が、Shadow DOM の中で var(--mw-surface-2) を解いた色と同じで、rgba(0, 0, 0, 0) でない
- [x] #13 [実機 E2E] 利用者がカレンダーの歯車の小窓の 9 行目（data-key="overlapMore"）のスイッチを押すと、そのスイッチの aria-checked が false になる
- [x] #14 [実機 E2E] その小窓のスイッチで OFF にした後、時間の欄の「＋n」（[data-testid="cal-day"] [data-testid="cal-overflow"]）が 0 個に戻る
- [x] #15 [実機 E2E] その小窓のスイッチで OFF にした後、今日の日の欄のその md の cal-block が 5 個に戻る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る7か条（1 パイプ禁止 2 編集は編集ツールだけ 3 1回に1つ・関係する1件だけ 4 同じ失敗2回で原因を1行書く 5 別プログラム絡みは直接確かめる 6 目安と開始時刻を書く 7 長い出力を取り込まない）。目安 60 分（開始 19:51）。1 calendar-overlap spec 2 gantt-section spec 3 全件 4 壊して確かめる
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装(aa45974): calendar-overlap.e2e.ts(4場面 AC1-3,7-10,13-15)・gantt-section.e2e.ts(5場面 AC4,5,11,12)。各単独 4/5 passing。ログ: 場面1 column=[0,1,2,3,4] 幅82px、場面2 column=[0] ＋4 幅82px(5列で1列が狭い)。帯=rgb(240,241,243)=--mw-surface-2、題 left 410/410。スクショ task-112-gantt-section.png はモック6と見比べ未実施(未コミット)。全件: 52 spec 中 51 passed / 1 failed。失敗=calendar-settings.e2e.ts『カレンダーの設定(TASK-59) 3: 歯車→小窓に8行』(期待8行が TASK-111 の9行目で9行になった)。既存 spec のため直さず指揮AIへ: 期待を9行(最後が overlapMore)へ更新する task が必要。check-cycle/include-mode は落ちなかった。壊して確かめる: CalendarView の overlapMore 行を消すと場面2が落ちた(3 passing 1 failing)、戻して git diff --stat src は空。仮定: なし。

calendar-settings 更新(追加コミット): 前『小窓に 8 行』(8 ラベルの toEqual)→新『小窓に 9 行』(同じ 8 ラベル+末尾『重なりを＋nにまとめる』の toEqual、行数 9、最後の data-key=overlapMore)。単独 8 passing。スクショ判断: セクション行は太字+薄い灰の帯でタスク行(薄いベージュ)と区別でき、インデントも同じ(モック6の方向と一致)。ただし帯と通常行の色差は小さく見える(モック6との画素比較は未実施、見えにくさはオーナー判断)。

M63 最後の全件(実機 test:obs): 52 spec 中 52 passed、終了コード 0(8分31秒)。

レビュー(Opus 合格): AC1-15 をテストで確認。帯の色は Shadow DOM 内の一時 div で var(--mw-surface-2) を解く書き方で正しい(透明でない+タスクと違う も検査)。calendar-settings の直しは 8 ラベルの toEqual を残し、行数 9・最後 overlapMore を足しており弱めていない。スクショ比較: セクション行は太字(700)+薄灰の帯(#F0F1F3)・字下げ同じで、モック6(surface-2・700)と同じ方向。帯と通常行(ベージュ)の色差は小さいが、値はモックと同一。任意: 色差が小さいと感じる場合は計画 doc-30 の 2 章で検討。ビルド・governance・main.js の混入なし。全件 52/52 は記録のみ確認。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
実機 E2E 2 spec を追加し合格。全件 51/52、残り 1 件は TASK-111 起因の calendar-settings 行数期待(8→9)。
<!-- SECTION:FINAL_SUMMARY:END -->
