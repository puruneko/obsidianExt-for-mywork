---
id: TASK-1
title: Obsidian のプラグインの土台と、Obsidian 実機の E2E とテスト用の Vault を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - setup
milestone: m-0
dependencies: []
references:
  - doc-21
  - doc-22
  - ~/workspace/for-mywork/markdownEditor-for-mywork/legacy/wdio.conf.mts
  - ~/workspace/for-mywork/markdownEditor-for-mywork/legacy/esbuild.config.mjs
priority: high
type: task
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 2026-11-09 のオーナーの指示で、Obsidian 拡張を新しいリポジトリ obsidianExt に作り直す（元の spec の 9 章・版 5）。エディタの部品・ビュー・パーサーをつなぐ入口になる。

**今の状態**: リポジトリには `AGENTS.md`・`CLAUDE.md`・`README.md`・`.gitignore`・`backlog.config.yml`・`project/` だけがある。markdownEditor の M1 で、今の拡張の設定が `~/workspace/for-mywork/markdownEditor-for-mywork/legacy/` に移っている（`wdio.conf.mts`・`esbuild.config.mjs`・`package.json.old`・`tests/obs-e2e/helpers/`）。

**変える場所**:
- `package.json`・`esbuild.config.mjs`・`scripts/build-styles.mjs`・`tsconfig.json`・`vitest.config.ts`・`wdio.conf.mts`・`manifest.json`：doc-21 の 2 章。
- `npm install`（この task で入れるもの。オーナーの 11/09 の指示で許可済み）：doc-21 の 2 章の `dependencies`（`file:` の 6 つと `svelte`）と `devDependencies`。版は `legacy/package.json.old` と同じ。使う側のリポジトリの `dist/` がなければ、`## コミュニケーション` に書いて、そのリポジトリの `npm install` だけ先に進める（ビルドが失敗したら止まりの報告）。
- `src/main.ts`：`export default class MyworkPlugin extends Plugin { async onload() { console.log('mywork: loaded') } }`。
- `tests/obs-e2e/vault/`：markdownParser の `tests/fixtures/` の 4 つを、`案件/社内システム.md`・`_その他.md`・`会議/2026-11-12 仕様すり合わせ.md`・`無題.md` として `cp` で写す。
- `tests/obs-e2e/helpers/`：`legacy/tests/obs-e2e/helpers/`（markdownEditor）の、Obsidian を起動・ファイルを開く・コマンドを動かす関数を写す（このリポジトリのパスに合わせる）。
- `tests/obs-e2e/smoke.e2e.ts`・`tests/unit/build.test.ts`（新規）。

**守ること**: オーナーの Vault を読まない・書かない。Obsidian の E2E は AGENTS.md の形（ログのファイル・終了コード）で動かす。

**範囲の外**: 機能（TASK-2 から）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `npm run build` が終了コード 0 で終わり、`main.js`・`manifest.json`（`id` が `mywork`）・`styles.css` ができる。`styles.css` の先頭に designTokens の `tokens.css` の中身（`--mw-bg`）がある（単体 `tests/unit/build.test.ts` でファイルを読んで確かめる）
- [ ] #2 `npm run test:unit`（1 件）と `npm run check` が終了コード 0 で終わる
- [ ] #3 AGENTS.md の「Obsidian 実機の E2E（1 ファイル）」のコマンドで `tests/obs-e2e/smoke.e2e.ts` が通る（Obsidian が起動し、プラグイン `mywork` が有効になり、`console` に `mywork: loaded` が出る。Obsidian 実機）
- [ ] #4 `tests/obs-e2e/vault/` に doc-21 の 3.7 の 4 つの md があり、markdownParser の fixture と 1 文字も違わない（単体）
- [ ] #5 `main.js` に `@codemirror/` のコードが入っていない（`main.js` の中に `@codemirror/view` の実装の文字 `class EditorView` がない。単体）
<!-- AC:END -->
