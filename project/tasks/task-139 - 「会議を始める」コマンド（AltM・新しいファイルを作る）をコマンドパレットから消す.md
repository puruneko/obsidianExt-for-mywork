---
id: TASK-139
title: 「会議を始める」コマンド（Alt+M・新しいファイルを作る）をコマンドパレットから消す
status: Done
assignee: []
created_date: '2026-12-07 15:31'
updated_date: '2026-12-07 17:33'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:4'
  - 'model:sonnet-low'
  - 'review:approved'
milestone: m-46
dependencies: []
references:
  - doc-34
  - src/bridge/commands.ts
  - src/obsidian/commands.ts
  - src/obsidian/meeting.ts
  - tests/unit/commands.test.ts
  - tests/obs-e2e/meeting.e2e.ts
  - tests/obs-e2e/folders.e2e.ts
  - project/docs/specs/doc-20 - spec-001_obsidian-integration.md
priority: high
ordinal: 139000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望「会議開始用のプリセットは、ファイル単位ではなくカーソル位置にネストレベルを考慮してセットできるようにして（新規ファイルは作成せず、Ctrl+P のコマンドパレットにも表示しない）」の、obsidianExt の側。今の「会議を始める」（`mywork:start-meeting`・Alt+M）は、件名を聞いて**新しい会議メモのファイルを作る**コマンドで、コマンドパレットに出る。これを**消す**（プリセットは markdownEditor の別の計画 AI の M87 が、Ctrl+Space の項目として足す）。ただし、会議の行（`##会議`）の右クリック「会議メモを作る」（`createMeetingNote`。md の会議の行から会議メモのファイルを作る）は、**要望の対象外なので残す**（仮定-X5）。設計は doc-34。

**着手の前に確かめること**（違っていたら止めて実装メモに書く）:
- `grep -n "start-meeting" src/bridge/commands.ts src/obsidian/commands.ts tests/unit/commands.test.ts tests/obs-e2e/*.ts` が bridge/commands.ts 27 行・obsidian/commands.ts 81 行・commands.test.ts 52 行・folders.e2e.ts 215 行（4 件）。`grep -n "startMeeting" src -r` が `src/obsidian/meeting.ts`（42 行）と `src/obsidian/commands.ts`（18・81 行）。
- `grep -n "export async function createMeetingNote\|export function startMeeting" src/obsidian/meeting.ts` が 2 件（`createMeetingNote` は残す）。`grep -n "PromptModal" src -r` が meeting.ts・modals/capture.ts・modals/prompt.ts（`PromptModal` は capture.ts が使うので残す）。
- `grep -n "defaultMeetingSchedule" src -r` が `src/features/meeting.ts` の定義と `src/obsidian/meeting.ts` の 2 つの使用（`createMeetingNote` が使う。残す）。
- `grep -n "describe('会議を始める" tests/obs-e2e/meeting.e2e.ts` が 91 行。`grep -n "AC5: 会議メモは" tests/obs-e2e/folders.e2e.ts` が 207 行付近。

