---
id: TASK-23
title: カレンダーの右クリックで写す md の文字・貼ったときの字下げ・今日やるから選ぶ・持ち越しの操作を作る
status: Done
assignee: []
created_date: '2026-11-09 13:11'
updated_date: '2026-11-11 12:10'
labels:
  - calendar
  - 'review:approved'
milestone: m-2
dependencies:
  - TASK-8
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-6-light.png
priority: high
type: task
ordinal: 23000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 空いた時間の右クリックで、新しく入れるものは md に直接書かず、その時間を表す md の文字を写す。貼った場所の字下げに合わせ、カーソルを題の位置に置く（元の spec の A1 の 12〜14）。持ち越しは 3 つの操作で片付ける（A1 の 7）。

**今の状態**: TASK-8 で、ドラッグ・チェック・題を押すが md につながっている。

**変える場所**:
- `src/bridge/clip.ts`（新規。純粋）：doc-21 の 3.4 の `clipText`・`pasteAdjust`。
- `src/obsidian/views/CalendarView.ts`：`contextMenu(target)` が doc-20 の 1.6 の項目を返す（空いた時間：写す 5 つと「今日やるから選んで入れる…」。予定：会議・ICS の予定なら「会議メモを作る」（この task では Notice「準備中です」。TASK-14 で中身）。今日やるの行で持ち越し（`carriedDays ≥ 1`）なら「日を選ぶ…」「予定から外す」。今日やるの見出し：「持ち越しをまとめて外す」）。写すのは `navigator.clipboard.writeText(clipText(…))` と、プラグインの中の「最後に写した文字」（`lastClip`）を残す。
- `src/obsidian/paste.ts`（新規）：`app.workspace.on('editor-paste', (evt, editor) => …)` で、`evt.clipboardData.getData('text/plain')` を `pasteAdjust(text, lastClip, <カーソルの行の、カーソルより前の文字>)` に渡し、null でなければ `evt.preventDefault()` して `editor.replaceSelection(結果の text)`、カーソルを `cursorOffset` の位置へ。
- `src/obsidian/modals/pick-today.ts`（今日やるの一覧）・`pick-day.ts`（日付を 1 つ選ぶ。markdownEditor の日付ピッカーではなく、Obsidian の `Modal` に `<input type="date">` と「決める」ボタン）・`confirm.ts`（確かめの画面。文と「消す」「やめる」）（新規）。
- 持ち越しを外す：markdownParser の `setProperty(…, 'schedule', null)`。まとめて外すときは、`todayEntries` の `carriedDays ≥ 1` のものを、ファイルごとに 1 つの変更の一覧にまとめて `applyToFile`。
- テスト（新規）：`tests/unit/clip.test.ts`・`tests/obs-e2e/calendar-menu.e2e.ts`。

**貼ったときの表**（`pasteAdjust(pasted, lastClip, before)`。`before` はカーソルの行の、カーソルより前の文字）:

| # | pasted と lastClip | before | 結果 |
|---|---|---|---|
| 1 | 同じ（作業の行の 2 行の文字） | `'  '`（空白 2 つ） | text は 2 行目の頭に `'  '` を足したもの、cursorOffset は 1 行目の `- [ ] ` の後（6） |
| 2 | 同じ（会議の行の 3 行の文字） | `''` | text は元のまま、cursorOffset は `- [ ] ` の後（6。`##会議` の前の空白の位置） |
| 3 | 違う（ほかの文字を貼った） | どれでも | null（ふつうに貼る） |
| 4 | 同じ | `'- メモ '`（空白でない文字がある） | null（行の途中には合わせない。ふつうに貼る） |

