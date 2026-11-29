---
id: TASK-100
title: カレンダーの今日やる・持ち越し・全日を出す・出さないの設定を足し、設定タブ・歯車の小窓・props へ渡す
status: To Do
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-29 15:12'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - obsidian
  - unit
milestone: m-32
dependencies:
  - TASK-99
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - src/settings/settings.ts
  - src/bridge/calendar-settings.ts
  - src/obsidian/views/CalendarView.ts
  - src/obsidian/setting-tab.ts
  - tests/unit/calendar-settings.test.ts
priority: high
ordinal: 100000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-29「# calendar」）「今日やる、持ち越し、全日は、設定で表示非表示を指定できるようにする（表示非表示と最大化最小化は別）。既定値は表示」。calendar の M45（TASK-51）が props `showTodo?`・`showCarry?`・`showAllday?`（既定 true。false ならその欄を見出しも件数の段も描かない）を足した。このリポジトリは **設定のキー・設定タブ・カレンダーの歯車の小窓・props への受け渡し** を作る。

**着手の前に確かめること**: calendar M45 が合格し dist がある: `grep -c "showCarry" ../calendar-for-mywork/dist/types.d.ts` が 1 以上（0 なら止まって指揮 AI に知らせる）。このリポジトリの M48 が合格している。`grep -n "calendar: { showWeekend: boolean; showLineTime: boolean }" src/settings/settings.ts` が 1 件（56 行目）。`grep -n "showLineTime: settings.calendar.showLineTime" src/obsidian/views/CalendarView.ts` が 1 件（160 行目付近）。`grep -n "key: 'showLineTime'" src/bridge/calendar-settings.ts` が 1 件（21 行目）。

**今の状態（2026-11-29 に確かめた）**:
- `src/settings/settings.ts` 56 行目 `calendar: { showWeekend: boolean; showLineTime: boolean }`・83 行目 `calendar: { showWeekend: true, showLineTime: false },`。真偽の値は `mergeInto` の「型が違えば既定のまま errors」で検証される（新しい表は要らない）。
- `src/bridge/calendar-settings.ts` 15〜39 行目 `calendarSettingItems`（小窓の 5 行。21 行目 `{ key: 'showLineTime', type: 'switch', label: '線の予定に時刻を出す', value: s.calendar.showLineTime }`）。46〜74 行目 `applyCalendarSetting`（64〜66 行目 `case 'showLineTime': if (typeof value === 'boolean') s.calendar.showLineTime = value; return`）。
- `src/obsidian/views/CalendarView.ts` 131〜200 行目 `buildProps`。153〜165 行目 `showWeekend: settings.calendar.showWeekend`・`showLineTime: settings.calendar.showLineTime`・`settingItems: calendarSettingItems(settings)`・`onSettingChange`（`applyCalendarSetting` のあと `plugin.applySettings()`。ビューが描き直される）。
- `src/obsidian/setting-tab.ts` 457〜461 行目 `calendarLook`（`switchRow` 2 つ。testid は `mw-set-<id>`・ON／OFF の文字は `mw-onoff-<id>`）。
- `tests/unit/calendar-settings.test.ts` 8〜15 行目「AC2: 既定の設定 → 5 行で、key の並びが …」（`toEqual` で 5 つの key と label を比べている）。
- spec doc-20 の 1.2 の表 50 行目「見た目 | カレンダーの見た目：土日を出す・線の予定に時刻を出す。…」・1.4 の 112 行目「土日・線の時刻・設定の小窓（M16 の TASK-59）…小窓の 5 行…」。

**すること**:
1. `settings.ts`: 型を `calendar: { showWeekend: boolean; showLineTime: boolean; showTodo: boolean; showCarry: boolean; showAllday: boolean }`、既定を `calendar: { showWeekend: true, showLineTime: false, showTodo: true, showCarry: true, showAllday: true },` にする（どれも「出す」が既定）。
2. `calendar-settings.ts`:
   - 15 行目のコメントを「小窓の 8 行（この順）」に。`calendarSettingItems` の配列の最後（`monthRows` の後ろ）に 3 行足す: `{ key: 'showTodo', type: 'switch', label: '今日やるを出す', value: s.calendar.showTodo }`・`{ key: 'showCarry', type: 'switch', label: '持ち越しを出す', value: s.calendar.showCarry }`・`{ key: 'showAllday', type: 'switch', label: '全日を出す', value: s.calendar.showAllday }`。
   - `applyCalendarSetting` に 3 つの case（`showLineTime` と同じ形。`typeof value === 'boolean'` のときだけ入れる）。
3. `CalendarView.ts` の `buildProps` の `showLineTime: settings.calendar.showLineTime,` の次に `showTodo: settings.calendar.showTodo,`・`showCarry: settings.calendar.showCarry,`・`showAllday: settings.calendar.showAllday,` の 3 行。
4. `setting-tab.ts` の `calendarLook` の 2 つの `switchRow` の後ろに 3 つ足す（id と言葉は次の表。`desc` も付ける）:

   | id（`mw-set-<id>`） | name | desc |
   |---|---|---|
   | `calShowTodo` | 今日やるを出す | 終日欄の「今日やる」を出します。OFF にすると見出しごと出しません（▾ で隠すのとは別） |
   | `calShowCarry` | 持ち越しを出す | 終日欄の「持ち越し」（前の日にできなかった予定の写し）を出します。OFF にすると見出しごと出しません |
   | `calShowAllday` | 全日を出す | 終日欄の「全日」を出します。OFF にすると見出しごと出しません |

   `apply` は `(on) => (this.s.calendar.showTodo = on)` の形（3 つとも）。
