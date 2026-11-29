---
id: TASK-101
title: 実機 E2E で、持ち越しの欄・右上の日数・欄を出さない設定を確かめ、今日やるを見ていた場面を持ち越しの欄の確かめに置き換える
status: To Do
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-29 15:12'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - obsidian
  - e2e
milestone: m-32
dependencies:
  - TASK-100
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - tests/obs-e2e/views.e2e.ts
  - tests/obs-e2e/calendar-settings.e2e.ts
  - tests/obs-e2e/settings.e2e.ts
  - tests/obs-e2e/carry-dummy.e2e.ts
priority: high
ordinal: 101000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: calendar M45（持ち越しの欄・右上の `n日`・欄を出さない props）と TASK-100（設定）を、**配布物（`main.js`）を本物の Obsidian で動かして**確かめる（governance-005 の T4）。既存の実機 E2E に、持ち越しの行を「今日やる」として確かめている場面があり、新しい形（持ち越しの欄）に強めて置き換える。

**着手の前に確かめること**: TASK-100 が Done。`grep -c "showCarry" ../calendar-for-mywork/dist/types.d.ts` が 1 以上・`grep -c "cal-carry-days" ../calendar-for-mywork/dist/index.js` が 1 以上・`grep -c "cal-carry-header" ../calendar-for-mywork/dist/index.js` が 1 以上（どれか 0 なら止まって指揮 AI に知らせる）。**同じリポジトリで、ほかの AI が実機 E2E を動かしていないこと**。

**今の状態（2026-11-29 に確かめた）**:
- calendar M45 の DOM（calendar の TASK-49〜51。読むだけ）: 終日欄の欄は `data-sec="todo"`（今日やる・見出し `cal-todo-header`）→ `data-sec="carry"`（持ち越し・見出し `cal-carry-header`・箱の testid `cal-carry`）→ `data-sec="allday"`（全日・見出し `cal-sec-head-allday`）の順。今日やるの行も持ち越しの行も testid は `cal-todo`（欄は親の `data-sec` で分かる）。持ち越しの写しの行の右上に `<span class="cal-carry-days" data-testid="cal-carry-days" aria-label="持ち越し <n> 日"><n>日</span>`。前の「持ち越し n 日」（`cal-carried`）はない。
- `tests/obs-e2e/views.e2e.ts` 42〜52 行目「Aさんにお礼を言う（小タスク）が、今日やるに出る」: テスト用の Vault の 11/10 の小タスクは、実機の今日（11/10 より後）では持ち越しの写しになる。`cal-todo` の文字だけを見ているので、欄が持ち越しへ移っても通るが、何を確かめているかが変わる。
- `tests/obs-e2e/carry-dummy.e2e.ts`: 持ち越しの真と写し（月の表示の `cal-month-item`。月の表示は欄が変わらないので、このまま通る）。47〜60 行目 `today()`・`addDays()`（日付の作り方の前例）。
- `tests/obs-e2e/calendar-settings.e2e.ts` 113〜124 行目「3: 歯車 → 小窓に 5 行が、営業時間・…・月の表示の 1 日に出す行の数 の順で出る」。
- `tests/obs-e2e/settings.e2e.ts` 139〜162 行目（設定画面の「すべての項目が出る」の `ids`）。

