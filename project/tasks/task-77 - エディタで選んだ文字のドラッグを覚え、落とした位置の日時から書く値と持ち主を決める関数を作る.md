---
id: TASK-77
title: エディタで選んだ文字のドラッグを覚え、落とした位置の日時から書く値と持ち主を決める関数を作る
status: Done
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 05:55'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:4'
  - 'review:approved'
milestone: m-22
dependencies:
  - TASK-76
references:
  - doc-27
  - project/docs/plans/request-plan-report_20261125.html
  - src/main.ts
  - src/bridge/lock.ts
  - src/obsidian/navigate.ts
priority: high
ordinal: 77000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの要望（2026-11-25）「エディタの md 文字列（ソース・プレビューのどちらも）を選択しているとき、それを DnD でカレンダーの上にドロップしたら、その位置の日時情報を md 側に追加する」。レポート 4 章: エディタ（CodeMirror）は、選んだ文字をつかんで外へドラッグできるが、どのファイルのどの行かは渡らない。この task で、つかんだ側（`dragstart`）が「ファイル・選んだ範囲」を覚える部分と、落とした位置から「書く値」と「持ち主」を決める純粋な関数を作る（plan doc-27 の「決まっていること」2。書くのは次の task）。

**今の状態**: ドラッグの記憶・落としの処理はない。`src/bridge/lock.ts` の `lockedAt(doc, line)`・`src/obsidian/navigate.ts` の `openAtLine(app, path, line)`（そのファイルを開いて前に出し、カーソルを行へ動かして `MarkdownView` を返す）がある。持ち主の決め方は、markdownEditor の `ownerAt`（`src/picker/picker.ts`。公開されていない）と同じ: `ownerItemOfLine(doc, line)` から、`role` が `'task'`・`'item'` になるまで親（`parent`）をたどる → なければ `headingAtLine(doc, line)` が level 1 なら見出し。`setProperty(doc, owner, prop, raw)`・`formatTime`・`parseDocument`・`ownerItemOfLine`・`headingAtLine`・`addDays`・`toMinutes`・`fromMinutes` は `mywork-md-parser` の公開関数。

**変える場所**:
- 新しいファイル `src/features/external-drop.ts`（`ownerOfLine`・`dropValueOf`・`scheduleChangesFor`・`DragMemory`・`DragMemoryStore`。Obsidian に触れない純粋な部分）。`ExternalDrop` の型は `svelte-calendar-lib` の `ExternalDrop`（calendar の M16 の `dist/`）を `import type` する（ganttchart の同じ型と形が同じ）。
- `src/main.ts`: `dragMemory = new DragMemoryStore()` を持ち、`loadPlugin` で `registerDomEvent(document, 'dragstart', handler, true)`・`registerDomEvent(document, 'dragend', () => this.dragMemory.clear(), true)`。`handler(event)`: `event.target` が Element（テキストのときは `parentElement`）で、`closest('.cm-content')` があり、`app.workspace.getLeavesOfType('markdown')` のうち、その要素を `view.containerEl.contains(target)` で含む `MarkdownView` を見つける。`view.file?.path` が取れ、`cm = cmOf(view.editor)` の `state.selection.main` が空でないとき、`set({ path, from, to, line: cm.state.doc.lineAt(from).number - 1, text: cm.state.sliceDoc(from, to) })`。それ以外は何もしない（`clear` もしない）。
- テスト: `tests/unit/external-drop.test.ts`（AC の純粋な部分）、`tests/obs-e2e/drag-memory.e2e.ts`（AC の実機）。

**場合分け**: 選んだ範囲が複数の行にまたがる → `line` は始まりの行（質問-106 A）。`dragstart` が CodeMirror の中のリンク・画像のドラッグ（選択が空）→ 入れない。差し込みの中の小さなエディタ（`.cm-content` が別にある）→ その `view.containerEl` の外側のビューに当たるが、`cmOf(view.editor)` の選択は外側のエディタのもの（空なら入れない）。`ownerOfLine` で `heading.level` が 2 以上 → null（仮定 4）。`dropValueOf` の `start` が `'24:00'` などの不正な値は来ない（calendar・ganttchart が 23:30 までに収める）。

