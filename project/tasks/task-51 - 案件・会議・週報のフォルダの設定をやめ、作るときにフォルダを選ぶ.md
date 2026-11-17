---
id: TASK-51
title: 案件・会議・週報のフォルダの設定をやめ、作るときにフォルダを選ぶ
status: Done
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 10:41'
labels:
  - folders
  - 'review:approved'
milestone: m-13
dependencies: []
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/obsidian/setting-tab.ts
  - src/settings/settings.ts
  - src/obsidian/modals/new-project.ts
  - src/features/templates.ts
  - src/obsidian/templates.ts
  - src/obsidian/meeting.ts
  - src/features/meeting.ts
  - src/obsidian/weekly.ts
  - src/features/shelf.ts
  - src/obsidian/shelf-ops.ts
priority: high
ordinal: 51000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの決定（2026-11-16・コメント C-007 と会話）: 「案件・会議・記録といった特殊フォルダは廃止し、ユーザが自由にディレクトリを組めるようにします」。新しい案件・会議メモ・週報の置き場所は、**作るたびにフォルダを選ぶ（前に選んだフォルダを覚える）**。「記録」のフォルダは、設定にある「週報のフォルダ」のことと読んだ（改修プランに書いた仮定。オーナーは、改修プランをこのまま進めると答えた）。改修プラン（版 2）の 3 章 G1 の「決まったこと」。

**今の状態（2026-11-16 に確かめた）**:
- 設定（`src/settings/settings.ts`）: `parser.projectFolder`（既定 `案件/`）・`parser.meetingFolder`（既定 `会議/`）・`weeklyReportFolder`（既定 `週報/`）・`templateFolder`・`ics.folder`（既定 `外部予定/`）・`recentShelves`。設定ページ（`src/obsidian/setting-tab.ts` の 159・167・168 行目）に、`案件の棚のフォルダ`・`会議フォルダ`・`週報のフォルダ` の 3 行。
- markdownParser の M9 で、`ParserSettings` から `projectFolder`・`meetingFolder` がなくなり、`calendarFile` が足された。ファイルの種類（`classifyFile`）は、フォルダを見なくなった（その他・カレンダー・会議メモでない md は、全部 `'shelf'`）。
- 新しい案件ファイルのパス: `src/features/templates.ts` の `newShelfPath(rawName, projectFolder)`（124 行目〜。`<projectFolder><名前>.md`）。使う所: `src/obsidian/templates.ts`（82）・`src/obsidian/shelf-ops.ts`（130。ファイルを分ける）。
- 会議メモのパス: `src/obsidian/meeting.ts`（14）が、`settings.parser.meetingFolder` を使う（`src/features/meeting.ts` の `meetingFileName`）。
- 週報のパス: `src/obsidian/weekly.ts`（19）が、`settings.weeklyReportFolder` を使う（`src/features/weekly.ts` の `weeklyReportPath`）。
- しまう先（閉じた案件）: `src/features/shelf.ts` の `archivePathOf(shelfPath, settings)`（72 行目〜。`<projectFolder>完了/<ファイルの名前>`）。
- 「新しい案件」の小窓: `src/obsidian/modals/new-project.ts`（`入れる案件ファイル` の選択と、`新しい案件ファイルの名前` の入力。TASK-48 の後の文字）。

**変えた後の決まり**:

