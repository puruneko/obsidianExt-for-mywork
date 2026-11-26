---
id: TASK-71
title: 案件タブの並びの既定を優先度にし、今の設定を 1 回だけ移す
status: Implemented
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 02:42'
labels:
  - 'review:unreviewed'
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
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
- [ ] #7 実機の E2E（`tests/obs-e2e/dashboard.e2e.ts`）: 保存された設定なしで開いたダッシュボードの案件タブの並びが「優先度」（並び方のメニューの表示が `優先度`、取っ手 `db-handle` の `data-sortable` が `true`）（実機の E2E。既存の `dashboard.e2e.ts` の期待が `standard` を前提にしていれば、新しい既定に合わせて直す。弱めない）
- [ ] #8 `npm run test:unit`・`npm run check`・実機の E2E の `dashboard.e2e.ts` が終了コード 0。全件は完了の前に 1 回（レビュー）。doc-20 の設定の表（`dashboard.sortMode` の既定）を `priority` に直した（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る7か条: 1.テスト・ビルドにパイプをつながない。2.編集は編集ツールだけ。3.1回に1つ変え関係するテストだけ。全件は完了前に1回。4.同じ失敗2回で再実行をやめる。5.別プログラム絡みは単体で確かめる。6.開始時にdate、目安の2倍で止まる。7.長い出力を取り込まない。
目安 30 分（開始 11:41）。settings.ts(既定・sortModeMigrated・mergeSettings の移行・migrated)、main.ts(saveAll)、単体、E2E dashboard、doc-20。
<!-- SECTION:PLAN:END -->

## コミュニケーション

- お知らせ（実装 AI）: AC7（実機の E2E。`dashboard.e2e.ts` の先頭に 1 場面を足した）は、ビルドが markdownEditor の `dist/` の食い違い（TASK-70 のお知らせを参照）で通らないため未確認。
- 判断: 既存の単体 2 件（`mergeSettings({foo:1})`・文字や配列の保存値）と「undefined」の期待は `toEqual(DEFAULT_SETTINGS)` だったが、新しい利用者・保存値が移行済みの扱いになるため `sortModeMigrated: true` の既定へ直した（期待の意味は変えていない）。保存値がオブジェクトでない場合も、移行済みとして `migrated: false` にした。
- 確認（AC6）: `src/obsidian/setting-tab.ts` は `dashboard.sortMode` を出していない。変更なし。
