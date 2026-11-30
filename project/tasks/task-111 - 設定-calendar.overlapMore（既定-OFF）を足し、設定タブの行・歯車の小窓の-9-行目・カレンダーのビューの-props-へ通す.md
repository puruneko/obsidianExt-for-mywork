---
id: TASK-111
title: 設定 calendar.overlapMore（既定 OFF）を足し、設定タブの行・歯車の小窓の 9 行目・カレンダーのビューの props へ通す
status: Done
assignee: []
created_date: '2026-11-30 09:52'
updated_date: '2026-11-30 10:51'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - obsidian
  - settings
  - 'review:approved'
milestone: m-36
dependencies: []
references:
  - doc-31
priority: high
ordinal: 111000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-30 `要望.txt` の「## calendar」）「予定重なったら＋NはデフォルトではOFF（設定で変えられるように）」。calendar M58 が props `overlapMore?: boolean`（既定 false＝重なりは全部並べる・「＋n」なし）を作る。このリポジトリは、その値を**設定として持ち、設定タブと歯車の小窓から変えられるようにし、カレンダーのビューに渡す**。見た目の正は **モック 2（歯車の小窓の 9 行目）とモック 7（設定タブの行）**（レポート `__workspace/project/docs/specs/20261130/改修プランレポート_20261130.html`。できるまでは断片 `/tmp/claude-1000/-home-progp-workspace-for-mywork/d033222d-d977-4cfb-a497-8147bfa14dbc/scratchpad/mocks-1130/obsidianExt.html` の `id="mock-2"`・`id="mock-7"`）。前例は TASK-100（`showTodo`・`showCarry`・`showAllday` を同じ 4 か所に足した）。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書いて指揮 AI に知らせる）:
- calendar M58 が合格しビルド済み: `grep -c "overlapMore" ../calendar-for-mywork/dist/types.d.ts` が 1 以上。`ls -l --time-style=+'%m-%d %H:%M' ../calendar-for-mywork/dist/types.d.ts` が calendar の TASK-53 のコミットの時刻より後。
- `grep -n "calendar: {" src/settings/settings.ts` が 59 行（型。`showAllday: boolean }` で終わる）と 87 行（既定。`showAllday: true },` で終わる）。
- `grep -n "showAllday" src/bridge/calendar-settings.ts` が 40 行（小窓の行）・76〜77 行（`case 'showAllday':`）。15 行のコメントが `/** 小窓の 8 行（この順）。値は設定から読む */`。
- `grep -n "calShowAllday" src/obsidian/setting-tab.ts` が 494 行（`calendarLook` の最後の `switchRow`。499 行の `})` で閉じ、500 行の `}` で `calendarLook` が終わる）。
- `grep -n "showAllday: settings.calendar.showAllday" src/obsidian/views/CalendarView.ts` が 181 行（182 行が `settingItems: calendarSettingItems(settings),`）。
- `grep -c "overlapMore" src/settings/settings.ts src/bridge/calendar-settings.ts src/obsidian/setting-tab.ts src/obsidian/views/CalendarView.ts` がどれも 0（まだ誰も足していない）。

