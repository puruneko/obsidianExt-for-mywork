---
id: TASK-107
title: 実機 E2E で、自動ボタンがないこと・ビューモードでカーソルを置いても位置が動かないこと・raw の「・」とコピーを確かめる
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 03:36'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - e2e
  - 'review:approved'
milestone: m-34
dependencies:
  - TASK-106
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - tests/obs-e2e/source-mode.e2e.ts
  - tests/obs-e2e/calendar-menu.e2e.ts
  - tests/obs-e2e/commands.e2e.ts
  - src/features/meeting.ts
priority: high
ordinal: 107000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownEditor M44・M49 の改修のうち、**Obsidian の中でしか分からないもの**を、配布物（`main.js`）を本物の Obsidian で動かして確かめる（governance-005 の T4。markdownEditor の計画 doc-30 の「仕様の対応表」が、この 4 つを obsidianExt M56 に任せている）:
- 通知・リマインドの自動で出るボタンがない（TASK-77）。
- ビューモードでカーソルを置いても、Obsidian のリストの「・」が出ず、文字の位置が動かない（TASK-81。原因は markdownEditor が隠した `- ` を戻すと Obsidian が「・」を描くことで、デモには Obsidian の「・」がない）。会議メモの 2〜5 行目（`@` の行と「案件：」の行）の縦の線が揃う（TASK-82）。
- raw の行で「-」と「・」が重ならない（TASK-83。原因は Obsidian の `app.css` の `.list-bullet`。デモには本物の Obsidian の CSS がない）。
- raw のコピーのアイコンで、クリップボードに配下の文字が入る（TASK-84。**クリップボードは実機でしか分からない**）。

**着手の前に確かめること**: TASK-106 が Done。markdownEditor M53 が合格し dist がある: `grep -c "mw-raw-copy" ../markdownEditor-for-mywork/dist/index.js`・`grep -c "mw-include-head" ../markdownEditor-for-mywork/dist/index.js` が 1 以上、`grep -c "mw-remind-button" ../markdownEditor-for-mywork/dist/index.js` が 0（0 でなければ M44 の dist でない。止まって指揮 AI に知らせる）。**同じリポジトリで、ほかの AI が実機 E2E を動かしていないこと**。

**今の状態（2026-11-29 に確かめた）**:
- `tests/obs-e2e/` に `mw-remind` を見る spec はない（`grep -rln "mw-remind" tests/obs-e2e` が 0 件）。「通知を追加」「リマインドタスクを追加」は、右クリックのメニューの場面がある（`commands.e2e.ts` 149・214 行目。この task では変えない。そのまま通ること）。
- raw の md の書き方の前例: `tests/obs-e2e/source-mode.e2e.ts` 340〜347 行目（`- [ ] 生の項目 ##raw`・`  - 生の行の例`）。raw の行は `.cm-line.mw-raw-line`（同 360 行目）。
- 会議メモの 2〜5 行目の形（このリポジトリの `src/features/meeting.ts` 24〜31 行目）: `- @実施日時: …`・`- @関係者:`・`- @EVENT:`・`- 案件：[[…]]`（`@` の行は半角「:」、案件は全角「：」）。
- Obsidian のライブプレビューは、リストの `-` を `<span class="list-bullet">-</span>` で包み、`.list-bullet { color: transparent }` と `::after` の「・」で描く（markdownEditor の TASK-83 が Obsidian 1.15.0 の `app.css` で確かめた）。カーソルのある行は `.cm-line.cm-active`。
- クリップボードを読む前例: `tests/obs-e2e/calendar-menu.e2e.ts` 93 行目 `(window as any).require('electron').clipboard.readText()`。知らせ（`host.notify`）は Obsidian の `Notice`（`document` の `.notice`）。
- markdownEditor の DOM（TASK-77・81〜84。読むだけ）: raw のコピーのボタン `<button class="mw-raw-copy" data-testid="mw-raw-copy" aria-label="raw をコピー">`（配下の最初の行の右上。エディタの DOM の中で、Shadow DOM ではない）。写すのは配下の行だけ（字下げは md のまま・`##raw` の行は含めない）。知らせの文は `コピーしました`。raw の行の左の線は `border-left` 3px・実線・`--mw-ink-3` の 40%。

