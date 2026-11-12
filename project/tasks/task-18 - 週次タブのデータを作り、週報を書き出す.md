---
id: TASK-18
title: 週次タブのデータを作り、週報を書き出す
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-12 01:17'
labels:
  - weekly
  - 'review:approved'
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
- [x] #1 `toWeeklyVM`（fixture・今日 11/10）が、needMilestone [勤怠システムの更新]・unknowns [新基幹システム導入 › 送料の扱い]・longCarry []・unowned（4 ファイル）を返す（単体 `tests/unit/bridge-weekly.test.ts`）
- [x] #2 Obsidian で「週報を書き出す」（コマンドと週次タブのボタン）を押すと、`週報/<今週の月曜> 週報.md` ができて開き、中身が markdownParser の `weeklyReport` の文字と同じ。もう一度押すと「上書きしますか」が出る（Obsidian 実機 `tests/obs-e2e/weekly.e2e.ts`）
- [x] #3 週次タブの「＋区切りを置く」・わからないの「解決にする」が md につながる（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 40 分（開始 00:30）

絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけを読む。見えなかった部分を見るためにテストをもう一度動かさない。
2. ファイルの編集は編集ツール（edit / write）だけ。python3 - <<…・sed -i・cat > ファイルで書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。変えずに同じコマンドをもう一度動かさない。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 実装を始めるとき date を確かめ、目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。会話には「したこと → 次にすること」の 1 行だけ。

## 計画
1. src/bridge/dashboard.ts：toWeeklyVM（weeklyMaterials を VM に）と tests/unit/bridge-weekly.test.ts
2. src/features/weekly.ts（週報のパス・上書きの判定。純粋）と src/obsidian/weekly.ts（書き出す・確かめる・開く）。commands.ts のコマンド「週報を書き出す」
3. DashboardView.ts：週次の出来事（onExportReport・contextMenu・onAddMilestone・onResolveUnknown）
4. tests/obs-e2e/weekly.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: toWeeklyVM は、パーサーの weeklyMaterials の 4 つの材料をそのまま VM にする（needMilestone は案件の見出し 1 の行の id・飛び先／unknowns は案件名か null と飛び先／longCarry は carriedDays つきの TaskVM／unowned は案件タブと同じ形）。案件に属さないタスクのファイル 1 つぶんの VM は、toBoardVM と共通の toUnownedFileVM にした。
- 判断: 週報のパス・今週の月曜の関数は src/features/weekly.ts（weeklyReportPath・weekMonday。純粋）、書き出す処理は src/obsidian/weekly.ts（exportWeeklyReport。コマンドと週次タブのボタンで同じ関数）。週報の文字はパーサーの weeklyReport の戻りそのまま（その週に完了がなければ空の文字のファイルになる。説明の「中身が weeklyReport の文字と同じ」のとおり）。書く前に syncOpenFiles で、開いているエディタの文字を索引に入れる。
- 判断: 「上書きしますか」の確かめの画面は、コマンドの Enter などの続きで「上書きする」が押されないよう、100ms 待ってから開く（TASK-17 の上書きと同じ。実機で、Enter の続きでそのまま押されることを確かめた）。
- 判断: 持ち越しの右クリック「日を選ぶ…」「予定から外す」は、カレンダーの同じ処理を src/obsidian/carry-ops.ts（pickDayFor・clearSchedules）に出して、カレンダーと週次タブで共有した。CalendarView の private の 2 つの関数は、それを呼ぶだけにした（動きは変えていない）。
- 気づいたこと: AC3 のうち 持ち越しの右クリック（日を選ぶ・予定から外す）は、実機では確かめていない（AC3 は「＋区切りを置く」と「解決にする」。持ち越しは、カレンダーの E2E と同じ関数を使う）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/bridge/dashboard.ts：toWeeklyVM（weeklyMaterials の 4 つの材料を VM に。案件に属さないタスクの VM は案件タブと共通の toUnownedFileVM）。
- src/features/weekly.ts（純粋）：weeklyReportPath・weekMonday。src/obsidian/weekly.ts：exportWeeklyReport（今週の月曜から weeklyReport の文字を <週報のフォルダ>/<月曜> 週報.md に書く。フォルダがなければ作る。あれば「<ファイル名> を上書きしますか」。書いたら開く）。コマンド「週報を書き出す」と週次タブのボタンで同じ。
- DashboardView.ts：週次の出来事（onExportReport・contextMenu：わからない→解決にする／持ち越し→日を選ぶ…・予定から外す・onAddMilestone と onResolveUnknown は案件タブと同じ処理）。src/obsidian/carry-ops.ts：カレンダーと共有（pickDayFor・clearSchedules）。

