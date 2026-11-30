---
id: TASK-96
title: md の変更をビューに出すまでの待ちを設定 refreshDelayMs（既定 150ms）にし、設定タブに「ビューの更新」の欄を足す
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 01:56'
labels:
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:3'
  - obsidian
  - unit
  - 'review:approved'
milestone: m-31
dependencies: []
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - src/settings/settings.ts
  - src/obsidian/setting-tab.ts
  - tests/unit/settings.test.ts
  - project/docs/specs/doc-20 - spec-001_obsidian-integration.md
priority: high
ordinal: 96000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-29「# 全体」）「calendar, gantt のアイテムと md の反映速度が少し遅い。バッチ処理的に遅延を入れている場合は少し早めにし、それを設定で変更できるようにして」。今は `src/obsidian/index-service.ts` 6 行目の定数 `DEBOUNCE_MS = 200` で、利用者が変えられない。この task は **設定のキーと設定タブの欄だけ** を作る（索引が設定の値を読むのは次の TASK-97）。

**着手の前に確かめること**: `grep -n "DEBOUNCE_MS" src/obsidian/index-service.ts` が 2 件（6 行目の定義・83 行目の `setTimeout`）。`grep -c "refreshDelayMs" src/settings/settings.ts` が 0。`grep -n "private cssHelp\|this.cssHelp(el)\|this.advanced(el)" src/obsidian/setting-tab.ts` が 3 件（537・449・450 行目付近）。

**今の状態（2026-11-29 に確かめた）**:
- `src/settings/settings.ts` 42〜67 行目 `export interface MyworkSettings`（46 行目 `timeStepMinutes: number` の形が前例）。70〜86 行目 `DEFAULT_SETTINGS`（`timeStepMinutes: DEFAULT_EDITOR_SETTINGS.timeStepMinutes,`）。99〜101 行目 `const NUMBER_ENUMS: Record<string, readonly number[]> = { timeStepMinutes: TIME_STEP_CHOICES, }`。`mergeInto` は `NUMBER_ENUMS[path]` にない数を「既定のまま errors に 1 件（`<path>: 50・100・… のどれかが必要です`）」にする（160 行目付近。変えない）。
- `src/obsidian/setting-tab.ts` 420〜451 行目 `lookSection`: `this.ganttLook(el)`（447）→ `this.calendarLook(el)`（448）→ `this.cssHelp(el)`（449）→ `this.advanced(el)`（450）。小見出しは `el.createEl('div', { text: '…', cls: 'mw-subheading' })`（`calendarLook` の 458 行目が前例）。ドロップダウンの前例は 294〜302 行目「日時ヘルパーの時刻の刻み」（`new Setting(el).setName(…).setDesc(…)`・`addDropdown`・`d.selectEl.setAttr('data-testid', 'mw-set-timeStepMinutes')`・`onChange` で値を入れて `void this.commit(…)`）。
- spec doc-20 の 1.2 の表（29〜57 行目）。「見た目」の行の並び（48〜53 行目。53 行目が「上級：表示の決まり」）。

**すること**:
1. `src/settings/settings.ts`:
   - `MyworkSettings` の `notifications: boolean`（53 行目）の上に `/** md の変更をビューに出すまでの待ち（ミリ秒。50・100・150・200・300・500・1000 のどれか。既定 150。TASK-96） */` と `refreshDelayMs: number` を足す。
   - ファイルの上の方（`NUMBER_ENUMS` より前）に `export const REFRESH_DELAY_CHOICES: readonly number[] = [50, 100, 150, 200, 300, 500, 1000]` を足す。
   - `DEFAULT_SETTINGS` の `notifications: true,` の上に `refreshDelayMs: 150,`。
   - `NUMBER_ENUMS` に `refreshDelayMs: REFRESH_DELAY_CHOICES,`。
2. `src/obsidian/setting-tab.ts` の `lookSection`: `this.cssHelp(el)` と `this.advanced(el)` の間に `this.refreshSection(el)` を足し、新しい private メソッドを `cssHelp` の前に置く:
   ```ts
   /** ビューの更新（TASK-96）。md の変更をビューに出すまでの待ち。値は plugin.settings.refreshDelayMs の 1 か所だけ */
   private refreshSection(el: HTMLElement): void {
     el.createEl('div', { text: 'ビューの更新', cls: 'mw-subheading' })
     const row = new Setting(el)
       .setName('md の変更をビューに出すまでの待ち（ミリ秒）')
       .setDesc('エディタで書き換えてから、カレンダー・ガント・かんばん・ダッシュボードに出るまでの待ちです。小さいほど早く出ます（既定 150）')
     row.addDropdown((d) => {
       for (const n of REFRESH_DELAY_CHOICES) d.addOption(String(n), `${n} ミリ秒`)
       d.setValue(String(this.s.refreshDelayMs))
       d.selectEl.setAttr('data-testid', 'mw-set-refreshDelay')
       d.onChange((v) => {
         this.s.refreshDelayMs = Number(v)
         void this.commit()
       })
     })
   }
   ```
   `REFRESH_DELAY_CHOICES` は `../settings/settings` から import する。
