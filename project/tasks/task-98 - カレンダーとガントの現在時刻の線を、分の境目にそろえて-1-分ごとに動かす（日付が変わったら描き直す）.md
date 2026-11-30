---
id: TASK-98
title: カレンダーとガントの現在時刻の線を、分の境目にそろえて 1 分ごとに動かす（日付が変わったら描き直す）
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 01:56'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - obsidian
  - unit
  - 'review:approved'
milestone: m-31
dependencies:
  - TASK-97
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - src/obsidian/views/CalendarView.ts
  - src/obsidian/views/GanttView.ts
  - src/obsidian/notifier.ts
  - src/obsidian/shadow-mount.ts
priority: high
ordinal: 98000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-29「# 全体」）「calendar, gantt の現在時刻位置の表示が更新されない。１分に１回更新するようにして（内部で変数化）」。今は、ビューが `refresh()` のときにだけ `now` を部品へ渡す（`src/obsidian/views/CalendarView.ts` 148 行目・`src/obsidian/views/GanttView.ts` 202 行目 `now: clock.now.slice(11, 16)`）。md が変わらない間は、時刻の線が開いたときの位置のまま止まる。部品は `now` を props で受けて描き直す（calendar `src/components/TimeGrid.svelte` 81 行目 `const nowTop = $derived(...)`、ganttchart `src/components/Timeline.svelte` 79 行目 `const nowX = $derived(...)`）ので、**部品は変えず、ビューが 1 分ごとに `handle.update({ now })` を呼ぶ**（横断調査の質問-403 B）。

**着手の前に確かめること**: TASK-97 が Done。`grep -n "now: clock.now.slice(11, 16)" src/obsidian/views/CalendarView.ts src/obsidian/views/GanttView.ts` が 2 件。`grep -n "msToNextMinute" src/obsidian/notifier.ts` が 2 件（39・40 行目付近。前例）。`grep -n "update(next: Partial<P>)" src/obsidian/shadow-mount.ts` が 1 件（26 行目付近）。`ls src/obsidian/now-tick.ts` が無い（新しく作る）。

**今の状態（2026-11-29 に確かめた）**:
- `src/obsidian/notifier.ts` 38〜44 行目（前例）: `const msToNextMinute = 60_000 - (Date.now() % 60_000) + 500` → `window.setTimeout(() => { check(); plugin.registerInterval(window.setInterval(check, 60_000)) }, msToNextMinute)`・`plugin.register(() => window.clearTimeout(first))`。
- `CalendarView.ts`: 54 行目 `private handle: ViewHandle<CalendarProps> | null`。61 行目 `private anchorDate: string`（73 行目で開いた日の今日）。88〜96 行目 `onOpen`（`this.refresh()` で終わる）。111〜128 行目 `refresh()`（範囲に当たるものがなければ `handle` を消して空の文）。131〜148 行目 `buildProps` の中で `const clock = plugin.host.getClock()`・`today: clock.today`（147）・`now: clock.now.slice(11, 16)`（148）。
- `GanttView.ts`: 75〜93 行目 `onOpen`。139〜154 行目 `refresh()`。194〜202 行目 `buildProps` の中で `const clock = plugin.host.getClock()`・`today: clock.today`（201）・`now`（202）。
- `ItemView` は Obsidian の `Component`（`registerInterval(id)`・`register(cb)` を持つ。ビューを閉じると止まる）。`Clock` は markdownParser の型 `{ today: 'YYYY-MM-DD'; now: 'YYYY-MM-DDTHH:MM' }`。