**今の状態（2026-11-30 に確かめた）**:
- 設定の型 `src/settings/settings.ts` 59 行 `calendar: { showWeekend: boolean; showLineTime: boolean; showTodo: boolean; showCarry: boolean; showAllday: boolean }`、既定 87 行 `calendar: { showWeekend: true, showLineTime: false, showTodo: true, showCarry: true, showAllday: true },`。読み込み `mergeSettings`（182 行）は既定のキーと型で保存値を読む汎用（`mergeInto` 138 行）なので、**型と既定に足すだけで読み込める**（真偽でない値は既定のまま・errors に 1 件）。
- 歯車の小窓の行 `src/bridge/calendar-settings.ts` 16 行 `calendarSettingItems` が 8 行を返す（38〜40 行が `showTodo`・`showCarry`・`showAllday` の switch）。小窓で変えた値は `applyCalendarSetting`（50 行〜）の switch で設定に入る（76〜78 行 `case 'showAllday': if (typeof value === 'boolean') s.calendar.showAllday = value; return`）。
- 設定タブ `src/obsidian/setting-tab.ts` 475 行 `private calendarLook(el)` の最後が 493〜499 行の `switchRow`（id `calShowAllday`）。`switchRow`（119 行）は testid `mw-set-<id>`（トグル）と `mw-onoff-<id>`（ON/OFF の字）を付ける。
- ビュー `src/obsidian/views/CalendarView.ts` 179〜181 行で `showTodo`・`showCarry`・`showAllday` を props に渡す。小窓の変更は 183〜186 行 `onSettingChange` → `applyCalendarSetting` → `plugin.applySettings()`（ビューを描き直す）。
- 単体: `tests/unit/settings.test.ts` 209〜218 行（TASK-100 AC1。`calendar` を `toEqual` で比べる）、`tests/unit/calendar-settings.test.ts` 8〜27 行（8 行の key・label の並び）・125〜130 行（`mergeSettings：calendar` の `toEqual`）。
- spec `project/docs/specs/doc-20 - spec-001_obsidian-integration.md` 50 行（設定の表の「見た目」の行）・115 行（「小窓の 8 行（…）」）。

**すること**（この順。1 つ変えたら関係する 1 件の単体だけを動かす）:
1. `src/settings/settings.ts` 59 行の型の最後に `; overlapMore: boolean`、87 行の既定の最後に `, overlapMore: false`。59 行の上に 1 行のコメント `/** overlapMore：時間の欄で重なった予定を「＋n」にまとめる（既定 OFF＝全部並べる。2026-11-30 の要望・TASK-111） */` を足す。
2. `src/bridge/calendar-settings.ts` 40 行の後に `{ key: 'overlapMore', type: 'switch', label: '重なりを＋nにまとめる', value: s.calendar.overlapMore },`（**一覧の最後＝9 行目**）。15 行のコメントを `小窓の 9 行` に。`applyCalendarSetting` の `case 'showAllday'` の `return` の後に `case 'overlapMore': if (typeof value === 'boolean') s.calendar.overlapMore = value; return`（ほかの case と同じ書き方）。
3. `src/obsidian/setting-tab.ts` の `calShowAllday` の `switchRow`（499 行の `})`）の後に:
   `this.switchRow(el, { id: 'calOverlapMore', name: '重なった予定を「＋n」にまとめる', desc: 'OFF（既定）は、時間の欄で重なった予定を全部並べます。ON にすると、並べきれない予定を右上の「＋n」にまとめます', value: this.s.calendar.overlapMore, apply: (on) => (this.s.calendar.overlapMore = on) })`
4. `src/obsidian/views/CalendarView.ts` 181 行の後に `overlapMore: settings.calendar.overlapMore,`。
5. 単体（下のテストの例）と spec doc-20 の 50 行（`全日を出す` の後に `・重なった予定を「＋n」にまとめる（`calendar.overlapMore`。既定 OFF。2026-11-30 の要望）`、既定の列に `・＋n にまとめる OFF`）と 115 行（`showAllday` の後に `・overlapMore`、`小窓の 8 行` → `小窓の 9 行`、並びの最後に `・重なりを＋nにまとめる`）。
6. `npm run check`・`npm run test:unit`（全件は最後に 1 回）。

**データの流れ**: 設定タブのトグル／歯車の小窓の 9 行目 → `plugin.settings.calendar.overlapMore`（1 か所だけ）→ 保存（`saveAll`）→ `CalendarView` の props `overlapMore` → calendar の `CalendarView.svelte` → `WeekView` → `TimeGrid` → `layoutDay(…, { overlapMore })`。

**場合分け**: 保存値に `overlapMore` が無い（前の版の data.json）→ 既定 false。真偽でない値（`'true'`・`1`・`null`）→ 既定 false のまま・errors に `calendar.overlapMore` を含む 1 件。小窓から真偽でない値が来た → 何もしない（設定は変わらない）。

