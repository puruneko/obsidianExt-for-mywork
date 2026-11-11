---
id: TASK-1
title: Obsidian のプラグインの土台と、Obsidian 実機の E2E とテスト用の Vault を作る
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 09:12'
labels:
  - setup
  - 'review:approved'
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
- [x] #1 `npm run build` が終了コード 0 で終わり、`main.js`・`manifest.json`（`id` が `mywork`）・`styles.css` ができる。`styles.css` の先頭に designTokens の `tokens.css` の中身（`--mw-bg`）がある（単体 `tests/unit/build.test.ts` でファイルを読んで確かめる）
- [x] #2 `npm run test:unit`（1 件）と `npm run check` が終了コード 0 で終わる
- [x] #3 AGENTS.md の「Obsidian 実機の E2E（1 ファイル）」のコマンドで `tests/obs-e2e/smoke.e2e.ts` が通る（Obsidian が起動し、プラグイン `mywork` が有効になり、`console` に `mywork: loaded` が出る。Obsidian 実機）
- [x] #4 `tests/obs-e2e/vault/` に doc-21 の 3.7 の 4 つの md があり、markdownParser の fixture と 1 文字も違わない（単体）
- [x] #5 `main.js` に `@codemirror/` のコードが入っていない（`main.js` の中に `@codemirror/view` の実装の文字 `class EditorView` がない。単体）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 60 分（開始 17:40）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分は、ログのファイルを読む（再実行しない）。
2. ファイルの編集は編集ツール（edit / write）だけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、最初のエラー行から原因を 1 行で書いて直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 開始時に date を確かめ、目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. package.json・tsconfig.json・vitest.config.ts・manifest.json・esbuild.config.mjs・scripts/build-styles.mjs・wdio.conf.mts・src/main.ts・src/styles.css を作る（legacy を元にする）
2. npm install（dependencies の file: 6 つ + svelte、devDependencies。版は legacy/package.json.old）
3. tests/obs-e2e/vault/ に fixture 4 つを cp、helpers を legacy から写す
4. tests/unit/build.test.ts（AC1・4・5）、tests/obs-e2e/smoke.e2e.ts（AC3）
5. build → 単体 → check → smoke E2E → 全件 → AC チェック・final-summary
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- package.json・tsconfig.json・vitest.config.ts・manifest.json（id: mywork）・esbuild.config.mjs・scripts/build-styles.mjs・wdio.conf.mts・src/main.ts・src/styles.css を作った。npm install 済み（file: 6 つ + svelte 5.57.3）。
- tests/obs-e2e/vault/ に fixture 4 つを cp、helpers（obsidian-helpers.ts・console-guard.ts）を legacy から写した。
- tests/unit/build.test.ts（8 件）・tests/obs-e2e/smoke.e2e.ts（2 件）を作った。

## 確かめ方（結果）
- npm run build: 終了コード 0（main.js・manifest.json・styles.css ができた）
- npx vitest run tests/unit/build.test.ts / npm run test:unit: 8 passed、終了コード 0
- npm run check: 終了コード 0（エラー 0。svelte 入力ファイルがない警告のみ）
- npm run test:obs -- --spec tests/obs-e2e/smoke.e2e.ts: 2 passing、終了コード 0（E2E は smoke の 1 ファイルだけなので全件も同じ）

## 基準とテストの対応
- AC1・4・5: tests/unit/build.test.ts ／ AC2: test:unit・check ／ AC3: smoke.e2e.ts

## 判断
- console.log は INFO で getLogs に載らないため、smoke では console.log を差し込んで集めた（wdio.conf の loggingPrefs は変えていない）。
- wdio.conf.mts の afterTest のコンソールエラー検査は、legacy の Calendar 用の語を含むので写さず、失敗時のスクリーンショットだけ残した。console-guard.ts は helpers に写してあり、必要な task で使う。
- tsconfig の types に wdio の型を足した（check のため）。

## 残っていること
- 外部予定/sample.ics は M8 の task で作る（この task の範囲の外）。
- npm install で esbuild の postinstall が allow-scripts で保留と警告されたが、build は通っている。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 18:11・M1）

- 判定: 合格（必須 0 件・任意 1 件）
- 見たもの: 最終要約まで。`git diff d85926a..49ac8e1`（M1 の 4 件）。`npm run build` → 終了コード 0。`npx vitest run tests/unit/build.test.ts …`（M1 の単体 5 ファイル）→ 34 passed。`npm run check` → 終了コード 0・エラー 0。`npm run test:obs -- --spec editor.e2e.ts --spec apply.e2e.ts` → 6 passing・3 passing。`main.js` に `class EditorView` は 0 件。
- まとめ: AC1〜AC5 を満たす。テスト用 Vault の 4 つの md は E2E のあとも差分なし。判断（smoke で console.log を差し込んで集める・afterTest の legacy の語を写さない）は妥当。コミットの件名の形を任意 001 に書いた（M1 の 4 件に共通）。

#### 001 コミットの件名の形について（任意）

M1 の 5 つのコミット（`84e5a9b`・`2d5022e`・`fb53b78`・`020d16e`・`49ac8e1`）の件名が `feat: …（TASK-n）`・`wip: …` になっている。governance-102 の 13 章は件名を `TASK-117: <何をしたか 1 行>`、止まりのときは `WIP TASK-n:` と決めている。履歴は書き換えない決まり（`--amend` 禁止）なので、今のコミットは直さなくてよい。次のマイルストーンから 13 章の形にしてほしい。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

## コミュニケーション

### お知らせ-001 M0 の指示を、マイルストーン m-0（M1 立ち上げ）として実装しました

- 背景: 指示は「対象マイルストン: M0」でしたが、plan の M0 はなく、backlog の `m-0` が「M1 立ち上げ」です。M1 として TASK-1 から着手しました。