**守ること**: ドラッグ元のエディタの文字を消さない・変えない（このリポジトリは `dragstart` で覚えるだけ。`dropEffect` は calendar・ganttchart が `copy` にする）。

**範囲の外**: 落としたあとの書き込み・日時ヘルパーを開くこと・取消の巻き戻し（次の task）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `ownerOfLine(doc, line)`（`src/features/external-drop.ts`）が、行の持ち主を `{ owner: MetaOwner, line: number }`（`line` は持ち主の行）で返す。タスク（`role: 'task'`）の行・ふつうの項目（`'item'`）の行・それらの子のメタ行・メモの行（持ち主の項目をたどる）は `{ owner: { item: 項目の id }, line: 項目の行 }`、見出し 1 の行（とその直下のメタ行）は `{ owner: { heading: 見出しの index }, line: 見出しの行 }`。見出し 2 以下の行・どの項目・見出しにも属さない行・空の行・`##raw` の配下（`item.raw` か `heading.raw` が true）は null（単体。`parseDocument` の結果で確かめる）
- [x] #2 `dropValueOf(drop)` が、`start` があれば `start` から 30 分の範囲を返す: `{ date: '2026-11-26', start: '11:00' }` → `{ type: 'timeRange', date: '2026-11-26', start: '11:00', end: '11:30', tentative: false }`、`start: '23:30'` → 0 時をまたぐので `{ type: 'dateTimeRange', start: { date: '2026-11-26', time: '23:30' }, end: { date: '2026-11-27', time: '00:00' }, tentative: false }`、`start` がなければ `{ type: 'date', date: '2026-11-26', tentative: false }`（単体。`formatTime` すると `2026-11-26T11:00/11:30`・`2026-11-26T23:30/2026-11-27T00:00`・`2026-11-26`）
- [x] #3 `scheduleChangesFor(doc, line, drop)` が、`ownerOfLine` と `dropValueOf` と `setProperty(doc, owner, 'schedule', formatTime(value))` から、1 回の変更（`TextChange[]`）を返す。持ち主がなければ null。すでに `@実施日時` があれば、その値を置き換える変更（メタ行を足さない）、なければ、メタ行を足す変更（単体。`- [ ] 見積もりを出す` に `{ date: '2026-11-26', start: '11:00' }` → 子のメタ行 `  - @実施日時: 2026-11-26T11:00/11:30` が足される。すでに `  - @実施日時: 2026-11-20` があるとき → その行が `2026-11-26T11:00/11:30` に置き換わる）
- [x] #4 `DragMemory`（`{ path: string; from: number; to: number; line: number; text: string }`）を持つ入れ物 `DragMemoryStore`（`set`・`get`・`clear`）があり、`MyworkPlugin`（`src/main.ts`）が 1 つ持つ（`plugin.dragMemory`）（単体。`set` した値が `get` で返り、`clear` で null）
- [x] #5 プラグインが読み込まれると、`document` の `dragstart`（捕捉）で、イベントの対象が Markdown のビューのエディタ（`.cm-content` の中）で、そのエディタの選択範囲が空でないとき、`plugin.dragMemory` に `{ path: ファイルのパス, from, to, line: 選択の始まりの行（0 始まり）, text: 選んだ文字 }` を入れる。`dragend`（捕捉）と、プラグインの無効化で、`clear` する。読む画面（プレビュー）・カレンダーなどの別のビュー・選択が空・`path` が取れないときは入れない（実機の E2E。`editor.setSelection` で選んでから、`.cm-content` に `new DragEvent('dragstart', { bubbles: true })` を送って `plugin.dragMemory.get()` を見る。ライブプレビューとソースモードの両方。`dragend` を送ると null。読む画面で `dragstart` を送ると null）
- [x] #6 登録は `registerDomEvent` で、プラグインを無効にすると外れる（`lifecycle.e2e.ts` が期待を変えずに通る）。`npm run test:unit`・`npm run check`・実機の E2E（新しいファイル `tests/obs-e2e/drag-memory.e2e.ts`）が終了コード 0（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 25 分（開始 14:38）

