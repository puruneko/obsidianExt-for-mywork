---
id: TASK-1
title: Obsidian のプラグインの土台と、Obsidian 実機の E2E とテスト用の Vault を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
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

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-21（構成） の「2. パッケージとフォルダ」**

- `package.json`：`name: 'mywork-obsidian-ext'`・`private: true`・`scripts`（`build: node esbuild.config.mjs production && node scripts/build-styles.mjs`・`dev: node esbuild.config.mjs`・`check: tsc --noEmit -p tsconfig.json && svelte-check --tsconfig ./tsconfig.json`・`test:unit: vitest run`・`test:obs: npm run build && wdio run wdio.conf.mts`）・`dependencies`（`mywork-design-tokens`・`mywork-md-parser`・`mywork-md-editor`・`svelte-calendar-lib`・`svelte-gantt-lib`・`svelte-kanban-lib`・`svelte-dashboard-lib` を `file:../<リポジトリ>`・`svelte`）・`devDependencies`（`obsidian`・`@codemirror/state`・`@codemirror/view`・`esbuild`・`esbuild-svelte`・`typescript`・`svelte-check`・`vitest`・`jsdom`・`@types/node`・`@wdio/cli`・`@wdio/local-runner`・`@wdio/mocha-framework`・`wdio-obsidian-service`・`wdio-obsidian-reporter`・`builtin-modules`）。版は `~/workspace/for-mywork/markdownEditor-for-mywork/legacy/package.json.old`（markdownEditor の M1 で作られる）にあるものと同じ版にする。
- `esbuild.config.mjs`：`legacy/esbuild.config.mjs`（markdownEditor の M1 の後の場所）を元にする。入口 `src/main.ts`・出口 `main.js`・`format: 'cjs'`・`external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*', ...builtinModules]`・`plugins: [esbuildSvelte({ compilerOptions: { css: 'injected' } })]`。
- `scripts/build-styles.mjs`：`styles.css` を作る（designTokens の `tokens.css` ＋ markdownEditor の `styles.css` ＋ 4 つのビューの `styles.css` ＋ `src/styles.css` をこの順につなぐ）。
- `wdio.conf.mts`：`legacy/wdio.conf.mts`（markdownEditor）を元にする。`specs: ['./tests/obs-e2e/**/*.e2e.ts']`・`plugins: [path.resolve(__dirname, '.')]`・`vault: path.resolve(__dirname, 'tests/obs-e2e/vault')`・`cacheDir: '.obsidian-cache'`。

```text
src/
├── main.ts                    プラグインの入口（onload：設定 → 索引 → エディタ → ビュー → コマンド → ステータスバー → 通知 → ICS）
├── styles.css                 このリポジトリの部品（設定画面・小さな画面）の CSS（色は --mw- の変数だけ）
├── settings/
│   ├── settings.ts            3.2 MyworkSettings・DEFAULT_SETTINGS・mergeSettings（純粋）
│   └── memory.ts              覚えておく値（get/set。プラグインのデータの remember の下）
├── bridge/                    純粋な関数（Obsidian に触れない。単体テスト）
│   ├── calendar.ts            3.4
│   ├── gantt.ts               3.4
│   ├── kanban.ts              3.4
│   ├── dashboard.ts           3.4
│   ├── clip.ts                3.4 カレンダーの右クリックで写す文字・貼ったときの判定
│   └── time.ts                TimeValue と各ビューの時間の形の変換
├── features/                  純粋な関数（単体テスト）
│   ├── reminders.ts           知らせる対象を選ぶ
│   ├── meeting.ts             会議メモの文字・@EVENT の ID
│   ├── templates.ts           プリセットとテンプレートの文字
│   ├── shelf.ts               しまう・自分のファイルにする・分ける の変更の組み立て
│   ├── include-rename.ts      名前の変更に追従する変更の組み立て
│   └── statusbar.ts           ステータスバーの文字
├── ics/                       3.6 ICS（純粋な関数だけ）
│   ├── parse.ts  timezones.ts  expand.ts  index.ts
├── obsidian/                  Obsidian の API に触れる部分
│   ├── index-service.ts       3.3 VaultIndex を Vault の変化に合わせて保つ
│   ├── apply.ts               3.5 applyToFile
│   ├── editor-host.ts         3.5 ObsidianEditorHost
│   ├── commands.ts            コマンド・キー・右クリック
│   ├── views/                 CalendarView.ts・GanttView.ts・KanbanView.ts・DashboardView.ts（ItemView に Svelte の部品を mount）
│   ├── modals/                新しい案件・棚を選ぶ・案件ジャンプ・書き留める・書き方をそろえる・日を選ぶ・確かめ
│   ├── setting-tab.ts         設定画面
│   ├── statusbar.ts  notifier.ts  ics-import.ts  task-query.ts  meeting.ts  shelf-ops.ts  paste.ts
└── types.ts
tests/
├── unit/                      bridge・features・ics・settings の単体テスト
└── obs-e2e/
    ├── vault/                 テスト用の Vault（3.7）
    ├── helpers/               Obsidian を操作する関数（legacy/tests/obs-e2e/helpers を元に作る）
    └── *.e2e.ts
```

**写し：doc-21（構成） の「3.7 テスト用の Vault（tests/obs-e2e/vault/）」**

- `案件/社内システム.md`・`_その他.md`・`会議/2026-11-12 仕様すり合わせ.md`・`無題.md`：markdownParser の `tests/fixtures/` の 4 つと同じ文字。
- `外部予定/sample.ics`：手で作った ICS（Outlook の形。`X-WR-TIMEZONE`・`VTIMEZONE` の `TZID:Tokyo Standard Time`・繰り返し 1 つ・EXDATE・RECURRENCE-ID・CANCELLED を 1 つずつ含む。M8 の task で作る）。
- `.obsidian/` は wdio-obsidian-service が作る（git に入れない）。

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 1 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `npm run build` が終了コード 0 で終わり、`main.js`・`manifest.json`（`id` が `mywork`）・`styles.css` ができる。`styles.css` の先頭に designTokens の `tokens.css` の中身（`--mw-bg`）がある（単体 `tests/unit/build.test.ts` でファイルを読んで確かめる）
- [ ] #2 `npm run test:unit`（1 件）と `npm run check` が終了コード 0 で終わる
- [ ] #3 AGENTS.md の「Obsidian 実機の E2E（1 ファイル）」のコマンドで `tests/obs-e2e/smoke.e2e.ts` が通る（Obsidian が起動し、プラグイン `mywork` が有効になり、`console` に `mywork: loaded` が出る。Obsidian 実機）
- [ ] #4 `tests/obs-e2e/vault/` に doc-21 の 3.7 の 4 つの md があり、markdownParser の fixture と 1 文字も違わない（単体）
- [ ] #5 `main.js` に `@codemirror/` のコードが入っていない（`main.js` の中に `@codemirror/view` の実装の文字 `class EditorView` がない。単体）
<!-- AC:END -->
