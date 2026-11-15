---
id: TASK-29
title: 4 つのビューの見出しの行で対象を切り替え、タブごとに覚える
status: To Do
assignee: []
created_date: '2026-11-13 04:46'
labels:
  - views
  - 'review:unreviewed'
milestone: m-8
dependencies:
  - TASK-28
references:
  - doc-23
  - >-
    ~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 -
    plan-002_calendar-owner-feedback.md
priority: high
ordinal: 29000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの依頼（2026-11-13。calendar-for-mywork の doc-23 の HTML 版 5 章の N1）「各機能のタブについて、対象の md ファイルを変更できるようにして。現在機能名が表示されている行に切り替える機能を配置して」と質問 A の回答（4 つ目の選択肢「全体」）。TASK-28 の `ViewScope`・`scopeIndex` を 4 つのビューに組み込み、見出しの行（機能名の行）にボタンを置き、タブごとに覚え、設定画面で場所を決められるようにする。見た目は doc-23 の HTML 版 3 章のモックのいちばん上の行（「カレンダー · 新製品.md」と、右の「対象を切り替える」ボタンとメニュー。Obsidian が描く部分なので、見た目は Obsidian のもの）。

**今の状態**:
- 4 つのビュー（`src/obsidian/views/CalendarView.ts`・`GanttView.ts`・`KanbanView.ts`・`DashboardView.ts`）は `getDisplayText()` で「カレンダー」「ガント」「かんばん」「ダッシュボード」を返す。ガントだけ `addAction('layers', 'この棚の全案件', …)` を使っている（`GanttView.ts:62-66`）。`getState`・`setState` は使っていない。
- ビューは `src/main.ts:243-250` の `openViewType()` で開く（開いていればそのタブ）。
- 最後に開いていた md とカーソルは `plugin.cursor`（`{ path, line } | null`。`src/main.ts:45, 156-176`）。変わったら `plugin.onCursor(cb)` で知らせる（`GanttView.ts` が使っている）。
- 設定は `src/settings/settings.ts`（`MyworkSettings`・`DEFAULT_SETTINGS`・検証の表 `ARRAY_ITEMS`）、画面は `src/obsidian/setting-tab.ts`（「会社の休み」は 1 行 1 日の入力欄。236〜250 行あたり）。

**変える場所**: 4 つのビュー・`src/settings/settings.ts`・`src/obsidian/setting-tab.ts`・新規 `src/obsidian/scope-menu.ts`・テスト。

**前と後**:

1. 設定: `MyworkSettings` に `viewScopes: string[]`（対象にできる場所。md かフォルダのパス）を足す。既定 `[]`。`ARRAY_ITEMS` に `viewScopes: 'string'`。設定画面に「ビューの対象にできる場所」（説明「1 行に 1 つ。md のパスかフォルダ（例 案件/）」）の複数行の入力欄（`data-testid="mw-set-viewScopes"`）。読むとき: 前後の空白を除き、空の行を捨て、同じものを 1 つにする。

2. 4 つのビューに共通で足す（`scope-menu.ts` に共通の関数を置き、各ビューから呼ぶ）:
   - `scope: ViewScope`。最初は `{ mode: 'launch', path: plugin.cursor?.path ?? null }`（開いたときの md。md を開いていなければ path が null ＝ 全体）。
   - `getState()`: `{ ...super.getState(), scope: this.scope }`。`setState(state, result)`: `state.scope` が正しい形（`mode` が 4 つのどれかで、`launch` は `path` が文字か null、`preset` は `path` が文字）なら `this.scope` にし、`await super.setState(state, result)` の後に描き直す。正しくなければ今の `scope` のまま。
   - `getDisplayText()`: `${機能名} · ${scopeShortName(this.scope, plugin.cursor?.path ?? null)}`（例「カレンダー · 新製品.md」「ガント · 全体」）。
   - `onOpen()` で `this.addAction('folder-search', '対象を切り替える', (evt) => openScopeMenu(this, evt))`。
   - 描くとき（`render()`）: 見せるものを作る関数（`toCalendarItems`・`toKanbanCards`・`toBoardVM`・`toNowVM`・`toMyViewVM`・`toWeeklyVM`・`toGanttRows`、ガントの案件を探す `index.projects()`、カレンダーの `carriedEntries()`・`pickToday()` の一覧）に、`scopeIndex(plugin.index.index, this.scope, plugin.cursor?.path ?? null)` を渡す。書き込みは今のまま `plugin.index.index`（全体）。
   - `scope.mode === 'active'` のとき: `plugin.onCursor()` でパスが変わったら描き直し、見出しを直す。

3. メニュー（`openScopeMenu(view, evt)`。Obsidian の `Menu`）。並びと文字:

```ts
const menu = new Menu()
menu.addItem((i) => i.setTitle('このタブの対象').setDisabled(true))
menu.addItem((i) => i.setTitle(`開いたときの md（${launchの名前 ?? 'なし'}）`).setChecked(mode === 'launch').onClick(() => set({ mode: 'launch', path: 今の launch の path })))
menu.addItem((i) => i.setTitle(`いま開いている md に合わせる（いま: ${activeの名前 ?? 'なし'}）`).setChecked(mode === 'active').onClick(() => set({ mode: 'active' })))
menu.addSeparator()
menu.addItem((i) => i.setTitle('設定で決めた場所').setDisabled(true))
// settings.viewScopes の 1 つずつ。0 個なら setTitle('（まだありません）').setDisabled(true) の 1 行
menu.addItem((i) => i.setTitle(p).setChecked(mode === 'preset' && path === p).onClick(() => set({ mode: 'preset', path: p })))
menu.addSeparator()
menu.addItem((i) => i.setTitle('全体').setChecked(mode === 'all').onClick(() => set({ mode: 'all' })))
menu.addSeparator()
menu.addItem((i) => i.setTitle('場所を設定する…').onClick(() => 設定画面のこのプラグインのタブを開く))
menu.showAtMouseEvent(evt)
```

   - `set(scope)`: `view.scope = scope` → 描き直す → 見出しを直す → `view.app.workspace.requestSaveLayout()`（タブごとの状態を保存する）。
   - 見出しを直す: `(view.leaf as unknown as { updateHeader?: () => void }).updateHeader?.()`。推測: Obsidian の公開の型にない関数（obsidian.d.ts に `updateHeader` はない。確かめた）。なければ、ビューの `containerEl` の `.view-header-title` の文字を `getDisplayText()` に置き換える。実機の E2E で、見出しの文字が変わることを確かめる。
   - 設定画面を開く: `(view.app as unknown as { setting: { open(): void; openTabById(id: string): void } }).setting`（推測: 公開の型にない。ほかのプラグインで広く使われている形）の `open()` と `openTabById(plugin.manifest.id)`。

**場合分け**:
- launch の path が null（開いたときに md がなかった）: 全体と同じに見せ、名前は「全体」。
- active で、まだ md を開いていない（`plugin.cursor` が null）: 全体。
- preset の場所が、設定から消された: 選ばれたまま使う（メニューには出ない）。
- 対象の中に予定が 0 件: 空のまま描く（エラーにしない）。

**守ること**: 書き込みは全体の索引のまま（対象の外の行を書き換えても、見せていないだけで正しく書ける）。ガントの「この棚の全案件」は今のまま（対象で絞った中で働く）。

**範囲の外**: Shadow DOM（TASK-32・TASK-33）。

**テストの例**（単体）: 設定の読み取り — `viewScopes: [' 案件/ ', '', '案件/', '記録/2026-11.md']` → `['案件/', '記録/2026-11.md']`。`setState` の検証 — `{ scope: { mode: 'preset', path: '案件/' } }` → 使う、`{ scope: { mode: 'x' } }` → 使わない。

**E2E の場面**（Obsidian 実機。`tests/obs-e2e/views.e2e.ts` に足す。設定の `viewScopes` を `['案件/']` にしてから）:
- カレンダーを開くと、見出しの行に「対象を切り替える」のボタン（`aria-label`）がある。
- ボタンを押して「全体」を選ぶと、見出しの文字が「カレンダー · 全体」になる。「案件/」を選ぶと「カレンダー · 案件/」になり、カレンダーの予定（`data-id` が `案件/` で始まらないもの）が 0 個になる。
- Obsidian を開き直す（ワークスペースを読み直す）と、同じ対象のまま。
- かんばん・ダッシュボード・ガントでも、ボタンがあり、「全体」を選ぶと見出しが「◯◯ · 全体」になる。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 設定の viewScopes が読めて、前後の空白・空の行・重なりを除く（単体）
- [ ] #2 カレンダーの見出しの行に「対象を切り替える」のボタンがあり、全体を選ぶと見出しが「カレンダー · 全体」になる（実機の E2E）
- [ ] #3 案件/ を選ぶと見出しが「カレンダー · 案件/」になり、案件/ の外の予定が 0 個になる（実機の E2E）
- [ ] #4 Obsidian を開き直しても、選んだ対象が残る（実機の E2E）
- [ ] #5 かんばん・ダッシュボード・ガントにもボタンがあり、全体を選ぶと見出しが「◯◯ · 全体」になる（実機の E2E）
- [ ] #6 書き込み（移動・チェック）は、対象で絞った索引ではなく全体の索引で行う（レビューでコードを確かめる）
<!-- AC:END -->