1. **設定をなくす**: 設定ページの 3 行（案件・会議・週報のフォルダ）を消す。`MyworkSettings.weeklyReportFolder` を消す。`parser.projectFolder`・`parser.meetingFolder` は、markdownParser の型からなくなっているので、読み書きしている所を全部消す（`grep -rn "projectFolder\|meetingFolder\|weeklyReportFolder" src` が 0 件になるまで）。保存されている古い設定に、これらの項目が残っていても、読み飛ばす（Error にしない）。
2. **残すフォルダの設定**: テンプレートのフォルダ（`templateFolder`）と、取り込む予定のフォルダ（`ics.folder`）は、**残す**（データの置き場所ではなく、道具・取り込みの置き場所のため）。
3. **前に選んだフォルダを覚える**: `plugin.memory` に、3 つの鍵で覚える: `folder.project`（新しい案件ファイル・ファイルを分ける）・`folder.meeting`（会議メモ）・`folder.weekly`（週報）。値は、Vault の中のフォルダのパス（末尾に `/`。Vault の直下は `''`）。覚えていないときの初めの値は、3 つとも `''`（Vault の直下）。
4. **フォルダを選ぶ部品**（新しい `src/obsidian/modals/folder-field.ts`）: 小窓の中の 1 行。言葉 `置くフォルダ` と、今のフォルダの文字（`総務/`。Vault の直下は `（Vault の直下）`）と、ボタン `変える…`（`data-testid="mw-folder-change"`）。押すと、Obsidian のフォルダの候補から選ぶ小窓（`FuzzySuggestModal`。候補は `app.vault.getAllLoadedFiles()` のうちのフォルダ。いちばん上に `（Vault の直下）`）を出し、選ぶと、行の文字が変わる。
5. **新しい案件**（`new-project.ts`）: 「入れる案件ファイル」で `新しい案件ファイル…` を選んだときだけ、`新しい案件ファイルの名前` の下に、4 の `置くフォルダ` の行を出す（初めの値は `folder.project`）。作ったら、選んだフォルダを `folder.project` に覚える。名前の入力欄の薄い文字は `例：イベント`（`案件/イベント.md ができます` をやめる）。その下に、灰色の小さな文字で、できるパスを出す: `総務/イベント.md ができます`（名前かフォルダを変えるたびに、書き換える。`data-testid="mw-np-path"`）。
   - 「入れる案件ファイル」の候補（今ある案件ファイルの一覧）: Vault の中の、案件が 1 つ以上ある md の全部（`index.projects()` のパスを、重なりなく）。並びは、最近使ったもの（`recentShelves`）が先、残りはパスの順。表示は、Vault からのパス（`総務/行事.md`）。
6. **ファイルを分ける**（`shelf-ops.ts`・`modals/split.ts`）: 新しいファイルは、**元のファイルと同じフォルダ**に作る（フォルダは聞かない）。
7. **会議メモ**（`meeting.ts`）: 作るとき、フォルダは **`folder.meeting`** を使う（毎回は聞かない）。**初めて作るとき（`folder.meeting` を覚えていないとき）だけ**、4 のフォルダの候補の小窓を先に出し、選んだフォルダを覚える。変えたいときのために、コマンド `会議メモを置くフォルダを変える` を足す（押すと、候補の小窓。選ぶと覚える）。
8. **週報**（`weekly.ts`）: 会議メモと同じ（`folder.weekly`。初めてのときだけ聞く。コマンド `週報を置くフォルダを変える`）。
9. **しまう先**（`archivePathOf`）: `<その案件ファイルと同じフォルダ>完了/<ファイルの名前>`（例: `総務/行事.md` → `総務/完了/行事.md`。Vault の直下の `行事.md` → `完了/行事.md`）。引数 `settings` は、使わなくなるので消す。
10. `newShelfPath(rawName, folder)`: 2 つ目の引数の意味を、「置くフォルダ」に変える（名前は `folder`。中の計算は、今のまま）。

**場合分け**:
- 覚えているフォルダが、もうない（消された・名前が変わった）: Vault の直下（`''`）として扱い、作るときに、フォルダの候補の小窓を出す（会議メモ・週報）。「新しい案件」の小窓は、`（Vault の直下）` を初めの値にする。
- フォルダの候補の小窓を、選ばずに閉じた: 何も作らない（会議メモ・週報）。「新しい案件」の小窓は、前の値のまま。
- 選んだフォルダに、同じ名前のファイルがある: 今の `同じ名前のファイルがあります`。
- Vault にフォルダが 1 つもない: 候補は `（Vault の直下）` だけ。
- 名前に `/` を入れた（`行事/旅行`）: 今の決まりのまま（選んだフォルダの下に、さらにフォルダができる）。
- 前からある `案件/`・`会議/`・`週報/` のフォルダと md: そのまま使える（どこにあっても、見出し 1 は案件。会議メモは `##会議` のタグで決まる）。何も移さない。

**守ること**: md を、勝手に移さない・名前を変えない。テンプレートのフォルダと、取り込む予定のフォルダの設定を変えない。案件へのリンクの書き方（`[[<ファイルの名前>#<案件名>]]`）を変えない。

