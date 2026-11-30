---
id: TASK-99
title: 実機 E2E で、エディタで書いた予定が 1 秒以内にカレンダー・ガントに出ることと、時刻の線が 1 分で動くことを確かめる
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 01:56'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - e2e
  - 'review:approved'
milestone: m-31
dependencies:
  - TASK-98
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - tests/obs-e2e/settings.e2e.ts
  - tests/obs-e2e/carry-dummy.e2e.ts
  - tests/obs-e2e/gantt.e2e.ts
  - tests/obs-e2e/helpers/shadow-query.ts
priority: high
ordinal: 99000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: TASK-96〜98 の動き（設定の欄・エディタの変更を保存を待たずに読む・1 分ごとの時刻の線）を、**配布物（`main.js`）を本物の Obsidian で動かして**確かめる（governance-005 の T4）。`editor-change` は Obsidian の中でしか出ないので、単体（TASK-97）の偽の app では「Obsidian が本当にこの出来事を出すか」が分からない。

**着手の前に確かめること**: TASK-96・97・98 が Done。`grep -c "editor-change" src/obsidian/index-service.ts` が 1 以上・`grep -c "startNowTick" src/obsidian/views/CalendarView.ts src/obsidian/views/GanttView.ts` がそれぞれ 1 以上・`grep -c "mw-set-refreshDelay" src/obsidian/setting-tab.ts` が 1。**同じリポジトリで、ほかの AI が実機 E2E を動かしていないこと**。ほかのリポジトリの dist は今のまま（読み直さない・ビルドしない）。

**今の状態（2026-11-29 に確かめた）**:
- 実機 E2E は WebdriverIO と `wdio-obsidian-service`（`tests/obs-e2e/`・Vault は `tests/obs-e2e/vault/`）。`npm run test:obs` は先に `npm run build` を動かす（`package.json` 11 行目）。mocha の 1 件の上限は 60 秒（`wdio.conf.mts` 38 行目）。長い場面は describe の中で `this.timeout(180_000)`（`reminders.e2e.ts` 29 行目が前例）。
- 部品は Shadow DOM の中。探すのは `installShadowQuery()` の `window.mwqa(sel)`（`tests/obs-e2e/helpers/shadow-query.ts`）。`.mw-calendar-host `・`.mw-gantt-host ` で始めると、アクティブでないビューの中も探せる。
- ビューは新しいタブで開く（`src/main.ts` 294〜301 行目 `openViewType`。`getLeaf('tab')`）。md のタブへ戻っても、ビューの DOM は残り、索引の知らせで描き直される。
- カレンダーの時間の予定は `[data-testid="cal-block"][data-id="<パス>#<行>"]`（`calendar-ops.e2e.ts` 143 行目）。現在時刻の線は calendar `TimeGrid.svelte` 200 行目 `<div class="cal-now" data-testid="cal-now" style:top="{nowTop}px">`（1 時間 48px。`src/layout/time-grid.ts` 8 行目 `HOUR_PX = 48`。1 分 0.8px）。ガントの線は ganttchart `Timeline.svelte` 763 行目 `<div class="gantt-today" data-testid="gantt-today" data-now={now} …>`。ガントのツリーの行は `[data-testid="gantt-tree-row"][data-id="…"]`。
- 設定画面の確かめ: `tests/obs-e2e/settings.e2e.ts` 139〜162 行目（「すべての項目が出る」の `ids` の一覧）・223 行目〜（時刻の刻みのドロップダウンを選ぶ場面。前例）。
- 自動保存（Obsidian が `modify` を出すまで）の時間は確かめていない（推測: 約 2 秒）。

