---
id: TASK-114
title: 実機 E2E の箱のクリック・Alt+Q の場面を完了の切り替えに置き換え、Ctrl＋クリックで設定の順に 1 つ進み名前が出ることを確かめる
status: Done
assignee: []
created_date: '2026-11-30 10:32'
updated_date: '2026-11-30 11:46'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - e2e
  - editor
  - 'review:approved'
milestone: m-37
dependencies:
  - TASK-113
references:
  - doc-31
priority: high
ordinal: 114000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-30 の「## editor」1 つ目）「タスクBOXのクリックはDoneトグル、ctrl+クリックで適宜ステータスを順に変更」を、**Obsidian の実機で、利用者の操作（マウスのクリック・Ctrl＋クリック・Alt+Q）から**確かめる。markdownEditor M59（TASK-89）はデモで確かめるが、Obsidian が Ctrl＋mousedown を別の用途（リンクを開く・複数カーソル）で拾うか、Alt+Q がほかのキーとぶつかるかは実機でしか分からない（survey-1130 の 5.2 の推測）。今の `tests/obs-e2e/check-cycle.e2e.ts` の AC1〜5 は前の循環（WIP → DONE → TODO）を確かめているので、**消して弱めずに置き換える**。見た目の正は **モック 3（エディタ 3）**。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- TASK-113 が Done。`grep -c "toggleDoneCommand" ../markdownEditor-for-mywork/dist/index.d.ts` が 1 以上。`grep -c "cycleStateAtLine" ../markdownEditor-for-mywork/dist/state-cycle/state-cycle.d.ts` が 1 以上（箱の Ctrl＋クリックの処理が dist にある。中の関数の名前 `pressBox` は dist の index.js に残らないことがあるので、型の宣言で確かめる）。
- `grep -n "it('AC" tests/obs-e2e/check-cycle.e2e.ts` が 148・159・181・208・257 行の 5 件。写す元の関数: 同じファイルの `getAddDone`（29 行）・`setAddDone`（34 行）・`viewState`（42 行）・`cursorInLine`（50 行）・`boxPoint`（62 行）・`clickBox`（76 行）・`waitFileHas`（84 行）・`clickInFrame`（101 行）・`cursorAtInnerTask`（121 行）。修飾キーつきのクリックは `tests/obs-e2e/source-mode.e2e.ts` 107〜118 行の `ctrlClick`（`browser.actions([key.down(CTRL)…, pointer…])`。`CTRL` は 19 行）。
- 設定のキー: `askGoalOnStart`（`src/settings/settings.ts` 47 行。既定 ON。作業中に入るとゴールを聞く）・`parser.stateCycle`（既定 `['todo','doing','waiting','done','later','cancelled','planning']`。markdownParser `src/settings.ts` 31 行）・`parser.addDoneOnCheck`（今の spec の `getAddDone`）。
- ほかの AI が実機 E2E を動かしていない（`ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。`pgrep -fa "wdio run"` は動かしたシェル自身に一致して 0 にならないので使わない）。

**今の状態（2026-11-30 に確かめた）**: `check-cycle.e2e.ts`（267 行）の場面: AC1 箱 3 回で `[>]→[x]→[ ]`（148 行）・AC2 addDone ON で 2 回目に @DONE が入り 3 回目で消える（159 行）・AC3 Alt+Q 3 回（ライブプレビューとソースモード。181 行）・AC4 差し込みの中で Alt+Q 3 回（208 行）・AC5 待ちの箱のクリックで `[>]`・タスクでない行の Alt+Q で変わらない（257 行）。md は `循環の確かめ.md`（`- [ ] 循環の試験`・`- [!] 待ちの試験`・`ふつうの行`）・`案件/循環元.md`・`会議/循環試験.md`（14〜16 行）。

**すること**（置き換えの表のとおり。ファイル名は `check-cycle.e2e.ts` のまま、`describe` の名前を「完了の切り替え・Ctrl＋クリック・Alt+Q・@DONE の設定（Obsidian の実機）」に、1〜4 行のコメントを新しい動きに直す）:

| 前の場面 | 新しい場面 | 理由 |
|---|---|---|
| AC1 箱 3 回で `[>]→[x]→[ ]`・@DONE なし | 新 AC1 箱 2 回で `[ ]→[x]→[ ]`・@DONE なし・`mw-state-flash` が 0 個 | 箱のクリックが完了の切り替えになった |
| AC2 ON で 2 回目に @DONE・3 回目で消える | 新 AC2 ON で 1 回目 `[x]` と `  - @DONE: <今日>`・2 回目 `[ ]` で @DONE が消える | 同上（@DONE の決まりは今のまま） |
| AC3 Alt+Q 3 回（ライブ・ソース） | 新 AC3 Alt+Q 2 回で `[ ]→[x]→[ ]`（ライブ・ソースの両方。ライブでは 1 回目に `mw-state-flash` に「完了」） | Alt+Q が完了の切り替え（TASK-113） |
| AC4 差し込みの中で Alt+Q 3 回 | 新 AC4 差し込みの中で Alt+Q 2 回で元のファイルが `[x]→[ ]` | 同上 |
| AC5 待ちのクリックで `[>]`・タスクでない行の Alt+Q | 新 AC5 待ち `[!]` の箱のクリックで `[x]`・タスクでない行の Alt+Q で md が変わらない | 完了以外は完了へ（質問-504） |
| （なし） | 新 AC6 Ctrl＋クリックで設定の順に 1 つ進む・名前・カーソル 1 つ・タブが増えない | 要望の Ctrl＋クリック |
| （なし） | 新 AC7 設定の順を変えると Ctrl＋クリックもその順 | 「設定の順」の確かめ |
| （なし） | 新 AC8 Shift＋クリックでは md が変わらない | 修飾キーの場合分け |

- before: 今の before に足して、`askGoalOnStart` と `parser.stateCycle` を控え、`askGoalOnStart = false`・`stateCycle` を既定の 7 つの順に入れて `applySettings()`（仮定 ①）。after で控えに戻す。
- 新 AC6（利用者の操作と見える結果）: `- [ ] 循環の試験` の箱を Ctrl＋クリック（`ctrlClick(boxPoint(...))`）→ ファイルが `- [>] 循環の試験`、`.workspace-leaf.mod-active [data-testid="mw-state-flash"]` の字が「作業中」を含む。もう一度 Ctrl＋クリック → `- [!] 循環の試験`・字が「待ち」を含む。押した後: `app.workspace.activeEditor.editor.listSelections().length === 1`、`app.workspace.getLeavesOfType('markdown').length` が押す前と同じ、`循環の確かめ.md` の中身が `[c]` の 1 文字のほかは押す前と同じ。最後に Alt+Q で `[x]` → もう一度で `[ ]` に戻しておく。
- 新 AC7: `parser.stateCycle = ['todo', 'done']` にして `applySettings()` → `- [ ] 循環の試験` の箱を Ctrl＋クリック → `- [x] 循環の試験`。後で既定の順に戻す。
- 新 AC8: Shift を押したまま箱をクリック（`ctrlClick` と同じ形で `SHIFT = ''`）→ 1 秒待ってもファイルが変わらない（`browser.waitUntil` で 1000ms の間 `readVaultFile` が同じであることを 100ms ごとに確かめる形。固定の `pause` を使わない）。
- 単独で動かす → 実機 E2E の全件を 1 回（doc-31 の 5.2）。

**データの流れ**: マウスの mousedown（箱 `mw-state`）→ markdownEditor の `pressBox`（Ctrl/⌘ なし＝`toggleDoneAtLine`、あり＝`cycleStateAtLine`）→ md の `[c]` → Obsidian の保存 → `readVaultFile` で見える。Alt+Q → コマンド `cycle-check` → `toggleDoneCommand()`。

**場合分け**: Ctrl＋クリックで新しいタブが開いた・カーソルが 2 つになった・md の文字が 2 か所変わった → Obsidian が Ctrl＋mousedown を拾っている（markdownEditor の箱の側の直し）。src を直さず、`## コミュニケーション` に `お知らせ` で場面と値を書いて止まる。修飾キーが効かない（Ctrl＋クリックが普通のクリックになり `[x]` になる）→ WebDriver の送り方の問題の見込み。7 か条の 5 のとおり、`source-mode.e2e.ts` の Ctrl＋クリックの場面が通るかを 1 回だけ確かめ、通らなければ止まって報告。