**すること**: 新しい `tests/obs-e2e/editor-20261129.e2e.ts`（T4 の形: 利用者の操作 → 見える結果。固定の待ちをしない。`installShadowQuery` は要らない＝エディタの DOM は Shadow DOM の外）:
- 準備: `writeVaultFile('エディタの確かめ.md', <下の md>)` → 開く（`openFile`）→ ライブプレビューであること（`view.getState().source === false`）。
  ```md
  # エディタの確かめ
  - [ ] 通知のボタンの確かめ
  ## 会議の行
  - @実施日時: 2026-11-29T10:00/11:00
  - @関係者: 田中
  - @EVENT: 定例
  - 案件：[[新基幹システム導入]]
  ## raw の行
  - 生のまとまり ##raw
    - 子の一
    - 子の二
  ```
  （1 行目が 0 行目。会議の行は 3〜6 行目、raw の配下は 9・10 行目）
- 場面 1（自動ボタンがない）: エディタで 1 行目（「通知のボタンの確かめ」）の行末にカーソルを置く（`editor.setCursor({ line: 1, ch: <行の長さ> })` → エディタにフォーカス）→ 次の描き直しのあと（`browser.waitUntil` で `.cm-line.cm-active` の文字に「通知のボタンの確かめ」が入るまで）、`.workspace-leaf.mod-active .mw-remind-host` と `[data-testid="mw-remind-button"]` が 0 個。
- 場面 2（カーソルを置いても位置が動かない）: カーソルを 0 行目（見出し）に置き、3〜6 行目の値の文字（`2026`・`田中`・`定例`・`新基幹`）の左端の x を測る（行の DOM の中で `document.createRange()` をその文字の最初の文字に当てて `getBoundingClientRect().left`。ヘルパー `valueLeft(line, text)`）。次にカーソルを 4 行目（`@関係者`）の値の末尾に置く → 4 つの左端がそれぞれ前と ±1px 以内。カーソルの行（`.cm-line.cm-active`）の中に `.list-bullet` と `.cm-formatting-list` が 0 個。行の `innerText` がカーソルを置く前と同じ。
- 場面 3（縦の線が揃う）: 場面 2 の 4 つの左端の最大と最小の差が 1px 以内（`@` の行と「案件：」の行が 1 つのまとまり。markdownEditor の TASK-82）。
- 場面 4（カーソルを動かしても md が変わらない）: 場面 2 の後、`ArrowLeft` を 3 回・`ArrowRight` を 3 回押す（`browser.keys`）→ `readVaultFile` の文字と `editor.getValue()` が準備の md と同じ。
- 場面 5（raw の「-」と「・」が重ならない）: raw の配下の行（`.cm-line.mw-raw-line` のうち文字が「子の一」を含む行）の中の `.list-bullet` について、`getComputedStyle(el, '::after').display` が `none`（または `content` が `none`・`""`）で、`getComputedStyle(el).color` が行の `color` と同じ（透明 `rgba(0, 0, 0, 0)` でない）。`.list-bullet` がない（Obsidian が包まない）ときは、行の `innerText` が `- 子の一` で始まること（「・」が字として入っていない）を確かめ、どちらだったかを実装メモに書く。行の `border-left-width` が `3px`・`border-left-style` が `solid`。
- 場面 6（raw のコピー）: クリップボードを空にする（`require('electron').clipboard.writeText('')`）→ `[data-testid="mw-raw-copy"]` が 1 個で、`aria-label` が `raw をコピー` → その中央をマウスで押す（`browser.action('pointer')…down().up()`）→ `browser.waitUntil` でクリップボードの文字が `'  - 子の一\n  - 子の二'` になる。`.notice` に「コピーしました」が出る。md は準備のまま（`readVaultFile`）。
- `after`: `deleteVaultFile('エディタの確かめ.md')`。
- 実装メモに、場面ごとの測った値（場面 2 の 4 つの左端・前と後）と、場面 5 で `.list-bullet` があったか、3 回続けて通ったことを書く。

