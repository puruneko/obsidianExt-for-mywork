---
id: TASK-75
title: 設定画面から「日時らしい入力の候補」を外し、設定の項目も消す
status: Done
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 04:25'
labels:
  - ui
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:3'
  - 'review:approved'
milestone: m-21
dependencies:
  - TASK-74
references:
  - doc-27
  - src/obsidian/setting-tab.ts
  - src/settings/settings.ts
  - src/obsidian/editor-host.ts
  - tests/unit/editor-host.test.ts
priority: medium
ordinal: 75000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 自動で出る日時らしい語の候補を、markdownEditor の M20（TASK-50）でやめた（オーナーの答え。質問-101 A）。設定画面に残すと、押しても何も変わないスイッチになる（計画 doc-27 の仮定 2）。

**今の状態**: `src/obsidian/setting-tab.ts` の 292 行に `this.switchRow(el, { id: 'dateHintEnabled', name: '日時らしい入力の候補', value: this.s.dateHintEnabled, apply: (on) => (this.s.dateHintEnabled = on) })`。`src/settings/settings.ts` の 45 行（型）・70 行（`dateHintEnabled: DEFAULT_EDITOR_SETTINGS.dateHintEnabled`）。`src/obsidian/editor-host.ts` の 59〜66 行が `s.dateHintEnabled`・`DEFAULT_EDITOR_SETTINGS.dateHintPatterns` を `EditorSettings` に渡す。`mergeSettings` は、既定にない項目を捨てる（`mergeInto` の「知らない項目は捨てる」）。

**変える場所**: 上の 3 つのファイルと、`grep -rn "dateHint" src tests` で出てくる所。`EditorSettings` の `dateHintEnabled` は markdownEditor 側の型に残っている（使われない）ので、`editor-host.ts` は既定の値を渡す。

**場合分け**: 保存された設定の `dateHintEnabled` は、次に設定が保存されるときに消える（`saveAll` は今の `settings` を保存する）。

**範囲の外**: markdownEditor の `EditorSettings` の型の整理（markdownEditor の別の作業）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 設定画面（`src/obsidian/setting-tab.ts`）に「日時らしい入力の候補」のスイッチがない（`grep -n "dateHint" src/obsidian/setting-tab.ts` が 0 件）。設定画面の ほかの行・並びは変わらない（実機の E2E の `settings.e2e.ts` が、期待を変えずに通る。この行を確かめていた場面は消すのでなく、「この行がない」に直す）
- [x] #2 `MyworkSettings`・`DEFAULT_SETTINGS`（`src/settings/settings.ts`）に `dateHintEnabled` がない。保存された設定に `dateHintEnabled` が入っていても、`mergeSettings` は知らない項目として捨て、`errors` に入れない（単体。`mergeSettings({ dateHintEnabled: false }).errors` が空）
- [x] #3 `src/obsidian/editor-host.ts` が、`EditorSettings`（`mywork-md-editor`。`dateHintEnabled`・`dateHintPatterns` は型に残り、使われない）に `DEFAULT_EDITOR_SETTINGS.dateHintEnabled`・`DEFAULT_EDITOR_SETTINGS.dateHintPatterns` を渡す（単体。`tests/unit/editor-host.test.ts` の期待を直す）
- [x] #4 `npm run test:unit`・`npm run check`・実機の E2E の `settings.e2e.ts` が終了コード 0。doc-20 の設定の表から「日時らしい入力の候補」を消した（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る7か条: 1 パイプをつながない。2 編集は編集ツールだけ。3 1回に1つ。4 同じ失敗2回で止める。5 別プログラムは直接確かめる。6 date確認。7 長い出力を取り込まない。
目安 30 分（開始 13:08）
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- settings.e2e.ts の ON/OFF の場面は dateHintEnabled のスイッチだった。同じ検証を askGoalOnStart のスイッチに移し、「この行がない」を足した。

- 完了前の確認: npm run test:unit 476 件すべて通過（前は 473 件中 1 件失敗）、npm run check 終了コード 0、npm run build 終了コード 0、settings.e2e.ts 14 件通過。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-11-26 13:25・M22）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット c5c776c の差分。`npx vitest run tests/unit/settings.test.ts editor-host.test.ts` ほか → 49 passed。`npm run check` → 0 errors。`npm run test:obs -- --spec tests/obs-e2e/settings.e2e.ts` → 14 passing。`grep -rn dateHint src`（`editor-host.ts` の部品の既定を渡す 2 行とコメントだけ）。
- まとめ: AC1〜4 を満たす。古い保存値 `dateHintEnabled` は `mergeSettings` が知らない項目として捨て、`errors` に入らない（単体で確かめた）。`getSettings()` は部品の既定の値を渡す。`settings.e2e.ts` は、期待を弱めずに直した（行の id の一覧から `dateHintEnabled` を外して「行がない」を足し、ON／OFF の順と保存の場面は `askGoalOnStart` のスイッチで同じ検証をしている）。状態が `In Progress` のままだったので、レビュー AI が `Implemented` の扱いで確かめ、合格にして `Done` にした（記録の食い違いのみ。任意の指摘にはしない）。