**変える前と後**:
- `src/bridge/commands.ts` 27 行 `{ id: 'start-meeting', name: '会議を始める', hotkey: alt('m'), scope: 'app' },` を**消す**。ほかの `alt('m')` の使用がないこと（`grep -n "alt('m'" src/bridge/commands.ts` が 0 件）。
- `src/obsidian/commands.ts`: 81 行 `'start-meeting': (plugin) => startMeeting(plugin),` を消し、18 行 `import { createMeetingNote, startMeeting } from './meeting'` を `import { createMeetingNote } from './meeting'` にする。
- `src/obsidian/meeting.ts`: `startMeeting` の関数（38〜56 行。直前の説明コメントごと）を消す。消した後、使われなくなる import（`PromptModal`・`defaultMeetingSchedule` が `createMeetingNote` でまだ使われているか `npm run check` で確かめて、本当に使われないものだけ消す）を整える。`createMeetingNote`（58 行〜）・`createNote`・`openNote` は変えない。コメントの「Alt+M と同じ時刻」（59 行）を「いまを 15 分刻みで切り下げた時刻から 1 時間」に直す。`src/features/meeting.ts` の 13・74 行のコメントの「Alt+M」も同じように直す（コードは変えない）。
- 単体 `tests/unit/commands.test.ts` 52 行 `expect(byId['start-meeting']).toBe('Alt+m')` を、`expect(byId['start-meeting']).toBeUndefined()` に置き換える。47 行付近の `it` の題「表のキー（Alt+P・B・J・M・T・1〜4・S・Shift+S・K、Ctrl+Shift+M）が付いている」から「M・」を除く。さらに新しい `it`: `COMMAND_DEFS` に `id: 'start-meeting'` がなく、名前「会議を始める」もない。`COMMAND_DEFS.filter((d) => d.hotkey && hotkeyId(d.hotkey) === 'Alt+m')` が 0 件。
- 実機 E2E の置き換え（**消して弱めない。置き換えた場面の対応表を実装メモに書く**）:
  - `tests/obs-e2e/meeting.e2e.ts`: 47〜60 行の `startMeeting`（Alt+M を押す補助）と、91〜123 行の `describe('会議を始める（Alt+M）')`（2 つの `it`）を、**コマンドが出ない**ことを確かめる 1 つの `describe('会議を始める（Alt+M）は廃止（TASK-139）')` に置き換える: (a) `app.commands.commands['mywork:start-meeting']` が `undefined`（`browser.execute(() => (window as any).app.commands.commands['mywork:start-meeting'])`）、(b) コマンドパレットの候補に「会議を始める」が出ない（`app.commands.listCommands()` の `name` に `'mywork: 会議を始める'` がない）、(c) Alt+M を押しても、件名の画面（`[data-testid="mw-meeting-input"]`）が出ない（1 秒待っても出ない）。この spec の残り（125 行〜の「md の会議の行から会議メモを作る」）は変えない。この spec の `before`（会議メモのフォルダを覚えさせる）はそのまま使う。
  - `tests/obs-e2e/folders.e2e.ts` の 207 行〜の `it('AC5: 会議メモは、初めて作るときだけフォルダを聞き、2 回目からは聞かずに同じフォルダに作る')`: `runCommand('mywork:start-meeting')` と件名の入力（214〜226 行の `startMeeting` 補助）を、**会議の行の右クリック「会議メモを作る」**に置き換える。手順: テスト用の md（`案件/会議の場所試験.md`。`# 会議の場所試験\n- [ ] 一回目 ##会議\n- [ ] 二回目 ##会議\n`。`writeVaultFile` で作り、`openFile` で開く。after で `deleteVaultFile`）を用意し、`meeting.e2e.ts` の `openContextMenu(text)`・`clickMenuItem('会議メモを作る')`（79〜92 行付近）と同じ手順を、この spec にも写す（補助関数を写す。別のファイルから import しない）。`forget('folder.meeting')` のあと、1 つ目の行で「会議メモを作る」→ フォルダの小窓 → `chooseSuggestion('打合せ/')` → 作られたファイルのパスが `打合せ/` で始まり、`memoryOf('folder.meeting')` が `'打合せ/'`。2 つ目の行は小窓が出ず（`suggestions()` が `[]`）、同じ `打合せ/` の下にできる。主張（フォルダを聞くのは初めてだけ・覚える）は変えない。
- 書類（ext の spec `project/docs/specs/doc-20 - spec-001_obsidian-integration.md`）: 69 行（コマンドの表の `| 会議を始める | Alt+M | 1.10 |`）を消す。309 行（キーの表の `| Alt+M | 会議を始める | Meeting | B1 |`）を消す。178 行の「**会議を始める**（Alt+M）：…」の項を「**会議を始める（Alt+M）は 2026-12-07 に廃止**。会議の準備は、エディタの Ctrl+Space の「会議」のプリセット（カーソル位置・ネストを考慮して、その場に書く。新しいファイルは作らない。markdownEditor M87）。会議メモのフォルダ（`folder.meeting`）は、会議の行の右クリック「会議メモを作る」が使う。」の 1 項に置き換える。787 行・1061 行の「Alt+M」を含む文は、「Alt+M」の部分を「Ctrl+Space の会議のプリセット」に直す（文の意味が合うように最小限に。直せないときは実装メモに行番号を書く）。

**データの流れ**: なし（コマンドの登録が 1 つ減るだけ）。`registerCommands` は `COMMAND_DEFS` を回して登録するので、表から消せば Obsidian のコマンドパレットから消える。

