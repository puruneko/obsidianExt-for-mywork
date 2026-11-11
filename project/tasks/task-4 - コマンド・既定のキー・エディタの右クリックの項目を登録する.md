---
id: TASK-4
title: コマンド・既定のキー・エディタの右クリックの項目を登録する
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-09 13:11'
labels:
  - 'review:unreviewed'
  - commands
milestone: m-1
dependencies:
  - TASK-3
references:
  - doc-20
  - doc-21
priority: high
type: task
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: キーを覚えなくても、同じ操作が右クリックとコマンドの一覧に必ずある（元の spec の 7 章のキーの割り当て・P2）。

**今の状態**: TASK-3 で、エディタの部品が動く。

**変える場所**:
- `src/obsidian/commands.ts`（新規）：`addCommand`（`editorCheckCallback` で、エディタの中だけのものは `(editor as any).cm` を markdownEditor の関数に渡す）と、`this.registerEvent(this.app.workspace.on('editor-menu', …))` の項目。キーの割り当ては doc-20 の 1.3 の表。
- `tests/obs-e2e/commands.e2e.ts`（新規）。

**範囲の外**: 各コマンドの中身（それぞれの task）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.3 キーとコマンド」**

すべてのキーの操作は、コマンドの一覧にも、右クリックのメニューにもある（元の spec の 7 章のキーの割り当て・P2）。既定のキーは元の spec の表のとおりに付ける（Obsidian の「ホットキー」で変えられる）。

| コマンドの名前（コマンドの一覧に出る言葉） | 既定のキー | すること |
|---|---|---|
| プロパティパネルを開く | Alt+P | markdownEditor の `openPropertyPanel` |
| 案件ボードを開く（もう一度で状況） | Alt+B | ダッシュボードの案件タブ（開いていれば タスク ⇄ 状況） |
| 案件へジャンプ | Alt+J | 1.9 |
| 会議を始める | Alt+M | 1.10 |
| リストとタスクを切り替える | Alt+T | `toggleListTaskCommand` |
| 表示：全部／見出しだけ／タスクだけ／いまのタスク | Alt+1〜4 | `setLens` |
| 状態を次へ／前へ | Alt+S／Alt+Shift+S | `cycleStateCommand(1 / -1)` |
| 決まった書き方の候補 | Alt+K | `openKeywordSuggest` |
| メタ行を開く・たたむ | Ctrl+Shift+M | `toggleMetaLines` |
| 新しい案件を作成 | なし | 1.8 |
| テンプレート：<名前>を入れる | なし | 1.8 |
| 案件を差し込む | なし | 1.9（Alt+Enter と同じ） |
| すばやく書き留める | なし | 1.12 |
| 書き方をそろえる | なし | 1.12 |
| メモ帳を入れる | なし | カーソルの行に ```` ```memo ```` の囲みを入れる |
| カレンダー・ガント・かんばん・ダッシュボードを開く | なし | 各ビュー |
| 週報を書き出す | なし | 1.11 |
| ICS を今すぐ読む | なし | 1.13 |

エディタの右クリック（Obsidian の `editor-menu`）に足す項目（行によって出し分ける）：プロパティ（タスク・案件の見出し・項目）／種類 ▸（7 つ。タスク）／状態 ▸（7 つ。タスク）／依頼した・催促した・返事あり・受け取った（`##依頼` のタスク）／解決にする（わからない の行）／会議メモを作る（`##会議` の行）／テンプレートを入れる ▸（空白の行）／しまう（閉じた案件の見出し 1）／自分のファイルにする（案件の見出し 1）。

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 4 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 コマンドの一覧に、doc-20 の 1.3 の表のコマンドが、表の名前（「mywork: プロパティパネルを開く」など）ですべて出る（この task で中身のないもの（案件ジャンプ・会議を始める など）は「準備中です」を出すだけ）（Obsidian 実機 `tests/obs-e2e/commands.e2e.ts`）
- [ ] #2 タスクの行で Alt+P を押すとプロパティパネル（`mw-panel`）が出て、Alt+S で状態が 1 つ進み、Alt+T でリストとタスクが切り替わる（Obsidian 実機）
- [ ] #3 タスクの行の右クリックのメニューに「プロパティ」「種類 ▸」「状態 ▸」、依頼の行に「依頼した」「催促した」「返事あり」「受け取った」、わからない の行に「解決にする」が出て、「解決にする」で `わかった：` になる（Obsidian 実機）
- [ ] #4 既定のキーが Obsidian のほかのコマンドの既定のキーとぶつかっていない（Obsidian の `app.hotkeyManager` の既定のキーの一覧と比べる。ぶつかったものは実装メモに書き、`## コミュニケーション` でオーナーに知らせる）（Obsidian 実機）
<!-- AC:END -->
