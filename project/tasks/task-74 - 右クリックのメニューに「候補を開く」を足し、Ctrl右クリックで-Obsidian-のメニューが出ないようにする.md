---
id: TASK-74
title: 右クリックのメニューに「候補を開く」を足し、Ctrl+右クリックで Obsidian のメニューが出ないようにする
status: Done
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 04:25'
labels:
  - ui
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - 'review:approved'
milestone: m-21
dependencies:
  - TASK-73
references:
  - doc-27
  - project/docs/plans/request-plan-report_20261125.html
  - src/bridge/menu.ts
  - src/obsidian/commands.ts
  - src/main.ts
  - tests/obs-e2e/calendar-menu.e2e.ts
priority: high
ordinal: 74000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの要望（2026-11-25）「ctrl+右クリックでも同じ機能が呼び出されるようにして」。オーナーの答え（質問-103 A）: 新しいボタンは作らず、キーと Ctrl+右クリックだけ。右クリックのメニューに「候補を開く」を 1 つ足す。Ctrl+Shift+右クリックはヘルパーを直接開く。

**今の状態**: markdownEditor の M20（TASK-49）で、`myworkEditor()` の拡張が、Ctrl+右クリック・Ctrl+Shift+右クリックの `contextmenu` を受け、`preventDefault` して `openSuggestAtCursor`・`openHelperAtCursor` を呼ぶ（`mywork-md-editor` の `dist/`）。このリポジトリでは、`src/obsidian/commands.ts` の 136 行付近で `plugin.app.workspace.on('editor-menu', (menu, editor) => …)` が、`menuEntriesForLine(doc, line)`（`src/bridge/menu.ts`）の項目をメニューに足す。右クリックのメニューには、タスクなら プロパティ・種類 ▸・状態 ▸・通知を追加…が出る。**Obsidian が自分の `contextmenu` の処理で `editor-menu` を出す順序と、markdownEditor の拡張の `preventDefault` の順序は、確かめていない**（推測: 拡張が先に `preventDefault` しても、Obsidian が別の層で受けて出すことがある）。実機の E2E で確かめてから決める。

**変える場所**:
- `src/bridge/menu.ts`: `MenuAction` に `{ type: 'suggest' }`。`menuEntriesForLine` の結果の先頭に「候補を開く」を足す（既存の分岐ごとの `return` の前に、先頭へ入れる形にまとめる。`entries` の作り方を整理してよい）。
- `src/obsidian/commands.ts`: `MenuAction` を実行する所（`type` ごとの分岐）に `suggest` を足す。`cmOf(editor)` で `EditorView` を取り、`openSuggestAtCursor(view)` を呼ぶ（`mywork-md-editor` の公開関数）。メニューを開いた右クリックの位置へのカーソルの移動は、Obsidian が右クリックの位置にカーソルを動かす今の動きのまま（動かしていなければ、`editor-menu` のイベントのときの `editor.getCursor()` を使う）。
- 実機の E2E: `tests/obs-e2e/` に新しいファイル `context-click.e2e.ts`（既存の `calendar-menu.e2e.ts`・`keys-space.e2e.ts` の道具を使う）。AC の 3 場面。`browser.execute` の中で `new MouseEvent('contextmenu', { bubbles: true, cancelable: true, ctrlKey: true, clientX, clientY, button: 2 })` を `.cm-content` の行に `dispatchEvent` する。
- 必要なら `src/main.ts` の捕捉の `contextmenu`（AC のとおり）。

**場合分け**: Ctrl+右クリックで、押した位置が文書の外のとき（`posAtCoords` が null）は、何も開かず `preventDefault` だけ（markdownEditor と同じ）。ソースモードでも同じ（`.cm-content` は同じ）。読む画面（プレビュー）の右クリックは変えない。

**守ること**: 右クリックのメニューの既存の項目の並びと言葉を変えない（先頭に 1 つ足すだけ）。