**すること**:
1. `views.e2e.ts` 42 行目の場面を**強めて置き換える**: 題を「Aさんにお礼を言う（小タスク）が、持ち越しの欄（data-sec="carry"）に出て、今日やるの欄には出ない」に。確かめを `.workspace-leaf.mod-active [data-sec="carry"] [data-testid="cal-todo"]` に「Aさんにお礼を言う」を含む行がある、と `.workspace-leaf.mod-active [data-sec="todo"] [data-testid="cal-todo"]` に含む行がない、の 2 つにする（前の「`cal-todo` に出る」は、1 つ目の確かめに含まれる）。
2. `calendar-settings.e2e.ts` 113 行目の場面を「3: 歯車 → 小窓に 8 行が、営業時間・…・月の表示の 1 日に出す行の数・今日やるを出す・持ち越しを出す・全日を出す の順で出る」に置き換える（前の 5 行の順の期待はそのまま、後ろに 3 つを足す）。
3. `settings.e2e.ts` 139 行目の場面の `ids` に `'mw-set-calShowTodo', 'mw-set-calShowCarry', 'mw-set-calShowAllday'` を足す。
4. 新しい `tests/obs-e2e/calendar-sections.e2e.ts`（T4 の形。固定の待ちをしない。日付は `today()` から相対）:
   - 準備: `writeVaultFile('欄の確かめ.md', '- [ ] 欄の持ち越し\n  - @実施日時: <今日の 2 日前>\n- [ ] 欄の今日やる\n  - @実施日時: <今日>\n')`。カレンダーを開き、週の表示にする。
   - 場面 1（持ち越しの欄）: `[data-sec="carry"] [data-testid="cal-todo"][data-id="欄の確かめ.md#0#carry"]` がある。`[data-sec="todo"]` の中に同じ id の行がない。`[data-sec="todo"] [data-testid="cal-todo"][data-id="欄の確かめ.md#2"]` がある。
   - 場面 2（日数の印）: 場面 1 の写しの行の中の `[data-testid="cal-carry-days"]` が 1 個で、文字が `/^\d+日$/`（数は 1 以上）。その行の `innerText` に「持ち越し」が含まれない。
   - 場面 3（欄の並び）: 見出しの上端の y が `cal-todo-header` ＜ `cal-carry-header` ＜ `cal-sec-head-allday`。
   - 場面 4（設定タブで持ち越しを出さない）: 設定画面を開き（`settings.e2e.ts` の `openSettings` の形）、`mw-set-calShowCarry` のスイッチを押す → `plugin.settings.calendar.showCarry` が false・`mw-onoff-calShowCarry` が `OFF`。設定を閉じてカレンダーに戻ると、`cal-carry-header` が 0 個で、`cal-todo-header` と `cal-sec-head-allday` は 1 個ずつ。写しの行（`#0#carry`）がどこにも出ない。最後にスイッチを ON に戻し、`cal-carry-header` が 1 個に戻る。
   - 場面 5（歯車の小窓で今日やるを出さない）: カレンダーの歯車 → 小窓の「今日やるを出す」のスイッチを押す → `plugin.settings.calendar.showTodo` が false で、`cal-todo-header` が 0 個、`cal-carry-header` は 1 個。設定画面の `mw-onoff-calShowTodo` も `OFF`。最後に ON に戻す（小窓の操作の前例は `calendar-settings.e2e.ts` の 134 行目「5（AC5）: 小窓で『線の予定に時刻を出す』を ON」）。
   - 場面 6（全日を出さない）: `plugin.settings.calendar.showAllday = false`・`await plugin.applySettings()`（設定タブの操作は場面 4 で確かめたので、ここは値から）→ `cal-sec-head-allday` が 0 個。戻す。
   - 場面 7（隠す ▾ とは別）: 持ち越しの欄の見出しのたたむボタン（`cal-sec-toggle-carry`）を押して隠したあと、設定で `showCarry` を false → true に戻すと、見出し `cal-carry-header` が出て、欄は隠れたまま（memory `cal.hidden.carry` が true）。最後にたたむボタンでもとに戻す。
   - `after`: 3 つの設定を true に、memory `cal.hidden.carry` を消し（`plugin.memory.set('cal.hidden.carry', false)`）、`deleteVaultFile('欄の確かめ.md')`。
5. 実装メモに、置き換えた場面の対応（`views.e2e.ts` の 42 行目・`calendar-settings.e2e.ts` の 113 行目・`settings.e2e.ts` の 139 行目 → 新しい題と、足した確かめ）を 1 行ずつ書く。

