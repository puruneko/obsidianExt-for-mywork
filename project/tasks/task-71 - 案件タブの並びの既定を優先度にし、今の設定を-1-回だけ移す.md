---
id: TASK-71
title: 案件タブの並びの既定を優先度にし、今の設定を 1 回だけ移す
status: Done
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 05:34'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - 'review:approved'
milestone: m-20
dependencies:
  - TASK-70
references:
  - doc-27
  - project/docs/plans/request-plan-report_20261125.html
  - src/settings/settings.ts
  - src/main.ts
  - tests/unit/settings.test.ts
priority: high
ordinal: 71000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの要望（2026-11-25）「案件タブについて、表示の既定を優先度にして」。オーナーの答え（質問-109 A）: 1 回だけ「優先度」に移し、そのあと自分で変えたものは保つ。

**今の状態**: `src/settings/settings.ts` の `DEFAULT_SETTINGS` の `dashboard: { sortMode: 'standard', views: [], currentView: '', groupByFolder: false }`（81 行）。`ENUMS['dashboard.sortMode'] = ['priority', 'nextMilestone', 'standard']`（92 行）。`mergeSettings(saved)`（162 行）は `{ settings, errors }` を返し、`src/main.ts` の 89 行で `const { settings, errors } = mergeSettings(saved.settings)`。案件タブの並べ替え（ドラッグ）は、並びが `priority` のときだけ（dashboard の `BoardTab.svelte` の `canSort`）。

**変える場所**:
- `src/settings/settings.ts`: `MyworkSettings` の `dashboard` に `sortModeMigrated: boolean` を足す。`DEFAULT_SETTINGS.dashboard` を `{ sortMode: 'priority', sortModeMigrated: false, views: [], currentView: '', groupByFolder: false }` にする。`mergeSettings` で、既定の複製に保存値を重ねたあと、移行を 1 回だけ行う: (1) `saved` が undefined・null（新しい利用者）→ `sortModeMigrated = true`・`migrated = false`。(2) `saved.dashboard.sortModeMigrated` が `true` でない（今までの利用者）→ 重ねたあとの `sortMode` が `'standard'` なら `'priority'` にする。`sortModeMigrated = true`・`migrated = true`。(3) `saved.dashboard.sortModeMigrated` が `true` → 何もしない（`migrated = false`）。戻りの型を `{ settings: MyworkSettings; errors: string[]; migrated: boolean }` にする。
- `src/main.ts`: `migrated` が true のとき、設定を読んだあとに `saveAll()` を 1 回呼ぶ（読み込みの途中の例外の道を変えない。`saveAll` が使える場所で呼ぶ）。
- `mergeSettings` を使う既存のテスト（`tests/unit/*.test.ts` の `mergeSettings(undefined).settings`）は戻りの形が増えるだけなので、変えなくてよい（`tests/unit/views-mount.test.ts` の 104 行の `sortMode: 'standard'` など、既定を前提にした期待があれば、新しい既定に合わせる）。
- 単体テスト: `tests/unit/settings.test.ts`（なければ新しく作る）に AC の場面。

**場合分け**: `nextMilestone` を自分で選んでいた利用者は、`'nextMilestone'` のまま保つ（計画 AI の仮定 1。標準のままだった人だけ移す）。保存された `sortModeMigrated` が boolean でない（`'yes'` など）→ errors に入れ、`false` として扱って移行を行う。