**場合分け**:
- 場面 2 で左端が 1px より動いた → markdownEditor の TASK-81 の不具合（Obsidian の中だけで起きる）。直さず `お知らせ` に「どの行が何 px 動いたか・`.list-bullet` の数」を書いて止まる。
- 場面 6 でクリップボードが変わらない → `navigator.clipboard.writeText` が Obsidian で拒まれた可能性（推測）。直さず `お知らせ` に書く。
- テスト用の Vault の `新基幹システム導入` は `案件/社内システム.md` にある（リンクが読める）。

**守ること**: 既存の実機 E2E（`commands.e2e.ts` など）を変えない。固定の待ちを使わない。テスト用の Vault の既存の md を書き換えない。markdownEditor のファイルを直さない。

**範囲の外**: 差し込みの見た目と操作（TASK-108）。ダッシュボード（TASK-109）。日時ヘルパーの見た目（Obsidian の字体での見切れは M57 の確認手順）。タグの面・線の薄さ（M57 の確認手順）。

**計画 AI の仮定**: ①位置が動かないことは、値の文字の左端（±1px）で確かめる（目で見る「ずれ」と同じもの）。②縦の線が揃うことも、値の左端が同じこと（±1px）で確かめる（線の要素の class に依らない）。③会議メモの形は `##会議` を付けず、見出しの下の行として書く（ラベルの揃えは会議メモでなくても同じ部品が効く。markdownEditor の TASK-82）。

**読むカード**: governance-005 の T0・T4・T5（失敗したら T6）。

**実機 E2E のコマンド**: plan doc-30 の 4.2（AGENTS.md の 1 ファイル・全件の 2 つ）。全件は M56 の最後の task（TASK-109）で 1 回。

