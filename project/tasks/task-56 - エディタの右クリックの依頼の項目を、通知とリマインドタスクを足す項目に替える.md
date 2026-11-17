---
id: TASK-56
title: エディタの右クリックの依頼の項目を、通知とリマインドタスクを足す項目に替える
status: Done
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 11:37'
labels:
  - editor
  - 'review:approved'
milestone: m-14
dependencies:
  - TASK-55
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/bridge/menu.ts
  - src/obsidian/commands.ts
  - src/bridge/commands.ts
  - src/obsidian/editor-commands.ts
priority: medium
ordinal: 56000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの決定（2026-11-16）: 「依頼や待ちタスクを特別視せず、通知で設定する。『依頼した』『受け取った』ボタンは廃止し、『リマインダーを追加』『リマインドタスクの追加』ボタンを設置（依頼に限らず全タスク行で表示する）」。markdownParser の M10 で、`requestAction`・`RequestButton` がなくなり、`addNotify`・`addReminderTask` ができた。markdownEditor の M14 で、ボタンと、コマンド `addNotifyAtCursor(view)`・`addReminderTaskAtCursor(view)` ができた。このリポジトリの、右クリックのメニューとコマンドを合わせる。改修プラン（版 2）の 5 章 E2 の「変える場所」。

**今の状態（2026-11-16 に確かめた）**: `src/bridge/menu.ts`: `MenuAction` に `{ type: 'request'; button: RequestButton }`。`REQUEST_BUTTONS`（依頼した・催促した・返事あり・受け取った）。`menuEntriesForLine()` は、タスクの行で、`プロパティ`・`種類 ▸`・`状態 ▸` のあと、`item.kind === 'request'` のときだけ、依頼の 4 つを足す（66〜68 行目）。`RequestButton` を `mywork-md-parser` から import している（なくなったので、型のエラーになる）。メニューの項目を実行する所は `src/obsidian/commands.ts`（`type: 'request'` の分岐）。

**変えること**:
1. `src/bridge/menu.ts`:
   - `MenuAction` から `{ type: 'request'; … }` を消し、`{ type: 'addNotify' }` と `{ type: 'addReminderTask' }` を足す。
   - `REQUEST_BUTTONS` と、`RequestButton` の import を消す。
   - `menuEntriesForLine()`: タスクの行（`item.role === 'task'`）で、**種類に関係なく**、状態が終わっていない（`STATES[item.state].closed` が false。designTokens）とき、`状態 ▸` の後ろに、次の 2 つを足す。`##会議` の `会議メモを作る` は、その後ろ（今の位置のまま）。

     | label | action |
     |---|---|
     | `通知を追加` | `{ type: 'addNotify' }` |
     | `リマインドタスクを追加` | `{ type: 'addReminderTask' }` |
2. `src/obsidian/commands.ts`（メニューの項目を実行する所）: `addNotify` → markdownEditor の `addNotifyAtCursor(cm)`、`addReminderTask` → `addReminderTaskAtCursor(cm)`（`cm` は、そのエディタの `EditorView`。右クリックした行に、カーソルを置いてから呼ぶ。今の `request` の分岐が、行をどう渡しているかに合わせる）。`request` の分岐を消す。
3. コマンド（コマンドパレット。`src/bridge/commands.ts` と、登録する所）: 2 つ足す。

   | id | 名前 | 動き |
   |---|---|---|
   | `add-notify` | `通知を追加` | 今のエディタで `addNotifyAtCursor`。タスクの行でなければ、`new Notice('タスクの行で使ってください')` |
   | `add-reminder-task` | `リマインドタスクを追加` | 同じく `addReminderTaskAtCursor` |
   - 依頼のボタンのためのコマンド・キーがあれば、消す（`grep -rn "request\|依頼した\|催促した\|返事あり\|受け取った" src` で探す。`##依頼` の種類（`kind === 'request'`）・状態の名前（`stateLabel`）は、消さない）。
4. `plugin.lastClip` など、依頼とは関係のないものは、触らない。

**場合分け**:
- `##依頼` のタスク（待ち）: `プロパティ`・`種類`・`状態`・`通知を追加`・`リマインドタスクを追加`（依頼の 4 つは出ない）。
- ふつうの作業のタスク: 同じ 5 つ。
- `##会議` のタスク: 5 つの後ろに `会議メモを作る`。
- 完了・中止のタスク: `プロパティ`・`種類`・`状態` だけ（通知の 2 つは出ない）。
- ふつうの項目・見出し・わからない の行・空白の行: 今のまま。
- ソースモード: 右クリックのメニューとコマンドは、同じに使える（ボタンは出ないが、メニューは出る）。