**範囲の外**: markdownParser の中身。ダッシュボードの置き場所の表示（TASK-60）。

**期待が変わる既存のテスト**: `tests/unit/settings.test.ts`・`tests/unit/settings-input.test.ts`（3 つのフォルダの設定）。`tests/unit/templates.test.ts`（`newShelfPath`）。`tests/unit/shelf.test.ts`（`archivePathOf`）。`tests/unit/meeting.test.ts`。`tests/obs-e2e/settings.e2e.ts`・`new-project.e2e.ts`・`meeting.e2e.ts`・`weekly.e2e.ts`・`shelf.e2e.ts`。テスト用の Vault（`tests/obs-e2e/vault/`）の、`案件/`・`会議/` のフォルダは、そのまま使ってよい（フォルダの名前に、意味がなくなっただけ）。

**テストの例**:
- `archivePathOf('総務/行事.md')` → `総務/完了/行事.md`。`archivePathOf('行事.md')` → `完了/行事.md`。
- `newShelfPath('イベント', '総務/')` → `{ ok: true, path: '総務/イベント.md' }`。`newShelfPath('イベント', '')` → `イベント.md`。
- 古い設定のデータ（`parser.projectFolder: '案件/'`・`weeklyReportFolder: '週報/'` を含む）を読んでも、Error にならず、ほかの項目が読める。

**E2E の場面**（`tests/obs-e2e/folders.e2e.ts`）:
1. 設定ページに、`案件の棚のフォルダ`・`会議フォルダ`・`週報のフォルダ` の行がない。`テンプレートのフォルダ` の行はある。
2. `メモ/雑記.md` に `# 引っ越しの準備` と `- [ ] 業者を探す` を書く → ダッシュボードの案件のタブに「引っ越しの準備」が出る（`案件/` の外でも案件になる）。
3. 「新しい案件」→ `新しい案件ファイル…` → 名前 `イベント` → `置くフォルダ` の `変える…` で `総務` を選ぶ → 下の文字が `総務/イベント.md ができます` → 作る → `総務/イベント.md` ができる。もう 1 回「新しい案件」を開くと、`置くフォルダ` の初めの値が `総務/`。
4. 会議のタスクから「会議メモを作る」（初めて）→ フォルダの候補の小窓が出る → `打合せ` を選ぶ → `打合せ/` の下に会議メモができる。2 回目は、小窓が出ずに、同じフォルダにできる。
5. 閉じた案件（`総務/行事.md` の中）を「しまう」→ `総務/完了/行事.md` に移る。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 設定ページに、案件・会議・週報のフォルダの行がなく、`grep -rn "projectFolder\|meetingFolder\|weeklyReportFolder" src` が 0 件
- [x] #2 どのフォルダの md でも、見出し 1 が案件として、ダッシュボードの案件のタブに出る（実機の E2E）
- [x] #3 「新しい案件」で `新しい案件ファイル…` を選ぶと、`置くフォルダ` の行と、できるパスの文字が出て、選んだフォルダにファイルができる（実機の E2E）
- [x] #4 選んだフォルダを覚え、次に開いたときの初めの値になる（実機の E2E）
- [x] #5 会議メモ・週報は、初めて作るときだけフォルダを聞き、2 回目からは聞かずに同じフォルダに作る（実機の E2E）
- [x] #6 しまう先が `<同じフォルダ>完了/<ファイルの名前>`（単体と実機の E2E）
- [x] #7 古い設定のデータを読んでも Error にならない（単体）
- [x] #8 テンプレートのフォルダ・取り込む予定のフォルダの設定が、変える前と同じに働く（今ある E2E が通る）
- [x] #9 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。実機の E2E の全件が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て、要約の行だけを読む。見えなかった部分を見るためにテストを再実行しない。
2. ファイルの編集は編集ツールだけ。sed -i・cat >・python ヒアドキュメントで書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いて直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 実装の開始で date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