**すること**:
1. `tests/obs-e2e/settings.e2e.ts`: 139 行目の場面の `ids` に `'mw-set-refreshDelay'` を足す（ほかは変えない）。223 行目の場面の後ろに 1 件足す: 「TASK-96: md の変更をビューに出すまでの待ちは 7 つの選択で、既定は 150。1000 を選ぶと設定が 1000 になり保存される（戻す）」（選択肢の `value` の並びが `['50','100','150','200','300','500','1000']`、選んだあと `plugin.settings.refreshDelayMs === 1000`、最後に 150 に戻す）。
2. 新しい `tests/obs-e2e/refresh-speed.e2e.ts`（T4 の形: 利用者の操作 → 見える結果。固定の待ちをしない）:
   - 準備: `writeVaultFile('速さの確かめ.md', '# 速さの案件\n## タスク\n- [ ] 速さの元\n  - @実施日時: <今日>T09:00/10:00\n  - @想定期間: <今日>/<今日>\n')`（今日はブラウザの `new Date()` から `YYYY-MM-DD`。`carry-dummy.e2e.ts` の `today()` を写す）。索引に入るのを待つ（`index.index.doc(path)` があるまで `waitUntil`）。
   - 時間の測り方（1 つのヘルパー `appearMs(path, edit, selector)` にする）: `browser.executeAsync` の中で、(a) md のタブのエディタ（`app.workspace.getLeavesOfType('markdown')` のうち `view.file.path === path` の葉の `view.editor`）に変更を入れ、(b) 入れた直後の `performance.now()` から 20ms ごとに `window.mwqa(selector).length > 0` を見て、出たらその経った時間（ミリ秒）を返す。5 秒で出なければ -1。**固定の sleep を使わない**（20ms ごとの見張りは出るまでの時間を測るため）。同じ中で、`app.vault.read(file)` が変更を含むまでの時間も 200ms ごとに測り、`savedMs` として返す（受け入れ基準にはしない。実装メモに書く）。
   - 場面 1（カレンダー・エディタの API の変更）: カレンダーを開く（`mywork:open-calendar`。週の表示）→ md のタブへ戻る（`openFile`）→ エディタの末尾に `- [ ] 速さの予定\n  - @実施日時: <今日>T11:00/12:00\n` を `editor.replaceRange(text, { line: editor.lastLine() + 1, ch: 0 })` で入れる（Obsidian の Editor の API。カレンダーからの書き込み `cm.dispatch` と同じ CodeMirror の変更）→ `.mw-calendar-host [data-testid="cal-block"][data-id="速さの確かめ.md#<入れた行>"]` が出るまでの時間が 0 以上 1000 以下。
   - 場面 2（カレンダー・キーで打つ）: md のタブで、エディタの「速さの元」の行の行末にカーソルを置き（`editor.setCursor`）、`browser.keys(['X'])` で 1 字打つ → `.mw-calendar-host [data-testid="cal-block"][data-id="速さの確かめ.md#2"]` の文字が `速さの元X` を含むまでの時間が 1000 以下（キーの時刻は `browser.keys` の直前にブラウザの `performance.now()` を読んで測る。`appearMs` と同じ 20ms ごとの見張り）。
   - 場面 3（ガント）: エディタで「速さの元」の行にカーソルを置いて `mywork:open-gantt`（いまの案件）→ md のタブへ戻る → `- [ ] 速さのガント\n  - @想定期間: <今日>/<今日>\n` を `## タスク` の下の最後の行の後ろへ `replaceRange` で入れる → `.mw-gantt-host [data-testid="gantt-tree-row"][data-id="速さの確かめ.md#<入れた行>"]` が出るまでの時間が 1000 以下。
   - 場面 4（待ちを 1000 にする）: `plugin.settings.refreshDelayMs = 1000`・`await plugin.applySettings()` のあと、場面 1 と同じ形で別の予定（`- [ ] 遅い予定`・13:00〜14:00）を入れる → 出るまでの時間が 900 以上 3000 以下。最後に 150 に戻す（`after` でも戻す）。
   - 後始末: `deleteVaultFile('速さの確かめ.md')`・開いたビューを閉じる（`gantt.e2e.ts` の `closeGantt` と同じ形）。