**すること**:
1. 新しい `src/obsidian/now-tick.ts`（Obsidian の値を import しない。単体で確かめる）:
   ```ts
   /** 現在時刻の線を動かす間隔（ミリ秒）。要望の「内部で変数化」（2026-11-29）。設定にはしない */
   export const NOW_TICK_MS = 60_000
   /** 分の境目より少し後に動かす余裕（notifier.ts と同じ 500ms） */
   const MARGIN_MS = 500
   /** nowMs（Date.now() の値）から、次の分の境目＋余裕までのミリ秒（500〜60_500） */
   export function msToNextTick(nowMs: number): number {
     return NOW_TICK_MS - (nowMs % NOW_TICK_MS) + MARGIN_MS
   }
   /** 1 分ごとにすること：日付が変わっていれば 'refresh'（今日・持ち越しが変わる）、同じ日なら 'now'（線だけ動かす） */
   export function tickKind(shownToday: string | null, today: string): 'refresh' | 'now' {
     return shownToday !== null && shownToday !== today ? 'refresh' : 'now'
   }
   /** ビュー（Component）に、分の境目にそろえた 1 分ごとの呼び出しを付ける。ビューを閉じると止まる */
   export function startNowTick(owner: { registerInterval(id: number): number; register(cb: () => void): void }, onTick: () => void, nowMs = Date.now()): void {
     const first = window.setTimeout(() => {
       onTick()
       owner.registerInterval(window.setInterval(onTick, NOW_TICK_MS))
     }, msToNextTick(nowMs))
     owner.register(() => window.clearTimeout(first))
   }
   ```
2. `CalendarView.ts`:
   - `private shownToday: string | null = null` を足す。`buildProps` の `const clock = …` のすぐ後に `this.shownToday = clock.today`。
   - `onOpen` の `this.refresh()` の前に `startNowTick(this, () => this.onMinute())`。
   - 新しい private メソッド:
     ```ts
     /** 1 分ごと（TASK-98）。同じ日なら時刻の線だけ動かし（索引を読み直さない）、日付が変わったら描き直す */
     private onMinute(): void {
       const clock = this.plugin.host.getClock()
       if (tickKind(this.shownToday, clock.today) === 'refresh') {
         // 表示の日が古い今日だったときだけ、新しい今日へ動かす（ほかの日を見ているときは動かさない）
         if (this.anchorDate === this.shownToday) this.anchorDate = clock.today
         this.refresh()
         return
       }
       this.handle?.update({ now: clock.now.slice(11, 16) })
     }
     ```
3. `GanttView.ts`: 同じく `shownToday`（`buildProps` の 194 行目の `const clock = …` の後で入れる）・`onOpen` の最後の `this.refresh()` の前に `startNowTick(this, () => this.onMinute())`・`onMinute`（`anchorDate` はないので、その行はない。`refresh` は今日の値も祝日も作り直す）。
4. doc-21 の 3 章のファイルの一覧（`index-service.ts` の行の近く。`grep -n "notifier.ts" "project/docs/development/doc-21 - development-001_architecture.md"`）に `now-tick.ts  現在時刻の線を 1 分ごとに動かす（NOW_TICK_MS）` を足す。spec doc-20 の 1.4 のカレンダー・ガントの箇条に「現在時刻の線は、分の境目にそろえて 1 分ごとに `now` を渡して動かす（索引は読み直さない）。日付が変わったら描き直す（2026-11-29 の要望）」を 1 行ずつ足す。

**データの流れ**: `startNowTick` → 次の分の境目＋0.5 秒で `onMinute` → `host.getClock()` → 同じ日: `handle.update({ now: 'HH:MM' })` → 部品の `$derived`（`nowTop`・`nowX`）が線を動かす。日付が変わった: `refresh()`（`buildProps` が新しい `today`・`now`・持ち越しで作る）。

**場合分け**:
- `handle` が null（範囲に当たるものがなく空の文を出している）で同じ日 → 何もしない（`?.`）。日付が変わった → `refresh()`（空の文の中身が日で変わることがあるため）。
- まだ一度も `buildProps` を通っていない（`shownToday` が null）→ `'now'`（何もしない＝ `handle` も null）。
- カレンダーで来週を見ている（`anchorDate` が今日でない）ときに日付が変わる → `anchorDate` は動かさず、`refresh()` だけ。
- ビューを閉じた → `registerInterval`・`register` で止まる（`onClose` に何も足さない）。
- `msToNextTick(0)` は 60_500、`msToNextTick(59_999)` は 501、`msToNextTick(60_000)` は 60_500。