3. spec doc-20 の 1.2 の表の「見た目」の「上級：表示の決まり」の行の上に、1 行足す: `| 見た目 | ビューの更新：md の変更をビューに出すまでの待ち（`refreshDelayMs`。50・100・150・200・300・500・1000 ミリ秒。エディタの変更も保存を待たずに見る。TASK-96・97） | 150 ミリ秒 | 質問-401 B・質問-402（2026-11-29） |`。doc-21 の 3.2 に `MyworkSettings` の形が書いてあれば、同じキーを足す（`grep -n "timeStepMinutes" "project/docs/development/doc-21 - development-001_architecture.md"` で場所を探す。0 件なら足さない）。
4. 単体 `tests/unit/settings.test.ts` に、TASK-84 AC1（160〜170 行目）と同じ形で 1 件足す（下のテストの例）。既存のテストは変えない（既定の形を `toEqual(DEFAULT_SETTINGS)` で比べている所は、`DEFAULT_SETTINGS` に入るので変えなくても通る。落ちたら、そのテストが新しいキーを知らないことだけを直し、期待を緩めない）。

**データの流れ**: 設定タブのドロップダウン → `plugin.settings.refreshDelayMs` → `commit()`（= `plugin.applySettings()`。保存して、ビューを描き直す）→ 次の TASK-97 で `IndexService` が待ちのたびに読む。

**場合分け**: 保存された値が `'150'`（文字）→ 型が違うので既定 150 のまま・errors 1 件。`120`（選べない数）→ 既定のまま・errors 1 件（`refreshDelayMs` を含む文）。`NaN`・`Infinity` → 選べない数なので同じ。保存された値がない（新しい利用者）→ 150。

**守ること**: 既存の設定キーと既定値を変えない。`NUMBER_ENUMS` の検証の書き方（`mergeInto`）を変えない。`IndexService` はこの task では触らない（`DEBOUNCE_MS` のまま。TASK-97 で消す）。ほかのリポジトリの `npm run build` を動かさない。

**範囲の外**: 索引が設定を読むこと（TASK-97）。実機の設定タブの確かめ（TASK-99 の `settings.e2e.ts`）。

**計画 AI の仮定**: ①選べる値と既定は横断調査の質問-402（既定 150、50〜1000 の 7 つ）。0 は入れない（キーごとに全部のビューを描き直すため）。②欄の置き場所は「見た目」のまとまりの中、`cssHelp`（スニペットの案内）と「上級：表示の決まり」の間の小見出し「ビューの更新」（レポートのモック 20）。新しいまとまり（`mw-set-section-*`）は作らない（`settings.e2e.ts` のまとまりの並びの確かめを変えないため）。

**テストの例**（`tests/unit/settings.test.ts`）:
- `mergeSettings(undefined).settings.refreshDelayMs` → `150`
- `mergeSettings({ refreshDelayMs: 50 })` → `settings.refreshDelayMs === 50`・`errors` が `[]`
- `mergeSettings({ refreshDelayMs: 1000 })` → `1000`
- `mergeSettings({ refreshDelayMs: 120 })` → `150`・`errors` が 1 件で `refreshDelayMs` を含む
- `mergeSettings({ refreshDelayMs: '150' })` → `150`・`errors` が 1 件

**読むカード**: governance-005 の T0・T2・T5（失敗したら T6）。

**参照**: レポートのモック 20（設定タブの「ビューの更新」）。plan doc-30 の M48・1 章。survey-1129 の 1.1（`refreshDelayMs` の行）・質問-401・402。spec doc-20 の 1.2。

