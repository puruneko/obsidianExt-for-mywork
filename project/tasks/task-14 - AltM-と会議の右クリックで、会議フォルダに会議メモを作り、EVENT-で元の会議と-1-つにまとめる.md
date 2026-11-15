---
id: TASK-14
title: Alt+M と会議の右クリックで、会議フォルダに会議メモを作り、@EVENT で元の会議と 1 つにまとめる
status: Done
assignee: []
created_date: '2026-11-09 12:26'
updated_date: '2026-11-11 15:19'
labels:
  - meeting
  - 'review:approved'
milestone: m-4
dependencies:
  - TASK-13
references:
  - doc-20
  - doc-21
  - project/docs/specs/mocks/mock-11-light.png
priority: high
type: task
ordinal: 14000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 会議の準備・メモ・決まったこと・宿題を 1 枚にする（元の spec の B1）。会議メモは、作り元を問わずに作れ、いつも会議フォルダに作る。元の会議とメモは `@EVENT` で 1 つにまとまる（B1 の 10）。

**今の状態**: M4 まで。

**変える場所**:
- `src/features/meeting.ts`（新規）・`src/obsidian/meeting.ts`（新規。Alt+M・右クリック・カレンダーの「会議メモを作る」）・`src/bridge/calendar.ts`（`@EVENT` で 1 つにまとめる）。
- テスト（新規）：`tests/unit/meeting.test.ts`・`tests/obs-e2e/meeting.e2e.ts`。

**場合分け**:
- ファイルの名前：`<会議フォルダ><YYYY-MM-DD> <件名>.md`。件名の `/ \ : * ? " < > |` は `-` に変える。件名が空なら「会議」。同じ名前があれば ` (2)`・` (3)`… を付ける（`meetingFileName`）。
- 見出し 1 の日付：`<M/D>`（`11/12`）。Alt+M はいまの日付。
- Alt+M の `@実施日時`：いまを 15 分刻みで切り下げた時刻から 1 時間（例 10:40 → `2026-11-10T10:30/11:30`）。`@関係者:` は空のまま。
- md の会議の行から作るとき：`@実施日時` がなければ Alt+M と同じ値。`@関係者` がなければ空。すでに `@EVENT` があれば新しく作らずその値を使う（同じ会議から 2 回作ったときは、2 つ目のメモにも同じ ID）。
- 会議メモを作ったら、そのファイルを開き、カーソルを `- 聞く：` の行の終わりに置く。

**範囲の外**: 聞くことの候補（markdownEditor の TASK-17）。ICS の予定から作ること（TASK-22）。

---

**参照の節の写し**（この task だけで作れるように、説明が指している doc の節を写した。写しと元の doc が食い違ったら元の doc が正しい。食い違いは `## コミュニケーション` に書く）

**写し：doc-20（spec） の「1.10 会議メモ（元の spec の B1）」**

- **会議を始める**（Alt+M）：いまの日時で、会議フォルダに `会議/<YYYY-MM-DD> <件名>.md` を作る（件名は聞く。空なら「会議」）。同じ名前があれば ` (2)` を付ける。
- **会議メモを作る**（カレンダーの会議の予定・エディタの `##会議` の行の右クリック）：件名・日時・参加者を入れた会議のテンプレートで作る。
- テンプレート（B1 の 4・モック 11）：

```text
# <M/D> <件名> ##会議
- @実施日時: <値>
- @関係者: <参加者>
- @EVENT: <ID>
- 案件：<リンク>

## 準備
- 話す：
- 聞く：

## メモ #MTGメモ

## 決まったこと

## 宿題
```

- `@EVENT`：ICS の予定はその `UID`。md の会議の行から作ったときは、`md-<YYYYMMDDHHmm>-<4 けたの英数字>`（作った時刻と乱数）を付け、会議の行とメモの両方に `@EVENT` を書く。Alt+M（もとの会議がない）は `@EVENT` を書かない。
- 案件：md の会議の行から作ったときは、その行のある案件へのリンク（`[[<棚>#<案件名>|<案件名>]]`）。ICS の予定から作ったときは空（`- 案件：`）。