**範囲の外**: 並べ替えの操作そのもの（dashboard の M11）。フォルダでまとめているときの並びの受け取り（次の task）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `DEFAULT_SETTINGS.dashboard.sortMode` が `'priority'`、`dashboard.sortModeMigrated` が `false`（型は boolean）になる。保存された設定がない（`mergeSettings(undefined)`）新しい利用者は、`settings.dashboard.sortMode` が `'priority'`・`sortModeMigrated` が `true`（単体）
- [x] #2 保存された設定の `dashboard.sortMode` が `'standard'` で `sortModeMigrated` がない（今までの利用者）とき、`mergeSettings` の結果は `sortMode: 'priority'`・`sortModeMigrated: true`・`migrated: true`。`'nextMilestone'` で `sortModeMigrated` がないときは、`sortMode: 'nextMilestone'` のまま・`sortModeMigrated: true`・`migrated: true`（単体）
- [x] #3 保存された設定に `sortModeMigrated: true` があるとき、`sortMode` が `'standard'` でも `'priority'` に変えない（自分で選び直した値を保つ）。結果の `migrated` は false（単体）
- [x] #4 `mergeSettings` の戻りの型が `{ settings, errors, migrated: boolean }` になり、`src/main.ts` の設定を読む所（89 行付近）が、`migrated` が true のとき `saveAll()` で保存する。同じ設定でもう一度 `mergeSettings` を呼ぶと（保存し直したあと）`migrated` は false（単体。`src/main.ts` の呼び出しは、`tests/obs-e2e` の読み込みで確かめる）
- [x] #5 `ENUMS['dashboard.sortMode']` の検証は今のまま働く（`'x'` は errors に入り、既定の `'priority'` のまま）。`dashboard.sortModeMigrated` に boolean でない値があれば errors に入る（単体）
- [x] #6 設定画面（`src/obsidian/setting-tab.ts`）の案件タブの並びの表示（`dashboard.sortMode` を出している所があれば）が、`'priority'` を「優先度」として出す（既存の表示のまま。変更が要らなければ、確かめたことを実装メモに書く）（レビュー）
- [x] #7 実機の E2E（`tests/obs-e2e/dashboard.e2e.ts`）: 保存された設定なしで開いたダッシュボードの案件タブの並びが「優先度」（並び方のメニューの表示が `優先度`、取っ手 `db-handle` の `data-sortable` が `true`）（実機の E2E。既存の `dashboard.e2e.ts` の期待が `standard` を前提にしていれば、新しい既定に合わせて直す。弱めない）
- [x] #8 `npm run test:unit`・`npm run check`・実機の E2E の `dashboard.e2e.ts` が終了コード 0。全件は完了の前に 1 回（レビュー）。doc-20 の設定の表（`dashboard.sortMode` の既定）を `priority` に直した（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る7か条: 1.テスト・ビルドにパイプをつながない。2.編集は編集ツールだけ。3.1回に1つ変え関係するテストだけ。全件は完了前に1回。4.同じ失敗2回で再実行をやめる。5.別プログラム絡みは単体で確かめる。6.開始時にdate、目安の2倍で止まる。7.長い出力を取り込まない。
目安 30 分（開始 11:41）。settings.ts(既定・sortModeMigrated・mergeSettings の移行・migrated)、main.ts(saveAll)、単体、E2E dashboard、doc-20。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
レビュー合格（条件つき）。M22（TASK-73）でビルドが通ったあとの E2E が残る（残りの AC は task の ## レビュー に記載）。

- M22 でビルドが通ったあと（2026-11-26）: dashboard.e2e.ts の「TASK-71 AC7」が通過（優先度・取っ手 data-sortable=true）。AC8 は dashboard.e2e.ts 全件がまだ 1 件失敗（TASK-72 AC5 の場面。下の TASK-72 参照）のためチェックしない。

- 全件 E2E（2026-11-26 13:4x、calendar ff52a70・markdownEditor M22 の dist でビルドし直し）: 34 spec 中 31 通過・3 失敗。(1) context-click.e2e.ts は全件の中で最後の場面（タブのヘッダへの Ctrl+右クリック）が『disconnected: not connected to DevTools』で落ちたが、単独では 7 件通過（全件のときだけ。原因未特定）。(2) jump.e2e.ts は M21 の既定の並び（優先度）で順が変わった期待を直して単独 7 件通過（全件の走行ののち直したので全件では失敗として残る）。(3) meeting.e2e.ts『カレンダーのその時間には…』は、Alt+M で作る会議メモが『今』の時刻で、14:00 固定の会議メモ 2 件と重なる時間帯（この走行は 13:4x）に走ったため +n に入って見えず落ちる（時刻に左右されるテスト。M21・M22 の変更ではない。直すのは別の作業）。markdownEditor の M22（日時ヘルパー・Esc）が原因で落ちた spec はなかった。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-11-26 13:05・M21）

