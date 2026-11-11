---
id: TASK-20
title: すばやく書き留める・メモ帳を入れる・小タスク一覧を開く、を作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 08:09'
labels:
  - 'review:unreviewed'
  - commands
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
- [ ] #1 Obsidian で「すばやく書き留める」→「牛乳を買う」→ Enter で、`_その他.md` の末尾に `- [ ] 牛乳を買う` が入り、ファイルは開かない。`_その他.md` がなければ作る（Obsidian 実機 `tests/obs-e2e/capture.e2e.ts`）
- [ ] #2 「メモ帳を入れる」で、カーソルの行に ```` ```memo ```` の囲みが入り、カーソルが囲みの中に来る（Obsidian 実機）
- [ ] #3 カレンダーの小タスク枠を押すと、ダッシュボードのマイビューの小タスクのビューが開く（Obsidian 実機）
<!-- AC:END -->