**守ること**: key・id・文言・既定は横断の決めごと（doc-31 の 1 章）のとおり。ほかの 8 行の順・中身を変えない。値の写しを作らない（`plugin.settings` の 1 か所）。既存の単体の期待は消さず、`overlapMore` を足して広げる（8 行の期待は 9 行の期待の中に残る）。`npm run build` を単独で動かさない（ビルドは M65 の TASK-116。実機 E2E は TASK-112）。

**範囲の外**: 実機 E2E（TASK-112）。カレンダーの部品の中身（calendar M58）。終日欄の帯の「＋n」・月の「ほか n 件」（質問-502。変えない）。ガントの設定（足さない。doc-31 の 1 章）。

**テストの例**:
- `settings.test.ts`（209 行の件を広げる）: `mergeSettings(undefined).settings.calendar` が `{ showWeekend: true, showLineTime: false, showTodo: true, showCarry: true, showAllday: true, overlapMore: false }`。新しい件: `mergeSettings({ calendar: { overlapMore: true } }).settings.calendar.overlapMore === true`。`mergeSettings({ calendar: { overlapMore: 'true' } })` → `false`・`errors` 1 件で `calendar.overlapMore` を含む。
- `calendar-settings.test.ts`（8 行の件を 9 行に置き換え。名前に「TASK-111（旧 TASK-100 AC2 の 8 行の期待を含む）」）: key の並びが `[…8 つ…, 'overlapMore']`、label の最後が `'重なりを＋nにまとめる'`、`items[8]` が `{ key: 'overlapMore', type: 'switch', label: '重なりを＋nにまとめる', value: false }`。`items[0]`〜`items[7]` の今の期待は全部残す。
- 新しい件: `s.calendar.overlapMore = true` にすると `items[8].value === true`。`applyCalendarSetting(s, 'overlapMore', true)` → `s.calendar.overlapMore === true`、`false` → false、`'yes'` → 変わらない。
- 125〜130 行の 2 つの `toEqual` に `overlapMore: false` を足す。

**読むカード**: governance-005 の T0・T2。

**参照**: モック 2・7。doc-31 の 1 章・M63。TASK-100（前例）。survey-1130 の 1 章・5.4。calendar doc-29 の 1 章（props の名前と既定）。

**計画 AI の仮定**: ①小窓の行の文言は短い「重なりを＋nにまとめる」、設定タブは説明つきの「重なった予定を「＋n」にまとめる」（横断の決めごと）。②既定 false のため、更新の後はオーナーの今の Vault でも「＋n」が出なくなる（要望どおり）。③設定タブの行は「カレンダーの見た目」の最後（新しい見出しは作らない）。

**難易度**: 実装 3 ／ レビュー 4。**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**ビルド**: しない（`npm run build` を動かさない。dist は読むだけ）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [単体] mergeSettings(undefined).settings.calendar.overlapMore が false。保存値 true は true で読み、文字 'true' は false のまま errors 1 件（文に calendar.overlapMore を含む）（settings.test.ts）
- [x] #2 [単体] calendarSettingItems(既定) が 9 行で、前の 8 行の key・label・値の期待がそのまま通り、9 行目が { key: 'overlapMore', type: 'switch', label: '重なりを＋nにまとめる', value: false }（calendar-settings.test.ts）
- [x] #3 [単体] applyCalendarSetting(s, 'overlapMore', true) で s.calendar.overlapMore が true、false で false、真偽でない値（'yes'）では変わらない
- [x] #4 [静的] 設定タブの calendarLook の最後（calShowAllday の後）に id calOverlapMore の switchRow があり、名前・説明が doc-31 の 1 章の文言と一字一句同じ（grep -n "calOverlapMore" src/obsidian/setting-tab.ts で 1 行。実機の表示は TASK-112）
- [x] #5 [静的] CalendarView.ts の props に overlapMore: settings.calendar.overlapMore があり（grep -c が 1）、npm run check が終了コード 0
- [x] #6 [文書] spec doc-20 の 50 行・115 行に calendar.overlapMore と「小窓の 9 行」が書かれ、npm run test:unit の全件が終了コード 0（件数を実装メモに書く）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行だけを読む。
2. ファイルの編集は Edit / Write ツールだけ（sed -i・heredoc・cat > で書かない）。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで動かして確かめる。
6. 開始時刻を date で確かめ、目安 30 分（開始 19:48）。目安の 2 倍で止まりの報告。
7. 長い出力をそのまま取り込まない（git・grep は head・grep -c で）。

