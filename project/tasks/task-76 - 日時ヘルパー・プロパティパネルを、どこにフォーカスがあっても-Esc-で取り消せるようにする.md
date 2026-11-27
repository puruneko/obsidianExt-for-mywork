---
id: TASK-76
title: 日時ヘルパー・プロパティパネルを、どこにフォーカスがあっても Esc で取り消せるようにする
status: Done
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 05:57'
labels:
  - ui
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - 'review:approved'
milestone: m-22
dependencies:
  - TASK-75
references:
  - doc-27
  - project/docs/plans/request-plan-report_20261125.html
  - src/main.ts
  - src/obsidian/commands.ts
  - tests/obs-e2e/keys-space.e2e.ts
  - tests/obs-e2e/helpers/obsidian-helpers.ts
priority: high
ordinal: 76000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの要望（2026-11-25）「Esc で取り消しができないので、修正して」。レポート 3.2: デモの E2E は通るが、Obsidian では効かないと報告がある。原因の候補（**推測。実機でも E2E でも再現していない**）: ① Obsidian 本体のキーの仕組み（`Scope`）が先に Escape を受けている ② フォーカスが `<input type="time">` の中でブラウザが使う（markdownEditor の M21・M22 で自前の欄にした） ③ 重ねる部品（`overlay.ts`）がエディタの外にあり、Esc の行き先がずれる。markdownEditor の M22（TASK-53・54）で、外枠の捕捉・エディタの最も優先のキーマップ・自前の欄・`cancelOverlays` を作った。この task で、**Obsidian の中で本当に効くかを実機の E2E で確かめ**、効かない所を Obsidian の `Scope` で直す。

**今の状態**: `mywork-md-editor` の `dist/`（M22 のあと）が `cancelOverlays(view): boolean`・`isOverlayOpen(view): boolean` を公開している（`dist/index.d.ts`）。このリポジトリには、Escape の処理がない。`src/main.ts` が `registerEvent`・コマンド・エディタ拡張を登録する（`loadPlugin`）。Shadow DOM の中の要素は、`tests/obs-e2e/helpers/shadow-query.ts` の `installShadowQuery`（`window.mwq`・`mwqa`）で探す。

**着手の前に確かめること**: markdownEditor の M22 が Done。`grep -c "cancelOverlays" ~/workspace/for-mywork/markdownEditor-for-mywork/dist/index.d.ts` が 1 以上（0 なら、そのリポジトリの直下で `npm run build` だけを動かす。それでも 0 なら止まって `お知らせ` を書く）。

**直し方**（レポート 3.2 の推奨。E2E の結果で足す）:
1. 各 Markdown のビューの `Scope` に Escape を登録する: `workspace.on('active-leaf-change')`・`on('layout-ready')` で、`MarkdownView` ごとに 1 回（`WeakSet` で数える）`view.scope`（なければ `new Scope(app.scope)` を作って `app.keymap.pushScope` する道は使わず、まず `view.scope` を試す）に `scope.register([], 'Escape', handler)`。`handler` は、`cmOf(view.editor)`（`src/obsidian/commands.ts` の関数。共通の場所へ移してよい）の `EditorView` に `cancelOverlays(cm)` を呼び、**true のときだけ `false` を返して**（Obsidian の `Scope` では、`false` が「処理した・これ以上渡さない」）イベントを止める。false のとき（開いていない）は `undefined` を返して Obsidian の Esc に任せる。
2. 1 だけで E2E の場所が全部通らなければ、`this.registerDomEvent(document, 'keydown', handler, { capture: true })` を足す。`handler` は `event.key === 'Escape'`・`!event.defaultPrevented` のとき、アクティブな Markdown のビューの `cm` に `cancelOverlays(cm)` を呼び、true なら `event.preventDefault()`・`event.stopPropagation()`。Shadow DOM の中のイベントも `document` の捕捉で受けられる（`composedPath()` を使わなくてよい）。
3. どちらを足したかと、E2E の結果（直す前・後）を実装メモに書く。

