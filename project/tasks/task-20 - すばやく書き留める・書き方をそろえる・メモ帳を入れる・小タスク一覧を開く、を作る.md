---
id: TASK-20
title: すばやく書き留める・メモ帳を入れる・小タスク一覧を開く、を作る
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-12 01:37'
labels:
  - commands
  - 'review:approved'
milestone: m-6
dependencies:
  - TASK-19
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-16-light.png
priority: medium
type: task
ordinal: 20000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: すばやく書き留める先は `_その他.md`（元の spec の 8 章・9 章）。メモ帳ブロック（C4）・小タスク枠から一覧へ（C2）。（「書き方をそろえる」は、2026-11-11 のオーナーの指示で M2 の TASK-25 に前倒しした。この task では作らない）

**今の状態**: TASK-19 まで。「書き方をそろえる」は TASK-25（M2）でできている。

**変える場所**:
- `src/obsidian/modals/capture.ts`（新規）・`src/obsidian/commands.ts`・`src/obsidian/views/CalendarView.ts`（`onOpenQuickSlot`）。
- テスト（新規）：`tests/obs-e2e/capture.e2e.ts`。

**場合分け**:
- すばやく書き留める：空のまま Enter なら何もせず閉じる。`_その他.md` の最後の文字が改行でなければ改行を足してから `- [ ] <文>` を足す（見出しの下には入れない。いつもファイルの最後）。
- メモ帳を入れる：カーソルの行が空ならその行に、空でなければ次の行に ```` ```memo ````・空行・```` ``` ```` の 3 行を入れ、カーソルを真ん中の空行に置く。
- 小タスク枠を押したとき：ダッシュボードを開き（開いていれば前に出し）、マイビューのタブの小タスクのビューを選ぶ（`toMyViewVM` の `current` を「小タスク」にする）。

**範囲の外**: 取込箱（やめた）。書き方をそろえる（TASK-25）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.12 すばやく書き留める・書き方をそろえる」から**

- **すばやく書き留める**：1 行の入力の小さな画面。Enter で `_その他.md` の末尾に `- [ ] <文>` を足す（ファイルがなければ作る）。開かない。「書き留めました」を 2 秒出す。

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 20 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Obsidian で「すばやく書き留める」→「牛乳を買う」→ Enter で、`_その他.md` の末尾に `- [ ] 牛乳を買う` が入り、ファイルは開かない。`_その他.md` がなければ作る（Obsidian 実機 `tests/obs-e2e/capture.e2e.ts`）
- [x] #2 「メモ帳を入れる」で、カーソルの行に ```` ```memo ```` の囲みが入り、カーソルが囲みの中に来る（Obsidian 実機）
- [x] #3 カレンダーの小タスク枠を押すと、ダッシュボードのマイビューの小タスクのビューが開く（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 45 分（開始 10:30）

絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけを読む。見えなかった部分を見るためにテストをもう一度動かさない。
2. ファイルの編集は編集ツール（edit / write）だけ。python3 - <<…・sed -i・cat > ファイルで書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。変えずに同じコマンドをもう一度動かさない。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 実装を始めるとき date を確かめ、目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。会話には「したこと → 次にすること」の 1 行だけ。

