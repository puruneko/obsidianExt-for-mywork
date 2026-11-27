---
id: TASK-78
title: カレンダーに落とした文字の行へ実施日時を書き、その行で日時ヘルパーを開いて、取消で元に戻す
status: Done
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 05:55'
labels:
  - ui
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - 'review:approved'
milestone: m-22
dependencies:
  - TASK-77
references:
  - doc-27
  - project/docs/plans/request-plan-report_20261125.html
  - src/features/external-drop.ts
  - src/obsidian/views/CalendarView.ts
  - src/obsidian/navigate.ts
  - src/obsidian/apply.ts
priority: high
ordinal: 78000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの要望（2026-11-25）「エディタの md 文字列を選択しているとき、それを DnD でカレンダーの上にドロップしたら、その位置の日時情報を md 側に追加する。ドロップ時に日時の md のヘルパーを起動しフォーカスを移す。既定値は実施日時で期間は 30 分（ガントチャートも同様）」。オーナーの答え（質問-105 A）: ヘルパーで取消したら、書いた `@実施日時` も元に戻す。モック 6（`project/docs/plans/request-plan-report_20261125.html` の 1263〜1300 行）。plan doc-27 の「決まっていること」2。

**今の状態**: calendar（M16）・ganttchart（M17）の `dist/` が `onExternalDrop({ date, start? })` を公開している。TASK-77 で `plugin.dragMemory`・`ownerOfLine`・`dropValueOf`・`scheduleChangesFor` ができている。markdownEditor の M22 の `dist/` が `openDatePicker(view, line, prop, opts?)`（`opts.onCancel`・`opts.onDecide`）・`applyTextChanges(view, changes, userEvent)` を公開している。`openAtLine(app, path, line)`（`src/obsidian/navigate.ts`）は、そのファイルを開いている葉を前に出し、カーソルを行へ動かして `MarkdownView` を返す。`cmOf(editor)`（`src/obsidian/commands.ts`。`Editor` の中の `EditorView`）。`CalendarView.ts` の props（`onMove`・`onOpen` など）の並びに足す。

**着手の前に確かめること**: markdownEditor の M22・calendar の M16・ganttchart の M17 が Done（各リポジトリの直下で `backlog milestone list`。読むだけ）。`grep -c "onExternalDrop" ~/workspace/for-mywork/calendar-for-mywork/dist/index.d.ts ~/workspace/for-mywork/ganttchart-for-mywork/dist/index.d.ts` が両方 1 以上、`grep -c "onCancel" ~/workspace/for-mywork/markdownEditor-for-mywork/dist/index.d.ts` が 1 以上。足りなければ、そのリポジトリの直下で `npm run build` だけを動かす。それでも足りなければ止まって `お知らせ` を書く。

**変える場所**:
- 新しいファイル `src/obsidian/external-drop.ts`: `handleExternalDrop(plugin: MyworkPlugin, drop: ExternalDrop): Promise<void>`。順:
  1. `const mem = plugin.dragMemory.get()`。null → Notice して終わる。
  2. `const view = await openAtLine(plugin.app, mem.path, mem.line)`。null → 終わる（`openAtLine` が Notice を出す）。`const cm = cmOf(view.editor)`。null → 終わる。
  3. `const text = cm.state.doc.toString()`、`const doc = parseDocument(text, mem.path)`。`const line = mem.line`（`mem.from` の位置の行が `cm.state.sliceDoc(mem.from, mem.to) === mem.text` のとき、`cm.state.doc.lineAt(mem.from).number - 1` を使う。文字が変わっていれば `mem.line`）。
  4. `const changes = scheduleChangesFor(doc, line, drop)`。null → TASK-79 の場合分け（この task では Notice「タスクの行を選んでください」を出して終わる）。
  5. `const before = cm.state.doc`。`applyTextChanges(cm, changes, 'input.mywork.drop')`（1 回の変更）。`const after = cm.state.doc.toString()`。`const inverse = ChangeSet.of(changes, before.length).invert(before)`（`@codemirror/state`）。
  6. `const ownerLine = ownerOfLine(doc, line)!.line`。`cm.dispatch({ selection: { anchor: cm.state.doc.line(ownerLine + 1).to } })`。`cm.focus()`。
  7. `openDatePicker(cm, ownerLine, 'schedule', { onCancel: () => { if (cm.state.doc.toString() === after) cm.dispatch({ changes: inverse, userEvent: 'input.mywork.drop-revert' }); else new Notice('落とした日時を戻せませんでした（文書が変わっています）') } })`。
- `src/obsidian/views/CalendarView.ts`・`GanttView.ts`: props に `onExternalDrop`。
- テスト: 実機の E2E `tests/obs-e2e/external-drop.e2e.ts`（新しい）。テスト用の Vault の md を書き換えずに、テストの中で `writeVaultFile` で作って消す。エディタの選択は `editor.setSelection`、`dragstart` は `.cm-content` に `new DragEvent('dragstart', { bubbles: true, dataTransfer: new DataTransfer() })`、落とすのは、カレンダーの葉（Shadow DOM の `[data-testid="cal-day"][data-date="…"]`）に `dragover`・`drop`（`dataTransfer` に `text/plain` を入れた `DataTransfer`・`clientX`・`clientY`。位置は列の `getBoundingClientRect()` から求める）。1 回に落とすのは 1 つのビュー。