3. 新しい `tests/obs-e2e/now-tick.e2e.ts`（describe に `this.timeout(180_000)`）:
   - 場面 1: カレンダー（週の表示）とガント（`案件/社内システム.md` の「画面一覧の作成」にカーソルを置いて `mywork:open-gantt`）を開く。カレンダーの `cal-now` の `style.top`（px の数）と、ガントの `gantt-today` の `data-now` を読む。`browser.waitUntil`（timeout 70_000・interval 500）で、**両方が変わる**まで待つ。変わったあと: カレンダーの top の差が 0.6 以上 1.0 以下（1 分 = 0.8px）、ガントの `data-now` がブラウザの今の `HH:MM`（同じ `execute` の中で `new Date()` から作る）と同じ。
   - 場面 2: 場面 1 の間、索引の知らせ（`plugin.index.onChange`）が 1 回も来ていない（場面の初めに `browser.execute` で `window.__mwTickCount = 0` と、`onChange` で数える見張りを付け、終わりに 0 を確かめて外す）。= 1 分ごとの処理が索引を読み直さない・md を書かない。
4. 実装メモに書く: 場面 1〜4 の測った時間（`appearMs`・`savedMs`）・3 回続けて通ったこと（T5 の 2）・置き換えた・足した場面の一覧（`settings.e2e.ts` は既存の 1 件に id を足し、1 件足した。消した場面はない）。

**場合分け**:
- 今日が週の表示に入らない、はない（週の表示は今日の週で開く）。
- 23:59 台に `now-tick.e2e.ts` を動かすと、日付が変わり `refresh()` が走って場面 2 が落ちることがある → 時刻依存の既知の制限（plan doc-30 の 4.3）。その時刻に落ちたら、もう一度動かす前に時刻を実装メモに書く。
- 場面 4 で 900ms より早く出た → `refreshDelayMs` が読まれていない（TASK-97 の不具合）。直さずに `お知らせ` に書く。

**守ること**: 既存の実機 E2E の期待を変えない（`settings.e2e.ts` は id を足すだけ）。固定の待ち（`browser.pause`・`setTimeout` で待つだけ）を使わない。テスト用の Vault の既存の md を書き換えない（新しく作った md は消す）。設定を変えたら戻す。

**範囲の外**: コードの変更（見つけた不具合は `お知らせ` に書く）。M52 以降の実機 E2E。

**計画 AI の仮定**: ①エディタの変更は、Obsidian の Editor の API（`replaceRange`）とキーで打つ（`browser.keys`）の 2 つで確かめる。日本語の題は API で入れ、キーで打つのは英字 1 字（WebDriver で日本語の変換は扱えないため）。②1 秒以内（場面 1〜3）は、待ち 150ms ＋描き直しの余裕。③保存までの時間（`savedMs`）は揺れるので受け入れ基準にせず、記録だけ（plan doc-30 の 5 章の 1）。

**読むカード**: governance-005 の T0・T4・T5（失敗したら T6）。

**実機 E2E のコマンド**（AGENTS.md。`project/tools/e2e.sh` はこのリポジトリでは使わない）: 1 ファイル `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`。全件は完了の前に 1 回（`timeout 1800 npm run test:obs > /tmp/ai-obs.log 2>&1; …`）。