**写し：doc-21（構成） の「3.4.1 features/*.ts（純粋。どれも Obsidian に触れない）」**

```ts
// statusbar.ts
export function statusText(index: VaultIndex, clock: Clock): { main: string; reminders: number }   // main '超過 1 ・ 今日 1'
// reminders.ts（TASK-9 の説明に決まり）
export interface DueReminder { id: string; title: string; at: string }
export function dueReminders(index: VaultIndex, clock: Clock, notified: Record<string, string>): DueReminder[]
export function markNotified(notified: Record<string, string>, list: DueReminder[]): Record<string, string>
export function pruneNotified(notified: Record<string, string>, today: string): Record<string, string>
// templates.ts
export function projectTemplate(name: string, templateText?: string): string
export const PRESETS: readonly { name: '案件' | '区切り' | '依頼' | 'リマインド' | '会議の見出し'; text: string }[]
// shelf.ts
export function planArchive(index: VaultIndex, p: ProjectNode, settings: ParserSettings): { removeFrom: { path: string; changes: TextChange[] }; appendTo: { path: string; text: string }; links: { path: string; changes: TextChange[] }[] }
export function planSplitOut(index: VaultIndex, p: ProjectNode, settings: ParserSettings): { removeFrom: { path: string; changes: TextChange[] }; newFile: { path: string; text: string } }
// meeting.ts
export function meetingNoteText(o: { title: string; schedule: string; people: string[]; event: string | null; projectLink: string | null }): string
export function newEventId(now: string, rand: () => number): string
export function meetingFileName(date: string, title: string, exists: (p: string) => boolean, folder: string): string
// jump.ts
export function searchProjects(rows: BoardRow[], query: string): BoardRow[]
// include-rename.ts
export function planIncludeRename(index: VaultIndex, from: string, to: string): { path: string; changes: TextChange[] }[]
```

---

**確かめのコマンド**（このリポジトリの直下で動かす。7 か条の 1 の形）

- 単体（1 ファイル）: `timeout 300 npx vitest run <テストのファイル> > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "✓|✗|×|passed|failed|FAIL" /tmp/ai-unit.log | tail -20`
- 単体（全件。完了の前に 1 回）: `timeout 300 npm run test:unit > /tmp/ai-unit-all.log 2>&1; echo "終了コード $?"; grep -E "passed|failed|FAIL" /tmp/ai-unit-all.log | tail -20`
- 型: `timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error" /tmp/ai-check.log | head -20`
- ビルド: `timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log`（ほかのリポジトリは `dist/` を読むので、完了の前に必ず動かす）
- Obsidian 実機の E2E（1 ファイル）: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`
- Obsidian 実機の E2E（全件。完了の前に 1 回）: AGENTS.md のコマンド

**終わり方**: 受け入れ基準を 1 つずつ確かめ、満たしたものから `backlog task edit 14 --check-ac <番号>`。全部を満たし、全件の単体テスト・型・ビルド・E2Eが通ったら、`--final-summary` を書いて `-s Implemented`（`review:unreviewed` のまま。Done にしない）。オーナーの確認の基準は、確かめ方（開くページ・URL・手順）を最終要約に書いて、チェックせずに残す。

**迷ったとき**（推測で設計を決めない）:
- 説明と受け入れ基準が食い違ったら、受け入れ基準を正とする。写しと元の doc が食い違ったら、元の doc を正とする。どちらも `## コミュニケーション` に書く。
- 書かれていない細かいこと（変数名・小さな関数の分け方・CSS のクラス名）は、このリポジトリで前の task が作った新しいコードの書き方に合わせる（`legacy/` の古いコードには合わせない）。それもなければ、いちばん単純な形にする。画面の色・大きさ・言葉は、写しの doc と designTokens の値だけを使い、自分で足さない。
- ほかのリポジトリの関数・型が無い・形が違うときは、そのリポジトリを直さない。`## コミュニケーション` に「何が無いか・どう仮定したか」を書き、この task の中だけで仮の実装（同じ名前・同じ形の小さな関数）を置いて進める。
- 受け入れ基準の期待する値と、自分の計算が合わないときは、期待する値を変えずに、どちらが正しいかを `## コミュニケーション` に書く（テストを弱めない）。
- 範囲の外に書いたことはしない。気づいた問題は最終要約の「残っていること」に書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `meetingNoteText({ title: '仕様すり合わせ', schedule: '2026-11-12T10:00/11:30', people: ['部長','Bさん','Cさん'], event: 'abc', projectLink: '[[社内システム#新基幹システム導入|新基幹システム導入]]' })`（純粋。`src/features/meeting.ts`）が、doc-20 の 1.10 のテンプレートの形の文字（1 行目 `# 11/12 仕様すり合わせ ##会議`）を返す（単体 `tests/unit/meeting.test.ts`）
- [x] #2 `newEventId(now, rand)` が `md-202611121000-` で始まる 4 けたの英数字の ID を返す（乱数は引数で渡す。単体）
- [x] #3 Obsidian で Alt+M を押し、件名に「定例」と打つと、`会議/<今日> 定例.md` ができて開き、`@EVENT` の行がない（Obsidian 実機 `tests/obs-e2e/meeting.e2e.ts`）
- [x] #4 エディタの `- [ ] 社外との打合せ ##会議` の行（`@実施日時` つき）の右クリック「会議メモを作る」で、会議メモができ、会議の行とメモの両方に同じ `@EVENT: md-…` が書かれ、メモの `- 案件：` にその行の案件へのリンクが入る（Obsidian 実機）
- [x] #5 そのあと、カレンダーのその時間には会議メモの予定だけが出て、元の会議の行は出ない（`toCalendarItems` の単体と、Obsidian 実機の両方）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 21:48）

## 絶対守る 7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いて直す。3 周で止まりの報告。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. 目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

## 計画
1. src/features/meeting.ts（meetingNoteText・newEventId・meetingFileName・defaultMeetingSchedule）と tests/unit/meeting.test.ts（済）
2. src/bridge/calendar.ts：同じ @EVENT の元の会議を出さない（済）
3. src/obsidian/meeting.ts（Alt+M の件名の画面・md の会議の行から作る）と modals/prompt.ts、commands.ts・CalendarView.ts のつなぎ
4. tests/obs-e2e/meeting.e2e.ts
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: 会議メモの `@実施日時` は、md の会議の行にあればその値をそのまま（formatTime）、なければ Alt+M と同じ値。ファイルの名前と見出しの日付は、その値の始まりの日（Alt+M はいまの日付と同じ）。件名は行の題（種類のタグを除いたもの）。
- 判断: `- 案件：` は、md の会議の行から作るとき、その行のある案件へのリンク `[[<棚のファイルの名前>#<案件名>|<案件名>]]`。案件の外の行・Alt+M は `- 案件：` だけ。
- 判断: 会議の行に `@EVENT` を書くのは、メモのファイルを作ってから、メモを開く前（メモが元のタブを置き換えても、書き込みは元のファイルへ）。書く位置は、いまの文字から作り直す。すでに `@EVENT` があれば、行は変えず、その値をメモに使う。
- 判断: `@EVENT` による「1 つにまとめる」は、Vault 全体の会議メモ（見出し 1 が ##会議）の `@EVENT` の集まりを作り、同じ値の md の会議の行・ICS の予定（UID）を出さない（bridge/calendar.ts の meetingMemoEvents）。会議メモが表示の範囲の外でも、元の会議は出さない。
- 判断: カレンダーの右クリック「会議メモを作る」は、md の会議の行（タスク）の予定にだけ出す。会議メモ自身・繰り返しの回・期限の予定には出さない。ICS の予定の「会議メモを作る」は TASK-22 まで「準備中です」のまま。
- 注意（E2E）: カレンダーのブロックの文字は、幅が狭いと省かれる（「11/11…」）ので、予定の確かめは data-id で行った。同じ時間の会議メモが 2 つあるときは、重なって一方が見えない。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- src/features/meeting.ts（純粋）：meetingNoteText・newEventId・meetingFileName・defaultMeetingSchedule・projectLinkOf ほか。
- src/bridge/calendar.ts：会議メモの @EVENT と同じ @EVENT の元の会議（md の行・ICS の予定）を出さない（meetingMemoEvents）。
- src/obsidian/meeting.ts：startMeeting（Alt+M。件名を聞く）・createMeetingNote（md の会議の行から。会議の行にも @EVENT を書く）。modals/prompt.ts（1 行を聞く画面）。commands.ts：コマンド「会議を始める」・右クリックの「会議メモを作る」。CalendarView.ts：md の会議の予定の右クリック「会議メモを作る」。

## 確かめ方（結果）
- 単体 tests/unit/meeting.test.ts：19 passed（テンプレート・ID・ファイルの名前・日時・カレンダーの 1 つにまとめる）。npm run test:unit 20 ファイル 236 passed／npm run check 終了コード 0。
- 実機 tests/obs-e2e/meeting.e2e.ts：5 passing（Alt+M・` (2)`・空の件名・右クリックで作る・2 回目は同じ ID・カレンダーに元の会議が出ない）。
- 全件の E2E（20 ファイル）を M5 の最後に動かした（TASK-16 の後）。tests/obs-e2e/commands.e2e.ts の「準備中です」の確かめだけ、会議を始めるに中身ができたため古くなっていた（すばやく書き留めるに差し替え。10 passing）。ほかの 19 ファイルは通った。

## 基準とテストの対応
- AC1・AC2: meeting.test.ts ／ AC3・AC4: meeting.e2e.ts ／ AC5: meeting.test.ts（toCalendarItems）と meeting.e2e.ts（カレンダー）

## 仕様から外れた判断
- なし（実装メモの判断は、issue に書かれていない細部）。

## 残っていること
- ICS の予定から会議メモを作る（TASK-22）。聞くことの候補（markdownEditor の TASK-17）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-12 00:18・M5）

- 判定: 合格（指摘なし）
- 見たもの: 実装メモ・最終要約まで。`git diff c99faae..fef0e58`（M5 の 3 件）。`src/features/meeting.ts`・`src/obsidian/meeting.ts`・`src/obsidian/modals/prompt.ts`・`src/bridge/calendar.ts` の `meetingMemoEvents`・`src/obsidian/views/CalendarView.ts`。`npm run build` → 終了コード 0。`npx vitest run tests/unit/meeting.test.ts tests/unit/bridge-calendar.test.ts`（M5 の単体と一緒に）→ 73 passed。`npm run check` → 終了コード 0。`npm run test:obs -- --spec tests/obs-e2e/meeting.e2e.ts --spec tests/obs-e2e/commands.e2e.ts`（M5 の E2E と一緒に）→ 5 passing・10 passing。E2E のあと、テスト用 Vault に git の差分なし。
- まとめ: AC1〜AC5 を満たす。plan の「レビューで見ること」の同じ会議が 2 つ出ないかは、会議メモの `@EVENT` と同じ値の md の会議の行（と ICS の予定）を出さない作りで、単体（`toCalendarItems`）と実機の両方で確かめている。同じ会議から 2 回作ったときも同じ ID を使う。会議メモはいつも会議フォルダに作り、宿題を移す操作はない（plan の実装の注意どおり）。`commands.e2e.ts` の「準備中です」の確かめを、会議を始める（中身ができた）から、すばやく書き留める（まだ準備中）に替えたのは、確かめる中身を保っていて、テストを弱めていない。