絶対守る 7 か条（governance-001 と同じ）:
1. テスト・ビルド・E2E のコマンドにパイプをつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分を見るためにテストを動かし直さない。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 開始時に date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

計画:
1. 着手前の確認: dist/types.d.ts の ExternalDrop（calendar・ganttchart）は確認済み。
2. src/features/external-drop.ts（ownerOfLine・dropValueOf・scheduleChangesFor・DragMemoryStore）と単体テスト。
3. main.ts に dragMemory と dragstart・dragend の registerDomEvent。実機の E2E drag-memory.e2e.ts。
4. lifecycle E2E・check。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: dragstart の登録は task の指定どおり registerDomEvent（捕捉）。関数は main.ts に直接書かず src/obsidian/external-drop.ts の registerDragMemory にまとめ、main.ts から呼ぶ（TASK-78 のファイルに同居）。無効化時の clear は plugin.register。
- 単体 12 件（tests/unit/external-drop.test.ts）、実機 E2E drag-memory.e2e.ts 4 件を 3 回通過。lifecycle 5 件・check 通過。
- 気づき: 単体の AC1 の「メモの行は親のタスクをたどる」は、「  - メモの行」のような子の項目は role が item でそれ自体が持ち主になる（仕様どおり）。親をたどるのは meta 行など role が task・item 以外の行。
- 注意: AC6 の npm run test:unit 全件は完了前に 1 回（TASK-79 のあと）。

- 全件の実機 E2E（2026-11-26、npm run test:obs）: 37 ファイル中 36 通過・1 失敗。失敗は source-mode.e2e.ts の before all が「disconnected: not connected to DevTools」（全件の中だけの DevTools の切断。既知の context-click と同じ型）。単独で動かすと 9 件通過。M23 の変更に関係する escape・drag-memory・external-drop・keys-space・lifecycle は全件の中でも通過。meeting・context-click は今回は通過。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
ownerOfLine・dropValueOf・scheduleChangesFor・DragMemoryStore（src/features/external-drop.ts）と、dragstart/dragend の記憶（src/obsidian/external-drop.ts の registerDragMemory、main.ts の plugin.dragMemory）を作った。単体 12 件・実機 E2E 4 件通過。AC6 の全件テストは M23 の完了前に 1 回行う。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-26 14:55・M23）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット c98ee3d の差分（`src/features/external-drop.ts`・`src/obsidian/external-drop.ts` の `registerDragMemory`・`main.ts`・単体・`drag-memory.e2e.ts`）。単体 `npx vitest run tests/unit/external-drop.test.ts` → 19 passed、`npm run check` → 0、実機 E2E（ビルドせず既存の main.js〔14:52 ビルド・ソースより新しい〕で `npx wdio run wdio.conf.mts --spec` の escape・external-drop・drag-memory）→ 9・19・4 passing（終了コード 0）、source-mode.e2e.ts 単独 → 9 passing。
- まとめ: AC1〜6 を満たす。`ownerOfLine` は親をたどり、raw・見出し 2 以下は null。`dropValueOf` の 23:30 は日をまたぐ形。`dragstart` は捕捉で覚えるだけで、エディタの文字に触れない。`registerDomEvent` と `plugin.register`（clear）で無効化時に外れ、`lifecycle` に影響はない。実装メモの「子のメモの行は項目でそれ自体が持ち主」は parser の role の仕様どおりで、task の AC1 の読みとの差も妥当に説明されている。
