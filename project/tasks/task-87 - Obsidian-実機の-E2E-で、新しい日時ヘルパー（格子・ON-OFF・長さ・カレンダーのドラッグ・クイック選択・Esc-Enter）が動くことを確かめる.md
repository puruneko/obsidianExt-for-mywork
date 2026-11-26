---
id: TASK-87
title: >-
  Obsidian 実機の E2E
  で、新しい日時ヘルパー（格子・ON/OFF・長さ・カレンダーのドラッグ・クイック選択・Esc/Enter）が動くことを確かめる
status: To Do
assignee: []
created_date: '2026-11-26 15:32'
labels:
  - ui
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
milestone: m-26
dependencies:
  - TASK-86
references:
  - doc-28
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 -
    plan-004_all-request-20261126.md
  - project/docs/plans/request-plan-report_20261126.html
  - tests/obs-e2e/escape.e2e.ts
  - tests/obs-e2e/keys-space.e2e.ts
  - tests/obs-e2e/helpers/shadow-query.ts
  - src/obsidian/escape.ts
  - src/obsidian/setting-tab.ts
priority: high
ordinal: 87000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-26）の日時ヘルパーの新しい画面（markdownEditor の M29・M30。モック 1〜3）は、Obsidian の shadow root の中に出て、Esc を Obsidian の Scope で受け（`src/obsidian/escape.ts`。前回 2026-11-25 の M23 の仕組み）、ドラッグは shadow の中のセルを `composedPath` で探す。実機でしか分からないので、E2E で固定する。見た目の正は、レポートのモック 1〜3（`project/docs/plans/request-plan-report_20261126.html`）。

**着手の前に確かめること**: TASK-86 が Done。markdownEditor-for-mywork の M30（TASK-65〜68）が Done で、`dist/` が TASK-68 のあとのビルド（`ls -l ~/workspace/for-mywork/markdownEditor-for-mywork/dist/index.d.ts` が TASK-68 の完了のあと）。`tests/obs-e2e/escape.e2e.ts`（Esc の場面。日時ヘルパーを開いて Esc を送る書き方）と、`helpers/shadow-query.ts` の `mwq`・`mwqa`（shadow の中を探す）を読む。E2E は **1 ファイルずつ**。

**すること（新しいファイル `tests/obs-e2e/date-helper.e2e.ts`）**: 試験用の md は `writeVaultFile` で書く。固定の日付だけを使う（今日に依存する値を期待にしない）。`- [ ] 試験\n  - @実施日時: 2099-12-31T13:00/2100-01-01T15:00` の値の中にカーソルを置いて Ctrl+Shift+Space で開く。場面:
1. 画面の形: 格子（`mw-picker-grid`）の開始の日付が `2099-12-31(木)`・時刻 `13:00`、終了が `2100-01-01(金)`・`15:00`、長さの欄が `1日, 2時間`、1 行目 `mw-picker-md` が `2099-12-31T13:00/2100-01-01T15:00`（実際の `formatTime` の文字）、2 行目 `mw-picker-display` が `13時～` と `15時 (1日2時間)` と `(木)`・`(金)` を含む（開始が今年でないので日付に年が付く。実際の `displayText` の出力の全体は、先に単体で確かめて期待にする。Obsidian の実際の今日は変わるので、年の付き方に頼らない）。ダイアログの幅 360px。
2. スイッチ: 時刻スイッチを OFF → 時刻の欄が `disabled`・空・md が日付だけの範囲。終了スイッチを OFF → 終了の行が `disabled`。ON に戻すと値が戻る。
3. 長さ: 長さの欄に `3時間` → 終了が 16:00・md が `2099-12-31T13:00/16:00`。設定 `timeStepMinutes` を 30（`plugin.settings` を書き換え、エディタに反映）にして、長さの欄で ArrowUp → 30 分増える。
4. カレンダー: 開始のセルを別の日へドラッグ（`browser.action('pointer')` で `pointerDown`・`move`・`up`）→ 開始だけ動く。フォーカスのある欄（終了の日付）にして別のセルをクリック → 終了だけ動く。開始と終了が同じ日になった状態のセルをドラッグ → 両方動く。
5. クイック選択: ボタンが設定 `quickDays` の数だけ（既定 4 つ）。押すと、フォーカスのある欄の側の日付が入る。設定 `quickDays` を 2 つにすると 2 つ（今の設定がヘルパーに効く）。
6. Esc で取り消せる（日付の欄・時刻の欄・カレンダーのセル・クイック選択・決定のボタンのどこにフォーカスがあっても。文書が変わらない）。Enter で決定し、`@実施日時` の値が書き換わる。誤り（終了を開始より前）のとき Enter を押しても決定されない。
7. 差し込みの中のエディタ（TASK-82 の試験用の md）で開いても、場面 1・6 が動く。

**見つけたとき**: 落ちる場面があれば、原因を調べる。原因が obsidianExt 側（`escape.ts`・`styles.css`・shadow root への CSS の渡し方）なら直す。markdownEditor 側なら、直さず `## コミュニケーション` に `お知らせ` で書いて止める（TASK-82 と同じ）。

**範囲の外**: 確認手順（M34）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 場面 1（画面の形。値と幅）が通る（Obsidian 実機の E2E）
- [ ] #2 場面 2（時刻・終了のスイッチのグレーアウトと復元）が通る（Obsidian 実機の E2E）
- [ ] #3 場面 3（長さの入力と、刻みの設定 30）が通る（Obsidian 実機の E2E）
- [ ] #4 場面 4（カレンダーのドラッグ・フォーカス側のクリック・同じ日は両方）が通る（Obsidian 実機の E2E）
- [ ] #5 場面 5（クイック選択の数と、設定が効くこと）が通る（Obsidian 実機の E2E）
- [ ] #6 場面 6（どこにフォーカスでも Esc で取消・Enter で決定・誤りは決定されない）と場面 7（差し込みの中）が通る（Obsidian 実機の E2E）
- [ ] #7 `tests/obs-e2e/escape.e2e.ts`・`keys-space.e2e.ts` が通る（今の件数を減らさない。1 ファイルずつ）。全件の `npm run test:obs` を M33 の完了の前に 1 回（前から落ちるものが単独で通るなら、既知の制限）
<!-- AC:END -->