**場合分け**:

| 場面 | 結果 |
|---|---|
| コマンドパレットで「会議」と打つ | 「mywork: 会議メモを置くフォルダを変える」だけが出る（「会議を始める」は出ない） |
| Alt+M を押す | 何も起きない（件名の画面は出ない。Obsidian 側に Alt+M の割り当てが別にあれば、それが動く） |
| 会議の行（`##会議`）の右クリック | 「会議メモを作る」が今までどおり出て、会議メモのファイルができる（変えない） |
| 利用者が以前 Obsidian の設定で Alt+M を割り当て直していた | `mywork:start-meeting` がなくなるので、その割り当ては無効になる（Obsidian が自動で扱う） |

**守ること**: 会議の行の右クリック・`createMeetingNote`・`meeting.e2e.ts` の 125 行〜（会議の行から作る場面）・`folders.e2e.ts` の他の `it` を変えない。会議の準備のプリセット（エディタ側）はこの task では作らない（別の計画 AI の M87）。`main.js`・`styles.css`・`dist/` はコミットしない。

**範囲の外**: エディタの Ctrl+Space の会議のプリセット（markdownEditor M87）・会議の行の右クリックの廃止・確認手順の HTML（TASK-141）。

**読むカード**: governance-005 の T0・T2・T4（実機 E2E の置き換え）。
**参照**: doc-34 ／ `tests/obs-e2e/meeting.e2e.ts`（補助関数の見本）・`tests/obs-e2e/folders.e2e.ts`。
**難易度・モデル**: 実装 4 ／ レビュー 4。推奨 実装 Sonnet 5.5（low）／ レビュー Haiku 5.5（high）。理由: 消す場所は少ないが、実機 E2E 2 つの置き換え（右クリックの手順を写す）に判断が要る。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: `COMMAND_DEFS` に `id: 'start-meeting'`・名前「会議を始める」がなく、`Alt+m` のホットキーを持つ定義が 0 件。既存の `byId['start-meeting']` の期待は `toBeUndefined()` に置き換わり、ほかの表のキー（Alt+P・B・J・T・1〜4・S・Shift+S・Q・Ctrl+Shift+M）と「id・名前・キーに重なりがない」の AC は置き換えなしで通る
- [x] #2 静的: `grep -rn "start-meeting\|startMeeting" src` が 0 件。`createMeetingNote`（会議の行の右クリック）は残っている（`grep -c "createMeetingNote" src/obsidian/commands.ts src/obsidian/meeting.ts` が 1 以上）。`npm run check` が 0（使われなくなった import が残っていない）
- [x] #3 実機 E2E（`meeting.e2e.ts`）: `app.commands.commands['mywork:start-meeting']` が `undefined`・コマンドの一覧に「mywork: 会議を始める」がない・Alt+M を押しても `mw-meeting-input` が 1 秒以内に出ない。同じ spec の「md の会議の行から会議メモを作る」（4 件）が置き換えなしで通る
- [x] #4 実機 E2E（`folders.e2e.ts`）: 会議の行の右クリック「会議メモを作る」で、初めてのときだけフォルダの小窓が出て（`打合せ/` を選ぶ）、2 つ目の会議の行からは小窓が出ず（`suggestions()` が `[]`）、同じ `打合せ/` の下にできる。`memoryOf('folder.meeting')` が `'打合せ/'`。置き換えた場面の対応（前の `it` の主張 → 今の `it`）を実装メモに表で書いている
- [x] #5 静的（書類）: spec doc-20 の 69・309 行の Alt+M の行がなく、178 行が「廃止」の 1 項。`grep -c "Alt+M" "project/docs/specs/doc-20 - spec-001_obsidian-integration.md"` が、着手のときより減っている（787・1061 行の文を直した分）
- [x] #6 全件: `npm run test:unit`（全件）が 0（件数は、置き換えと足した 1 件で、着手のときより減らない）。実機 E2E は `meeting.e2e.ts`・`folders.e2e.ts` を 1 ファイルずつ動かして 0 failing（全件は TASK-140 の最後）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 40 分（開始 01:12）
1. 着手前の確認 → 2. src から start-meeting・startMeeting を消す → 3. 単体の置き換え → 4. meeting.e2e.ts・folders.e2e.ts を置き換え（1 ファイルずつ）→ 5. spec doc-20 の Alt+M を直す → 6. check・単体全件
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: start-meeting は bridge/commands.ts 27・obsidian/commands.ts 81・commands.test.ts（58 行。task は 52 行と書いたが前の task で 6 行ずれ）・folders.e2e.ts 215 に有った。PromptModal は meeting.ts では未使用になり import を消した（capture.ts が使うのでファイルは残す）。defaultMeetingSchedule・createNote・openNote は createMeetingNote が使うので残した。
単体 623 → 624（置き換えの 1 件＋新しい 1 件）・check 0。実機: meeting.e2e.ts 6 passing・folders.e2e.ts 6 passing（1 ファイルずつ。wdio は同時 1 つ。npm run test:obs の build で main.js は作り直された）。
置き換えた場面の対応（前 → 今）:
| 前の it（meeting.e2e.ts） | 今 |
|---|---|
| Alt+M で件名「定例」→ 会議/<今日> 定例.md ができる・@EVENT なし・実施日時は 15 分刻み・カーソルが 聞く の行 | 「コマンド mywork:start-meeting が登録されていない」「パレットに会議を始めるが出ない」「Alt+M で件名の画面が出ず、ファイルもできない」の 3 件。ファイルを作る道そのものが消えたので、前の主張は消えた機能の主張（実施日時の 15 分刻み・@EVENT なし・カーソル位置は createMeetingNote の「md の会議の行」の 3 件が今も確かめている範囲外のものは、消えた機能のみ）|
| 同じ件名でもう一度 → (2)・件名が空なら「会議」 | 同上（消えた機能の主張。(2) は md の会議の行の「2 つ目のメモ」の it が別の形で確かめている）|
| folders.e2e.ts AC5（start-meeting コマンド → 件名 → フォルダの小窓）| 同じ it 名のまま、会議の行（案件/会議の場所試験.md の 2 行）の右クリック「会議メモを作る」→ 小窓 → 打合せ/ を選ぶ → memory folder.meeting が 打合せ/ → 2 つ目の行は小窓が出ず（suggestions が []）同じ 打合せ/ の下に作られる。主張は同じ |
- task の書き違い: meeting.e2e.ts の「md の会議の行から作る」は 4 件でなく 3 件（実際に通った）。
- spec doc-20: Alt+M は 6 件 → 3 件（残りは「廃止」と書いた 3 か所。178 行→廃止の 1 項・199 行・787 行）。69・309 行の表の行を消し、1061 行は Ctrl+Space のプリセットに直した。
- 仮定: 消えた機能にだけ属する主張（実施日時の 15 分刻み・カーソルの位置）の E2E は、置き換え先を作らず消した（createMeetingNote 側の単体・E2E が別に確かめている）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
start-meeting（会議を始める・Alt+M）を COMMAND_DEFS・登録・startMeeting から消した（createMeetingNote・会議の行の右クリックは残した）。単体を置き換え（624 件）。meeting.e2e.ts の該当 describe を「廃止」の 3 件に、folders.e2e.ts の AC5 を会議の行の右クリックに置き換え（各 6 passing）。spec doc-20 の Alt+M を廃止の記述に直した。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-08 01:20）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: fc404a3 の差分（`src/obsidian/commands.ts`・`src/bridge/commands.ts` の start-meeting 削除、`src/features/meeting.ts` の注釈、E2E `meeting.e2e.ts`・`folders.e2e.ts`、doc-20、単体 `commands` 13 passed・`meeting` 19 passed（各 1 件・終了コード 0））。消えた E2E は、Alt+M で件名を入れて会議ファイルを作る場面（件名・同名の ` (2)`・空の件名・キーの表）。これは廃止した機能の確かめなので、消してよい。置き換えの 3 場面（コマンドが登録されない・パレットに出ない・Alt+M で件名が出ない）が廃止を確かめる。会議ファイルの中身（`## 準備` など）は、単体 `meeting`・`templates` が引き続き確かめている。「md の会議の行から会議メモを作る」の 4 件・`folders` の会議メモの場面は残っている。E2E の実行は実装 AI の記録による（レビュー AI は実機を動かしていない）。
- まとめ: AC を満たす。合格。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 対象外（合格）
- 確認: 合格のため指摘なし。