5. 単体:
   - `tests/unit/calendar-settings.test.ts` の「AC2: 既定の設定 → 5 行で…」を「TASK-100: 既定の設定 → 8 行で…」に**置き換える**（前の 5 つの key・label・`items[2]`〜`items[4]` の期待は全部残し、`items.map(i => i.key)` の期待に `'showTodo', 'showCarry', 'showAllday'`、label に `'今日やるを出す', '持ち越しを出す', '全日を出す'` を後ろに足す。`items[5]`〜`items[7]` が `{ type: 'switch', value: true }`）。消さずに広げる。
   - 同じファイルに `applyCalendarSetting` の 3 つの場面を足す（下のテストの例）。
   - `tests/unit/settings.test.ts` に「TASK-100: calendar.showTodo・showCarry・showAllday の既定は true。false は読み、文字は既定のまま errors 1 件」を 1 件。
6. spec doc-20: 1.2 の表 50 行目を「カレンダーの見た目：土日を出す・線の予定に時刻を出す・今日やるを出す・持ち越しを出す・全日を出す（`calendar.showTodo`・`showCarry`・`showAllday`。2026-11-29 の要望。▾ で隠すのとは別）。…」、既定の列に「今日やる・持ち越し・全日 ON」を足す。1.4 の 112 行目の「小窓の 5 行（…）」を「小窓の 8 行（…・今日やるを出す・持ち越しを出す・全日を出す）」に。

**データの流れ**: 設定タブのスイッチ／歯車の小窓のスイッチ → `plugin.settings.calendar.showCarry` など（1 か所だけ）→ `commit()`／`plugin.applySettings()` → `CalendarView.refresh()` → `buildProps` の `showCarry` → calendar の `CalendarView.svelte` → `WeekView.svelte` → `AllDay.svelte`（欄を描く・描かない。calendar の TASK-51）。

**場合分け**:
- 保存された値が `'false'`（文字）→ 既定 true のまま・errors 1 件。値がない → true。
- 小窓で `applyCalendarSetting(s, 'showCarry', 'x')`（真偽でない）→ 何も変わらない。
- 3 つとも false → calendar が終日欄の箱ごと描かない（calendar の TASK-51 の場合分け。このリポジトリは渡すだけ）。
- 月の表示には効かない（calendar が `MonthView` に渡さない）。

**守ること**: 既存の 2 つ（土日・線の時刻）の設定・小窓の 5 行の順を変えない。値の写しを作らない（`plugin.settings` の 1 か所だけ）。calendar のファイルを直さない。ほかのリポジトリの `npm run build` を動かさない。

**範囲の外**: 実機での確かめ（TASK-101）。欄の見た目（calendar の M45）。

**計画 AI の仮定**: ①名前・既定・置き場所は横断調査の 1.1 のとおり（設定タブは `calendarLook` に 3 つ、歯車の小窓は既存の 5 行の後ろに 3 行）。②desc の文は、レポートのモック 20 と同じ。

**テストの例**:
- `calendarSettingItems(fresh()).map(i => i.key)` → `['businessHours', 'lunch', 'showLineTime', 'todoRows', 'monthRows', 'showTodo', 'showCarry', 'showAllday']`
- `s.calendar.showCarry = false; calendarSettingItems(s)[6]` → `{ key: 'showCarry', type: 'switch', label: '持ち越しを出す', value: false }`
- `applyCalendarSetting(s, 'showTodo', false)` → `s.calendar.showTodo === false`。`applyCalendarSetting(s, 'showAllday', 'no')` → `s.calendar.showAllday === true` のまま
- `mergeSettings({ calendar: { showCarry: false } }).settings.calendar` → `{ showWeekend: true, showLineTime: false, showTodo: true, showCarry: false, showAllday: true }`・errors `[]`
- `mergeSettings({ calendar: { showTodo: 'false' } })` → `showTodo === true`・errors 1 件（`calendar.showTodo` を含む）

**読むカード**: governance-005 の T0・T2・T5（失敗したら T6）。

**参照**: レポートのモック 20（設定タブのカレンダーの見た目・歯車の小窓の 8 行）・モック 10（calendar の欄を出さないとき）。plan doc-30 の M52。survey-1129 の 1.1・1.2。calendar の plan doc-28・TASK-51（読むだけ）。spec doc-20 の 1.2・1.4。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 3 ／ レビュー 4。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 単体: `mergeSettings(undefined).settings.calendar` が `{ showWeekend: true, showLineTime: false, showTodo: true, showCarry: true, showAllday: true }`。`{ calendar: { showTodo: 'false' } }` は `showTodo` が true のまま errors 1 件（`tests/unit/settings.test.ts`）
- [ ] #2 単体: `calendarSettingItems` が 8 行で、key が `businessHours`・`lunch`・`showLineTime`・`todoRows`・`monthRows`・`showTodo`・`showCarry`・`showAllday` の順、6〜8 行目の label が `今日やるを出す`・`持ち越しを出す`・`全日を出す`（既存の 5 行の期待を残したまま広げた。`tests/unit/calendar-settings.test.ts`）
- [ ] #3 単体: `applyCalendarSetting(s, 'showTodo' | 'showCarry' | 'showAllday', false)` でその値が false になり、真偽でない値では変わらない
- [ ] #4 静的: `CalendarView.ts` の `buildProps` が `showTodo`・`showCarry`・`showAllday` を `settings.calendar` から渡し、`setting-tab.ts` の `calendarLook` に `calShowTodo`・`calShowCarry`・`calShowAllday` の `switchRow` が既存の 2 つの後ろにこの順である
- [ ] #5 文書: spec doc-20 の 1.2 の表と 1.4 の小窓の行が、3 つのスイッチ（既定 ON・▾ で隠すのとは別）と小窓の 8 行になっている
- [ ] #6 `npm run check` と `npm run test:unit` が終了コード 0
<!-- AC:END -->