## 計画
- 変えるファイル: src/settings/settings.ts（型 59 行・既定 87 行）、src/bridge/calendar-settings.ts（一覧 40 行の後・switch 76 行の後・コメント 15 行）、src/obsidian/setting-tab.ts（calShowAllday の switchRow 494 行の後）、src/obsidian/views/CalendarView.ts（181 行の後）、tests/unit/settings.test.ts・tests/unit/calendar-settings.test.ts（期待を広げる）、project/docs/specs/doc-20（50・115 行）。
- 順番: 1) 設定の型と既定 → 単体 settings.test.ts 2) 小窓の行と switch → 単体 calendar-settings.test.ts 3) 設定タブの行 4) CalendarView の props 5) spec 6) npm run check → 最後に npm run test:unit 全件 1 回。
- 確かめ方: 上の単体・check・全件。ビルドはしない（npm run build を動かさない）。実機 E2E は TASK-112。
- 文言は doc-31 の 1 章と モック 2・7 に従う（ラベル「重なりを＋nにまとめる」・設定タブ「重なった予定を「＋n」にまとめる」）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（2026-11-30）
- 変えたファイル: src/settings/settings.ts（型・既定）、src/bridge/calendar-settings.ts（小窓の 9 行目・switch の case・コメント）、src/obsidian/setting-tab.ts（calOverlapMore を calShowAllday の後）、src/obsidian/views/CalendarView.ts（props）、tests/unit の 2 件、doc-20 の 2 か所。
- 単体の期待の置き換え（前 → 後）: calendar-settings.test.ts の「TASK-100 AC2：8 行の key・label」→ 9 行に広げ（前の 8 行の期待は残し、items[8] を足した）。describe 名も 9 行に。settings.test.ts の「TASK-100 AC1」の toEqual は overlapMore: false を足した（前の期待は弱めていない）。
- 追加: settings.test.ts「TASK-111 AC1」、calendar-settings.test.ts「TASK-111 AC3」（applyCalendarSetting の true・false・yes）。
- 判断: 小窓と設定タブの文言は doc-31 の 1 章・モック 2・7 のとおり（ずれなし）。
- 件数: 単体の全件の着手時の件数は計らなかった（着手後に 2 件足した）。終わりの全件 561 件（38 ファイル）が通過。着手時は 559 件と推定（追加 2 件を引いた値）。check は終了コード 0。
- ビルドはしていない（npm run build は動かしていない）。実機 E2E は TASK-112。

## レビュー（Sonnet）合格。型・既定・小窓 9 行目・設定タブ・props・dist の types.d.ts（overlapMore）が一致。モック 2・7 の文言・順と一字一句一致。8 行の期待は残存。関係 2 件 37 通過・check 0。ビルドなし・範囲外の変更なし
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
- したこと: 設定 calendar.overlapMore（既定 false）を型・既定に足し、小窓の 9 行目（重なりを＋nにまとめる）・switch の case・設定タブの行（calOverlapMore）・CalendarView の props へ通した。単体の期待を 8 → 9 行に広げ、AC1・AC3 の新しい単体を足した。spec doc-20 の 2 か所を更新。
- 確かめ方: npx vitest run（settings・calendar-settings の 2 件）37 件通過。npm run test:unit 全件 561 件（38 ファイル）通過。npm run check 終了コード 0。
- AC と対応: #1 settings.test.ts「TASK-111 AC1」、#2 calendar-settings.test.ts の 9 行の期待、#3 calendar-settings.test.ts「TASK-111 AC3」、#4 grep -n calOverlapMore で 1 行（setting-tab.ts 501）、#5 CalendarView.ts の overlapMore が 1 行・check 終了コード 0、#6 doc-20 の 50・115 行に記載・全件 561 件通過。
- 残っていること: 実機の表示（TASK-112）。ビルドは M65 の TASK-116。
<!-- SECTION:FINAL_SUMMARY:END -->