**守ること**: `プロパティ`・`種類 ▸`・`状態 ▸`・`解決にする`・`しまう`・`自分のファイルにする`・`テンプレートを入れる`・`会議メモを作る` の並びと動きを変えない。md に書く文字は、markdownParser の関数が作る（ここで組み立てない）。

**範囲の外**: エディタの行に出るボタン（markdownEditor の M14）。`@通知` を知らせること（TASK-57）。

**期待が変わる既存のテスト**: `tests/unit/menu.test.ts`（依頼の 4 つの期待を、通知の 2 つに。「依頼でないタスクには出ない」を「どのタスクにも出る。完了には出ない」に）。`tests/obs-e2e/commands.e2e.ts`（依頼のボタン・項目を使う場面）。

**テストの例**（`tests/unit/menu.test.ts`）:
- `- [!] A さんへ確認 ##依頼` の行 → label の並びが `['プロパティ', '種類', '状態', '通知を追加', 'リマインドタスクを追加']`。
- `- [ ] 資料を作る` → 同じ並び。
- `- [x] 終わった` → `['プロパティ', '種類', '状態']`。
- `- [ ] 定例 ##会議` → 最後が `会議メモを作る`、その前が `リマインドタスクを追加`。

**E2E の場面**（`tests/obs-e2e/commands.e2e.ts`）:
1. 作業のタスクの行を右クリック → `通知を追加` を選ぶ → その行の下に `- @通知: <1 営業日後の始業時刻>` が入る。
2. コマンドパレットで `リマインドタスクを追加` → 子のタスク `リマインド ##リマインド` と `@実施日時` が入る。
3. メニューに、`依頼した`・`催促した`・`返事あり`・`受け取った` がない。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 タスクの行（終わっていないもの）の右クリックに、種類に関係なく、`通知を追加`・`リマインドタスクを追加` が、`状態` の後ろに出る（単体 `menu.test.ts`）
- [x] #2 完了・中止のタスクには、2 つが出ない（単体）
- [x] #3 `通知を追加` で `@通知` の行、`リマインドタスクを追加` で子のリマインドのタスクが、md に入る（実機の E2E）
- [x] #4 コマンドパレットに `通知を追加`・`リマインドタスクを追加` があり、タスクでない行では「タスクの行で使ってください」が出る（実機の E2E）
- [x] #5 `grep -rn "RequestButton\|requestAction\|依頼した\|催促した\|返事あり\|受け取った" src` が 0 件
- [ ] #6 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7 か条（governance-001）:
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツールだけ。sed -i・cat >・python のヒアドキュメントで書かない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 実装を始めるとき date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力を取り込まない（git diff --stat・grep -l・grep -c を使う）。

目安 45 分（開始 19:48）

計画:
- 「変えること 1」は M14 で入っている（menu.ts・obsidian/commands.ts のメニューの項目・menu.test.ts）。ここでは残りだけ。
- 変えるファイル: src/bridge/commands.ts（COMMAND_DEFS に add-notify・add-reminder-task を足す。キーなし・scope editor）、src/obsidian/commands.ts（EDITOR_PLUGIN_COMMANDS に 2 つの動き。タスクの行でなければ Notice『タスクの行で使ってください』）、tests/unit/commands.test.ts（2 件の id と scope）、tests/obs-e2e/commands.e2e.ts（新しい describe。専用のファイルで：右クリック → 通知を追加、コマンドパレットのリマインドタスク、タスクでない行の Notice）。
- 順番: (1) COMMAND_DEFS と単体 (2) obsidian/commands.ts の動き（check） (3) 実機 E2E（専用ファイル）(4) 文字列の grep（AC5）(5) 受け入れ基準。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（2026-11-17）:
- 「変えること 1」（menu.ts・obsidian/commands.ts のメニューの項目・menu.test.ts）は M14 で入っていた。この実装で足したのは残り：
  - src/bridge/commands.ts: COMMAND_DEFS に add-notify（通知を追加）・add-reminder-task（リマインドタスクを追加）を足した（scope editor・キーなし。doc-20 の 1.3 の表には、まだ書いていない。doc の直しは TASK-57 の AC6）。
  - src/obsidian/commands.ts: EDITOR_PLUGIN_COMMANDS に 2 つの動き。markdownEditor の addNotifyAtCursor・addReminderTaskAtCursor の戻り値が false（タスクの行でない）のとき、『タスクの行で使ってください』の Notice。
