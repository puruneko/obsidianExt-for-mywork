---
id: TASK-4
title: コマンド・既定のキー・エディタの右クリックの項目を登録する
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 10:21'
labels:
  - commands
  - 'review:approved'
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
- [x] #1 コマンドの一覧に、doc-20 の 1.3 の表のコマンドが、表の名前（「mywork: プロパティパネルを開く」など）ですべて出る（この task で中身のないもの（案件ジャンプ・会議を始める など）は「準備中です」を出すだけ）（Obsidian 実機 `tests/obs-e2e/commands.e2e.ts`）
- [x] #2 タスクの行で Alt+P を押すとプロパティパネル（`mw-panel`）が出て、Alt+S で状態が 1 つ進み、Alt+T でリストとタスクが切り替わる（Obsidian 実機）
- [x] #3 タスクの行の右クリックのメニューに「プロパティ」「種類 ▸」「状態 ▸」、依頼の行に「依頼した」「催促した」「返事あり」「受け取った」、わからない の行に「解決にする」が出て、「解決にする」で `わかった：` になる（Obsidian 実機）
- [x] #4 既定のキーが Obsidian のほかのコマンドの既定のキーとぶつかっていない（Obsidian の `app.hotkeyManager` の既定のキーの一覧と比べる。ぶつかったものは実装メモに書き、`## コミュニケーション` でオーナーに知らせる）（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 18:57）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分はログを読む（再実行しない）。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、最初のエラー行から原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. src/bridge/menu.ts（純粋）：行の種類（タスク・見出し・項目・依頼・わからない・空白）から右クリックの項目を決める関数 + 単体テスト
2. src/obsidian/commands.ts：addCommand（表の全コマンド。中身のないものは「準備中です」）と editor-menu
3. src/main.ts から登録
4. tests/obs-e2e/commands.e2e.ts（AC1〜4）。キーの衝突は app.hotkeyManager の既定のキーと比べる
5. 全件 → AC・final-summary
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: キーの表・コマンド名は src/bridge/commands.ts（純粋）に、右クリックの項目の決め方は src/bridge/menu.ts（純粋）に置き、Obsidian に触れる登録は src/obsidian/commands.ts だけにした。
- 判断: エディタの中だけのコマンドは editorCheckCallback で登録した。Obsidian は、エディタが開いていないとこれらを一覧に出さない（listCommands の決まり）。中身のないコマンドは「準備中です」の Notice を出す。
- 判断: 「テンプレート：<名前>を入れる」は、名前の一覧が TASK-10 でできるまで、表の名前のまま 1 つの準備中のコマンドにした。右クリックの『会議メモを作る』『テンプレートを入れる』『しまう』『自分のファイルにする』は、項目だけ出して選ぶと準備中です（TASK-10・11・14 で本物にする）。
- 判断: 右クリックの項目は、カーソルの行で決める（Obsidian の editor-menu はクリックした位置を渡さないため）。実機の E2E は、カーソルを置いてから contextmenu を発火して確かめた。
- キーの衝突（AC4）: Obsidian の app.hotkeyManager.getDefaultHotkeys と、各コマンドの既定のキーを全部集めて比べた（10 件超を比較）。ぶつかったものは 0 件。
- 確かめられていないこと: Alt+Shift+S のキーの書き方（key: s と Shift）が Obsidian のホットキーに実際に当たるかは、実機で押して確かめていない（単体で表だけ確かめた）。Alt+S・Alt+T・Alt+P は実機で押して確かめた。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/bridge/commands.ts：doc-20 の 1.3 の表のコマンド（25 個）と既定のキー。hotkeyId（キーの比べ方）。
- src/bridge/menu.ts：右クリックの項目を、行（タスク・依頼・会議・ふつうの項目・わからない・見出し・空白）から決める。
- src/obsidian/commands.ts：registerCommands（addCommand。editorCheckCallback）・registerEditorMenu（editor-menu。種類 ▸・状態 ▸ は子のメニュー）。
- src/main.ts：2 つを登録。

## 確かめ方（結果）
- 単体 tests/unit/menu.test.ts（7）・commands.test.ts（5）通過。npm run test:unit 7 ファイル 46 passed／check 終了コード 0／build 終了コード 0
- 実機 tests/obs-e2e/commands.e2e.ts：10 passing（コマンドの一覧・既定のキー・準備中です・Alt+S/T/P・右クリック 3 種・キーの衝突）。npm run test:obs 全件 終了コード 0

## 基準とテストの対応
- AC1: commands.e2e.ts（一覧・キー・準備中です）／AC2: commands.e2e.ts（Alt+P・Alt+S・Alt+T）／AC3: commands.e2e.ts（右クリック）／AC4: commands.e2e.ts（衝突 0 件）

## 仕様から外れた判断
- なし（細かい判断は実装メモ）。

## 残っていること
- Alt+Shift+S の実機のキー確認（実装メモ）。各コマンドの中身は、それぞれの task。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 19:21・M2）

- 判定: 合格（指摘なし）
- 見たもの: 実装メモ・最終要約まで。`git diff 02e2497..c965edb`（M2 の 5 件）。`src/bridge/commands.ts`・`src/bridge/menu.ts`・`src/obsidian/commands.ts`。`npm run build` → 終了コード 0。M2 の単体 7 ファイル → 67 passed。`npm run check` → 終了コード 0。`npm run test:obs -- --spec tests/obs-e2e/commands.e2e.ts`（ほかの M2 の E2E と一緒に）→ 10 passing。
- まとめ: AC1〜AC4 を満たす。`src/bridge/commands.ts` の 25 個は doc-20 の 1.3 の表（表示 1〜4・4 つのビューは 1 つずつに分けた）と名前・キーが合う。plan の「レビューで見ること」のキーの衝突は、`hotkeyManager.getDefaultHotkeys` と各コマンドの既定のキーを集めて比べ、0 件（比べる相手が空でないことも確かめている）。0 件なので、オーナーへのお知らせは要らない。Alt+Shift+S を実機で押していないことは記録があり、AC2 の範囲の外として受け入れる。
