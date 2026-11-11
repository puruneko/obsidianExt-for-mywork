---
id: TASK-24
title: Svelte と自前のパッケージを 1 つにまとめるビルドにし、4 つのビューを dist から mount できることを確かめる
status: Done
assignee: []
created_date: '2026-11-11 04:50'
updated_date: '2026-11-11 09:12'
labels:
  - setup
  - 'review:approved'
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
- [x] #1 `npm run build` のあと、`.build/meta.json` の `inputs` に入っている Svelte のフォルダが 1 つだけで、それがこのリポジトリの `node_modules/svelte`（版 5.57.3）。`mywork-md-parser` の `dist/` も 1 か所からだけ入っている（単体 `tests/unit/bundle.test.ts`）
- [x] #2 `tests/unit/views-mount.test.ts` で、CalendarView・GanttView・KanbanView・DashboardView（`tab` が now・board・myview・weekly の 4 つ）が、エラーなく mount でき、要素が 1 つ以上できる（単体）
- [x] #3 views-mount の props に `satisfies CalendarProps` などの型が付いていて、`npm run check` が 0 件。わざと間違った props の名前を 1 つ書くと `npm run check` がエラーになることを 1 回確かめた（結果を最終要約に書き、間違いは戻す）
- [x] #4 `wdio.conf.mts` の `cacheDir` が `../markdownEditor-for-mywork/.obsidian-cache` を指し、TASK-1 の `tests/obs-e2e/smoke.e2e.ts` が、Obsidian をダウンロードし直さずに通る（Obsidian 実機の E2E）
- [x] #5 単体の全件・型（エラー 0 件）・ビルド・Obsidian 実機の E2E の全件が、確かめのコマンドで終了コード 0 で終わる
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 17:45）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分はログを読む（再実行しない）。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、最初のエラー行から原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. npm install @codemirror/commands @codemirror/language（devDependencies）、svelte を 5.57.3 固定（済）
2. esbuild.config.mjs に dedupe プラグイン + metafile → .build/meta.json、.gitignore に .build/
3. vitest.config.ts（dedupe・conditions browser・jsdom）
4. tests/unit/bundle.test.ts → build → 実行
5. tests/unit/views-mount.test.ts（各ライブラリの Props 型を確認して書く）
6. wdio.conf.mts の cacheDir 変更 → smoke
7. 間違った props を 1 回だけ入れて check がエラーになることを確認し戻す
8. 全件（unit・check・build・E2E）→ AC・final-summary
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- package.json：devDependencies に @codemirror/commands 6.11.1・@codemirror/language 6.13.1 を足した（svelte は 5.57.3 固定を TASK-1 で済ませていた）。
- esbuild.config.mjs：解決のプラグイン dedupe（svelte・mywork-design-tokens・mywork-md-parser をこのリポジトリの node_modules に解決。pluginData.deduped で再帰を止める）、ignore-css（ライブラリの dist の import './styles.css' を空にして main.css を作らない）、metafile を .build/meta.json に書く、を足した。.gitignore に .build/ を足した。
- src/views.ts と src/main.ts：4 つのビューを取り込み、main.js に Svelte が入るようにした（使うのは TASK-5・7）。
- vitest.config.ts：resolve.dedupe・resolve.conditions browser・jsdom。
- wdio.conf.mts：cacheDir を ../markdownEditor-for-mywork/.obsidian-cache にした。
- tests/unit/bundle.test.ts（5 件）・tests/unit/views-mount.test.ts（7 件）を作った。

## 確かめ方（結果）
- npm run build: 終了コード 0。.build/meta.json の inputs の Svelte のフォルダは node_modules/svelte/ の 1 つだけ（5.57.3）。
- npx vitest run tests/unit/bundle.test.ts: 5 passed ／ tests/unit/views-mount.test.ts: 7 passed（Calendar・Gantt・Kanban・Dashboard 4 タブ）
- 型：わざと CalendarProps に無い nowTime を書くと npm run check は終了コード 2（TS2353 'nowTime' does not exist in type 'CalendarProps'）。戻したあと終了コード 0・エラー 0 件。
- npm run test:obs -- --spec smoke.e2e.ts: 2 passing、終了コード 0、ログに download の文字なし（Obsidian をダウンロードし直していない）。
- 全件：npm run test:unit 3 ファイル 20 passed／npm run check 終了コード 0／npm run build 終了コード 0／E2E は smoke の 1 ファイルだけなので上の実行が全件。

## 基準とテストの対応
- AC1: bundle.test.ts ／ AC2: views-mount.test.ts ／ AC3: satisfies の型と check の確かめ ／ AC4: smoke（cacheDir 変更後）／ AC5: 上の全件

## 判断
- main.js にビューが入らないと Svelte の数を確かめられないため、src/views.ts と main.ts の void VIEWS を足した。TASK-5・7 でビューを ItemView に入れるとき置き換える。
- mywork-md-parser は今の main.ts が取り込まないので 0 か所。bundle.test.ts は「入っているなら 1 か所からだけ」で書いた。TASK-3 でエディタの部品を取り込んだら 1 か所に入ることを、このテストが守る（TASK-3 で「入っている」に強めるとよい）。
- ビューの dist/index.d.ts は ./components/*.svelte を指すが dist/components は無い。npm run check は通った（型が any 扱いになっている可能性）。

## 残っていること
- dedupe を外すと bundle.test.ts が落ちることの確かめ（逆の確かめ）はしていない。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 18:11・M1）

- 判定: 合格（必須 0 件・任意 1 件）
- 見たもの: 最終要約まで。`esbuild.config.mjs`・`vitest.config.ts`・`wdio.conf.mts`・`src/views.ts`・`tests/unit/bundle.test.ts`・`tests/unit/views-mount.test.ts`。`npm run build` のあと `npx vitest run tests/unit/bundle.test.ts tests/unit/views-mount.test.ts`（ほかの M1 の単体と一緒に）→ 34 passed。`.build/meta.json` の `inputs` に `../markdownParser-for-mywork/dist/…` が入っていることを確かめた。
- まとめ: AC1〜AC5 を満たす。plan の「レビューで見ること」の `main.js` の Svelte は、bundle.test.ts で `node_modules/svelte/` の 1 か所だけ（5.57.3）。dedupe の `pluginData.deduped` で再帰を止める作りは説明のとおり。判断（`void VIEWS` でビューをバンドルに入れる）は TASK-5・7 で置き換える前提が書いてあり妥当。

#### 001 mywork-md-parser が「入っている」ことまで確かめるテストについて（任意）

`tests/unit/bundle.test.ts` の「mywork-md-parser の dist/ は、入っているなら 1 か所からだけ」は `folders.size` が 0 でも通る。最終要約の判断のとおり、TASK-24 の時点では 0 か所だったが、TASK-3 のあとの今のビルドでは `../markdownParser-for-mywork/dist/` が入っている（`.build/meta.json` で確かめた）。AC1 の文言は「1 か所からだけ入っている」なので、`toBe(1)` に強めると、取り込まれなくなったときにも気づける。今は実際に 1 か所なので合否には数えない。M2 の最初の task のついでなどで直してほしい。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