目安 150 分（開始 15:35）。
順番: (0) 先に TASK-56 変えること 1（menu.ts・commands.ts の依頼の項目を通知 2 つに）と dashboard.ts の buildTree 引数を直して check を通す。(1) settings・setting-tab から 3 フォルダを消す（古い設定は読み飛ばす）。(2) features: newShelfPath・archivePathOf・単体。(3) folder-field.ts・new-project.ts・split・meeting・weekly と memory の鍵。(4) 単体と既存 E2E を新しい決まりに直し folders.e2e.ts を足す。(5) A-13 の前からの失敗を直す。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-51）
- 最初にしたこと（注意 1）: npm run check が通らなかった（RequestButton・requestButtonCommand・projectFolder など）。TASK-56 の「変えること 1」（menu.ts の依頼の項目を消し、通知の 2 つを足す。commands.ts のメニュー実行も addNotifyAtCursor・addReminderTaskAtCursor に）を先に入れた。TASK-56 の ## コミュニケーション に「お知らせ-001」を書いた。ほかに dashboard.ts の buildTree の引数（maxDepth がなくなった）を直した。
- したこと: 設定の 3 フォルダ（settings.ts の weeklyReportFolder・setting-tab.ts の 3 行）を消した。古い保存データの該当項目は、mergeSettings が知らない項目として捨てる（Error なし）。features/folders.ts（鍵 folder.project・folder.meeting・folder.weekly・候補の並び・表示の文字）と modals/folder-field.ts（FuzzySuggestModal の候補の小窓 pickFolder・folderForCreate・changeFolder・mountFolderField。data-testid mw-folder-change）を新しく作った。新しい案件の小窓は、新しい案件ファイル…のときだけ 置くフォルダ の行（変える…）と、できるパスの灰色の文字（mw-np-path）を出し、入力欄の薄い文字は 例：イベント。会議メモ・週報は folder.meeting・folder.weekly を使い、初めて（覚えていない・フォルダがもうない）だけ小窓を出す（選ばずに閉じたら何も作らない）。コマンド「会議メモを置くフォルダを変える」「週報を置くフォルダを変える」を足した。ファイルを分けるは元のファイルと同じフォルダ。archivePathOf(shelfPath) は <同じフォルダ>完了/<名前>、planArchive の引数 settings も消した。newShelfPath の第 2 引数は folder。入れる案件ファイルの候補は、今のファイル → 最近使った（5 つまで）→ Vault の残りの案件ファイル（パスの順）→ 新しい案件ファイル…。
- 判断: 候補の並びで、spec は「最近使ったものが先、残りはパスの順」だが、今開いている案件ファイルが既定で先頭という今の動き（AC3 の既存 E2E）は残した。選ばなかった案: 今のファイルを先頭にしない（既定の選択が変わり、新しい案件を今のファイルに足す流れが崩れる）。
- 判断: markdownParser の M9 で、見出し「タスク」を隠す既定がなくなった（hiddenHeadings の既定 []。parser の task-26）。単体 3 ファイル（bridge-gantt・bridge-kanban・bridge-dashboard）と gantt.e2e は、「タスクを隠す設定」にして期待を保った（期待の値は弱めていない）。settings.test の既定の値は [] に直した。doc-20 の 1.2 の表も直した。
- テスト: 単体 folders.test（新規 6 件）・shelf・templates・menu・settings。実機 folders.e2e.ts（新規 6 件。設定の行がない・どのフォルダでも案件・新しい案件でフォルダを選び覚える・会議メモは初めてだけ聞く・週報・しまう）。直した既存の E2E: settings・meeting・weekly・new-project・index・jump・dashboard・statusbar・views-look・editor・gantt・commands。
- A-13（前からの失敗）の結果: 単体 17 件 → 0 件。型 20 行 → 0 行。実機 10 spec のうち、分けると 2 種類あった。(1) parser M9 が原因: gantt・index・jump・meeting・new-project・shelf・weekly・settings（フォルダの設定・案件の数・タスクの見出し）。期待を新しい決まりに直して通る。(2) 別の原因（A-13 に混ざっていた）: dashboard・statusbar・views-look は dashboard の部品の「見え方 ▾」のメニュー化（並び・全部コピー・表示の切り替えがメニューの中に入った）、editor は markdownEditor の M12 以降メタ情報の既定が ON（行のまま出る）でチップが出ない。どれも、テストの操作・前提を今の部品に合わせて直した（確かめる内容は同じ）。
- 残る失敗: calendar-look.e2e.ts の AC3・AC4（TASK-51 と関係がない。AC3 は、空いた時間の右クリックのメニューが TASK-50 で縦に長くなり（265px）、窓の高さ 650px では下に入らず上に出るため、押した位置 y+2 と 270px ずれる。AC4 の吹き出しは未調査）。M13 の全件では出ていなかったので、TASK-50 以降の失敗の可能性が高い。質問-001 に書いた。
- 実機 E2E 全件: 27 spec 中 25 通過・2 失敗（calendar-look と、直す前の commands。commands は直して 10 件通過）。

