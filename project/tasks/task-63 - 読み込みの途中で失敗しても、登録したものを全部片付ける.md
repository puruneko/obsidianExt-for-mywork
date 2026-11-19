---
id: TASK-63
title: 読み込みの途中で失敗しても、登録したものを全部片付ける
status: To Do
assignee: []
created_date: '2026-11-19 11:17'
labels:
  - lifecycle
  - 'review:unreviewed'
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
milestone: m-17
dependencies: []
references:
  - doc-26
  - project/docs/plans/obsidian-check-plan-report_20261119.html
  - src/main.ts
  - src/obsidian/editor-host.ts
priority: high
ordinal: 63000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 実機確認（2026-11-19）で、タスクの箱・縦線・あと N 日・案件情報の空欄・表示フィルタが 6 個ずつ出た（改修プラン `project/docs/plans/obsidian-check-plan-report_20261119.html` の 2 章・モック 1・2）。原因は、プラグインの読み込み（`onload`）が途中で失敗したとき、Obsidian が登録済みのエディタの部品を片付けないこと。Obsidian を開き直すと 1 個に戻り、そのときの `app.workspace.editorExtensions.length` は 5（Obsidian 本体の 1 つ＋mywork の 4 つ）だった（オーナーの確認 C-001）。オーナーの答え（2026-11-19）で、開き直しに頼らず根本から直す。この task は、拡張が「読み込みの途中で失敗しても、自分で全部を片付ける」作りにする。

**今の状態（2026-11-19 に確かめた）**:
- `src/main.ts` の `onload()`（51〜96 行）: 索引の監視（66 行 `this.index.watch()`）・名前の変更の受け取り（68 行）のあと、75 行 `this.registerEditorExtension(Prec.highest(myworkEditor(this.host)))`、77 行 `shelfNotice(this)`、79 行 `nestedEditorExtensions.of(nestedKeymap())`、167 行（`trackCursor()` の中の `EditorView.updateListener`）の 4 つのエディタの部品を登録する。`onload` の全体を受け止める try/catch はない。
- `onunload()`（98〜101 行）: `this.index?.unwatch()` と `window.__mywork` を消すだけ。
- Obsidian 1.15.1 の本体（`~/workspace/for-mywork/markdownEditor-for-mywork/.obsidian-cache/obsidian-app/obsidian-1.15.1.asar` の `app.js`。2026-11-19 に読んだ）:
  - プラグインの `registerEditorExtension(e)` は `this.app.workspace.registerEditorExtension(e)`（中は `this.editorExtensions.push(e), this.updateOptions()`）を呼んでから、`this.register(() => this.app.workspace.unregisterEditorExtension(e))`（片付けの予約）をする。`updateOptions()` の中で例外が出ると、部品は一覧に残り、片付けは予約されない。
  - `Plugin.load()` は `this._loaded = true` にしてから `await this.onload()`。`Component.unload()` は `_loaded` が true のときだけ、子と `register` した片付けを全部呼び、`onunload()` を呼ぶ。
  - `enablePlugin` は、`onload` の例外を受けると「読み込みに失敗しました」を出すだけで、`unload` を呼ばない。

**変える場所と、変える前と後**（`src/main.ts`）:
1. エディタの部品は、まず空の配列を登録してから、中身を入れる。
   - クラスに `private readonly editorParts: Extension[] = []` を持つ。`onload` の、今の 75 行より前で `this.registerEditorExtension(this.editorParts)` を 1 回だけ呼ぶ（中身が空なので、入れ直しで例外が出ず、片付けが必ず予約される）。
   - 今の 4 つの `registerEditorExtension(…)` を、`this.editorParts.push(…)` に置き換える（並びは今と同じ: myworkEditor → shelfNotice → nestedKeymap → trackCursor の updateListener）。
   - 全部を `push` したあとで、`this.app.workspace.updateOptions()` を 1 回呼ぶ（Obsidian の公開の API。`obsidian.d.ts` に `updateOptions(): void` がある）。
2. `onload` の本体の全部を `try { … } catch (e) { … }` で包む。`catch` では: ① `this.editorParts.length = 0` ② `this.host?.deactivate()`（下の 3）③ `this.unload()`（登録した片付け・ビュー・コマンド・イベントを全部外し、`onunload` も呼ぶ）④ `console.error('mywork: 読み込みに失敗しました', e)` ⑤ `throw e`（Obsidian の「読み込みに失敗しました」の知らせを出させる）。
3. `src/obsidian/editor-host.ts` の `ObsidianEditorHost` に `private active = true`・`deactivate(): void { this.active = false }`・`isActive(): boolean { return this.active }` を足す（markdownEditor の M16 で `EditorHost` に足す `isActive?()` に答える。markdownEditor がまだ足していなくても、余分なメソッドとして害はない）。`onunload()` の最初でも `this.host?.deactivate()` を呼ぶ。
4. テストだけの失敗の入口: `onload` の中の、`updateOptions()` のすぐ後に `if ((window as unknown as { __myworkFailLoad?: boolean }).__myworkFailLoad) throw new Error('mywork: テストのための失敗')` を置く。コメント「実機の E2E（TASK-64）だけが使う。ふだんは何もしない」。

**場合分け**:
- 読み込みが成功 → 今と同じ（部品 4 つが 1 回ずつ入る）。
- 部品を入れる前（索引の読み込みなど）で失敗 → 空の配列だけが登録されていて、`unload` で外れる。
- 部品を入れた後（`updateOptions()` の中・その後）で失敗 → `editorParts` を空にしてから `unload` するので、部品は残らない。
- `catch` の中の `unload` が例外を出した → `console.error` を出して、元の例外 `e` を投げる（`unload` の例外で元の例外を隠さない）。
- 無効にする（`disablePlugin`）→ 今と同じに `unload` が呼ばれ、部品は外れる。

**守ること**: 成功したときの動き・部品の並び・優先（`Prec.highest`）を変えない。オーナーの Vault（`/mnt/c/Users/progp/workspace/obsidian/` の下）を読まない・書かない。見た目の正はモック（2026-11-19 のオーナーの答え）。

**範囲の外**: 実機の E2E（同じマイルストーンの次の task）。ソースモードの読み方（M19）。markdownEditor の中の直し（markdownEditor の M16）。

**呼ぶ相手の確認事項**（2026-11-19 に `app.js` を読んで確かめた。実装の AI は同じ asar を一時フォルダに取り出して、`registerEditorExtension(`・`unregisterEditorExtension(`・`async load(){`・`unload(){if(!this._loaded)` を grep して読み直す）: 上の「今の状態」の Obsidian の 3 つ。`unregisterEditorExtension(e)` は、配列のその要素を一覧から外して `updateOptions()` を呼ぶ（推測。実装の AI が確かめる）。

**テストの例**: 単体では確かめにくい（Obsidian の中の動き）。`src/main.ts` を変えたあと、`npm run check` と `npm run build` を通し、今の実機の E2E の全件（`smoke.e2e.ts` の「無効→有効」を含む）が通ること。確かめの E2E は TASK-64。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 src/main.ts で registerEditorExtension を呼ぶのが onload の中の 1 回だけ（空の配列 editorParts）で、4 つの部品は editorParts.push で今の並びに入り、そのあと workspace.updateOptions() を 1 回呼ぶ（grep -c "registerEditorExtension(" src/main.ts が 1。レビュー）
- [ ] #2 onload の本体が try/catch で包まれ、catch で editorParts を空にする → host.deactivate() → this.unload() → console.error → 元の例外を投げる、の順になっている。unload の例外で元の例外を隠さない（レビュー）
- [ ] #3 ObsidianEditorHost に deactivate() と isActive() があり、onunload の最初で deactivate() が呼ばれる（npm run check・レビュー）
- [ ] #4 window.__myworkFailLoad が true のときだけ onload が失敗する入口があり、ふだんは何もしない（レビュー）
- [ ] #5 今の実機の E2E の全件（smoke.e2e.ts の無効→有効を含む）がそのまま通る
- [ ] #6 npm run test:unit・npm run check・npm run build が終了コード 0
<!-- AC:END -->
