---
id: TASK-56
title: エディタの右クリックの依頼の項目を、通知とリマインドタスクを足す項目に替える
status: To Do
assignee: []
created_date: '2026-11-16 14:00'
labels:
  - 'review:unreviewed'
  - editor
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
- [ ] #1 タスクの行（終わっていないもの）の右クリックに、種類に関係なく、`通知を追加`・`リマインドタスクを追加` が、`状態` の後ろに出る（単体 `menu.test.ts`）
- [ ] #2 完了・中止のタスクには、2 つが出ない（単体）
- [ ] #3 `通知を追加` で `@通知` の行、`リマインドタスクを追加` で子のリマインドのタスクが、md に入る（実機の E2E）
- [ ] #4 コマンドパレットに `通知を追加`・`リマインドタスクを追加` があり、タスクでない行では「タスクの行で使ってください」が出る（実機の E2E）
- [ ] #5 `grep -rn "RequestButton\|requestAction\|依頼した\|催促した\|返事あり\|受け取った" src` が 0 件
- [ ] #6 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## コミュニケーション

### お知らせ-001（M14 で「変えること 1」を先に入れた・2026-11-17）
- 内容: markdownParser の M10 で `RequestButton`・`requestAction` が消えたため、M14 の最初の `npm run check` が通らなかった。型とビルドを通すために、この task の「変えること 1」の部分だけを、M14 の TASK-51 で先に入れた。
- 入れたもの: `src/bridge/menu.ts`（`MenuAction` の `request` を消し `addNotify`・`addReminderTask` を足した。`REQUEST_BUTTONS` と `RequestButton` の import を消した。終わっていないタスクに、種類に関係なく `通知を追加`・`リマインドタスクを追加` を `状態` の後ろに出す）、`src/obsidian/commands.ts`（メニューの項目の実行を `addNotifyAtCursor`・`addReminderTaskAtCursor` にした。型を通すために必要だったので、変えること 2 のうちメニューの項目の実行の部分も入れた）、`tests/unit/menu.test.ts`（期待を直した）。
- 入れていないもの: コマンドパレットの `通知を追加`・`リマインドタスクを追加`（変えること 3）・実機の E2E（`commands.e2e.ts` の依頼の場面）・`grep` の確かめ（AC5）・文書。これらはこの task で行ってください。