**守ること**: calendar・ganttchart の部品と、その props の型を変えない。1 分ごとの処理で索引（`plugin.index`）を読まない・`buildProps` を呼ばない（同じ日のとき）。時刻の線の位置の計算はビューに書かない（部品が `now` から作る）。

**範囲の外**: かんばん・ダッシュボードの時刻の表示（要望にない）。実機での確かめ（TASK-99）。日時ヘルパーの時刻。

**計画 AI の仮定**: ①`NOW_TICK_MS` は設定にしない（要望「内部で変数化」）。②分の境目＋0.5 秒にそろえる（リマインドの `notifier.ts` と同じ。時計の分が変わってから最長 1 分待たずに線が動く）。③日付が変わったときのカレンダーの表示の日は、古い今日を見ていたときだけ新しい今日へ動かす（深夜をまたいでも「今日」が見えるように）。

**テストの例**（新しい `tests/unit/now-tick.test.ts`）:
- `NOW_TICK_MS === 60_000`
- `msToNextTick(0)` → `60_500`、`msToNextTick(59_999)` → `501`、`msToNextTick(120_000)` → `60_500`、`msToNextTick(30_000)` → `30_500`
- `tickKind(null, '2026-11-29')` → `'now'`、`tickKind('2026-11-29', '2026-11-29')` → `'now'`、`tickKind('2026-11-29', '2026-11-30')` → `'refresh'`、`tickKind('2026-12-31', '2027-01-01')` → `'refresh'`
- `vi.useFakeTimers()` で `startNowTick(owner, cb, 59_000)`（`owner` は `registerInterval`・`register` を `vi.fn` で記録し、`registerInterval` は受けた id を返す）→ 1_499ms では `cb` 0 回、1_500ms で 1 回・`registerInterval` が 1 回、さらに 60_000ms で 2 回。`register` に渡した関数を呼ぶと、まだ動いていない最初の `setTimeout` が消える（別の `startNowTick(owner2, cb2, 0)` で、すぐ `register` の関数を呼び、60_500ms 進めても `cb2` が 0 回）。

**読むカード**: governance-005 の T0・T2・T5（失敗したら T6）。