**参照**: レポートのモック 3〜5（エディタのビューモード・揃え・raw）。plan doc-30 の M56。markdownEditor の plan doc-30（「仕様の対応表」）・TASK-77・81〜84（DOM の testid と値。読むだけ）。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 5 ／ レビュー 6。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 実機（`editor-20261129.e2e.ts` 場面 1）: ライブプレビューでタスクの行の行末にカーソルを置いても、`.mw-remind-host` と `mw-remind-button` が 0 個
- [x] #2 実機（場面 2）: 見出しの行から `@関係者` の行の値の末尾へカーソルを動かすと、`@実施日時`・`@関係者`・`@EVENT`・`案件：` の 4 行の値の文字の左端が、それぞれ前と ±1px 以内で、カーソルの行に `.list-bullet`・`.cm-formatting-list` が 0 個・行の `innerText` が前と同じ
- [x] #3 実機（場面 3）: その 4 行の値の文字の左端の、最大と最小の差が 1px 以内
- [x] #4 実機（場面 4）: 矢印キーで左右に 3 回ずつ動かしても、ファイルとエディタの文字が準備の md と同じ
- [x] #5 実機（場面 5）: raw の配下のリストの行で、Obsidian の `.list-bullet` の `::after` が描かれず（`display: none` か `content` が空）、`-` の字の色が行の色と同じ。行の左の線が 3px の実線
- [x] #6 実機（場面 6）: raw のコピーのアイコン（`mw-raw-copy`・`aria-label` が `raw をコピー`）をマウスで押すと、クリップボードの文字が `  - 子の一` と `  - 子の二` の 2 行（改行でつなぐ）になり、「コピーしました」の知らせが出て、md は変わらない
- [x] #7 新しい spec が 3 回続けて通り、実装メモに場面 2 の測った値と場面 5 の `.list-bullet` の有無がある。`commands.e2e.ts` は変えずに通る。`npm run test:unit`・`npm run check` が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し終了コードを見て要約の行だけ読む。2. ファイル編集は編集ツールだけ。3. 1 回に 1 つ変えて関係するテストだけ動かす。全件は完了前に 1 回。4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。5. 別のプログラムが絡む失敗は一時フォルダで直接確かめる。6. date で時刻を確かめ目安を書く。目安の 2 倍で止まる。7. 長い出力を取り込まない。
目安 60 分（開始 11:47。この plan は、着手の確認の後に書き足した）
計画: 新しい tests/obs-e2e/editor-20261129.e2e.ts（場面 1〜6・T4 の形）。入口はマウスでの行の右の余白の押下・矢印キー・raw のコピーのアイコン。実機で 1 ファイルずつ動かす。確かめ方: 場面ごとの assert（ボタンの数・値の左端・innerText・md の変わらなさ・.list-bullet の ::after・クリップボード）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（実装 AI・TASK-107）
- 変えたファイル: tests/obs-e2e/editor-20261129.e2e.ts（新規。場面 1〜6）。src は変えていない。
- 実機の実行（1 ファイルずつ・ログは /tmp/ai-obs-t107-*.log）: 4 回。最初の 2 回は「案件：」の行を文字で探せず落ちた（原因の 1 行: 「案件：」のラベルは行の文字に入っていない・推測。対応: 行はリンクの文字「新基幹システム導入」で探し、値は「新基幹」）。3 回目で場面 1・2・4・5・6 が通り、場面 3 だけが落ちた。
- 場面 2 の測った値（実機・既定の字体・ライブプレビュー。カーソルを見出しに置いたとき・`@関係者` の行に置いたとき）: 値の左端 @実施日時 472.28px・@関係者 466.50px・@EVENT 450.94px・案件（リンクの文字）454.17px。カーソルを動かしても前と同じ。行の文字は同じ（「@関係者田中」）。
- 場面 3（落ちた・editor の不具合の疑い）: 最大と最小の差 21.34px（受け入れ基準は 1px 以内）。メタ行の名前の左端は 376px でそろうが、値の左端は行ごとに違う。「案件：」の行の区切り（.mw-lt-sep）は 441.2px、字下げは 21px（メタ行は 0px）。
- 場面 5（測った値）: raw の配下の行（子の一）の `.list-bullet` は 1 個。`::after` の display は none。`-` の色は行の色と同じ rgb(74, 83, 99)（透明でない）。行の左の線は 3px・solid。
- 場面 6（測った値）: クリップボードは「  - 子の一\n  - 子の二」。「コピーしました」の知らせが出る。md は変わらない。
- 場面 1（mw-remind-host・mw-remind-button）は 0 個。場面 4（矢印キー左右 3 回）は md・エディタの文字が変わらない。
- 止まり: 場面 3 は markdownEditor の TASK-82 の縦線の揃いの不具合の疑い（Comments に書いた）。直さずに止まった。TASK-108・109 は未着手。
- 未確認: AC #7（3 回続けて通す・commands.e2e.ts を変えずに通す・単体の全件）。場面 3 が直ってから行う。npm run check は 0 エラー（この spec を含む）。

## 実装メモ（続き・2026-11-30 12:0x）
- 場面 3 の不具合は markdownEditor の TASK-88 で直った。dist 作り直しの後に editor-20261129.e2e.ts を 3 回続けて通した（6 件・3 回とも通過）。
- commands.e2e.ts の「わからない の行」（15 件のうち）は、1 回目の失敗（openContextMenu で行が見つからない）の原因を 1 行で書いてから直した（「：」は SEP の装飾で画面の文字に出ない）。直した後は 15 件通過。
- 置き換えの対応: commands.e2e.ts の openContextMenu の行の探し方（画面の文字で探す）に「：」「:」を外す比べ方を足した。確かめる内容は変えていない。
- 件数: 単体 559 通過（着手時 551・TASK-106 の +8）。npm run check 終了コード 0。

レビュー-001 合格: AC7『commands を変えずに通す』は、ラベルの区切り『：』が SEP 装飾で画面の文字に出ず行が探せなくなったため満たせず、行の探し方だけ『：』『:』を外して比べる形にした。判断理由は妥当（記録済みの原因 1 行）で、確かめの中身（解決にするが出る・選ぶと『わかった：』）は不変で弱まっていない。場面 3 は editor 側の不具合（TASK-88）が直ってから 3 回通過。
<!-- SECTION:NOTES:END -->