**範囲の外**: 会議メモを作る（TASK-14）。日付ピッカーの部品を使うこと（作らない）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-21（構成） の「3.4 bridge/*.ts（純粋）」**

```ts
// calendar.ts
export function toCalendarItems(index: VaultIndex, range: { from: string; to: string }, clock: Clock, ics: IcsEvent[], settings: MyworkSettings): CalendarItem[]
export function calendarMoveToChanges(index: VaultIndex, id: string, to: MoveTarget): { path: string; changes: TextChange[] } | null
// gantt.ts
export function toGanttRows(index: VaultIndex, mode: { type: 'project'; project: ProjectNode } | { type: 'shelf'; path: string }, clock: Clock): GanttRow[]
export function ganttSpanToChanges(index: VaultIndex, id: string, target: 'plan' | 'schedule', span: GanttSpan): { path: string; changes: TextChange[] } | null
// kanban.ts
export function toKanbanCards(index: VaultIndex, clock: Clock): KanbanCard[]
// dashboard.ts
export function toBoardVM(index: VaultIndex, clock: Clock, settings: MyworkSettings): BoardVM
export function toNowVM(index: VaultIndex, clock: Clock): NowVM
export function toMyViewVM(index: VaultIndex, clock: Clock, settings: MyworkSettings, current: string, conditions: QueryConditions): MyViewVM
export function toWeeklyVM(index: VaultIndex, clock: Clock): WeeklyVM
export function conditionsFromVM(c: ConditionVM[]): QueryConditions
// clip.ts
export type ClipKind = 'work' | 'meeting' | 'block' | 'remind' | 'quickSlot'
export function clipText(kind: ClipKind, slot: { date: string; start: string; end: string }): string   // doc-20 の 1.6 の表
export function pasteAdjust(pasted: string, lastClip: string | null, lineIndent: string): { text: string; cursorOffset: number } | null
// time.ts
export function toCalTime(v: TimeValue, role: CalRole): CalTime
export function fromMoveTarget(t: MoveTarget): TimeValue
export function toGanttSpan(v: TimeValue): GanttSpan
export function fromGanttSpan(s: GanttSpan): TimeValue
```

- id の決め方：`CalendarItem.id`・`GanttRow.id`・`KanbanCard.id`・`TaskVM.id` は `taskKey`（`<path>#<line>`）。期限の予定（`deadline`・`deadlineChip`）は `<path>#<line>#due`。繰り返しの回は `<path>#<line>#<日付>`。会議メモの見出し 1 の予定は、見出しの行の番号で `<path>#<line>`。ICS の予定は `ics:<UID>#<始まり>`。`line` はいつも 0 始まり。
- 書き換えるときは、id のパスと行で項目を探し、その行の題が `TaskId.title` と違えば（行がずれた）、同じファイルの中で同じ題のタスクを探し直す（なければ「タスクが見つかりませんでした」を出して何もしない）。

**写し：doc-20（spec） の「1.6 カレンダーの右クリックで写す md の文字（元の spec の A1 の 12・モック 6・B1 の 1・C2 の 1）」**

選んだ時間を `@実施日時` にした、次の文字をクリップボードに写し、「写しました。貼りたい md の場所で Ctrl+V」を 3 秒出す（Obsidian の `Notice`）。

| メニューの項目 | 写す文字（例：11/11 16:00〜16:30） |
|---|---|
| 作業の行を写す | `- [ ] \n  - @実施日時: 2026-11-11T16:00/16:30` |
| 会議の行を写す | `- [ ]  ##会議\n  - @実施日時: 2026-11-11T16:00/16:30\n  - @関係者: ` |
| 枠の行を写す（ランチ・移動など） | `-  ##枠\n  - @実施日時: 2026-11-11T16:00/16:30` |
| リマインドの行を写す（16:00） | `- [ ]  ##リマインド\n  - @実施日時: 2026-11-11T16:00` |
| 小タスク枠の行を写す | `- 小タスクの実施 ##小タスク枠\n  - @実施日時: 2026-11-11T16:00/16:30` |
| 今日やるから選んで入れる… | 写さない。今日やるの一覧から選んだタスクの `@実施日時` を、その時間に書き換える（A1 の 14） |

- **貼ったとき**（A1 の 13）：貼った文字が、最後に写した文字と同じなら、貼った場所の字下げに合わせて 2 行目からの字下げを足し、カーソルを題の位置（`- [ ] ` の後。会議・リマインド・枠は `##` の前の空白の位置）に置く。
- 予定の右クリック：`##会議` の予定・ICS の予定 → 「会議メモを作る」。今日やるの行 → 「日を選ぶ…」（日付ピッカーではなく、日付を 1 つ選ぶ小さな画面）・「予定から外す」（`@実施日時` を消す）。今日やるの見出し → 「持ち越しをまとめて外す」（今日の持ち越しの全部の `@実施日時` を消す。確かめの画面を出す：「持ち越し n 件の実施日時を消します（タスクは残ります）」）。

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 23 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `clipText` が doc-20 の 1.6 の表の 5 行の文字を、11/11 16:00〜16:30 でそのとおりに返す（リマインドは `2026-11-11T16:00` の一瞬）（単体 `tests/unit/clip.test.ts`）
- [x] #2 `pasteAdjust` が、説明の「貼ったときの表」の 4 行のとおりに返す（単体）
- [x] #3 Obsidian のカレンダーで、空いた時間（11/11 16:00）を右クリックすると、doc-20 の 1.6 のメニューの 6 項目が出る。「作業の行を写す」でクリップボードに作業の行の文字が入り、Notice「写しました。貼りたい md の場所で Ctrl+V」が出る。`_その他.md` の `- [ ] 健康診断の予約` の下に空の行を作り、空白 2 つを打ってから Ctrl+V すると、2 行目の頭にも空白 2 つが足され、カーソルが `- [ ] ` の後に来る（Obsidian 実機 `tests/obs-e2e/calendar-menu.e2e.ts`）
- [x] #4 「今日やるから選んで入れる…」で今日の今日やるの一覧が出て、選んだタスクの `@実施日時` が `2026-11-11T16:00/16:30`（その時間）に書き換わる。今日やるが 0 件なら一覧に「今日やるはありません」だけが出る（Obsidian 実機）
- [x] #5 持ち越しの行（テストの中で昨日の日付の作業を作る）の右クリックに「日を選ぶ…」「予定から外す」が出る。「予定から外す」で `@実施日時` の行が消え、タスクは残る。今日やるの見出しの「持ち越しをまとめて外す」は、確かめの画面（「持ち越し n 件の実施日時を消します（タスクは残ります）」）で「消す」を押したときだけ、全部の持ち越しの `@実施日時` を消す（ファイルごとに 1 回の変更）（Obsidian 実機）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 19:32）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. src/bridge/clip.ts と単体テスト
2. 小さな画面（pick-today・pick-day・confirm）・paste.ts・clipboard 共通化
3. CalendarView の contextMenu（空いた時間・予定・今日やるの行・見出し）と持ち越しの操作
4. tests/obs-e2e/calendar-menu.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: AC3・4 の「11/11 16:00」は、テスト用 Vault に 11/11 16:00〜16:30 の小タスク枠（小タスクの実施）があり、その位置は「空いた時間」でなくなる（右クリックが予定のメニューになる）。E2E は、実機の今日の 17:00 の空いた時間で確かめた（クリップボードの文字は <今日>T17:00/17:30）。
- 判断: 貼ったときのカーソル位置は、1 行目の ## の直前の空白（## がなければ 1 行目の終わり）。小タスク枠の行は、題（小タスクの実施）の終わりに置く。
- 判断: 「予定から外す」「持ち越しをまとめて外す」は、書き換える直前のいまの文字から作り直し、ファイルごとに 1 回の applyToFile にまとめる。開いているファイルは、取り消し 1 回で全部戻る（実機で確かめた）。
- 判断: 今日やるが 0 件の確かめは、テストの中で全部の md を空にして、今日やるを空にした（最後のテスト）。
- 注意: 「日を選ぶ…」は Obsidian の Modal に <input type="date"> と「決める」。空の入力では決まらない。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/bridge/clip.ts：clipText・pasteAdjust（純粋）。
- src/obsidian/paste.ts（editor-paste で字下げ合わせ）・clipboard.ts（クリップボード）・modals/confirm.ts・pick-day.ts・pick-today.ts。src/main.ts：lastClip・registerPaste。
- src/obsidian/views/CalendarView.ts：contextMenu（空いた時間 6 項目・会議の予定「会議メモを作る」（準備中）・持ち越しの行「日を選ぶ…」「予定から外す」・今日やるの見出し「持ち越しをまとめて外す」）。

## 確かめ方（結果）
- 単体 tests/unit/clip.test.ts：11 passed（表の 5 行・貼ったときの 4 行ほか）。npm run test:unit 14 ファイル 124 passed／check 終了コード 0／build 終了コード 0
- 実機 tests/obs-e2e/calendar-menu.e2e.ts：8 passing（6 項目・写す・Notice・Ctrl+V で字下げとカーソル・違う文字はふつうに貼る・今日やるから選んで入れる・予定から外す・日を選ぶ・まとめて外す（やめる／消す／取り消し 1 回で戻る）・今日やる 0 件）。npm run test:obs 全件 終了コード 0

## 基準とテストの対応
- AC1・2: clip.test.ts ／ AC3〜5: calendar-menu.e2e.ts

## 仕様から外れた判断
- 実機の確かめの時間を 17:00 にした（実装メモ。AC3・AC4 の読み替えは、コミュニケーションのお知らせ-001 でオーナーに知らせた）。

## 残っていること
- 会議メモを作る（TASK-14）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-11 19:46・M3）

- 判定: 差し戻し（OK でない必須 1 件）
- 見たもの: 実装メモ・最終要約まで。`src/bridge/clip.ts`・`src/obsidian/paste.ts`・`src/obsidian/clipboard.ts`・`src/obsidian/modals/`（confirm・pick-day・pick-today）・`src/obsidian/views/CalendarView.ts` の `contextMenu`・`tests/obs-e2e/calendar-menu.e2e.ts`。`npx vitest run tests/unit/clip.test.ts`（M3 の単体と一緒に）→ 37 passed。`npm run test:obs -- --spec tests/obs-e2e/calendar-menu.e2e.ts`（M3 の E2E と一緒に）→ 8 passing。E2E のあと、テスト用 Vault に git の差分なし。
- まとめ: 実装とテストは AC1〜AC5 の中身を満たし、判断にも筋が通っている。ただし、AC3・AC4 の「11/11 16:00」「`2026-11-11T16:00/16:30`」を「実機の今日の 17:00」「`<今日>T17:00/17:30`」に変えて確かめたことを、オーナーに知らせていない（001）。持ち越しを外す操作が開いているファイルで取り消し 1 回で戻ることは、実機で確かめてある。

#### 001 AC3・AC4 の時刻を変えて確かめたことを、コミュニケーションで知らせていないことについて（必須）

実装メモの判断（154 行目）と `tests/obs-e2e/calendar-menu.e2e.ts:123,126,157,197` によると、AC3・AC4 は「11/11 16:00」ではなく、実機の今日の 17:00 で確かめていて、書き換わる値も `2026-11-11T16:00/16:30` ではなく `<今日>T17:00/17:30` になっている。理由（テスト用 Vault の 11/11 16:00〜16:30 に小タスク枠があり、空いた時間でなくなる）はもっともで、確かめ方そのものは受け入れられる。
ただ、この issue の説明の「迷ったとき」（114・117 行目）と governance-106 の 5 章は、受け入れ基準と違うことをしたときは `## コミュニケーション` に書くと決めている。この issue には `## コミュニケーション` の節がなく、オーナーは AC の値が確かめられていないことを知らない（3 章の「issue・doc と違うことをしたのに、コミュニケーションにお知らせ・質問がないか」に当たる）。
直し方の案: `## コミュニケーション` に `### お知らせ-001`（背景：AC の 11/11 16:00 はテスト用 Vault の小タスク枠と重なる。仮定：実機の今日の 17:00 で確かめた。AC の文言を直すならどう直すか）を書く。コードとテストは変えなくてよい。
OK になる条件: お知らせが `## コミュニケーション` にあり、AC3・AC4 のどの値をどう読み替えたかが書いてある。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: `## コミュニケーション` に `### お知らせ-001` を書いた（AC3・AC4 の「11/11 16:00」→「実機の今日の 17:00」、`2026-11-11T16:00/16:30` →「`<今日>T17:00/17:30`」と読み替えたこと、理由、AC の文言の直し方）。最終要約の「仕様から外れた判断」にもお知らせ-001 を足した。コードとテストは変えていない（レビューの直し方の案どおり）。確かめ：書いた内容を、実装メモの判断・`tests/obs-e2e/calendar-menu.e2e.ts` の 17:00 の値と見比べた。
- 確認: レビュー-002 で OK。お知らせ-001 に AC3・AC4 の読み替え（右クリックの時間と書き換わる値の 2 つ）・理由・AC の直し方の案が書いてあり、`calendar-menu.e2e.ts:123,126,157,197` の 17:00 の値と合う。

### レビュー-002（2026-11-11 21:09・M3）

- 判定: 合格
- 見たもの: レビュー-001 の 001 の反映と、`git show 89cf39d`（この issue の md の 1 ファイルだけ。コード・テストの変更なし）。コードが変わっていないので、テストは動かし直していない（レビュー-001 の 37 passed・8 passing のまま）。
- まとめ: 001 を確かめて OK にした。新しい指摘はなし。

## コミュニケーション

### お知らせ-001 受け入れ基準 #3・#4 の「11/11 16:00」は、実機の今日の 17:00 に読み替えて確かめました

- 背景: AC3・AC4 は、空いた時間を「11/11 16:00」とし、書き換わる値を `2026-11-11T16:00/16:30` としています。しかし、テスト用 Vault（`tests/obs-e2e/vault/`）には 11/11 16:00〜16:30 の小タスク枠（小タスクの実施）があり、その位置は「空いた時間」でなくなります（右クリックが予定のメニューになり、空いた時間の 6 項目が出ません）。実機のカレンダーは PC の実際の日付で動くので、日付も固定できません。
- 仮定: 実機の E2E（`tests/obs-e2e/calendar-menu.e2e.ts`）は、空いている「今日の 17:00」で確かめました。読み替えは次の 2 つです。
  - AC3：右クリックする空いた時間を「11/11 16:00」→「今日の 17:00」。写す文字は `<今日>T17:00/17:30` の形（5 行の文字そのものは、AC1 の単体テストで 11/11 16:00〜16:30 を使って確かめてあります）。
  - AC4：選んだタスクの `@実施日時` を `2026-11-11T16:00/16:30` →「`<今日>T17:00/17:30`」に書き換えて確かめました。
- AC の文言を直すなら: 「空いた時間（今日の、予定が入っていない時間。例：17:00）を右クリックして…」「`@実施日時` が `<今日>T<その時間>/<30 分後>` に書き換わる」と読み替えるとよいです。違えばお知らせください。