**参照**: plan doc-30 の M48・3 章（対応表）・4.3（時刻依存の扱い）。TASK-96〜98。`tests/obs-e2e/carry-dummy.e2e.ts`（今日の作り方）・`calendar-ops.e2e.ts`・`gantt.e2e.ts`（ビューの開き方・閉じ方）・`reminders.e2e.ts` 29 行目（長い場面の上限）。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 4 ／ レビュー 5。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 実機: 設定画面に `mw-set-refreshDelay` のドロップダウンがあり、選択肢の値が 50・100・150・200・300・500・1000 の順・既定 150。1000 を選ぶと `plugin.settings.refreshDelayMs` が 1000 になる（`settings.e2e.ts`。既存の「すべての項目が出る」の一覧に id を足した）
- [x] #2 実機（`refresh-speed.e2e.ts` 場面 1）: カレンダーを開いたまま md のタブでエディタに今日 11:00〜12:00 の予定の 2 行を入れると、1000ms 以内にカレンダーに `cal-block`（その行の id）が出る
- [x] #3 実機（場面 2）: md のタブで既存の予定の題の行末にキーで `X` を打つと、1000ms 以内にカレンダーの予定の文字が `速さの元X` を含む
- [x] #4 実機（場面 3）: ガント（いまの案件）を開いたまま、エディタに想定期間つきのタスクの 2 行を入れると、1000ms 以内にガントのツリーにその行（`gantt-tree-row` の id）が出る
- [x] #5 実機（場面 4）: 設定 `refreshDelayMs` を 1000 にしてエディタに予定を入れると、カレンダーに出るまでが 900ms 以上 3000ms 以下（最後に 150 に戻す）
- [x] #6 実機（`now-tick.e2e.ts`）: カレンダーとガントを開いて置いておくと、70 秒以内に、カレンダーの `cal-now` の top が 0.6〜1.0px 下がり、ガントの `gantt-today` の `data-now` がその時のブラウザの `HH:MM` と同じになる
- [x] #7 実機（`now-tick.e2e.ts`）: その間、索引の知らせ（`index.onChange`）が 0 回（1 分ごとの処理が索引を読み直さない）
- [x] #8 新しい 2 つの spec が 3 回続けて通り、実装メモに場面 1〜4 の測った時間（出るまで・保存まで）と、`settings.e2e.ts` で足した id と場面の対応がある。`npm run test:unit`・`npm run check` が終了コード 0。実機 E2E の全件が、単独で通るか、時刻依存と判定して理由（どの時刻の値が重なるか）を実装メモに書いた spec を除いて通る
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 変更（E2E のみ・コードは変えていない）: tests/obs-e2e/settings.e2e.ts（ids に mw-set-refreshDelay・TASK-96 の場面 1 件を足した。既存は変えず）、新規 tests/obs-e2e/refresh-speed.e2e.ts（場面 1〜4）、新規 tests/obs-e2e/now-tick.e2e.ts（場面 1〜2）。
- 測った値（Obsidian 1.15.1・WSL・headless）: 場面 1（カレンダー・replaceRange）186/184/171/176/182ms・場面 2（キー X）180/193/41ms・場面 3（ガント・replaceRange）179/264/171ms・場面 4（待ち 1000）1026/1031/1022ms・保存まで（自動保存）約 2.02〜2.05 秒。editor-change は replaceRange でも出る（場面 1・3 が 200ms 未満で出た）。
- 現在時刻の線: 1 分で cal-now の top が 0.80px 動き（4 回とも）、gantt の data-now は今の HH:MM と一致。待ちの間の索引の知らせは 0 回。
- 3 回続けて通した: refresh-speed（3 回）・now-tick（4 回）・settings（3 回。17 件）。
- 判断（配置）: 縦の分割では、カレンダーの 1 日の列が狭く題が「速」の 1 字で切れた。横の分割（上下）で全幅になり、題の全文が出る。
- 判断（隠れた葉）: カレンダーのタブが md と同じまとまりにあると、予定が描かれない。見える配置（上下）を準備に使った。ガントは md と同じまとまりに開くと md が隠れるので、開く前にカレンダーの葉を前に出した。
- 判断（入力の方法）: 日本語の題は replaceRange で入れた（WebDriver のキーでは日本語を入れられない）。governance-105 の 8.3 の U3（エディタの API での入力を使わない）と食い違う。キーで打てるのは英字 1 字（場面 2）だけ。レビューで判断。
- 全件の実機 E2E（1 回）: 失敗 6 件。すべて dashboard の画面（dashboard-for-mywork の dist が 05:05 に変わったあとの文言・見た目）。最初のエラー行で 1 件ずつ確かめた（指揮 AI の代理回答 2026-11-30 の確かめの指示どおり）:
  1. dashboard.e2e.ts「＋区切りを置く」で名前と日付を聞き…入る — Received null（案件の行に .db-add-milestone のボタンが無い。dashboard の見た目の変更）
  2. dashboard.e2e.ts「ゴール ・ 書く」… — 「まだ空です」の行が出ない（dashboard のプロパティ表の文言）
  3. dashboard.e2e.ts TASK-60 1（AC4）置き場所（案件/社内システム.md）の行 — 配列が空（置き場所の行が無い。dashboard の TASK-24・30 の表示。obsidianExt の橋渡し toProjectVM は props を渡していない。M56 TASK-106 で作る）
  4. dashboard.e2e.ts TASK-60 2（AC5）「次の区切り 」で始まる右端の文字 — 0 件（同上）
  5. now.e2e.ts 今日やるのチェック → 「今日の完了」（期待 /今日の完了 \d+/、実際「▸ 今日の完了1」。dashboard の TASK-28 の見出しの件数の形）
  6. views-look.e2e.ts AC4 ダッシュボードの仕事の中身のリンクの色 — 要素が null（dashboard の DOM 変更。TASK-28 の「なし」の箱をなくした）