- 判断: 右クリックの項目は、M14 のコードのまま（menuEntriesForLine が種類に関係なく終わっていないタスクに出す）。この task では変えていない。
- テスト: 単体 commands.test.ts（id・scope・キーなし）6 件、menu.test.ts 9 件通過。実機 tests/obs-e2e/commands.e2e.ts 14 件通過（新しい describe『通知とリマインドタスク（TASK-56）』の 4 件を含む）。新しく書いた E2E は 3 回通した（governance-005）。
- AC5: grep -rn 'RequestButton|requestAction|依頼した|催促した|返事あり|受け取った' src が 0 件。
- 未了: 全件の実行は M15 の最後にまとめて 1 回（TASK-57 の後）。

レビュー後の直し（レビュー-001 の任意 001・2026-11-17。Done のまま）:
- 完了・中止のタスクでは、コマンド「通知を追加」「リマインドタスクを追加」も足さない（右クリックと同じ条件）。判定は src/bridge/menu.ts の notifyTargetAt（task／closed／none）。closed のときは『終わったタスクには使えません』を出し、md は変えない。タスクでない行は、従来どおり『タスクの行で使ってください』。
- 確かめ: 単体 menu.test.ts（notifyTargetAt の 3 件）13 件通過。実機 commands.e2e.ts（終わったタスクの場合を 1 件足した）を 3 回通した。全件は M15 の最後に 1 回。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
最終要約（TASK-56・2026-11-17）:
- したこと: 「変えること 1」（右クリックの依頼の項目を 通知を追加・リマインドタスクを追加 に替えた）は M14 で入っていたので、残りをした。コマンド add-notify（通知を追加）・add-reminder-task（リマインドタスクを追加）を COMMAND_DEFS に足し、Obsidian 側で markdownEditor の addNotifyAtCursor・addReminderTaskAtCursor を呼ぶ。タスクの行でないときは『タスクの行で使ってください』を出す。
- 確かめ方（コマンドと結果）: npm run test:unit（menu.test.ts 10 件・commands.test.ts 6 件を含む全件は M15 の最後に実施）。tests/obs-e2e/commands.e2e.ts 14 件を 3 回通した（新しい describe の 4 件を含む）。grep（AC5）0 件。
- 基準とテストの対応: AC1・AC2 → menu.test.ts（##会議 の場合を 1 件足した）。AC3・AC4 → commands.e2e.ts の『通知とリマインドタスク（TASK-56）』。AC5 → grep。AC6 → M15 の最後の全件。
- 仕様から外れた判断: 通知の 2 つのコマンドにキーは付けない（task に指定がない）。
- 残っていること: 全件の実行（M15 の最後）。doc-20 の 1.3 の表に 2 つのコマンドを書く直しは TASK-57 の AC6 で行う。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 20:15・M15）

- 判定: 合格
- 見たもの: `git show 1a2c2f3`（src/bridge/commands.ts・src/obsidian/commands.ts・tests/unit/commands.test.ts・tests/unit/menu.test.ts・tests/obs-e2e/commands.e2e.ts）。src/bridge/menu.ts の menuEntriesForLine（:52-61）。markdownEditor の src/remind/remind.ts（addNotifyAtCursor は taskAt（role が task で raw でない）だけを見て動く）。`npm run test:unit` 34 ファイル・428 件通過（/tmp/ai-rv15-unit.log）。`npm run check` 終了コード 0（/tmp/ai-rv15-check.log）。`grep -rn "RequestButton\|requestAction\|依頼した\|催促した\|返事あり\|受け取った" src` が 0 件（AC5）。
- まとめ: AC1・AC2（単体）・AC5 を満たす。AC3・AC4 の実機（commands.e2e.ts）はレビューでは走らせていない。実装 AI が 3 回通した記録があり、確かめ方は最終報告に書いた。「変えること 1」の M14 先行分と、残りの分けは お知らせ-001 と実装メモのとおり。任意 1 件（001）。AC6 の全件は TASK-57 の記録（30/30）で確かめた。