- 判定: 条件つき合格（OK でない必須 0 件。M22 のビルド回復後の E2E が残る）
- 見たもの: コミット 9aed7db の差分（`settings.ts`・`main.ts`・`settings.test.ts`・`dashboard.e2e.ts`・doc-20）。`npx vitest run tests/unit/settings.test.ts`（bridge-calendar-move・bridge-dashboard と合わせて 66 passed、終了コード 0）
- まとめ: AC1〜6 を満たす。移行は `saved` が undefined・null・非オブジェクトのとき移行済み扱いで `migrated: false`、保存値で `sortModeMigrated` が true でないとき 1 回だけ（`standard` のみ `priority` へ。`nextMilestone` は保つ）、true なら何もしない。boolean でない値は errors に入り移行を行う。`main.ts` は `migrated` のとき 1 回 `saveAll()`（`saveAll` は `this.settings` などを保存するだけで、そこで使える）。AC4 の「もう一度読むと false」の単体もある。直した既存の単体 3 件（`undefined`・`{foo:1}`・文字や配列）は、期待に `sortModeMigrated: true` を足しただけで、ほかの項目の `toEqual` は残り、弱めていない（新しい利用者・保存値が不正のときは移行済み扱い、という新しい決まりに合っている）。AC7・8 の E2E と全件は M22 のあと。

**M22 の後の E2E で確かめる残り（この task）**: AC7（`dashboard.e2e.ts` の先頭に足した 1 場面。作成済み・未実行）・AC8（`npm run check` と `dashboard.e2e.ts` が終了コード 0。doc-20 の直しは済み）。

### レビュー-002（2026-11-26 13:25・M21 の残り）

- 判定: 条件つき合格のまま（OK でない必須 0 件。AC8 が残る）
- 見たもの: `npm run test:obs -- --spec tests/obs-e2e/dashboard.e2e.ts` → 11 passing・1 failing。AC7 の先頭の場面は通過。失敗の 1 件は TASK-72 の場面 4（TASK-72 のレビュー-002 に書いた。この task の変更とは関係ない）。
- まとめ: AC8（`dashboard.e2e.ts` が終了コード 0）は、TASK-72 の場面 4 が直ってから確かめて、チェックを付ける。新しい指摘なし。

### レビュー-003（2026-11-26 14:35・M21 の残り 2 回目）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: `dashboard.e2e.ts` → 12 passing（AC7 の場面を含む）。`npm run check` → 0 errors（M22 のあと）。
- まとめ: AC8 を満たす（`dashboard.e2e.ts` が終了コード 0。AC のチェックを付けた）。

## コミュニケーション

- お知らせ（実装 AI）: AC7（実機の E2E。`dashboard.e2e.ts` の先頭に 1 場面を足した）は、ビルドが markdownEditor の `dist/` の食い違い（TASK-70 のお知らせを参照）で通らないため未確認。
- 判断: 既存の単体 2 件（`mergeSettings({foo:1})`・文字や配列の保存値）と「undefined」の期待は `toEqual(DEFAULT_SETTINGS)` だったが、新しい利用者・保存値が移行済みの扱いになるため `sortModeMigrated: true` の既定へ直した（期待の意味は変えていない）。保存値がオブジェクトでない場合も、移行済みとして `migrated: false` にした。
- 確認（AC6）: `src/obsidian/setting-tab.ts` は `dashboard.sortMode` を出していない。変更なし。
