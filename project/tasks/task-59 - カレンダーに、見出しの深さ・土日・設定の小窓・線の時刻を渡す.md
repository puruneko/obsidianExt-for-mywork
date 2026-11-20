---
id: TASK-59
title: カレンダーに、見出しの深さ・土日・設定の小窓・線の時刻を渡す
status: Done
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 23:55'
labels:
  - calendar
  - 'review:approved'
milestone: m-15
dependencies:
  - TASK-58
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/bridge/calendar.ts
  - src/obsidian/views/CalendarView.ts
  - src/settings/settings.ts
  - src/obsidian/setting-tab.ts
priority: medium
ordinal: 59000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指摘（2026-11-15）: 「設定ボタンを新設して。今、拡張機能設定ページで設定している内容を calendar 画面でもできるように。この設定は同期するように（同じ設定データを CRUD）。土日の表示非表示トグルボタンは、設定ボタンの横に」（C5）。「heading レベルやタスクの種類・イベントの種類などでフィルタ出来るように」（C4）。「時刻は設定で表示非表示切り替えられるように。既定値は非表示」（C2）。calendar の M13・M14 で、部品の側（`showLineTime`・`headingDepth`・`CalendarFilter`・`showWeekend`・`settingItems`・`onSettingChange`・`onOpenAllSettings`）ができた。このリポジトリは、データと設定を渡す。改修プラン（版 2）の 8 章・モック 14 の注記 3 と「作り」。

**今の状態（2026-11-16 に確かめた）**:
- `src/bridge/calendar.ts` の `toCalendarItems(index, range, clock, …, settings)`: 予定（`CalendarItem`）を作る。`headingDepth` は入れていない。
- `src/obsidian/views/CalendarView.ts` の `buildProps()`（TASK-47 の後）: `showWeekend`・`showLineTime`・`settingItems` は渡していない。
- 設定（`src/settings/settings.ts`）: 営業時間 `parser.workdayStart`・`parser.workdayEnd`、昼休み `parser.lunch`、配置の決まり `layoutRules`（`LayoutRulesPatch`。`allday.todoRows`・`month.rows` など）。土日・線の時刻の設定はない。
- 設定ページ（`src/obsidian/setting-tab.ts`）に、営業時間・昼休み・配置の決まりの入力がある。

**変えること**:

1. **見出しの深さ**（`src/bridge/calendar.ts`）: md の予定に、`headingDepth` を入れる。値は、その項目が属す見出し（`item.heading`。`doc.headings` の中の位置）の `level`（1〜6）。見出しに属さない（`item.heading === null`）・取り込んだ予定は、入れない（`undefined`）。会議メモの見出し 1 から作る予定は、1。
2. **設定に足す**（`src/settings/settings.ts`）: `calendar: { showWeekend: boolean; showLineTime: boolean }`（既定 `{ showWeekend: true, showLineTime: false }`）。保存された値が真偽でなければ、既定。
3. **`buildProps()` に足す**:
   - `showWeekend: settings.calendar.showWeekend`、`onShowWeekendChange: (show) => { settings.calendar.showWeekend = show; void plugin.saveAll(); this.refresh() }`。
   - `showLineTime: settings.calendar.showLineTime`。
   - `settingItems`（下の表の 5 行。この順）と、`onSettingChange: (key, value) => { applyCalendarSetting(settings, key, value); void plugin.saveAll(); this.refresh() }`。
   - `onOpenAllSettings: () => <Obsidian の設定を開き、このプラグインのタブを出す>`（今のコードに、設定を開く関数があれば使う。`grep -rn "setting.open\|openTabById" src` で探す。公開の型にない関数なら、コメントに書く）。
4. **小窓の行**（`src/bridge/calendar-settings.ts`。新しい。Obsidian に触れない。単体テストする）:
```ts
export function calendarSettingItems(s: MyworkSettings): CalendarSettingItem[]
/** 小窓で変えた値を、設定に入れる（settings を書き換える）。知らない key・型の違う value・範囲の外は、何もしない */
export function applyCalendarSetting(s: MyworkSettings, key: string, value: unknown): void
```

   | key | type | label | 読む・書く場所 | 範囲 |
   |---|---|---|---|---|
   | `businessHours` | `timeRange` | `営業時間` | `parser.workdayStart`・`parser.workdayEnd` | 始めが終わりより前 |
   | `lunch` | `timeRange` | `昼休み` | `parser.lunch.start`・`parser.lunch.end`（`lunch` が null のときは、`12:00`〜`13:00` を出し、変えたら `{ start, end }` を作る） | 始めが終わりより前 |
   | `showLineTime` | `switch` | `線の予定に時刻を出す` | `calendar.showLineTime` | — |
   | `todoRows` | `number` | `今日やるに出す行の数` | `layoutRules.allday.todoRows`（なければ、designTokens の既定 `DEFAULT_LAYOUT_RULES.allday.todoRows`） | 3〜8・`step: 1` |
   | `monthRows` | `number` | `月の表示の 1 日に出す行の数` | `layoutRules.month.rows`（なければ、既定 `DEFAULT_LAYOUT_RULES.month.rows`） | 2〜8・`step: 1` |