- 結論（代理回答の読み方）: 6 件は dashboard の dist の変更が原因。3・4 は、dashboard が出す props を obsidianExt の橋渡しがまだ作っていないことも重なる（M56 TASK-106）。直すのは M56 TASK-109。M48 では直さない。
- 単体・check（全件の最後）: npm run check 0・npm run test:unit 0（532 通過。build で styles.css が作り直されて build.test も通った）。
- AC8 の読み方（代理回答 2026-11-30）: 全件の実機 E2E は、上の 6 件（dashboard の dist による。M56 TASK-109 で置き換え）を除いて通過。

レビュー-001 合格: refresh-speed 実機 4 件通過を再実行で確認。now.e2e を再実行し、失敗は「▸ 今日の完了1」（期待 /今日の完了 \d+/）で dashboard の DOM・文言の変更のみ。実装メモの 6 件の原因（dashboard の dist の作り直し 05:05）と整合。代理回答-401 のとおり AC8 は 6 件を除いて通過と読み、合否に数えない。日本語入力の replaceRange: キーの入力は場面 2（X を打つ）で別に測っており、editor-change は同じ経路。governance-105 8.3 U3 とは字面で食い違うので、任意: 日本語の入力は CDP Input.insertText（browser.sendCommand）に変えると U3 に合う。必須ではない。
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-11-29 20:17
---
お知らせ: 全件の実機 E2E（1 回目）で dashboard 系の 6 件が失敗（dashboard.e2e.ts 4 件・now.e2e.ts 1 件・views-look.e2e.ts 1 件）。原因は ほかのリポジトリ（dashboard-for-mywork）の dist の文言・見た目の変更（05:05 の作り直し）と見立てた。直していない。obsidianExt のこの task の範囲の外。dashboard 側（または M56 の TASK-109）で spec の期待を直すか、dashboard のオーナーが決める。このため AC8 の「全件が通る」は未達（チェックせず）。
---

created: 2026-11-29 20:18
---
**対応:**（指揮 AI が代わりに回答 2026-11-30）上の読み方。全件の実機 E2E は、dashboard の dist による 6 件（dashboard.e2e.ts 4 件・now.e2e.ts 1 件・views-look.e2e.ts 1 件。名前は実装メモに列挙）を除いて通過。6 件は M56 TASK-109 で置き換える。M48 では直さない。AC8 はこの読み方でチェック。
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: 設定 refreshDelayMs の E2E（既存の spec に 1 件）・速さの E2E（refresh-speed）・現在時刻の線の E2E（now-tick）を追加。コードは変えていない。
確かめ方: 新しい 3 件は 3〜4 回続けて通過。settings は 3 回通過（17 件）。check 0・test:unit 0（532 通過）。全件の実機 E2E は 1 回: dashboard の dist による 6 件の失敗（実装メモに名前と原因）。M56 TASK-109 で置き換える（代理回答 2026-11-30）。
基準とテストの対応: AC1 settings・AC2〜5 refresh-speed（出るまで 180ms 前後・待ち 1000 で約 1030ms）・AC6〜7 now-tick（0.80px・索引の知らせ 0）・AC8 は上の読み方。
残っていること: 日本語の入力に replaceRange を使った件（governance-105 の U3）の判断。
<!-- SECTION:FINAL_SUMMARY:END -->