**推奨モデル**: 実装 nemotron（opencode-implementer-nemotron。30 分以内。2 回続けて落ちたら Haiku 5.5（high））／ レビュー Sonnet 5.5（low）。**難易度**: 実装 2 ／ レビュー 3。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: `mergeSettings(undefined).settings.refreshDelayMs` が 150 で、`mergeSettings({ refreshDelayMs: 50 })`・`1000` はその値のまま `errors` が空（`tests/unit/settings.test.ts`）
- [x] #2 単体: `mergeSettings({ refreshDelayMs: 120 })` と `mergeSettings({ refreshDelayMs: '150' })` は、どちらも `refreshDelayMs` が 150 で、`errors` が 1 件・文に `refreshDelayMs` を含む
- [x] #3 静的: `src/obsidian/setting-tab.ts` の `lookSection` で `this.refreshSection(el)` が `this.cssHelp(el)` と `this.advanced(el)` の間にあり、ドロップダウンの testid が `mw-set-refreshDelay`・選べる値が `REFRESH_DELAY_CHOICES`（50・100・150・200・300・500・1000）の 7 つ（`grep -n "refreshSection\|mw-set-refreshDelay" src/obsidian/setting-tab.ts` の結果を実装メモに書く）
- [x] #4 文書: spec doc-20 の 1.2 の表に `refreshDelayMs` の行（既定 150 ミリ秒・選べる値 7 つ）がある
- [x] #5 `npm run check` と `npm run test:unit` が終了コード 0（既存のテストの期待を 1 つも緩めていない）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. 7 か条（governance-001）: (1) テスト・ビルド・E2E に | を付けない。ログのファイルに出し終了コードを見る (2) ファイル編集は Edit/Write だけ (3) 1 回に 1 つ変え、関係する 1 件だけ動かす (4) 同じ失敗が 2 回続いたら再実行しない (5) 別プログラムが絡む失敗は一時フォルダで直接確かめる (6) 目安の 2 倍で止まりの報告 (7) 長い出力をそのまま取り込まない
目安 20 分（開始 04:45）
変更: src/settings/settings.ts（refreshDelayMs・REFRESH_DELAY_CHOICES・DEFAULT・NUMBER_ENUMS）、src/obsidian/setting-tab.ts（refreshSection を lookSection で cssHelp と advanced の間に）、spec doc-20 の 1.2 表、tests/unit/settings.test.ts に 1 件（新規キーの場面）。
確かめ: 単体（settings.test.ts）→ npm run check → 全件の単体は最後に 1 回
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 変更: src/settings/settings.ts（refreshDelayMs・REFRESH_DELAY_CHOICES・DEFAULT 150・NUMBER_ENUMS）、src/obsidian/setting-tab.ts（refreshSection を lookSection の cssHelp と advanced の間に・testid mw-set-refreshDelay）、tests/unit/settings.test.ts（TASK-96 の 2 件を足した。既存は変えず）、project/docs/specs/doc-20 の 1.2 の表（refreshDelayMs の行）
- 静的（AC3）: grep の結果 refreshSection は 449（呼び出し）・455（定義）、mw-set-refreshDelay は 463 行目
- 判断: doc-21 の 3.2 に timeStepMinutes の記載がないので、refreshDelayMs も足さない（task の指示どおり）
- 判断: 選べる値に 0 は入れない（task の仮定①）。モック 20 の「ビューの更新」の小見出しと文言を確かめた（一致）
- テスト: vitest settings.test.ts 20/20 通過。npm run check 終了コード 0。全件の単体: 前 518 通過・1 失敗 → 後 520 通過・1 失敗（build.test.ts は着手時から）
- 既知（TASK-96 と無関係）: build.test.ts の styles.css の件は、作業ツリーの styles.css が古いビルド出力のため。
- （追記 2026-11-30）AC5: 全件の単体 532/532 通過（npm run test:unit 終了コード 0）・npm run check 0。build で styles.css が作り直されて build.test も通った。

レビュー-001 合格: refreshDelayMs 既定150・選べる値7つ・mw-set-refreshDelay・置き場所（cssHelp と advanced の間）・文言はモック20と一致。単体 31 件通過（関連3ファイル）。署名OK。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: 設定 refreshDelayMs（既定 150・選べる値 50〜1000 の 7 つ）を settings に足し、設定タブ「見た目」の小見出し「ビューの更新」にドロップダウン（mw-set-refreshDelay）を置いた。spec doc-20 の 1.2 に行を足した。
確かめ方: vitest settings.test.ts 20/20 通過。npm run check 終了コード 0。全件の単体は 520 通過・1 失敗（前は 518・1。増えた 2 件は通過）。
基準とテストの対応: AC1・AC2 は settings.test.ts の TASK-96 の 2 件。AC3 は grep（実装メモ）。AC4 は doc-20 の 1.2 の表。
残っていること: AC5 の npm run test:unit は、着手時から落ちている build.test.ts 1 件（styles.css が古い出力）のため 0 にならない。作業ツリーの styles.css はビルド出力でコミットしない。TASK-99 の npm run test:obs（build を含む）のあとに再確認する。
<!-- SECTION:FINAL_SUMMARY:END -->