5. **設定ページ**（`src/obsidian/setting-tab.ts`）: カレンダーの所に、2 つ足す: `土日を出す`（スイッチ。`calendar.showWeekend`）・`線の予定に時刻を出す`（スイッチ。`calendar.showLineTime`）。ほかの 3 つ（営業時間・昼休み・行の数）は、今ある入力が、同じデータを読み書きしている（足さない）。
6. 設定ページで変えたら、開いているカレンダーに、すぐ出る（設定を保存したあと、カレンダーの `refresh()` が呼ばれるように。TASK-58 と同じ伝え方）。

**場合分け**:
- カレンダーの「土日」を押す → 5 列になり、設定ページの `土日を出す` が OFF。開き直しても 5 列。
- 小窓で「線の予定に時刻を出す」を ON → リマインドのラベルの頭に時刻。設定ページのスイッチも ON。
- 小窓で営業時間の始めを `08:00` に → カレンダーの営業時間の面が変わり、ガントの営業時間も、次の差し替えで変わる（同じ設定のため）。
- 小窓で、始めを終わりより後にしようとした → 部品が呼ばない（calendar の M14）。呼ばれても、`applyCalendarSetting` が何もしない。
- 「すべての設定を開く」→ Obsidian の設定の、このプラグインのタブが開く。
- 表示の絞り込み（「表示」の小窓）: 部品が、`plugin.memory` の `cal.filter` に覚える（このリポジトリは、`memory` を渡すだけ。今のまま）。

**守ること**: 設定の値は、`plugin.settings` の 1 か所だけに持つ（小窓のための写しを作らない）。今ある設定の項目の名前・意味を変えない。

**範囲の外**: 小窓・土日のボタン・絞り込みの見た目（calendar の M14）。

**テストの例**（`tests/unit/calendar-settings.test.ts`・`tests/unit/bridge-calendar.test.ts`）:
- 既定の設定 → `calendarSettingItems` が 5 行で、key の並びが `businessHours`・`lunch`・`showLineTime`・`todoRows`・`monthRows`。`todoRows` の `value` が 5・`min` 3・`max` 8。
- `applyCalendarSetting(s, 'todoRows', 7)` → `s.layoutRules.allday.todoRows` が 7。`applyCalendarSetting(s, 'todoRows', 99)` → 変わらない。
- `applyCalendarSetting(s, 'businessHours', { start: '08:00', end: '18:00' })` → `parser.workdayStart` が `08:00`・`workdayEnd` が `18:00`。
- `applyCalendarSetting(s, 'ない key', 1)` → 何も変わらない。
- `### 幹事`（レベル 3）の下のタスクの予定 → `headingDepth: 3`。見出しのない md のタスク → `headingDepth` が `undefined`。