**範囲の外**: 新しいボタン（質問-103 A で作らない）。キーの割り当て（前の task）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `menuEntriesForLine(doc, line)`（`src/bridge/menu.ts`）が、どの行でも（タスク・項目・見出し・わからない の行・空の行・ふつうの文）、先頭に `{ label: '候補を開く', action: { type: 'suggest' } }` を返す。`MenuAction` に `{ type: 'suggest' }` が入る。わからない の行は `[候補を開く, 解決にする]`、空の行は `[候補を開く, テンプレートを入れる]`、ふつうの文（今は空の配列）は `[候補を開く]`（単体。既存の項目の並びと言葉は変えない）
- [x] #2 右クリックのメニューで「候補を開く」を選ぶと、右クリックした位置にカーソルが動いたうえで、サジェストの一覧が開く（`openSuggestAtCursor`。ライブプレビューとソースモードの両方）。選択範囲があるとき・候補が 0 件のときは、何も開かず Notice は出さない（実機の E2E。右クリックの位置は、`editor-menu` を開いた行のカーソル）
- [x] #3 Ctrl を押しながら右クリックすると、Obsidian の右クリックのメニュー（`.menu` の要素）が出ず、サジェストの一覧（`mw-suggest`）が開く。Ctrl+Shift+右クリックでも `.menu` が出ず、ヘルパーが直接開く（日時の値の上なら日時ヘルパー、タスクの行ならプロパティパネル）。ふつうの右クリックでは、これまでどおり `.menu` が出る（実機の E2E。`browser.execute` で `contextmenu` イベントを `ctrlKey: true` で `.cm-content` に送り、`.menu` が 0 個かを `waitUntil` で 1 秒見る）
- [x] #4 実機の E2E で、markdownEditor の拡張だけでは Obsidian のメニューが出てしまう場合、`src/main.ts`（または `src/obsidian/commands.ts` の登録の所）で `this.registerDomEvent(document, 'contextmenu', handler, { capture: true })` を足す。`handler` は、`event.ctrlKey` が true で `altKey`・`metaKey` が false で、`event.target` が Markdown のビューのエディタ（`.cm-content`）の中のときだけ、`event.preventDefault()`・`event.stopPropagation()` を呼び、`event.shiftKey` で `openHelperAtCursor`・`openSuggestAtCursor` を呼ぶ（呼ぶ前に、`view.posAtCoords` で押した位置へカーソルを動かす）。足したかどうかと理由を、実装メモに書く（実装メモ）
- [x] #5 Ctrl 付きの右クリックの処理が、読む画面（プレビュー）・カレンダーなどの別のビュー・差し込みの中の小さなエディタの外では何もしない（`.cm-content` の外では `preventDefault` しない）（実機の E2E 1 場面）
- [x] #6 `npm run test:unit`・`npm run check`・実機の E2E（右クリックの場面を足したファイルと `calendar-menu.e2e.ts`・`commands.e2e.ts`）が終了コード 0。全件は完了の前に 1 回（レビュー）。doc-20 の右クリックのメニューの節に「候補を開く」と Ctrl+右クリックの動きを書いた（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る7か条: 1 テスト・ビルド・E2Eにパイプをつながない。2 編集は編集ツールだけ。3 1回に1つ変え関係するテストだけ、全件は完了前に1回。4 同じ失敗2回で再実行をやめる。5 別プログラム絡みは直接確かめる。6 date確認。7 長い出力を取り込まない。
目安 60 分（開始 13:04）
menu.ts に suggest 追加→commands.ts の分岐→単体→context-click E2E で Obsidian のメニューが出るか確認→必要なら main.ts に capture
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- AC4: main.ts の捕捉の contextmenu は足さなかった。理由: 実機の E2E（context-click.e2e.ts。ライブプレビュー・ソースモード）で、markdownEditor の拡張だけで Ctrl+右クリック・Ctrl+Shift+右クリックの .menu が出ないことを確かめられたため。ただし E2E は contextmenu を dispatchEvent で送る合成イベント。本物のマウス（特に Windows で mouseup のあとに contextmenu が来る順）での確認は実機でお願いします（最終報告に手順）。
- 右クリックのメニューの項目は Obsidian 自身の項目（リンクを追加など）の後ろに出る。『先頭』は mywork の項目の先頭の意味。
- E2E でプロパティパネルは Esc で閉じない場合があり（TASK-76 の範囲）、取消ボタンで閉じている。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
menu.ts に suggest を足し(どの行でも先頭)、commands.ts で openSuggestAtCursor を呼ぶ。単体 menu 14 件通過。context-click.e2e.ts 7 件・commands 15 件・calendar-menu 17 件通過。main.ts の追加処理は不要だった。AC6 の全件実行と check は最後に 1 回。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-26 13:25・M22）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット 630da30 の差分。`npx vitest run tests/unit/menu.test.ts` ほか → 49 passed。`npm run check` → 0 errors。`npm run test:obs -- --spec tests/obs-e2e/context-click.e2e.ts` → 7 passing。
- まとめ: AC1〜6 を満たす。`menuEntriesForLine` はどの行でも先頭が「候補を開く」で、既存の項目の並びと言葉は変わらない。AC4 は、実機の E2E で markdownEditor の拡張だけで Ctrl+右クリック・Ctrl+Shift+右クリックの `.menu` が出ないことを確かめ、`main.ts` に捕捉を足さなかった。実装メモに理由があり、妥当（足さない側の判断）。AC5 は、エディタの外（タブのヘッダ）で `preventDefault` されないことを 1 場面で確かめている。「候補を開く」は Obsidian 自身の項目の後ろ・mywork の項目の先頭、という読みは、実装メモに書かれていて妥当。

#### 001 E2E の「候補を開く」の場面が、右クリックの位置へカーソルが動くことを確かめていないことについて（任意）

AC2 は「右クリックした位置にカーソルが動いたうえで」開く、とある。E2E は、カーソルを先頭の行に置いたまま `contextmenu` を送り、メニューの項目を押して一覧が開くことだけを見ている。合成の `contextmenu` はマウスを押す動き（mousedown）を伴わないので、カーソルは動かない。位置への移動は Obsidian の動きに頼っていて（`runMenuAction` は `openSuggestAtCursor(cm)` だけ）、実機で本物のマウスの右クリックで確かめる必要がある（実装メモにも書かれている）。メニューを出す前に `mousedown`（button 2）を送るか、メニューの行（タスクの行ならプロパティの項目がある）を確かめると、位置のずれを見つけられる。本物のマウスでの確認は、M24 の確認手順に入れてほしい。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
