---
id: TASK-115
title: 実機 E2E で、差し込みの枠なし・左の 3px の線・折り返しと、会議メモのテンプレが書く 4 通りの縦線が 1 本にそろうことを確かめる
status: Done
assignee: []
created_date: '2026-11-30 10:33'
updated_date: '2026-11-30 11:58'
labels:
  - 'review:approved'
milestone: m-37
dependencies:
  - TASK-114
references:
  - doc-31
priority: high
ordinal: 115000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-11-30 の「## editor」2・3 つ目）①「include が横スクロールになってしまって呼び元の md と一体化感が無い。囲わずに header だけ残して左に MTG メモと同じように縦の線（薄灰色）」②「会議メモのテンプレで、@実施日時、@関係者、案件がリストで連続しているところがプレビューモードで縦線がズレる（特に @関係者の部分）」。markdownEditor M60・M61 が直し、TASK-93 が実機で 1 回だけ下書きで確かめる。**このリポジトリの正式な実機 E2E として残す**（前回 markdownEditor の TASK-88（38eee6a・eb7ef6e）では「デモで通って実機でずれた」（この値は markdownEditor の TASK-88 の実装メモの話で、obsidianExt に TASK-88 は無い）。20261129 の教訓 4）。会議メモは、**テンプレ（`src/features/meeting.ts` の `meetingNoteText`）が書く 4 通り（関係者なし・あり、@EVENT なし・あり、見出し 1 の下。カーソルが揃えの行の外・見出し 1 の上）を実機で測る**。今の `include-mode.e2e.ts` の場面 1 は「薄い枠 1px」を確かめているので、消して弱めずに置き換える。見た目の正は **モック 4（差し込み）・モック 5（会議メモ）**。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- TASK-114 が Done。markdownEditor M61 の dist: `grep -c "lineWrapping" ../markdownEditor-for-mywork/dist/index.js` が 1 以上。markdownEditor の TASK-92 の直しが dist にある: `grep -o "valueTo <= [a-z]*\.valueFrom) continue" ../markdownEditor-for-mywork/dist/index.js` の行の数が 2 より少ない（dist はまとめて 1 つのファイルで、変数の名前が `l` などに変わる。直す前の 2026-11-30 は `l.valueTo <= l.valueFrom) continue` が 2 か所＝`align.ts` 100 行と `meta-show.ts` 117 行の分。TASK-92 がこの 2 か所を外す）で、`ls -l --time-style=+'%m-%d %H:%M' ../markdownEditor-for-mywork/dist/index.js` が TASK-93 のコミットの時刻より後。
- 下書き: `ls /tmp/ai-t93/editor-20261130-draft.e2e.ts`（markdownEditor の TASK-93 が残す）。**無くても進める**（下の場面から作る。`/tmp` は消えることがある）。あれば読み、TASK-93 の実装メモの left の配列（`backlog task view TASK-93 --plain`。markdownEditor の直下）を実装メモに写す。
- `grep -n "export function meetingNoteText" src/features/meeting.ts` が 23 行（入力 `MeetingNoteInput`＝`title`・`schedule`・`people`・`event`・`projectLink`。8〜17 行）。関係者が空なら `- @関係者:`（27 行）、`event` が null なら @EVENT の行を書かない（29 行）、`projectLink` が null なら `- 案件：`（31 行）。
- 写す元: `tests/obs-e2e/editor-20261129.e2e.ts` の `lineBox`（40 行）・`clickLineEnd`（51 行）・`waitActiveLine`（62 行）・`valueLeft`（77 行）・`lineInnerText`（111 行）と、`before`・`after` の形。差し込みの md の作り方は `tests/obs-e2e/include-mode.e2e.ts`・`include-head.e2e.ts`。
- `grep -n "it('場面 1：ライブプレビューの差し込みは" tests/obs-e2e/include-mode.e2e.ts` が 238 行（`frameLook` は 63〜95 行あたり。`borderTop`・`borderTopColor`・`borderRadius` を返す）。
- ほかの AI が実機 E2E を動かしていない: `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0（`pgrep -fa` は自分のシェルに一致するので使わない）。

**今の状態（2026-11-30 に確かめた）**:
- `include-mode.e2e.ts` 237〜251 行 場面 1: `borderTop` が `'1px'`・色の透明度 0.59〜0.61・`borderRadius` `'4px'`・背景透明・帯 0・ヘッダー 1・中の最初の行の左端が外の行の左端 ＋ 8〜10px。
- `editor-20261129.e2e.ts` 8〜21 行の md は `## 会議の行`（**見出し 2**）の下に値のある 4 行だけ。191〜198 行の場面 3 が「4 つの値の左端 1px 以内」。本物のテンプレは**見出し 1** の下で、関係者が空のとき `- @関係者:` を書く。見出し 1・値が空の行・カーソルが外にある場面は、実機で測っていない（survey-1130 の 5.2 事実 3）。
- markdownEditor M60 の決まり（markdownEditor doc-31 の 1 章）: `.mw-include` の `border-left` は `3px solid color-mix(in srgb, var(--mw-ink-3) var(--mw-alpha-tag-line, 40%), transparent)`、上・右・下の枠・角丸・ヘッダーの下線は 0、`.mw-include-head`・`.mw-include-body` の `padding-left` は `11px`（線と合わせて 14px）、中のエディタに `EditorView.lineWrapping`。M61 の決まり: 値が空の案件情報の行も名前と縦線の表に入れ、値の所は灰色の問いかけ（`mw-ghost`。関係者は「だれと？」）。