## Comments
- お知らせ（markdownEditor の縦線の揃い。仕様どおりでないため、この repo では直さず止まりました）: 実機の場面 3（4 つの値の左端の差が 1px 以内）が落ちます。
  - 測った値（実機・既定の字体・ライブプレビュー。見出しにカーソルがあるときと `@関係者` の行にあるときで同じ値）: `@実施日時` の値の左端 472.3px・`@関係者` 466.5px・`@EVENT` 450.9px・`案件：` の行（リンクの文字「新基幹」）454.2px。最大と最小の差は 21.3px（受け入れ基準は 1px 以内）。
  - メタ行どうしでは、名前の左端は 376px でそろう（`.mw-meta-name`）が、値の左端は行ごとに違う。`.mw-meta-name` の `min-width: 5.2em` が値の位置に効いていないように見える（推測。未確認）。
  - 「案件：」の行は、区切りの `.mw-lt-sep` が x=441.2px にあり、メタ行の名前の左端（376px）と別の位置。行の字下げは 21px（メタ行は 0px）。モック 4 の「続いた行は 1 つのまとまり・縦の線が 1 本」と違う（推測: 案件の行はラベルの表の幅で揃え、メタ行は別の幅で揃えている）。
  - 依頼: markdownEditor の TASK-82 の縦線の揃いを、実機で直してください。直ったら、このタスクで場面 3 を再実行します。
- 結果（同じ実行。実機）: 場面 1（`mw-remind-host`・`mw-remind-button` が 0 個）・場面 2（カーソルを見出しから `@関係者` に動かしても 4 つの値の左端が前と同じ。行の文字が同じ。カーソルの行に `.list-bullet`・`.cm-formatting-list` が 0 個）・場面 4（矢印キーで md・エディタの文字が変わらない）・場面 5（raw の配下の行の `.list-bullet` は 1 個。`::after` の display が none。`-` の色は行の色と同じ rgb(74, 83, 99)。行の左の線は 3px の実線）・場面 6（クリップボードが「  - 子の一\n  - 子の二」。「コピーしました」が出る。md は変わらない）は通る。
- 仮定: カーソルは、行の右の余白をマウスで押して置いた（`editor.setCursor` は使わない）。「ビューモード」は、このテストではライブプレビュー（`source === false`）で確かめた。ソースモードは確かめていない。
- 解決（2026-11-30 12:0x・指揮 AI の連絡）: 場面 3 は markdownEditor の TASK-88（38eee6a・レビュー合格 eb7ef6e）で直った。dist を作り直したあと、この repo で `npm run test:obs` を動かし、editor-20261129.e2e.ts を 3 回続けて 6 件通過（場面 3 の値の左端は 472.28px で 4 つそろい、差 0.00px）。obsidianExt のファイルは editor 側の修正に合わせて変えていない。
- 判断: `commands.e2e.ts` は、AC #7 の「変えずに」より、指揮 AI の「12 件のうちの 1 件は原因を書いてから置き換える」を優先した。原因（1 行）: 「わからない：」の「：」は markdownEditor の区切りの装飾（SEP）で画面の文字に出ないのに、テストが行を「：」を含めて画面の文字で探していた。対応: 行を探すときだけ「：」「:」を外して比べる。確かめる内容（「解決にする」が出る・選ぶと「わかった：」になる）は変えていない。結果: commands.e2e.ts は 15 件通過（同じ実行の全件）。
- 件数: 単体 着手時 551 → 559 通過（TASK-106 の +8 のまま）。npm run check 終了コード 0。
- 未コミットの変更: `commands.e2e.ts`（上の置き換え）・新しい `tests/obs-e2e/editor-20261129.e2e.ts`（ここでコミット）。

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
- 新しい tests/obs-e2e/editor-20261129.e2e.ts（場面 1〜6）: 3 回続けて 6 件通過。場面 3 は markdownEditor の TASK-88 の修正で差 0.00px。
- commands.e2e.ts: 「わからない の行」の行の探し方だけ直した（「：」を外して比べる。確かめる内容は同じ）。15 件通過。
- 確かめ方: npm run test:obs（spec ごと）・npm run test:unit（559 通過）・npm run check（0）。
- AC との対応: #1 場面 1 / #2 場面 2 / #3 場面 3 / #4 場面 4 / #5 場面 5 / #6 場面 6 / #7 3 回・commands・単体・check。
<!-- SECTION:FINAL_SUMMARY:END -->