**守ること**: 置き換えは消して弱めない（前の 5 場面の確かめの数を下げない。表を実装メモに写す）。操作は利用者の入口（マウス・キー）。設定の値の直書きは before・after だけ。固定の待ちで結果を待たない。`main.js`・`styles.css` はコミットしない。ほかのリポジトリを直さない。

**範囲の外**: ゴールを聞く窓（`askGoalOnStart` ON のとき。Alt+S と同じ部品の動きで、この計画の範囲の外。確認手順の項目 119 の既知の制限に書く＝TASK-116）。Mac の ⌘＋クリック（実機 E2E は Windows・Linux の Ctrl だけ。⌘ は markdownEditor のデモで確かめ済み）。差し込み・会議メモ（TASK-115）。

**テストの例**: 新 AC1: クリック 1 回 → `循環の確かめ.md` に `- [x] 循環の試験`、2 回 → `- [ ] 循環の試験`、`@DONE` を含まない。新 AC6: `- [ ]` → Ctrl＋クリック → `- [>]`・「作業中」→ `- [!]`・「待ち」、選択の数 1。新 AC7: `['todo','done']` で `- [ ]` → `- [x]`。

**読むカード**: governance-005 の T0・T4・T5・T6（置き換えは T4 の「消して弱めない」）。