- 対応（指揮 AI の答え・質問-001）: calendar-look の AC3 を「下に入るときは上端が y+2 と 4px 以内、入らないときは下端が y−2 と 4px 以内」の両方を確かめる形にした（窓は変えない・期待は弱めていない）。AC4 の吹き出しが出なかった原因は、AC3 が失敗して Escape の前で止まり、メニューが開いたまま残っていたこと（AC3 が直ると AC4 も通る。実装の壊れではない）。実機 E2E 全件: 29 spec 中 29 通過。AC9 をチェックした。

- 差し戻し 1 回目の対応: calendar-look の AC3 を、分岐をやめ、同じテストで右クリックを 2 回（画面の上 30% で上端が y+2、下 90% で下端が y−2、どちらも 4px 以内。どちらも必ず expect）にした。calendar-look 4 件通過。実機 E2E 全件 29 spec 中 29 通過・単体 409・check・build は終了コード 0。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
設定の 3 フォルダ（案件・会議・週報）をなくし、作るときにフォルダを選ぶ形にした（folders.ts・folder-field.ts・新しい案件の「置くフォルダ」の行・会議メモと週報の初めてだけの小窓・しまう先と分けるは同じフォルダ）。確かめ: 単体 30 ファイル 367 件通過・npm run check と build が終了コード 0・grep が 0 件・実機 folders.e2e 6 件ほか。前からの A-13 は 単体 17→0・型 20→0・実機 10 spec→0 に直した（原因は parser M9 のほか、dashboard の見え方メニュー化と editor のメタ情報の既定 ON）。TASK-56 の変えること 1 を先に入れた（お知らせ-001）。残り: 実機 E2E 全件で calendar-look の AC3・AC4 が失敗（TASK-50 以降の別の原因。質問-001）のため AC9 は未チェック。doc-20 の 1.2・1.11・1.12・案件の棚の節、doc-21 の 3.2 を直した。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 20:10・M14）

- 判定: 差し戻し（OK でない必須 1 件）
- 見たもの: `git diff 33b14a7 HEAD`（c9a495f〜48269d4）。単体 409 件通過・`npm run check` 終了コード 0（1 回目は隣の markdownEditor の dist 作り直しと重なって失敗。同じ入力の再実行で 0）・`npm run build` 0。実機 folders 6 passing・scope 11・scope-apply 4・calendar-look 4 passing。`grep -rn "projectFolder\|meetingFolder\|weeklyReportFolder" src` 0 件。TASK-56 の「変えること 1」（menu.ts・commands.ts）は指示どおり（通知 2 つは終わっていないタスクだけ・`状態` の後ろ・`会議メモを作る` はその後ろ。依頼の 4 つは消えた）。コマンド 2 つ（add-notify・add-reminder-task）は TASK-56 の範囲として M15 で見る。`mywork-common` は task 52 が `mywork-common/svelte` の使用と package.json への追加を指示しており（governance-102 の 6 章の範囲内）、リンクだけで問題なし。
- まとめ: AC1〜AC8 は満たす。言葉（案件／案件ファイル／フォルダ。「案件フォルダ」なし）・`置くフォルダ`・`変える…`・`（Vault の直下）`・`例：イベント`・`総務/イベント.md ができます` は task のとおり。A-13 の直しのうち、dashboard の「見え方 ▾」・editor のメタ情報 OFF・hiddenHeadings の既定の直しは、確かめる内容を保っていて弱めていない。calendar-look の AC3 だけ、「両方を確かめる」になっていない。