**すること**（この順）:
1. `include-mode.e2e.ts` の場面 1 を置き換える（名前「場面 1：ライブプレビューの差し込みは、枠が無く（上の線 0・角丸 0）、左に 3px の線・背景が透明・帯が 0 個で、ヘッダーが 1 つ。中の最初の行の左端は外の行の左端 + 13〜15px」）。`frameLook` に `borderLeftWidth`・`borderLeftStyle` を足す。期待: `borderTop` `'0px'`・`borderLeftWidth` `'3px'`・`borderLeftStyle` `'solid'`・`borderRadius` `'0px'`・背景 `rgba(0, 0, 0, 0)`・帯 0・ヘッダー 1・左端の差 13〜15。前 → 後の表を実装メモに書く（背景・帯・ヘッダーの数の確かめはそのまま残す）。
2. 新しい spec `tests/obs-e2e/editor-20261130.e2e.ts`。md は `meetingNoteText` を import して作る（`import { meetingNoteText } from '../../src/features/meeting'`。前例 `commands.e2e.ts` 2 行）。import で wdio が落ちるときだけ、下の文字をそのまま書き、理由を実装メモに書く。場面は下の「会議メモの場面」「差し込みの場面」。
3. 単独で動かす（`include-mode.e2e.ts`・`editor-20261130.e2e.ts`）→ `include-view.e2e.ts`・`include.e2e.ts`・`include-head.e2e.ts`・`editor-20261129.e2e.ts` を 1 つずつ（枠・字下げの期待が残っていないかの確かめ。落ちたら置き換えて表に足す）→ 全件を 1 回。

**会議メモの場面**（場面ごとに別のファイル `会議の確かめ-1.md` 〜 `会議の確かめ-3.md` を before で書き、after で消す。`schedule` は `'2026-11-30T10:00/11:00'`、`title` は `'定例'`）:
- 場面 ①: `meetingNoteText({ title: '定例', schedule: '2026-11-30T10:00/11:00', people: [], event: null, projectLink: null })`（見出し 1 の下に `- @実施日時: …`・`- @関係者:`・`- 案件：` の 3 行）。開いた後、カーソルは `## 宿題` の行の行末をクリックして置く（揃えの行の外。利用者の操作）。
- 場面 ②: `people: ['田中', '佐藤']`・`event: 'AAMkAGI2TG93AAA1234567890'`・`projectLink: '[[社内システム#新基幹システム導入|新基幹システム導入]]'`（4 行）。カーソルは `## 宿題` の行末。
- 場面 ③: `people: []`・`event: 'AAMkAGI2TG93AAA1234567890'`・`projectLink: null`（4 行）。カーソルは `## 宿題` の行末。
- 場面 ④: 場面 ① のファイルのまま、見出し 1 の行の行末をクリックしてカーソルを置く。
- 測るもの: アクティブな leaf の見出し 1 の次の n 行（①④ は 3、②③ は 4）の `.cm-line` の中の `.mw-lt-sep` の `getBoundingClientRect().left` の配列、その行の見えている `.list-bullet` の数（`getComputedStyle(el).display !== 'none'` かつ幅 > 0）、行の `innerText`。開いてから表示を待ち（`waitUntil` で `.mw-lt-sep` が n 個）、測ったあと、**2 秒後にもう一度** left を測る（字体の読み込みの遅れの切り分け。2 秒は「待つ時間」でなく「時間をおいて測り直す」ための間なので `browser.pause(2000)` を 1 回だけ使ってよい。理由をコメントに書く）。`console.log('[TASK-115 場面 n] left ' + JSON.stringify(lefts) + ' 差 ' + spread.toFixed(2) + 'px 2 秒後 ' + JSON.stringify(lefts2))`。
- スクリーンショット: 場面 ①② を `tests/obs-e2e/screenshots/task-115-meeting-<n>.png`（コミットしない）。モック 5 と見比べた 1 行を実装メモに書く。

