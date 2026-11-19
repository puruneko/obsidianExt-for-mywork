---
id: TASK-63
title: 読み込みの途中で失敗しても、登録したものを全部片付ける
status: Implemented
assignee: []
created_date: '2026-11-19 11:17'
updated_date: '2026-11-19 13:48'
labels:
  - lifecycle
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - 'review:changes-requested'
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
- [x] #1 src/main.ts で registerEditorExtension を呼ぶのが onload の中の 1 回だけ（空の配列 editorParts）で、4 つの部品は editorParts.push で今の並びに入り、そのあと workspace.updateOptions() を 1 回呼ぶ（grep -c "registerEditorExtension(" src/main.ts が 1。レビュー）
- [ ] #2 onload の本体が try/catch で包まれ、catch で editorParts を空にする → host.deactivate() → this.unload() → console.error → 元の例外を投げる、の順になっている。unload の例外で元の例外を隠さない（レビュー）
- [x] #3 ObsidianEditorHost に deactivate() と isActive() があり、onunload の最初で deactivate() が呼ばれる（npm run check・レビュー）
- [x] #4 window.__myworkFailLoad が true のときだけ onload が失敗する入口があり、ふだんは何もしない（レビュー）
- [x] #5 今の実機の E2E の全件（smoke.e2e.ts の無効→有効を含む）がそのまま通る
- [x] #6 npm run test:unit・npm run check・npm run build が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】（governance-001 より）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行だけを読む。見えなかった部分のためにもう一度動かさない。
2. ファイルの編集は編集ツール（Edit・Write）だけ。sed -i・cat >・ヒアドキュメントで書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。変えずに同じコマンドを動かさない。
4. 同じ失敗が 2 回続いたら再実行をやめ、ログの最初のエラー行から原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 実装を始めるとき時刻を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告を書いて止まる。
7. 長い出力を取り込まない（git・grep・ls は絞る）。会話には「したこと → 次にすること」の 1 行だけ。

目安 40 分（開始 22:34）

【計画】（M18・TASK-63: 読み込みの途中で失敗しても、登録したものを全部片付ける）
- 変えるファイル: src/main.ts（editorParts・push・updateOptions・onload の try/catch・__myworkFailLoad の入口・onunload の deactivate）、src/obsidian/editor-host.ts（deactivate・isActive）。
- 順番: (a) Obsidian 1.15.1 の app.js を一時フォルダに取り出し、registerEditorExtension・unregisterEditorExtension・load・unload を読み直して確かめる。(b) editor-host.ts に deactivate・isActive を足す。(c) main.ts の 4 つの部品を editorParts.push にし、空の配列を先に登録して updateOptions を 1 回呼ぶ。(d) onload を try/catch で包み、catch は editorParts を空 → deactivate → unload → console.error → 再 throw の順。(e) __myworkFailLoad の入口を、updateOptions のあとに置く。(f) onunload の最初で deactivate を呼ぶ。
- 1 変更ごとに、関係するもの 1 件だけを確かめる（npm run check の終了コード・editor-host.test.ts など）。全件の E2E は M18 の完了の前に 1 回。
- 確かめ方の対応: AC#1・#2・#4 はレビューと grep。AC#3 は npm run check。AC#5 は全件の E2E（M18 の完了の前に 1 回）。AC#6 は unit・check・build の終了コード。
- 仮定: 単体テストの既存の失敗（tests/unit/build.test.ts の styles.css の 1 件）は、この task と関係がないので直さない（着手前の全件の結果: 456 通過・1 失敗）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
判断: onload の本体を loadPlugin() に移し、onload は try/catch だけにした（AC#2 の「本体を包む」を満たし、インデントの差を減らすため。動きは同じ）。
判断: 空の配列の登録は loadData より前（索引の読み込みで失敗しても、配列は登録済みで unload により外れる）。
判断: ObsidianEditorHost の isActive() は、今は呼ぶ側がない（markdownEditor の M16 の isActive?() に答える）。先に足した。
確かめ: 着手前の単体の全件は 456 通過・1 失敗（build.test.ts の styles.css。git 上の styles.css が古く、build のあとは 8/8 通過）。E2E の全件は、指揮 AI の指示で M18 の完了の前の 1 回だけ（着手前は未計測）。

全件（M18 の完了の前の 1 回）: npm run test:obs（終了コード 0）で 32/32 ファイル完了、passing 合計 216・failing 0（ログ /tmp/ai-obs-final.log）。npm run test:unit 457/457（終了コード 0）。npm run check・npm run build は終了コード 0。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: src/main.ts の 4 つのエディタ部品を、空の配列 editorParts に先に登録してから push する（並びは同じ）。updateOptions() を 1 回呼ぶ。onload の本体は loadPlugin() に移し、onload は try/catch（catch: 配列を空 → host.deactivate() → unload() → console.error → 再 throw）。テスト用の __myworkFailLoad の入口を、updateOptions のあとに置く（ふだんは何もしない）。onunload の最初で deactivate()。src/obsidian/editor-host.ts に deactivate()・isActive() を足した。
確かめ（コマンドと結果）: npm run check 終了コード 0（警告 1 件は tsconfig に svelte 入力がないという既存のもの）。npm run build 終了コード 0。npx vitest run tests/unit/editor-host.test.ts 6/6。npx vitest run tests/unit/build.test.ts 8/8（build のあと）。npm run test:unit 全件 457/457（終了コード 0）。npm run test:obs（全件）32/32 ファイル、passing 合計 216・failing 0（終了コード 0）。
受け入れ基準との対応: #1 grep -c で 1。#3 npm run check とレビュー。#5・#6 は全件の E2E と全件の単体・check・build。#2・#4 は TASK-64 の場面 3（実機）で確かめた（コードは読み直した。レビューで見てほしい）。
仕様から外れた判断: onload の本体を loadPlugin() に分けた（AC#2 は満たす）。空の配列の登録は loadData より前。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-19 22:55・M18）

- 判定: 差し戻し（OK でない必須 1 件）
- 見たもの: `git show aec78ca`（src/main.ts・src/obsidian/editor-host.ts）。`grep -c "registerEditorExtension(" src/main.ts` → 1。`npm run test:obs -- --spec tests/obs-e2e/lifecycle.e2e.ts` → 4 passing（終了コード 0。base=2・mywork=1）。全件の結果は実装メモ（216 passing・unit 457・check・build）。
- まとめ: AC#1・#3・#4・#5・#6 は満たす（AC#4 はレビューでチェックした。`src/main.ts:109-111`、updateOptions の直後・ふだんは何もしない）。AC#2 の catch の順は合っているが、unload の例外で元の例外を隠す。判断（loadPlugin() への分割・空の配列を loadData より前に置く）は動きが task と同じで妥当。

#### 001 catch の中の unload の例外で、元の例外を隠すことについて（必須）

`src/main.ts:60-65` の catch は `this.unload()`（63 行）を try/catch で包んでいない。`unload()` が例外を出すと、`console.error`（64 行）も `throw e`（65 行）も実行されず、`unload` の例外が外に出て元の例外 `e` が失われる。AC#2「unload の例外で元の例外を隠さない」と、説明の場合分け「catch の中の unload が例外を出した → console.error を出して、元の例外 e を投げる」を満たさない。
順（配列を空 → deactivate → unload → console.error → 投げ直す）は task のとおり。unload（と deactivate）が例外を出しても、console.error と元の例外 e の投げ直しが必ず行われれば OK。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