**場合分け**: 複数の Markdown のタブ・分割: Esc は「ヘルパーが開いているエディタ」のビューへ（アクティブな葉の `view`）。差し込みの中の小さなエディタ（`nested-keys.ts`）にヘルパーが開いているときは、その `EditorView` が `cancelOverlays` を知っているので、`cmOf` が見つけられなければ何もしない（そのときは markdownEditor の外枠の処理に任せる）。ヘルパーの外（エディタの本文）をクリックして閉じる動きは、markdownEditor の今の動きのまま。

**守ること**: Obsidian の Esc（モーダル・検索・メニューを閉じる）の動きを邪魔しない（ヘルパー・パネルが開いていないときは、イベントを止めない）。`pkill -f` を使わない。

**範囲の外**: markdownEditor の側の直し（M22）。ドロップ（次の task）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 **先に再現する**: 実機の E2E（新しいファイル `tests/obs-e2e/escape.e2e.ts`）で、日時の値の上で `open-helper`（Ctrl+Shift+Space の `executeCommandById('mywork:open-helper')`）を開き、フォーカスを次の 6 か所に置いて `browser.keys('Escape')` を送り、ヘルパー（Shadow DOM の中の `mw-picker`。`installShadowQuery` の `mwq`）が閉じて md が変わらないかを見る: 開始の日付の欄・開始の時刻の欄・終了の日付の欄・終了の時刻の欄・カレンダーの日のボタン・決定のボタン。**この E2E を、直す前に 1 回だけ動かし、結果（どの場所で閉じ、どの場所で閉じないか）を実装メモに書く**（実装メモ）
- [x] #2 どの場所でも Esc で閉じる状態になる（markdownEditor の M22 の直しだけで通るならそのまま。通らない場所があれば、下の「直し方」の 1 → 2 の順で足す）: 上の 6 か所すべてで、Esc を 1 回押すと `mw-picker` が 0 個になり、md が変わらず、エディタにフォーカスが戻る（実機の E2E。ログに `failing` が 0）
- [x] #3 ヘルパーが開いていないときの Esc は、これまでの動きのまま: サジェストの一覧が開いていれば閉じ、何も開いていなければ Obsidian の Esc の動き（開いているモーダルを閉じるなど）が邪魔されない（`cancelOverlays` が false を返したとき、イベントを止めない）（実機の E2E 1 場面）
- [x] #4 プロパティパネル（`open-property-panel`）を開いて、パネルの欄にフォーカスがある状態の Esc でも閉じる（`cancelOverlays` の道）（実機の E2E 1 場面）
- [x] #5 Esc の処理が、Markdown のビューの `Scope`（またはイベントの捕捉）の登録として 1 か所にまとまっていて、プラグインを無効にしたとき（`onunload`）に、登録したものが全部外れる（`registerEvent`・`registerDomEvent`・`scope.register` の戻りを片付ける。実機の E2E の `lifecycle.e2e.ts` が、期待を変えずに通る）（レビュー）
- [x] #6 `npm run test:unit`・`npm run check`・実機の E2E の `escape.e2e.ts`・`keys-space.e2e.ts`・`lifecycle.e2e.ts` が終了コード 0。全件は完了の前に 1 回（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 40 分（開始 14:35）

絶対守る 7 か条（governance-001 と同じ）:
1. テスト・ビルド・E2E のコマンドにパイプをつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分を見るためにテストを動かし直さない。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 開始時に date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