**場合分け**: 覚えたファイルが閉じられている（`openAtLine` が別の葉に開き直す）→ そのファイルが開く（`openAtLine` の動き）。持ち主の行が選んだ範囲の始まりの行と違う（選んだのが子のメモの行）→ 持ち主の行へヘルパーを開く（`ownerLine`）。落とした日付が、ファイルのほかの `@実施日時` と同じでも、そのまま書く。

**守ること**: 書くのは `@実施日時` だけ。`@想定期間`・`@期限` は触らない。1 回の変更で書き、取り消しも 1 回で戻る（`applyTextChanges` の 1 回の `dispatch`）。オーナーの Vault を使わない。

**範囲の外**: 持ち主がないとき・ロック・見出し 2 以下・`##raw` の知らせの文言の確かめ（次の task。この task では、持ち主がないとき Notice だけ）。日時ヘルパーの画面そのもの（markdownEditor の M22）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `handleExternalDrop(plugin, drop)`（新しいファイル `src/obsidian/external-drop.ts`）が、カレンダーの `onExternalDrop` から呼ばれる（`CalendarView.ts` の props に `onExternalDrop: (drop) => void handleExternalDrop(plugin, drop)`）。覚えたドラッグ（`plugin.dragMemory.get()`）がないとき、Notice「エディタで文字を選んで、そのままドラッグしてください」を出して何もしない（実機の E2E 1 場面）
- [x] #2 覚えたドラッグがあるとき、そのファイルのエディタのタブが前に出て（`workspace.activeLeaf` がそのファイルの `MarkdownView`）、選んだ範囲の始まりの行の持ち主の行へカーソルが動き、`@実施日時` が 1 回の変更で書かれる。時間の欄に落とした（`{ date: '2026-11-26', start: '11:00' }`）なら `@実施日時: 2026-11-26T11:00/11:30`（30 分）、終日欄・月に落とした（`{ date }` だけ）なら `@実施日時: 2026-11-26`。タスクの行 `- [ ] 見積もりを出す` なら、子のメタ行として足される。すでに `@実施日時` があれば、その行が置き換わる（実機の E2E。ライブプレビューとソースモードの両方）
- [x] #3 書いたあと、その行（持ち主の行）で日時ヘルパー（`mw-picker`。Shadow DOM の中）が開き、フォーカスがヘルパーの開始の日付の欄にある（`document.activeElement` の道は Shadow DOM のため、`mwq('[data-testid="mw-picker-date"][data-row="start"]')` が `getRootNode().activeElement` と同じ）。ヘルパーの値は、書いた `@実施日時` の値（開始 11:00・終了 11:30）で開く（実機の E2E）
- [x] #4 ヘルパーで決定（Enter）すると、ヘルパーの値で `@実施日時` が書き換わる（書いた行が 1 行のまま。メタ行が増えない）。取消（Esc・取消ボタン）すると、書いた `@実施日時` が落とす前の状態に戻る（メタ行がなければ消え、あれば元の値に戻る）。取消のとき、文書が書いた直後のままでなければ（ユーザーが間に編集した）、戻さずに Notice「落とした日時を戻せませんでした（文書が変わっています）」を出す（実機の E2E。戻しの 2 通り: メタ行がなかった場合・元の値があった場合）
- [x] #5 ドラッグ元のエディタの選んだ文字が、落としたあとも消えていない（`dropEffect` が `copy` のため。実機の E2E で、落とす前後の `editor.getValue()` の、選んだ文字を含む部分が同じ。`@実施日時` を足した差だけ違う）
- [x] #6 `GanttView.ts` の props にも `onExternalDrop: (drop) => void handleExternalDrop(plugin, drop)` がある（`svelte-gantt-lib` の `ExternalDrop`。同じ形）。ガントに落としても、カレンダーと同じ結果になる（実機の E2E 1 場面。目盛りが日のときは日付だけ）
- [x] #7 `npm run test:unit`・`npm run check`・実機の E2E（新しいファイル `tests/obs-e2e/external-drop.e2e.ts`）が終了コード 0。全件は完了の前に 1 回（レビュー）。doc-20 に「エディタの文字をカレンダー・ガントへ落とす」の節（動き・30 分・取消で戻す・持ち主の決め方）を足した（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 50 分（開始 14:41）

絶対守る 7 か条（governance-001 と同じ）:
1. テスト・ビルド・E2E のコマンドにパイプをつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分を見るためにテストを動かし直さない。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 開始時に date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