**場合分け**:
- 今日が月曜で 2 日前が前の週: 真は週の表示に出ないが、写しは今日の列に出る（場面 1〜3 は写しだけを見るので変わらない）。
- 実機の今日に、テスト用の Vault の別の持ち越しも出る（`案件/社内システム.md` の 11/10 の予定など）: 場面 1 は id で指すので混ざらない。

**守ること**: 既存の場面の期待を緩めない（置き換えは強めるか、前の期待を残して足す）。固定の待ちを使わない。設定と memory を変えたら戻す。テスト用の Vault の既存の md を書き換えない。

**範囲の外**: コードの変更（見つけた不具合は `お知らせ` に書く。calendar の不具合なら calendar を直さず止まる）。欄の見た目の値（px・色。calendar の結合テスト）。

**計画 AI の仮定**: ①持ち越しの日数（`n`）は parser の `todayEntries` が決める（暦の日か営業日かを、この task では決め打ちしない）ので、`/^\d+日$/` と 1 以上で確かめる。②出さない欄へのドラッグ（落とせない）は calendar の結合テストで確かめる（実機では見える差の確かめだけ）。

**読むカード**: governance-005 の T0・T4・T5（失敗したら T6）。

**実機 E2E のコマンド**: plan doc-30 の 4.2（AGENTS.md の 1 ファイル・全件の 2 つ）。全件は完了の前に 1 回。

**参照**: レポートのモック 9・10（calendar の持ち越しの欄・欄を出さないとき）・モック 20（設定タブ）。plan doc-30 の M52。calendar の TASK-49〜51（DOM の testid。読むだけ）。TASK-100。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 4 ／ レビュー 4。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 実機（`calendar-sections.e2e.ts` 場面 1）: 2 日前の日付だけの予定を書いて週の表示を開くと、写し（`#0#carry`）の行が `data-sec="carry"` の欄にあり、`data-sec="todo"` の欄にはなく、今日の日付だけの予定は `data-sec="todo"` の欄にある
- [ ] #2 実機（場面 2）: 写しの行の中に `cal-carry-days` が 1 個あり、文字が `<1 以上の数>日` で、行の `innerText` に「持ち越し」が含まれない
- [ ] #3 実機（場面 3）: 見出しの上端の y が `cal-todo-header` ＜ `cal-carry-header` ＜ `cal-sec-head-allday` の順
- [ ] #4 実機（場面 4）: 設定画面の `mw-set-calShowCarry` を押すと `calendar.showCarry` が false・ON／OFF の文字が `OFF` になり、カレンダーの `cal-carry-header` が 0 個（`cal-todo-header`・`cal-sec-head-allday` は 1 個ずつ）・写しの行がどこにも出ない。ON に戻すと見出しが戻る
- [ ] #5 実機（場面 5）: カレンダーの歯車の小窓の「今日やるを出す」を押すと `calendar.showTodo` が false になり、`cal-todo-header` が 0 個・`cal-carry-header` が 1 個、設定画面の `mw-onoff-calShowTodo` も `OFF`
- [ ] #6 実機（場面 6）: `calendar.showAllday` を false にすると `cal-sec-head-allday` が 0 個
- [ ] #7 実機（場面 7）: 持ち越しの欄を ▾ で隠してから設定で出さない → 出すに戻すと、見出しは出て欄は隠れたまま（memory `cal.hidden.carry` が true）
- [ ] #8 実機: `views.e2e.ts` の「Aさんにお礼を言う」の場面が、持ち越しの欄にあり今日やるの欄にない、の 2 つの確かめに置き換わり通る。`calendar-settings.e2e.ts` の小窓の場面が 8 行の順で通る。`settings.e2e.ts` の一覧に 3 つの id が足され通る
- [ ] #9 新しい spec が 3 回続けて通り、実装メモに置き換えた 3 つの場面の対応（前の題 → 新しい題・足した確かめ）がある。`npm run test:unit`・`npm run check` が終了コード 0。実機 E2E の全件が、単独で通るか、時刻依存と判定して理由を実装メモに書いた spec を除いて通る
<!-- AC:END -->