**E2E の場面**（`tests/obs-e2e/calendar-settings.e2e.ts`）:
1. カレンダーの上の行に、「表示」「土日」「歯車」がある。
2. 「土日」を押す → 日の列が 5 つ。設定ページを開くと、`土日を出す` が OFF。設定ページで ON に戻す → カレンダーが 7 列。
3. 歯車 → 小窓に、`営業時間`・`昼休み`・`線の予定に時刻を出す`・`今日やるに出す行の数`・`月の表示の 1 日に出す行の数` が、この順で出る。
4. 「今日やるに出す行の数」の `＋` → 終日欄の今日やるの行の数が、1 つ増える。設定ページの、同じ項目の値も増えている。
5. 「表示」→「見出しの深さ」→ `H2 まで` → レベル 3 の見出しの下の予定が消える。
6. 「すべての設定を開く」→ Obsidian の設定の小窓が開く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 md の予定に、属す見出しのレベルが `headingDepth` として入る。見出しのない予定・取り込んだ予定には入らない（単体）
- [x] #2 `calendarSettingItems` が、説明の表の 5 行を、その順・その範囲で返す（単体）
- [x] #3 `applyCalendarSetting` が、表の場所に値を入れ、知らない key・範囲の外・型の違う値では何もしない（単体）
- [x] #4 実機で、「土日」のボタンと、設定ページの `土日を出す` が、同じ 1 つのデータで、どちらで変えても、もう片方に出る（実機の E2E）
- [x] #5 実機で、小窓で変えた値（線の時刻・行の数・営業時間）が、すぐカレンダーに出て、設定ページにも出る（実機の E2E）
- [x] #6 「表示」の「見出しの深さ」で、深い見出しの下の予定が消える（実機の E2E）
- [x] #7 「すべての設定を開く」で、Obsidian の設定が開く（実機の E2E）
- [x] #8 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】
1. テスト・ビルド・E2E のコマンドに `|`（パイプ）をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。
2. ファイルの編集は編集ツール（edit / write）だけ。sed -i・cat >・python ヒアドキュメントで書かない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 実装開始時に date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まる。
7. 長い出力をそのまま取り込まない。
目安 60 分（開始 08:34）
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（TASK-59）
- bridge/calendar.ts: md の予定に headingDepth（属す見出しの level。見出しなし・ICS は入れない。会議メモの見出し 1 から作る予定は 1）。
- 新しい bridge/calendar-settings.ts: calendarSettingItems（5 行）・applyCalendarSetting。営業時間・昼休みは settings-input の checkTimeRange（始め<終わり・HH:MM）で確かめる。layoutRules は他の値を残して足す。
- settings.ts: calendar { showWeekend: true, showLineTime: false }。真偽でない保存値は既定のまま（errors に入る）。
- CalendarView: showWeekend・onShowWeekendChange・showLineTime・settingItems・onSettingChange・onOpenAllSettings。小窓の変更は applySettings（保存→索引の設定更新→全ビューの refresh）で、営業時間の変更がガントにも出る。
- 設定ページ: 「カレンダーの見た目」に「土日を出す」「線の予定に時刻を出す」。ほかの 3 つは既存の入力が同じデータ。
- onOpenAllSettings は公開の型にない app.setting.open()・openTabById(manifest.id) を使う（コメントに書いた）。
- 気づき: 設定ページを開いたまま小窓を操作しても、設定ページの欄は自動で描き直されない（開き直すと出る。E2E は開き直しで確かめた）。
- E2E: tests/obs-e2e/calendar-settings.e2e.ts（8 件）。全件 31 spec 通った。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-11-18 08:55・M16）

- 判定: 合格（必須 0 件）
- 見たもの: 実装メモまで。`git diff dbf8a07..b87bf84`（`src/bridge/calendar-settings.ts`・`src/bridge/calendar.ts`・`src/obsidian/views/CalendarView.ts`・`src/obsidian/setting-tab.ts`・`src/settings/settings.ts`・テスト）。上級の欄（`src/features/settings-input.ts` の `applyLayoutField`）と designTokens の `layout-rules.ts`（検査の表）を読んだ。テスト: `npm run test:unit` 457 件すべて通る（35 files）。`npm run check` 終了コード 0。`npm run test:obs -- --spec tests/obs-e2e/calendar-settings.e2e.ts` 終了コード 0・8 passing（ログは scratchpad の obs-calendar-settings.log）。
- まとめ: AC1〜AC8 を満たす。`headingDepth` は見出しの level で、単体が `###` と `##` の境界を分けて確かめている。小窓の 5 行と `applyCalendarSetting` は単体で確かめた（範囲・型違い・知らない key）。「土日」は小窓→設定ページと設定ページ→カレンダーの両方向を E2E で確かめた。線の時刻は両方向を確かめた。営業時間の変更がガントに出ることは、`applySettings` が開いているガントを refresh する形で、コードで確かめた（E2E は営業時間を見ていない）。「すべての設定を開く」の `app.setting` は公開の型にない関数で、task が許しており、コメントもある。設定の値は `plugin.settings.calendar` と既存の設定の 1 か所だけで、写しはない。指摘は任意のみ。実装 AI が報告した 7 か条の違反 2 件は、task にも差分にも記録がなく、書き方を確かめられない。合否には数えず、記録だけにする。

#### 001 上級の欄と小窓の範囲がずれることについて（任意）

- 事実: 小窓の「今日やるに出す行の数」は 3〜8、「月の表示の 1 日に出す行の数」は 2〜8（`src/bridge/calendar-settings.ts` の `TODO_ROWS`・`MONTH_ROWS`）。同じデータを読み書きする設定ページの「上級：表示の決まり」の欄は、`applyLayoutField` → designTokens の `mergeLayoutRules` を通り、正の整数ならどの数も受ける（1 や 10 が入る）。
- 影響: 上級で 1 か 10 を入れると、小窓にその数が範囲の外のまま出る。小窓の部品がそれをどう表示するかは確かめていない（推測）。
- 直し方（任意）: `TODO_ROWS`・`MONTH_ROWS` を export して、上級の欄の検査でも使う（範囲の外は赤い文を出して前の値に戻す）。
- OK の条件: 上級で `todoRows` に 1 と入れると、欄に赤い文が出る。または、見送りの理由。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
- 反映:
- 確認:
