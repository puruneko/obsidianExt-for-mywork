---
id: TASK-24
title: Svelte と自前のパッケージを 1 つにまとめるビルドにし、4 つのビューを dist から mount できることを確かめる
status: To Do
assignee: []
created_date: '2026-11-11 04:50'
updated_date: '2026-11-11 04:50'
labels:
  - setup
  - 'review:unreviewed'
milestone: m-0
dependencies:
  - TASK-1
references:
  - doc-20
  - doc-21
  - doc-22
priority: high
type: task
ordinal: 24000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 5 つのライブラリ（markdownEditor・calendar・ganttchart・kanban・dashboard）の `dist/` は、コンパイル済みの Svelte のコードで、`svelte/internal/client` を直接呼ぶ。doc-21 の 2 章の esbuild の設定のままだと、`file:` の依存の先（各リポジトリの `node_modules/svelte`）から Svelte を読むので、**Svelte が 5 つ入り、4 つのビューがどれも mount できない**（2026-11-11 の品質レポートの致命-1。jsdom で確かめた）。Svelte と自前のパッケージ（`mywork-design-tokens`・`mywork-md-parser`）を、このリポジトリの `node_modules` の 1 つに解決させ、それを自動で確かめるテストを置く。TASK-3（エディタの部品。パネルとピッカーは Svelte）より前に要る。

**今の状態**: TASK-1 で `package.json`・`esbuild.config.mjs`・`vitest.config.ts`・`wdio.conf.mts` ができている。5 つのライブラリは、それぞれの「統合の下準備」のマイルストーンで Svelte を 5.57.3 に固定し、`dist/` を作り直している（前提）。

**変える場所**:
- `package.json`：`dependencies` の `svelte` を `"5.57.3"`（`^` を付けない。5 つのライブラリと同じ版）。`devDependencies` に `@codemirror/commands`・`@codemirror/language`（markdownEditor の peerDependencies。Obsidian が持っているので external のまま。型と単体テストのため）を足す。版は markdownEditor の `node_modules` に入っているものと同じ。`npm install` はこの 3 つだけ。
- `esbuild.config.mjs`：解決のプラグイン `dedupe` を足す。`build.onResolve({ filter: /^(svelte|mywork-design-tokens|mywork-md-parser)(\/|$)/ }, …)` で、`args.pluginData?.deduped` がなければ `build.resolve(args.path, { kind: args.kind, resolveDir: <このリポジトリの直下>, pluginData: { deduped: true } })` を返す（`pluginData` がないと同じプラグインが自分を呼び続けて止まらない）。あわせて `metafile: true` にし、production のビルドのときは `metafile` を `.build/meta.json` に書く（`.gitignore` に `.build/` を足す）。
- `vitest.config.ts`：`resolve.dedupe: ['svelte', 'mywork-design-tokens', 'mywork-md-parser']` と `resolve.conditions: ['browser']`（Svelte をブラウザの形で読む）。`environment: 'jsdom'`。
- `wdio.conf.mts`：`cacheDir` を `path.resolve(__dirname, '../markdownEditor-for-mywork/.obsidian-cache')` にする（Obsidian の本体はもうそこにある。ダウンロードし直さない）。
- `tests/unit/bundle.test.ts`（新規）：`.build/meta.json` を読み、`inputs` のパスのうち `node_modules/svelte/` を含むものの Svelte のフォルダが 1 つだけで、それがこのリポジトリの `node_modules/svelte` であること。`mywork-md-parser` の `dist/` が 1 つの場所からだけ入っていること。
- `tests/unit/views-mount.test.ts`（新規）：`svelte` の `mount`・`flushSync`・`unmount` で、CalendarView・GanttView・KanbanView・DashboardView（`tab` は `now`・`board`・`myview`・`weekly` の 4 つ）を jsdom の `div` に mount し、エラーが出ず、要素が 1 つ以上できること。props は `satisfies CalendarProps` のように、各ライブラリが公開している `CalendarProps`・`GanttProps`・`KanbanProps`・`DashboardProps` で型を付ける（ビューの部品そのものには props の型がつかないため。品質レポートの中-1）。データは空でよい（KanbanView だけはカードを 1 枚渡す）。DashboardView の空の VM は、dashboard の `dist/types.d.ts` の型と `demo/data.ts` の `emptyNow` などの形を見て、このテストの中に書く（dashboard の demo を import しない）。jsdom にない `ResizeObserver`・`matchMedia` は、テストの中で何もしない形を置く。

**範囲の外**: ビューを ItemView に入れること（TASK-5・7）。エディタの部品（TASK-3）。ライブラリの Svelte の版（各リポジトリの task）。

---

**参照の写し**（この task だけで作れるように写した。写しと元の doc が食い違ったら元の doc が正しい）

**写し：doc-21 の 2 章から**

- `esbuild.config.mjs`：入口 `src/main.ts`・出口 `main.js`・`format: 'cjs'`・`external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtinModules]`・`plugins: [esbuildSvelte({ compilerOptions: { css: 'injected' } })]`。
- 1 章：Obsidian の中の CodeMirror 6 を使う：esbuild で `@codemirror/*`・`@lezer/*`・`obsidian`・`electron` を external にする。`svelte` はバンドルに入れる（1 つだけ）。

**写し：2026-11-11 の品質レポートの 5 章 致命-1（試したこと）**

① doc-21 のとおりにまとめると、metafile に Svelte が 5 つ入り、jsdom で mount すると 4 つのビュー・4 つのタブがすべて失敗（`effect_orphan`・`Cannot read properties of undefined (reading 'call')`）。② 古い 5.54.1 に 1 つにまとめると `only_child` がないという警告。③ 5.57.3 に 1 つにまとめると、警告 0 件で、全部が mount できた。

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 24 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `npm run build` のあと、`.build/meta.json` の `inputs` に入っている Svelte のフォルダが 1 つだけで、それがこのリポジトリの `node_modules/svelte`（版 5.57.3）。`mywork-md-parser` の `dist/` も 1 か所からだけ入っている（単体 `tests/unit/bundle.test.ts`）
- [ ] #2 `tests/unit/views-mount.test.ts` で、CalendarView・GanttView・KanbanView・DashboardView（`tab` が now・board・myview・weekly の 4 つ）が、エラーなく mount でき、要素が 1 つ以上できる（単体）
- [ ] #3 views-mount の props に `satisfies CalendarProps` などの型が付いていて、`npm run check` が 0 件。わざと間違った props の名前を 1 つ書くと `npm run check` がエラーになることを 1 回確かめた（結果を最終要約に書き、間違いは戻す）
- [ ] #4 `wdio.conf.mts` の `cacheDir` が `../markdownEditor-for-mywork/.obsidian-cache` を指し、TASK-1 の `tests/obs-e2e/smoke.e2e.ts` が、Obsidian をダウンロードし直さずに通る（Obsidian 実機の E2E）
- [ ] #5 単体の全件・型（エラー 0 件）・ビルド・Obsidian 実機の E2E の全件が、確かめのコマンドで終了コード 0 で終わる
<!-- AC:END -->