**参照**: モック 3。doc-31 の 2 章（質問-503〜505・仮定 3・4）・M64。markdownEditor doc-31 の M59・TASK-89（`pressBox`・`toggleDoneAtLine`・`cycleStateAtLine`）。TASK-86（今の `check-cycle.e2e.ts` を作った task）。前回の確認手順の項目 26・27（置き換えの対象。TASK-116）。

**計画 AI の仮定**: ①Ctrl＋クリックで作業中に入るとゴールを聞く窓が出るので、E2E では `askGoalOnStart` を OFF にして確かめる。②Ctrl＋クリックの順は、オーナーの設定がどうであれ before で既定の順に入れて確かめる（新 AC7 で設定の順に従うことを別に確かめる）。③Alt+Q も完了の切り替え（質問-503 B。要望に無い。オーナーの確認項目）。

**難易度**: 実装 4 ／ レビュー 5。**推奨モデル**: 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）（実機のマウスと修飾キー）。**ビルド**: ほかのリポジトリはしない。このリポジトリは `test:obs` の中の分だけ（コミットしない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] 利用者が箱をクリックすると md が - [ ] → - [x]、もう一度で - [ ] になり、@DONE の行は入らない（addDoneOnCheck OFF。新 AC1）
- [x] #2 [実機 E2E] 箱のふつうのクリックでは mw-state-flash が 0 個
- [x] #3 [実機 E2E] addDoneOnCheck ON で箱をクリックすると - [x] と @DONE: <今日> の行が入り、もう一度のクリックで - [ ] になり @DONE の行が消える（新 AC2）
- [x] #4 [実機 E2E] カーソルをタスクの行に置いて Alt+Q を押すと - [ ] → - [x] → - [ ]（ライブプレビュー。新 AC3）
- [x] #5 [実機 E2E] ソースモード（Ctrl+Q）でも Alt+Q で - [ ] → - [x] → - [ ]（新 AC3）
- [x] #6 [実機 E2E] 差し込みの中のタスクで Alt+Q を押すと、元のファイル（案件/循環元.md）が - [x]、もう一度で - [ ] になる（新 AC4）
- [x] #7 [実機 E2E] 待ち（- [!]）の箱をクリックすると - [x] になる（新 AC5）
- [x] #8 [実機 E2E] タスクでない行（ふつうの行）で Alt+Q を押しても md が変わらない（新 AC5）
- [x] #9 [実機 E2E] 利用者が箱を Ctrl＋クリックすると、既定の順で - [ ] → - [>]、もう一度で - [!] になる（新 AC6）
- [x] #10 [実機 E2E] Ctrl＋クリックのたびに mw-state-flash の字が「作業中」「待ち」を含む（新 AC6）
- [x] #11 [実機 E2E] Ctrl＋クリックの後、editor.listSelections() が 1 つで、markdown の leaf の数が押す前と同じ（新 AC6）
- [x] #12 [実機 E2E] 設定 parser.stateCycle を ['todo','done'] にすると、Ctrl＋クリックで - [ ] → - [x]（新 AC7）
- [x] #13 [実機 E2E] Shift＋クリックでは 1 秒の間 md が変わらない（新 AC8）
- [x] #14 [記録] 前の AC1〜5 → 新しい AC1〜8 の置き換えの表が実装メモにあり、before・after で askGoalOnStart・stateCycle・addDoneOnCheck を控えの値に戻している
- [x] #15 [全件] 実機 E2E の全件を 1 回動かし、落ちた spec は doc-31 の 5.3 のとおり扱った（include-mode 場面 1 は TASK-115 の置き換えの対象として書く）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7か条: 1 パイプなし・ログ出力 2 編集は編集ツールだけ 3 1回に1つ・関係1件だけ 4 同じ失敗2回で止めて原因1行 5 別プログラム絡みは直接確認 6 目安時間 7 長い出力を取り込まない。目安 40 分（開始 20:37）
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
置き換え表（前→新）: AC1 箱3回[>]→[x]→[ ] → 新AC1 箱2回[ ]→[x]→[ ]・flash0個 / AC2 ON2回目で@DONE → 新AC2 ON1回目で[x]と@DONE・2回目で消える / AC3 Alt+Q3回 → 新AC3 Alt+Q2回（ライブ・ソース、ライブ1回目flash「完了」） / AC4 差し込みAlt+Q3回 → 新AC4 2回 / AC5 待ち→[>] → 新AC5 待ち→[x]・非タスク行不変 / 新AC6 Ctrl+クリック（[>]『作業中』→[!]『待ち』・選択1・leaf数不変）/ 新AC7 stateCycle=[todo,done] / 新AC8 Shift+クリック1秒不変。before で askGoalOnStart=false・stateCycle既定7つ・addDone=OFF、after で控えに戻す。仮定: flash は1秒で消えるので waitFlash(50ms間隔)を操作直後に置く。Ctrl は \uE009、Shift は \uE008。1回目の実行で AC3 が flash 待ち遅れで失敗し、ソースモードのまま AC6・7 も連鎖失敗（原因: flash 待ちをファイル待ちの後に置いた）。直して 8/8。全件: 51 spec 通過・1 失敗（include-mode 場面1: 枠の見た目。TASK-115 の置き換え対象）。前回 52/52。Ctrl+クリックで Obsidian が別動作を拾うことはなかった。

レビュー（合格）: 新AC1〜8は task のACの事実を確かめている。AC8は Shift＋クリック後に100ms間隔で1秒 readVaultFile を比べ、変化があれば落ちる（modClick は AC6 の Ctrl で動作実証済み）。置き換えで期待は弱まっていない（AC1〜5は完了の切り替えへ、場面数は5→8）。before で askGoalOnStart・stateCycle・addDone を控え after で戻す（他 spec への影響なし）。waitFlash は flash（1秒で消える）を50ms間隔で先に待つだけで、確かめる内容（字が作業中・待ち・完了を含む）は同じ。全件 51/52（失敗は include-mode 場面1＝TASK-115 の対象）で AC15 と合う。M64 の最後の全件は TASK-115 のあと。コミットは governance・main.js・styles.css・dist を含まず、build 不実行。署名 Opus 5.5。指摘: 任意のみ（AC6 の2回目の Ctrl＋クリック後は、md 全体の差の確認なし）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
check-cycle.e2e.ts を新AC1〜8に置き換え。単独 8/8、全件 51/52（include-mode 場面1 のみ失敗＝TASK-115 対象）。
<!-- SECTION:FINAL_SUMMARY:END -->