**差し込みの場面**（`差し込みの確かめ-元.md`＝`# 元` / `## タスク` / `- [ ] ` ＋全角 200 字の題、`差し込みの確かめ.md`＝`## 前回` / ```` ```include ```` / `[[差し込みの確かめ-元#元#タスク]]` / ```` ``` ```` / `## メモ`。before で書き、after で消す）:
- 場面 ⑤: `.mw-include` の `borderLeftWidth` が `'3px'`・`borderTopWidth` が `'0px'`。
- 場面 ⑥（横スクロールなし）: 中の `.mw-include-body .cm-scroller` の `scrollWidth - clientWidth` が 1 以下、200 字の行の `.cm-line` の高さが 1 行の高さ（`line-height`）の 2 倍以上（折り返している）。中の `.cm-content` の `max-width` と幅をログに出す（Obsidian の「読みやすい行の長さ」が中に効くかの記録。合否に数えない）。
- 場面 ⑦（たたんだとき）: 利用者がヘッダーの「▾ 中身」を押すと本文が隠れ、`.mw-include` の高さがヘッダーの高さ（22px）と ±1px、`borderLeftWidth` は `'3px'` のまま。もう一度押して戻す。

**データの流れ**: テンプレの文字 → `writeVaultFile` → Obsidian が開く → markdownEditor の装飾（揃えの表・縦線 `.mw-lt-sep`・差し込みの部品）→ 実機の字体・Obsidian の CSS で描かれた位置を測る。

**場合分け**: 実機で縦線の差が 1px を超えた・記号が見えた → markdownEditor の側の直し。src を直さず、`## コミュニケーション` に `お知らせ` で場面・left の配列・推測の原因（レンズが「全部」でない・字体の遅れ・リンクの描き方。survey-1130 の 5.2 の候補 a〜d）を書いて止まる。`meetingNoteText` の import で落ちる → 文字をそのまま書く（上の 2）。下書きが無い → この task の場面から作る。

**守ること**: 置き換えは消して弱めない（前の場面 1 の背景・帯・ヘッダーの確かめを残す）。操作は利用者の入口（マウスのクリック・ヘッダーのボタン）。テンプレ（`src/features/meeting.ts`）を変えない。`editor-20261129.e2e.ts` の場面 2・3（見出し 2 の下の 4 行）は残す（別の形として確かめ続ける）。`main.js`・`styles.css` はコミットしない。ほかのリポジトリを直さない。オーナーの Vault を読まない。

**範囲の外**: 縦線の位置の計算・差し込みの CSS の直し（markdownEditor）。会議メモを Alt+M で作る流れ（`meeting.e2e.ts`。変えない）。確認手順（TASK-116）。

**テストの例**（期待）: 場面 ① の 3 つの left の差 ≤ 1px（left の値そのものはこの task が実機で測って実装メモに書く。決め打ちしない）・見えている `.list-bullet` 0 個・`innerText` に `@`・`:`・`：` がない・関係者の行に「だれと？」。場面 ② の 4 つの差 ≤ 1px。場面 ④ の 2 秒後の left の変化 ≤ 0.5px。場面 ⑤ `'3px'`／`'0px'`。場面 ⑥ `scrollWidth - clientWidth <= 1`。

**読むカード**: governance-005 の T0・T4・T5・T6（媒体は governance-105 の 8 章）。

**参照**: モック 4・5。doc-31 の 2 章（質問-509・510・仮定 4・5）・M64。markdownEditor doc-31 の M60・M61・TASK-90・92・93（下書きと left の配列）。markdownEditor の TASK-88（38eee6a・eb7ef6e）の実測（読むだけ。値は markdownEditor の TASK-88 の実装メモ。この task の AC の値は、M64 でこの task が実機で測る値で決める）。TASK-107・108（今の spec）。survey-1130 の 5.2「R3」「R4」。

**計画 AI の仮定**: ①4 通りは「関係者なし・EVENT なし」「関係者あり・EVENT あり・リンクあり」「関係者なし・EVENT あり」「① でカーソルを見出し 1 に置く」（テンプレが書く形の組み合わせと、揃えの行の外・中のカーソル）。②縦線の許し幅は実機では 1px（デモは 0.5px）。③字下げの許し幅は 13〜15px（線 3px ＋ 11px。前の 8〜10px と同じ ±1px の幅）。

**難易度**: 実装 5 ／ レビュー 6。**推奨モデル**: 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（medium）（前回実機で外れた所の測り直し。survey の low から 1 段上げた）。**ビルド**: ほかのリポジトリはしない。このリポジトリは `test:obs` の中の分だけ（コミットしない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] include-mode.e2e.ts の場面 1 が、上の線 0px・左の線 3px solid・角丸 0px を確かめる形に置き換わって通る
- [x] #2 [実機 E2E] 同じ場面 1 で、背景が透明・帯 0 個・ヘッダー 1 つの前の確かめが残り、中の最初の行の左端が外の行の左端 + 13〜15px
- [x] #3 [実機 E2E] 場面 ①（関係者なし・EVENT なし。カーソルは ## 宿題 の行末）の見出し 1 の次の 3 行の .mw-lt-sep の left の差が 1px 以下
- [x] #4 [実機 E2E] 場面 ① の 3 行で、見えている .list-bullet が 0 個
- [x] #5 [実機 E2E] 場面 ① の 3 行の innerText に @・:・： がない
- [x] #6 [実機 E2E] 場面 ① の関係者の行に「だれと？」が出る
- [x] #7 [実機 E2E] 場面 ②（関係者 2 人・EVENT・リンクあり）の 4 行の left の差が 1px 以下
- [x] #8 [実機 E2E] 場面 ③（関係者なし・EVENT あり）の 4 行の left の差が 1px 以下
- [x] #9 [実機 E2E] 場面 ④（場面 ① でカーソルを見出し 1 の行末に置く）の 3 行の left の差が 1px 以下
- [x] #10 [実機 E2E] 場面 ④ で、2 秒後に測り直した left が最初の値から 0.5px より動かない
- [x] #11 [実機 E2E] 場面 ⑤ の差し込みの borderLeftWidth が 3px、borderTopWidth が 0px
- [x] #12 [実機 E2E] 場面 ⑥ で、全角 200 字の行がある差し込みの中の .cm-scroller の scrollWidth - clientWidth が 1 以下
- [x] #13 [実機 E2E] 場面 ⑥ で、その 200 字の行の高さが 1 行の高さの 2 倍以上（折り返している）
- [x] #14 [実機 E2E] 場面 ⑦ で、利用者が「▾ 中身」を押すと .mw-include の高さが 22px ±1px になり、左の線は 3px のまま
- [x] #15 [記録] 場面 ①〜④ の left の配列（2 秒後の分も）・場面 ⑥ の中の .cm-content の max-width と幅・include-mode 場面 1 の前 → 後の表が実装メモにある
- [x] #16 [全件] include-view・include・include-head・editor-20261129 を 1 つずつ動かし、そのあと実機 E2E の全件を 1 回動かして、落ちた spec を doc-31 の 5.3 のとおり扱った
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7か条: 1 パイプ禁止 2 編集は編集ツールのみ 3 1回1変更・1件テスト 4 同じ失敗2回で止める 5 別プログラム絡みは直接確認 6 目安時間 7 長い出力を取り込まない。目安 60 分（開始 20:46）。1 include-mode 場面1置換 2 editor-20261130.e2e.ts 新規（下書きを元に、meetingNoteText import） 3 単独実行→関連spec→全件
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（M64・TASK-115）
■ 実機の測定（ログ [TASK-115 場面 n]。値は実機で測った。差は全部 0.00px）
- 場面 ① 関係者なし・EVENT なし（カーソル ## 宿題）: left [452.02,452.02,452.02] 差 0.00px、2 秒後も同じ。bullet [0,0,0]。innerText ["実施日時2026-11-30T10:00/11:00","関係者だれと？","案件"]
- 場面 ② 関係者 2 人・EVENT・リンクあり: 4 本 452.02 差 0.00px、2 秒後 同じ
- 場面 ③ 関係者なし・EVENT あり: 4 本 452.02 差 0.00px、2 秒後 同じ
- 場面 ④ ① でカーソルを見出し 1 の行末: 3 本 452.02 差 0.00px、2 秒後の変化 0
- 場面 ⑥ 差し込み: scrollWidth-clientWidth 0、200 字の行の高さ 144px（line-height 24px の 6 倍）、中の .cm-content の max-width 700px・幅 570px（記録のみ）
- 場面 ⑦ たたむと高さ 22px・左の線 3px
- スクリーンショット tests/obs-e2e/screenshots/task-115-meeting-1/2.png（コミットしない）。モック 5 と見比べ、縦線が 1 本の直線で記号・@ が見えないことを確認
■ include-mode 場面 1 の置き換え表（消して弱めない）
前: 薄い枠 borderTop '1px'・色の透明度 0.59〜0.61・角丸 4px・背景透明・帯 0・ヘッダー 1・左端 +8〜10px
後: borderTop '0px'・borderLeftWidth '3px'・borderLeftStyle 'solid'・角丸 '0px'・背景透明（残す）・帯 0（残す）・ヘッダー 1（残す）・左端 +13〜15px（実測 14px。innerLeft 390・outerLeft 376）。色の透明度の確かめは、枠が無くなったので線の太さ・種類に替えた（alphaOf は未使用で残した）
前の名前「場面 1：ライブプレビューの差し込みは、1px の薄い枠…」→ 新「場面 1：…枠が無く（上の線 0・角丸 0）、左に 3px の線…13〜15px」
■ AC と場面の対応: #1・#2 include-mode 場面 1／#3〜#6 editor-20261130 場面 ①／#7 ②／#8 ③／#9・#10 ④／#11 ⑤／#12・#13 ⑥／#14 ⑦
■ 仮定・注意: 場面 ① の「@・:・： がない」は、値の日時（10:00/11:00）の時刻のコロンを除いて見る（値の分を取り除いてから確かめる）。TASK-93 の下書きは left の配列の記載なし（draft をベースに作成）。meetingNoteText の import は wdio で問題なく動いた
■ 他 spec: include-view 7・include 6・include-head 6・editor-20261129 6 すべて通過。全件の実機 E2E は 53 spec・390 passing・failing 0（着手前の全件の件数は計測していない）
■ 原因が editor 側のお知らせ: なし（差が 1px を超える所なし）

レビュー（合格）: 場面 1 の置き換えは、上の線 0・左 3px solid・角丸 0・左端 +13〜15px に替わり、背景・帯・ヘッダーの確かめは残っている。前の色の透明度の確かめは枠が無くなったので不要（線の太さ・種類が代わり。確かめる事実は減っていない。値はモック・M60 の決まりの 3px solid）。場面 ①〜④（差 0.00px・3/4/4/3 行・2 秒後の変化 0）は 1px 以内・0.5px 以内で AC と合い、スクリーンショット task-115-meeting-2.png で縦線は 1 本の直線・記号なし。場面 ⑤〜⑦（左 3px・上 0px・折り返し 144px＝6 倍・あふれ 0・たたむと 22px±1・左 3px のまま）は AC の事実を確かめている。AC#5 の判断: 値の日時 10:00/11:00 の時刻のコロンは「名前と値の間の区切り記号（@・:・：）」ではなく値のデータなので、見える記号に数えない。テストは SCHEDULE の文字列そのものだけを取り除いており弱め過ぎではない（ほかのコロン・@ は落ちる）。AC の文は「区切りの @・:・：（値の日時の時刻のコロンは除く）」の意味と読む。任意: 取り除く前に 1 行目が SCHEDULE を含むことも確かめると、置き換えが空振りしないと分かる。必須（レビューで修正済み）: 未使用の alphaOf（include-mode.e2e.ts）を 1 行ずつ消した（テストの未使用宣言だけ。npm run check は終了 0・エラー 0）。全件 390 passing の記録（53 spec・failing 0）を確認（再実行せず）。build 不実行・governance・main.js・styles.css・dist はコミットに入らず。署名 Opus 5.5。M64 完了。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
include-mode 場面 1 を枠なし・左 3px の線・13〜15px に置き換え、editor-20261130.e2e.ts（会議メモの 4 通り・差し込みの 3 場面）を追加。縦線の差は全場面 0.00px。全件 390 passing
<!-- SECTION:FINAL_SUMMARY:END -->