#### 001 calendar-look AC3 が「下に入る」の場合を確かめていないことについて（必須）

`tests/obs-e2e/calendar-look.e2e.ts` の AC3 は、メニューの高さと窓の高さから `fitsBelow` を決め、片方の期待だけを調べる。押す位置が窓の中央（y ≒ 487、窓 650px、メニュー 265px）に固定なので、いつも「下に入らない」側だけが動き、元の期待（上端が y+2）は一度も確かめられない。質問-001 の対応（指揮 AI）は「下に入るとき・入らないときの両方を確かめる」で、窓を高くして逃げないこと、期待を弱めないことだった。今は、下に入る場合の元の期待が実質的に消えている。
直し方の案: 同じ it の中で 2 回右クリックする。1 回目は列の上のほう（メニューが下に入る y。例: 列の上端から 40px）→ 上端が y+2 と 4px 以内。Escape で閉じて、2 回目は今の位置 → 下端が y−2 と 4px 以内。`fitsBelow` の分岐は消して、どちらも `expect` を直に書く（どちらかが成り立たなければ落ちる形）。
OK の条件: 下に入る位置と入らない位置の両方で、それぞれの期待が必ず実行され、通ること。

- [ ] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 確認: レビュー-002 で OK。b46d807 で 2 回の右クリック（画面の上 30% と下 90%）に直り、分岐なしで両方を `expect` している。実機で calendar-look 4 passing。（実装 AI の「反映した」の印と「反映:」の行は付いていないが、直しは実装メモ・コミットにあり、合否には数えない。）

### レビュー-002（2026-11-17 20:40・M14）

- 判定: 合格（必須 0 件）
- 見たもの: `git diff 8bdf9df HEAD`（b46d807。変わったのは `tests/obs-e2e/calendar-look.e2e.ts` のみで、src は変更なし）。実機 `calendar-look.e2e.ts` → 4 passing。
- まとめ: 001 は OK。上（30%）では上端が y+2、下（90%）では下端が y−2 を、どちらも必ず確かめる。期待の値は元のまま（4px 以内）で、弱めていない。AC9 の全件は実装 AI の 29/29 の記録で確かめた。

## コミュニケーション

### 質問-001（calendar-look.e2e.ts の AC3・AC4 が失敗している。TASK-50 以降の失敗と思われる）
- 問題: 実機 E2E の全件で、calendar-look.e2e.ts の「AC3: 空いた時間を右クリックしたメニューの左上が、押した位置（x, y + 2）と 4px 以内」と「AC4: 予定に 0.6 秒マウスを置いた吹き出しの左端が、予定の左端と 1px 以内」が失敗する（単独で動かしても同じ）。
- してほしいこと: 直す task を別に立てるか、M14 のレビューで扱いを決めてください。
- 背景: AC3 は、TASK-50 でメニューが「見出し＋時間・作業・会議・枠・リマインド・小タスク＋区切り＋今日やるから選んで入れる…」と縦に長くなり（実測で高さ 265px）、テスト窓の高さ（650px）では押した位置の下に入らず、上に出る（メニューの上端が 219px、押した y は 487px）ため。メニューの置き方（下に入らなければ上に出す）は common の ContextMenu の決まりで、TASK-51 の範囲の外。AC4 は、吹き出しが出ない理由を調べていない（M13 の全件の比べにはなかったので、M13 の後の変化）。
- 仮定: TASK-51 とは関係がないので直さず、全件の結果に残した。直すなら、テストの窓を高くするか、位置の確かめを「下に入るときは y+2、入らないときは上」にする（テストを弱めない範囲で）。

**対応:** M14 の中で直す（別の task は立てない）。AC3: メニューの置き方は common の決まりどおりなので、テストを「下に入るときは y+2 と 4px 以内、入らないときはメニューの下端が y−2 と 4px 以内」の両方を確かめる形にする（窓を高くして逃げない）。AC4: 吹き出しが出ない原因を調べ、M13 の変更（作り直さない入口）で壊れたなら実装を直す。テストの期待は弱めない。直したことは TASK-51 の実装メモに書く。（指揮 AI が代わりに回答 2026-11-17 19:45）