## 確かめ方（結果）
- 単体 tests/unit/bridge-weekly.test.ts：7 passed（AC1 の 4 つの材料・区切りの id・持ち越し・パス・月曜）。
- 実機 tests/obs-e2e/weekly.e2e.ts：5 passing（週次タブの 4 つのまとまり・コマンドで週報ができて開き中身が weeklyReport の文字・もう一度で上書きの確かめ（やめる／上書きする・ボタンも）・＋区切りを置く・わからないを解決にする）。
- 全件：npm run test:unit 25 ファイル 299 passed／npm run check 終了コード 0／npm run test:obs（build を含む）22 ファイル全部通過。

## 基準とテストの対応
- AC1: bridge-weekly.test.ts ／ AC2・AC3: weekly.e2e.ts

## 仕様から外れた判断
- なし（実装メモの判断は、issue に書かれていない細部）。

## 残っていること
- 持ち越し 3 日以上の右クリック（日を選ぶ・予定から外す）の実機の確かめ（カレンダーと同じ関数を共有しており、カレンダーの E2E は通っている）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-12 10:16・M6）

- 判定: 合格（必須 0 件・任意 1 件）
- 見たもの: 最終要約まで。`git diff 7cc3d52..4be857a`。読んだファイル: `src/bridge/dashboard.ts`（toWeeklyVM・toUnownedFileVM）・`src/features/weekly.ts`・`src/obsidian/weekly.ts`・`src/obsidian/carry-ops.ts`・`src/obsidian/views/CalendarView.ts`（carry-ops を呼ぶだけにした部分）・`src/obsidian/views/DashboardView.ts`（週次の出来事・contextMenu）・`src/obsidian/commands.ts`。単体の `bridge-weekly.test.ts` は TASK-17 と一緒に動かし、36 passed。`npm run test:obs -- --spec tests/obs-e2e/weekly.e2e.ts` → 5 passing。カレンダーの処理を移したので、`calendar-menu.e2e.ts` → 8 passing、`calendar-ops.e2e.ts` → 6 passing も確かめた。E2E のあと、テスト用 Vault に差分はない。
- まとめ: AC1〜AC3 を満たす。週報は `weeklyReport` の戻りそのままを `<週報のフォルダ>/<月曜> 週報.md` に書き、なければフォルダを作り、あれば「<ファイル名> を上書きしますか」を出す。コマンドとボタンは同じ `exportWeeklyReport` を使う。`contextMenu` の `type: 'task'` は dashboard の部品では週次タブの持ち越しの行からしか呼ばれないので、ほかのタブに「日を選ぶ…」が出ることはない（dashboard の `WeeklyTab.svelte` と `StatusRows.svelte` で確かめた）。カレンダーの 2 つの処理を `carry-ops.ts` に出した変更は、中身がそのままで、カレンダーの E2E も通る。任意の指摘を 001 に 1 件書いた。

#### 001 週次タブの持ち越しの右クリックの実機の確かめがないことについて（任意）

説明の「変える場所」に、持ち越しの行の `contextMenu`（「日を選ぶ…」「予定から外す」）がある。実装メモと最終要約に書いてあるとおり、実機の確かめはない。中身の関数はカレンダーと共有していて、カレンダーの E2E は通る。なので、残るのは週次タブの行から `contextMenu` に id が正しく渡ることだけで、危険は小さい。AC に入っていないので、この issue では足さなくてよい。M7 以降で週次タブを触るときに、`weekly.e2e.ts` に 1 件（fixture に 3 日以上の持ち越しを 1 つ作り、「予定から外す」で `@実施日時` の行が消える）を足すとよい。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