#### 001 コマンド「通知を追加」が、完了・中止のタスクでも動くことについて（任意）

- 問題（場所・事実）: 右クリックの項目は、終わったタスクに出さない（src/bridge/menu.ts:55-60）。ところがコマンド `add-notify` は、カーソルのタスクが終わっているかを見ない。markdownEditor の src/remind/remind.ts の `taskAt` は role と raw だけを見るので、完了のタスクにも `@通知` の行が入る。TASK-57 の決まりでは、完了・中止のタスクの `@通知` は知らせない・数えないので、入っても効かない。
- 根拠: task の説明は、コマンドの動きを「カーソルのタスクに通知を足す」とだけ書き、終わったタスクの扱いは書いていない。
- 直し方（案）: src/obsidian/commands.ts の EDITOR_PLUGIN_COMMANDS の 2 つで、カーソルの行のタスクが終わっていれば（`STATES[state].closed`）、何もせず Notice を出す。または、右クリックと同じく終わったタスクでは動かさない、とオーナーに決めてもらう（決めるまでは、このまま仮定で進めてよい）。
- 見送ってよい理由: 右クリックでは出ないので、通常の操作では起きにくい。ほかの AC には影響しない。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

### レビュー-002（2026-11-17 21:00・M15）

- 判定: 合格
- 見たもの: 0ce1937（完了・中止のタスクでは通知のコマンドも足さない）。src/bridge/menu.ts の `notifyTargetAt`（右クリックの条件と同じ。item.state が null なら task）、src/obsidian/commands.ts の `runNotifyCommand`（closed は「終わったタスクには使えません」、タスクでない行は「タスクの行で使ってください」）。tests/unit/menu.test.ts の notifyTargetAt の 3 件。`npm run test:unit` 34 ファイル・433 件通過（/tmp/ai-rv15b-unit.log）。`npm run check` 終了コード 0（/tmp/ai-rv15b-check.log）。実機 `commands.e2e.ts` 15 件通過（/tmp/ai-obs-rv15b-commands.log）。
- まとめ: 前回の 001（完了・中止のタスクのコマンド）を、直したところで確かめて OK。単体（notifyTargetAt の 3 場合）と実機（終わったタスクで md が変わらないこと）の両方で確かめた。「通知を追加」の右クリックと、コマンドの条件が同じになった。前回の AC3・AC4 も、実機の記録（15 件）で通過を確かめた。

#### 001 完了・中止のタスクでコマンドが動くことについて（OK）

- 確かめた: `runNotifyCommand` が、closed のとき足さずに知らせる。実機の「終わったタスクでコマンド『通知を追加』を使うと、『終わったタスクには使えません』が出て、md は変わらない」が通った。
- 見送りの理由（実装側）: なし。直しは任意の提案どおり。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 0ce1937。`notifyTargetAt`（task／closed／none）を足し、コマンドでも終わったタスクには足さない。単体 3 件・実機の 1 場合で確かめた。
- 確認: レビュー-002 で OK。

## コミュニケーション

### お知らせ-001（M14 で「変えること 1」を先に入れた・2026-11-17）
- 内容: markdownParser の M10 で `RequestButton`・`requestAction` が消えたため、M14 の最初の `npm run check` が通らなかった。型とビルドを通すために、この task の「変えること 1」の部分だけを、M14 の TASK-51 で先に入れた。
- 入れたもの: `src/bridge/menu.ts`（`MenuAction` の `request` を消し `addNotify`・`addReminderTask` を足した。`REQUEST_BUTTONS` と `RequestButton` の import を消した。終わっていないタスクに、種類に関係なく `通知を追加`・`リマインドタスクを追加` を `状態` の後ろに出す）、`src/obsidian/commands.ts`（メニューの項目の実行を `addNotifyAtCursor`・`addReminderTaskAtCursor` にした。型を通すために必要だったので、変えること 2 のうちメニューの項目の実行の部分も入れた）、`tests/unit/menu.test.ts`（期待を直した）。
- 入れていないもの: コマンドパレットの `通知を追加`・`リマインドタスクを追加`（変えること 3）・実機の E2E（`commands.e2e.ts` の依頼の場面）・`grep` の確かめ（AC5）・文書。これらはこの task で行ってください。