## 計画
1. src/features/capture.ts（_その他.md の末尾に足す変更・ファイルがないとき）と src/features/memo.ts（メモ帳の 3 行を入れる位置とカーソル）：純粋。tests/unit/capture.test.ts
2. src/obsidian/modals/capture.ts：1 行の入力の画面（PromptModal を使う）。Enter で _その他.md の最後に足し、ファイルは開かない。空なら何もしない。「書き留めました」を 2 秒。commands.ts に quick-capture・insert-memo をつなぐ
3. CalendarView の onOpenQuickSlot → ダッシュボードのマイビューの「小タスク」を開く（main.openDashboard に view の引数・DashboardView に showMyView）
4. tests/obs-e2e/capture.e2e.ts（3 つの受け入れ基準）
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 純粋な部分は src/features/capture.ts（captureText・captureChange：_その他.md の最後に足す変更／planMemo：メモ帳の 3 行を入れる位置とカーソル）。単体テスト tests/unit/capture.test.ts（9 件）。
- 判断: すばやく書き留めるの画面は、既存の PromptModal（1 行の入力）を使う（src/obsidian/modals/capture.ts）。書き込みは、エディタで開いていればエディタの文字から位置を決めて applyToFile で当て、開いていなければ vault.process（ファイルを開かない）。ファイルがなければ ensureFolders のあと create する。文の中の改行は空白 1 つにして 1 行にする。
- 判断: 足す行のあとに改行は付けない（説明の「最後の文字が改行でなければ改行を足してから - [ ] <文> を足す」のとおり）。そのため、続けて書き留めると、前の行のあとに改行が足される。
- 判断: メモ帳を入れるは、commands.ts の EDITOR_PLUGIN_COMMANDS に置き、カーソルの行（空白だけも空とみなす）が空ならその行を置き換え、空でなければ次の行に挿入する。カーソルは transaction の selection で中の空行に置く。
- 判断: 小タスク枠は、カレンダーの onOpenQuickSlot から plugin.openMyView('小タスク')（ダッシュボードを開き、マイビューのタブで小タスクのビューを選ぶ。DashboardView.showMyView）。
- 判断: commands.e2e.ts の「準備中です」の確かめは、中身のないコマンドが ICS を今すぐ読む（TASK-22）だけになったので、それに替えた。
- 実機で確かめていないこと: 「すばやく書き留める」のキー操作（Enter は keydown の合成で押した）・日本語入力の変換中の Enter。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/features/capture.ts（純粋）：captureText・captureChange・planMemo。src/obsidian/modals/capture.ts：すばやく書き留める（1 行の入力。Enter で _その他.md の最後に - [ ] <文> を足す。開かない。なければ作る。空なら何もしない。「書き留めました」2 秒）。
- commands.ts：quick-capture・insert-memo（カーソルの行が空ならその行に、空でなければ次の行に ```memo の囲み。カーソルは中の空行）。
- 小タスク枠 → plugin.openMyView('小タスク')（CalendarView の onOpenQuickSlot・DashboardView.showMyView）。commands.e2e.ts の「準備中です」の確かめを ICS を今すぐ読む（TASK-22）に替えた。

## 確かめ方（結果）
- 単体 tests/unit/capture.test.ts：9 passed。
- 実機 tests/obs-e2e/capture.e2e.ts：6 passing（AC1〜3・続けて書き留める・空のまま Enter・ファイルがないとき・空行へのメモ帳）。
- 全件：npm run test:unit 27 ファイル 329 passed／npm run check 終了コード 0／npm run test:obs（build を含む）23 ファイル全部通過。

## 基準とテストの対応
- AC1: capture.e2e.ts（書き留める 3 件）／AC2: capture.e2e.ts（メモ帳 2 件）／AC3: capture.e2e.ts（小タスク枠）

## 仕様から外れた判断
- なし（実装メモの判断は、issue に書かれていない細部）。

## 残っていること
- 日本語入力の変換中の Enter の実機の確かめ（PromptModal は isComposing を見ている）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-12 10:37・M7）

- 判定: 合格（必須 0 件・任意 0 件）
- 見たもの: 最終要約まで。`git diff d5071a9..0cd27ad`。読んだファイル: `src/features/capture.ts`・`src/obsidian/modals/capture.ts`・`src/obsidian/commands.ts`（`insert-memo`・`quick-capture`）・`src/obsidian/views/CalendarView.ts`（`onOpenQuickSlot`）・`src/obsidian/views/DashboardView.ts`（`showMyView`）。単体の `capture.test.ts` は TASK-19 と一緒に動かし、30 passed。`npm run test:obs -- --spec tests/obs-e2e/capture.e2e.ts` → 6 passing。変更した `commands.e2e.ts` → 10 passing。E2E のあと、テスト用 Vault に差分はない。
- まとめ: AC1〜AC3 を満たす。plan の実装の注意（すばやく書き留めるは `_その他.md` の最後に足すだけで、ファイルを開かない）のとおり。開いていればエディタの今の文字の末尾に `applyToFile` で足し、なければ作る。いつもファイルの最後に足し、空の文は何もしない。メモ帳は、カーソルの行が空ならその行を、空でなければ次の行に 3 行を入れ、カーソルを中の空行に置く（説明の場合分けのとおり）。小タスク枠は `openMyView('小タスク')` で、ダッシュボードのマイビューの小タスクを選ぶ。`commands.e2e.ts` の「準備中です」の確かめを、中身がまだないコマンド（ICS を今すぐ読む）に替えたのは、コマンドが本物になったための置き換えで、テストを弱めていない。指摘はない。
