---
id: TASK-18
title: 週次タブのデータを作り、週報を書き出す
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
labels:
  - 'review:unreviewed'
  - weekly
milestone: m-5
dependencies:
  - TASK-17
references:
  - doc-20
  - doc-21
priority: medium
type: task
ordinal: 18000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 週に 1 回、週次タブで 10 分。今の週報の書き出しは残す（元の spec の 8 章）。

**今の状態**: TASK-17 まで。

**変える場所**:
- `src/bridge/dashboard.ts`（`toWeeklyVM`）・`src/obsidian/views/DashboardView.ts`（週次の出来事：dashboard の `onExportReport` → 週報を書き出す処理・`onAddMilestone` と `onResolveUnknown` は TASK-5 と同じ処理・`contextMenu({ type: 'task', id })` で、持ち越しの行に「日を選ぶ…」「予定から外す」（TASK-23 と同じ処理）を返す）・`src/obsidian/commands.ts`（コマンド「週報を書き出す」。中身は `onExportReport` と同じ関数）。
- 週報を書き出す処理：今週の月曜（`startOfWeek(今日)`）を求め、`weeklyReport(index, 月曜)` の文字を `<設定の weeklyReportFolder><月曜> 週報.md` に書く（フォルダがなければ作る）。ファイルがあれば確かめの画面「<ファイル名> を上書きしますか」（はい → 上書き・いいえ → 何もしない）。書いたら、そのファイルを開く。
- テスト（新規）：`tests/unit/bridge-weekly.test.ts`・`tests/obs-e2e/weekly.e2e.ts`。

**範囲の外**: 週報の形を変えること（markdownParser の `weeklyReport` のまま）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.11 マイビュー・task-query・週次」**

- 保存したビュー：プラグインのデータ（名前・条件・深さ・表示）。最初からあるビュー（パーサーの `DEFAULT_VIEWS`）は、消せない。
- 「md に貼る」：開いているエディタのカーソルの行に、パーサーの `formatQueryBlock` の文字を ```` ```task-query ```` の囲みで入れる。エディタがなければクリップボードに写す。
- ```` ```task-query ```` の囲みは、閲覧の表示とライブプレビューで、結果の一覧（所属の行＋字下げ。ダッシュボードの `buildTree`）に置き換えて出す（`registerMarkdownCodeBlockProcessor`）。読めない行は、一覧の上に灰色で「読めない行：<行>」。
- 週報を書き出す：今週（月曜〜日曜）の `weeklyReport` を `<週報のフォルダ>/<月曜の日付> 週報.md` に書き、開く（あれば上書きするか聞く）。

**写し：dashboard の doc-20（spec） の「1.6 週次タブ（元の spec の 8 章「週に 1 回」）」**

上から 4 つのまとまり（VM で渡す）：① 区切りを置く案件（次の区切りが 2 週間以上先・ない。「＋区切りを置く」）② わからない（案件ごと。右クリックで解決にする）③ 持ち越し 3 日以上（「日を選ぶ」「予定から外す」は右クリック → `contextMenu`）④ 案件に属さないタスク（1.3 と同じ形）。いちばん上の右に「週報を書き出す」（`onExportReport()`）。

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 18 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `toWeeklyVM`（fixture・今日 11/10）が、needMilestone [勤怠システムの更新]・unknowns [新基幹システム導入 › 送料の扱い]・longCarry []・unowned（4 ファイル）を返す（単体 `tests/unit/bridge-weekly.test.ts`）
- [ ] #2 Obsidian で「週報を書き出す」（コマンドと週次タブのボタン）を押すと、`週報/<今週の月曜> 週報.md` ができて開き、中身が markdownParser の `weeklyReport` の文字と同じ。もう一度押すと「上書きしますか」が出る（Obsidian 実機 `tests/obs-e2e/weekly.e2e.ts`）
- [ ] #3 週次タブの「＋区切りを置く」・わからないの「解決にする」が md につながる（Obsidian 実機）
<!-- AC:END -->