計画:
1. 着手前の確認（指揮 AI の判断で直した）: onExternalDrop は calendar・ganttchart の dist/types.d.ts、onCancel は markdownEditor の dist/picker/picker.d.ts で確認済み。
2. src/obsidian/external-drop.ts に handleExternalDrop を足す（記憶 → openAtLine → 変更 → 1 回の dispatch → カーソル → openDatePicker + onCancel で巻き戻し）。
3. CalendarView.ts・GanttView.ts の props に onExternalDrop。
4. 実機 E2E external-drop.e2e.ts（カレンダーとガント、LP とソース、取消 2 通り、文字が消えない）。
5. doc-20 に節を足す。check・単体。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 着手前の確認（指揮 AI の判断で直した）: onExternalDrop は calendar・ganttchart の dist/types.d.ts、onCancel は markdownEditor の dist/picker/picker.d.ts で確認（index.d.ts は再輸出のため 0 件）。
- 実装: src/obsidian/external-drop.ts の handleExternalDrop。記憶は最初の同期の行で読む（dragend の消去より先）。書く前に before・after を取り、ChangeSet.invert で取消の変更を作る。
- E2E external-drop.e2e.ts 8 場面（記憶なし・LP・ソース・Enter 決定・置き換え取消・終日欄・間の編集で戻さない・ガント）を 3 回通過。check 通過。
- 判断: ガントの E2E は目盛りの設定に依らないよう、落とした格子セルの data-start の日付が @実施日時 に入ることで確かめた（目盛りが日以外なら時刻も付く）。
- 実機（本物のマウス）でしか確かめられないこと: 本物のドラッグ操作でエディタの選んだ文字が消えない・落とし先の影・ラベルが出る・dragend が drop のあとに来ても記憶を読めている（drop は同期で記憶を読むため問題ない見込み）。
- AC7: doc-20 に 1.14 を足した。npm run test:unit の全件は M23 の完了前に 1 回行う（レビュー項目のため AC7 は全件のあとにチェックする）。

- 全件の実機 E2E（2026-11-26、npm run test:obs）: 37 ファイル中 36 通過・1 失敗。失敗は source-mode.e2e.ts の before all が「disconnected: not connected to DevTools」（全件の中だけの DevTools の切断。既知の context-click と同じ型）。単独で動かすと 9 件通過。M23 の変更に関係する escape・drag-memory・external-drop・keys-space・lifecycle は全件の中でも通過。meeting・context-click は今回は通過。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
handleExternalDrop と onExternalDrop の接続（カレンダー・ガント）を作り、書き込み 1 回・取消で戻す・ヘルパーを開く動きを実機 E2E 8 場面で確かめた。doc-20 に 1.14 を追加。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-26 14:55・M23）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット 95adef5 の差分（`src/obsidian/external-drop.ts` の `handleExternalDrop`・`CalendarView.ts`・`GanttView.ts`・doc-20 の 1.14・`external-drop.e2e.ts`）。単体 `npx vitest run tests/unit/external-drop.test.ts` → 19 passed、`npm run check` → 0、実機 E2E（ビルドせず既存の main.js〔14:52 ビルド・ソースより新しい〕で `npx wdio run wdio.conf.mts --spec` の escape・external-drop・drag-memory）→ 9・19・4 passing（終了コード 0）、source-mode.e2e.ts 単独 → 9 passing。カレンダー・ガントの `dropEffect` は、calendar の `WeekView.svelte`・`MonthView.svelte`、ganttchart の `Timeline.svelte` が `copy` を設定していることをソースで読んで確認（読むだけ）。
- まとめ: AC1〜7 を満たす。書き込みは `applyTextChanges` 1 回で、逆の変更を `ChangeSet.invert` で作って 1 回の `dispatch` で戻すので、取消が 1 回の変更で戻る。取消は書いた直後のままのときだけ（違えば知らせて戻さない）。記憶は最初の同期の行で読むので、あとから来る `dragend` の消去に負けない。ドラッグ元の文字は覚えるだけで触れない。
- 見落としやすい点の確認: E2E の「文字が消えない」は合成イベント（DragEvent）で、`dropEffect` が copy で消えないこと自体は E2E で確かめていない（落とし先のソースで copy と確認した）。本物のドラッグでの確認は M24 の候補（下の 001）。

#### 001 実機（本物のマウス）でしか確かめられないことについて（任意）

M24 の確認手順の候補: (1) 本物のドラッグで、エディタの選んだ文字が消えず（移動にならず）、落とし先に影・ラベルが出る。(2) 書いたあと取消（Esc）して、Ctrl+Z を押したとき。取消は別の変更（`input.mywork.drop-revert`）として履歴に入るので、取消のあとの Ctrl+Z は「落とした日時を書き直す」動きになりうる。この動きを確かめ、気になるなら取消を Obsidian の undo と合わせる（例: 取消のとき undo を 1 回呼ぶ）かを決める。(3) ヘルパーを開いたまま Ctrl+Z を押すと、「戻せませんでした」の知らせで安全に止まる。(4) ヘルパーが開いている間に、本物のマウスで別の文字をつかんで落とす。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