**参照**: plan doc-30 の M48・1 章の 3。survey-1129 の 1.1（`NOW_TICK_MS`）・質問-403・5.7（現在時刻）。`src/obsidian/notifier.ts` 38〜44 行目（前例）。calendar `src/components/TimeGrid.svelte` 81 行目・ganttchart `src/components/Timeline.svelte` 79 行目（読むだけ）。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 3 ／ レビュー 4。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: `NOW_TICK_MS` が 60000 で、`msToNextTick(0)`・`msToNextTick(59_999)`・`msToNextTick(30_000)` が 60500・501・30500（`tests/unit/now-tick.test.ts`）
- [x] #2 単体: `tickKind` が `(null, 今日)` と `(同じ日, 同じ日)` で `'now'`、`('2026-11-29', '2026-11-30')` と `('2026-12-31', '2027-01-01')` で `'refresh'`
- [x] #3 単体: 偽のタイマーで `startNowTick(owner, cb, 59_000)` は 1499ms で `cb` 0 回・1500ms で 1 回（`registerInterval` 1 回）・さらに 60000ms で 2 回。`register` に渡した関数を最初の呼び出しの前に呼ぶと `cb` は呼ばれない
- [x] #4 静的: `CalendarView.ts`・`GanttView.ts` の `onOpen` に `startNowTick(this, () => this.onMinute())` が 1 つずつあり、`onMinute` は同じ日なら `this.handle?.update({ now: … })` だけを呼び、`buildProps`・`plugin.index` を呼ばない（レビューがコードで確かめる）
- [x] #5 静的: カレンダーの `onMinute` は日付が変わったとき、`anchorDate` が古い今日のときだけ新しい今日にしてから `refresh()` を呼ぶ。ガントの `onMinute` は日付が変わったとき `refresh()` を呼ぶ
- [x] #6 文書: doc-21 のファイルの一覧に `now-tick.ts`、spec doc-20 の 1.4 のカレンダーとガントに 1 分ごとの時刻の線の行がある
- [x] #7 `npm run check` と `npm run test:unit` が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. 7 か条（governance-001）: (1) テスト・ビルド・E2E に | を付けない。ログのファイルに出し終了コードを見る (2) ファイル編集は Edit/Write だけ (3) 1 回に 1 つ変え、関係する 1 件だけ動かす (4) 同じ失敗が 2 回続いたら再実行しない (5) 別プログラムが絡む失敗は一時フォルダで直接確かめる (6) 目安の 2 倍で止まりの報告 (7) 長い出力をそのまま取り込まない
目安 30 分（開始 04:52）
前提の扱い: 「TASK-97 が Done」は実装 AI では付けられない（レビュー AI が付ける）。TASK-97 は Implemented でコミット済み（dfd52f6）なので、それを前提として進める（仮定）。
変更: 新規 src/obsidian/now-tick.ts（NOW_TICK_MS・msToNextTick・tickKind・startNowTick）、CalendarView.ts（shownToday・onOpen の startNowTick・onMinute）、GanttView.ts（同じ）。doc-21 のファイル一覧に 1 行、spec doc-20 の 1.4 に 1 行。
確かめ: 新規 tests/unit/now-tick.test.ts → npm run check → 全件の単体は最後に 1 回
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 変更: 新規 src/obsidian/now-tick.ts（NOW_TICK_MS・msToNextTick・tickKind・startNowTick。Obsidian を import しない）、CalendarView.ts（shownToday・onOpen の startNowTick・onMinute。同じ日は handle?.update({ now })、日付が変わったら anchorDate が古い今日のときだけ動かして refresh）、GanttView.ts（同じ。anchorDate はなし）。新規 tests/unit/now-tick.test.ts（4 件）。doc-21 のファイル一覧に now-tick.ts、spec doc-20 の 1.4 に 1 分ごとの線の行。
- 判断（task からの小さな変更）: ガントの shownToday は buildProps でなく refresh() の先頭で記録する。buildProps は空の文の経路で、時刻を読む前に返るため。
- 静的（AC4）: 2 つのビューの onOpen に startNowTick(this, () => this.onMinute()) が 1 つずつ。onMinute は同じ日なら this.handle?.update({ now }) だけ。
- 前提: TASK-97 は Implemented でコミット済み（dfd52f6）。Done は実装 AI では付けられないので、Implemented を前提に進めた（仮定）。
- テスト: now-tick.test.ts 4/4。npm run check 0。全件の単体: 前 527 通過・1 失敗 → 後 531 通過・1 失敗（build.test.ts は着手時から）。
- 0.6px（1 分 0.8px）の確かめは実機（TASK-99）で 0.80px を確認。
- （追記 2026-11-30）AC7: 全件の単体 532/532 通過（終了コード 0）・npm run check 0。

レビュー-001 合格: NOW_TICK_MS=60000・msToNextTick・tickKind・registerInterval・分の境目は task どおり。onMinute は同じ日なら handle.update({now}) だけで buildProps・index を呼ばない。カレンダーは anchorDate が古い今日のときだけ新しい今日へ。ガントの shownToday を refresh() 先頭で記録する変更は妥当（空の文で return しても記録され、日付変わりの検出が途切れない）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: カレンダー・ガントの現在時刻の線を、分の境目にそろえて 1 分ごとに動かす（同じ日は handle.update({ now }) だけ。索引は読み直さない。日付が変わったら描き直す。カレンダーは古い今日を見ていたときだけ新しい今日へ）。ビューを閉じると止まる。
確かめ方: now-tick.test.ts 4/4 通過。npm run check 終了コード 0。全件の単体は 531 通過・1 失敗（前 527・1。増えた 4 件は通過。1 失敗は着手時から。build.test.ts）。
基準とテストの対応: AC1〜3 は now-tick.test.ts。AC4・5 は静的（コードで確かめた）。AC6 は doc-21 と spec。AC7 の test:unit の 0 は build.test.ts の既存の失敗のため未達。
残っていること: 線が 1 分で動くことと、索引の知らせが来ないことは実機（TASK-99）。
<!-- SECTION:FINAL_SUMMARY:END -->