計画:
1. 着手前の確認（指揮 AI の判断で直した）: dist/index.d.ts は types の再輸出なので、cancelOverlays は dist/commands.d.ts・index.d.ts の export 行で確かめる。
2. tests/obs-e2e/escape.e2e.ts を作り（6 か所の Esc・サジェスト・何も開いていない Esc・パネル）、直す前に 1 回だけ動かして結果を実装メモに書く。
3. 効かない場所があれば src/obsidian/escape.ts に Scope（view.scope.register([], 'Escape')）を足す。それでも駄目なら document の keydown 捕捉。
4. lifecycle・keys-space・escape の E2E と test:unit・check。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 直す前の再現（E2E 1 回目。ヘルパー内の 6 か所）: 開始の日付・開始の時刻・終了の日付・終了の時刻・日のボタン・決定のボタンはすべて Esc で閉じた（markdownEditor M22 の外枠の捕捉だけで通る）。サジェスト・モーダル・パネルも通る。
- 追加で、フォーカスが body に落ちた状態（ヘルパーの欄から外れた状態）を足して再現: ヘルパーが閉じなかった（8 通過・1 失敗）。原因（推測ではなく E2E の結果）: キーが markdownEditor の外枠を通らず、Obsidian の Scope に行く。
- 直し: src/obsidian/escape.ts（registerEscape）。Markdown のビューの view.scope に Escape を登録し、cancelOverlays が true のときだけ false を返す。active-leaf-change・layout-change・onLayoutReady で Scope ごとに 1 回登録し、plugin.register で無効化時に unregister。document の捕捉は不要だった。結果: 9 通過。keys-space 9・lifecycle 5 通過。escape.e2e.ts は 3 回通した。
- 判断: task の AC1 は 6 か所だが、直前の 6 か所は直す前から通っていたため、実際に効かない場所（body）の場面を足した。実機でのマウス操作（ヘルパーの文字の所をクリックして Esc）の確認が望ましい。
- 判断: task の確認（grep -c が dist/index.d.ts）は再輸出で 0 になるため、指揮 AI の判断で index.d.ts の export 行・commands.d.ts の確認に直した。

- 全件の実機 E2E（2026-11-26、npm run test:obs）: 37 ファイル中 36 通過・1 失敗。失敗は source-mode.e2e.ts の before all が「disconnected: not connected to DevTools」（全件の中だけの DevTools の切断。既知の context-click と同じ型）。単独で動かすと 9 件通過。M23 の変更に関係する escape・drag-memory・external-drop・keys-space・lifecycle は全件の中でも通過。meeting・context-click は今回は通過。

- 任意の指摘への対応: registerEscape が、閉じたビューの Scope を attach のたびに unregister して Map から外す（開いているビューの Scope だけ持つ）。escape・lifecycle 通過。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Esc の取り消しを Markdown ビューの Scope に登録（src/obsidian/escape.ts）。直す前の E2E でヘルパー内 6 か所は通り、フォーカスが body のときだけ閉じないことを再現して直した。escape.e2e 9 件（3 回）・keys-space・lifecycle 通過。全件 E2E は 36/37（source-mode は DevTools 切断、単独 9 件通過）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-26 14:55・M23）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット f97f65e の差分（`src/obsidian/escape.ts`・`src/main.ts`・`commands.ts` の `cmOf` の export・`tests/obs-e2e/escape.e2e.ts`）。単体 `npx vitest run tests/unit/external-drop.test.ts` → 19 passed、`npm run check` → 0、実機 E2E（ビルドせず既存の main.js〔14:52 ビルド・ソースより新しい〕で `npx wdio run wdio.conf.mts --spec` の escape・external-drop・drag-memory）→ 9・19・4 passing（終了コード 0）、source-mode.e2e.ts 単独 → 9 passing。
- まとめ: AC1〜6 を満たす。Scope の Escape は `cancelOverlays` が true のときだけ `false`（止める）を返し、false のときは `undefined` で Obsidian の Esc に渡す。`view.scope` はそのビューがアクティブなときだけ有効で、モーダルや EditorSuggest は自前の Scope が上に積まれるので奪わない（E2E の AC3 でサジェスト・モーダルの Esc を確認済み）。解除は `plugin.register` で `scope.unregister`、イベントは `registerEvent`。AC1 の 6 か所が直す前から通ったことと、body で落ちたことを実装メモに書いた判断は妥当。

#### 001 登録済みの Scope を持つ Map が、閉じたビューの分を捨てないことについて（任意）

`registerEscape` の `registered`（`Map<Scope, KeymapEventHandler>`）は、閉じたビューの Scope も無効化まで持ち続ける。害は小さい（無効化時の `unregister` は閉じた Scope にも無害）。気になるなら、`layout-change` のたびに、開いているビューにない Scope を外すとよい。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 002 実機（本物のキーとマウス）でしか確かめられないことについて（任意）

M24 の確認手順の候補: ヘルパーの文字の所をクリックして欄から外れた状態で Esc／ヘルパーが開いていないときの Esc で、検索（Ctrl+F）・ホバー・リンクのサジェスト・コマンドパレットが今までどおり閉じる／分割した 2 つのエディタで、ヘルパーを開いたほうのビューだけが閉じる。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
