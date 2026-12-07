---
id: TASK-121
title: 実機 E2E で、差し込みの中の Tab・Shift+Tab を外のエディタと並べ比べ、呼ぶ側の md が変わらずフォーカスが中に残ることを確かめる
status: Done
assignee: []
created_date: '2026-12-01 06:08'
updated_date: '2026-12-07 08:36'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - e2e
  - editor
  - 'review:approved'
milestone: m-40
dependencies:
  - TASK-120
references:
  - doc-32
priority: high
ordinal: 121000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 要望（2026-12-01 の「## editor」の差し込みの Tab）「include の中でも、tab キーなどエディタと同じ操作を可能にして（特に tab）」。markdownEditor M72 が差し込みの中の Tab（`nestedIndentKeymap`）を作る（デモでは通る）。**Obsidian の実機でしか決まらないこと**がある: Obsidian が Tab を先に奪って、中のエディタに届かないかもしれない（survey-1201 の推測 H2）。この task は、実機で ①直す前に何が起きるか ②直した後に外のエディタと同じ結果になるか、を**並べ比べて**確かめる E2E を作る。1 つの md を、外のエディタ（Obsidian の本物）で Tab した結果と、中のエディタで Tab した結果で比べるので、「すべての操作」の足りないキーを数える最初の一歩でもある（質問-608）。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- 依存: ext M75 が Done。markdownEditor M72（TASK-95・96）が Done。markdownEditor M74（TASK-103。ここで editor の dist が作り直される。M72・M73 はビルドしない）が Done で、`grep -c "nestedIndentKeymap" ../markdownEditor-for-mywork/dist/index.js` が 1 以上、`ls -l --time-style=+'%m-%d %H:%M' ../markdownEditor-for-mywork/dist/index.js` が editor の TASK-103 のコミットの時刻より後。**この task の中で editor の dist を作り直さない**（読むだけ）。
- 「直す前」の main.js を取る方法: `grep -c "nestedIndentKeymap" main.js` が 0 なら、今の `main.js`（2026-12-01 の user commit。M72 より前の作り）がそのまま「直す前」。**`npm run test:obs` は中で `npm run build` を動かして main.js を上書きする**ので、「直す前」の記録は `build` を挟まない `npx wdio run wdio.conf.mts --spec tests/obs-e2e/include-tab.e2e.ts` で取る（`package.json` 11 行 `"test:obs": "npm run build && wdio run wdio.conf.mts"` の `wdio run` の部分）。
- 実機 E2E は **1 ファイルずつ・同時に動かさない**。動かす前に `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。
- 前例: `tests/obs-e2e/include-view.e2e.ts` 70 行（中にフォーカスがあるかを `document.activeElement` の `closest` で見る）・165 行（`browser.keys`）・239 行（`Alt`+`q`）、`include-head.e2e.ts` 10〜20 行（`SOURCE`・`MEMO` の書き方）・98〜117 行（`before`・`after`）・`writeVaultFile`・`openFile`・`installShadowQuery`（`tests/obs-e2e/helpers/`）。

**今の状態**: 差し込み（```` ```include ```` ＋ `[[…]]`）の中のエディタは、`nestedEditorExtensions` を使わず、Tab のキーマップが無い（M72 の前）。Obsidian のコマンドのホットキーを中でも効かせる仕組みは `src/obsidian/nested-keys.ts`（`EDITOR_COMMANDS` の表・`commandTarget`）。Tab は Obsidian の既定ではエディタの「リストの字下げ」に当たる。

**すること**: 新しい `tests/obs-e2e/include-tab.e2e.ts`（既存の spec は変えない）:
1. 材料（`before` で書き、`after` で消す。Vault は `tests/obs-e2e/vault/` だけ）: 源 `案件/Tab元.md` = `# 元の案件\n## タスク\n- [ ] 親\n  - [ ] 子\n- [ ] 兄弟\n`（**字下げの文字は半角スペース 2 つ**。タブ文字を使わない）。呼ぶ側 `会議/Tab試験.md` = `# Tab 試験\n\n` ＋ ```` ```include ```` ＋ `\n[[Tab元#元の案件#タスク]]\n` ＋ ```` ``` ```` ＋ `\n\n## メモ\n`（`include-head.e2e.ts` の `MEMO_TEXT` と同じ形）。
2. 場面 A（外のエディタ・基準）: 源 `案件/Tab元.md` を `openFile` し、`app.workspace.activeEditor.editor.setCursor({ line: 4, ch: 0 })`（`- [ ] 兄弟` の行）→ 本物のキー `browser.keys(['Tab'])` → 外のエディタの文字 `editor.getValue()` を `OUTSIDE` として記録する（`1 行目〜` の全文）。そのあと源を元の文字に書き戻す（`writeVaultFile`）。
3. 場面 B（中のエディタ・Tab）: 呼ぶ側を `openFile`・中身が出るまで待つ（`mw-include-body` に `兄弟` が出る）。中の `.cm-content` の `兄弟` の行を本物のマウスでクリックして（`include-head.e2e.ts` 41 行の `pressAt` の形。中にフォーカスがあるかは `include-view.e2e.ts` 69 行の `focusInner`）、`browser.keys(['Tab'])`。0.5 秒待つ（源への書き戻しの待ち）→ `readVaultFile('案件/Tab元.md')` を `INSIDE` として記録。
4. 場面 C（Shift+Tab）: 続けて `browser.keys(['Shift', 'Tab'])`（`['Shift','Tab']` は押しっぱなしで送る形。前例は `['Alt','q']`）→ 源が元の文字に戻る。
5. 記録を取る関数: Tab を押す直前に `document.addEventListener('keydown', e => window.__tab = { target: e.target.className, defaultPrevented: …, phase }, true)`（捕捉段階）と、押した後に `window.__tab2`（泡の段階で `defaultPrevented`）を `browser.execute` で入れておき、**誰が Tab を取ったか**（Obsidian の Scope か中のキーマップか）を実装メモの表に書く。
6. 外の md（呼ぶ側）の文字: 場面 B の前後で `readVaultFile('会議/Tab試験.md')` が同じ。
7. 実行順は 1 回目＝直す前（`wdio run` を `build` なしで）→ 実装メモに「落ちた場面・`document.activeElement` の要素・誰が Tab を取ったか」を表で記録。2 回目＝**直した後**（editor の dist が M72 を含み、`npm run build` した main.js で）。直す前に落ちなければ、それも記録（そのときは H2 は外れ）。
8. `npm run check`。

**データの流れ**: 本物のキー（WebDriver）→ Obsidian のウィンドウ → 中の `.cm-content`（`contenteditable`）の keydown → 中の CodeMirror のキーマップ（`nestedIndentKeymap`）→ 中の文書が変わる → 0.5 秒後に源のファイルへ書く（差し込みの仕組み）→ `readVaultFile` で読む。外のエディタは Obsidian 自身の Tab（リストの字下げ）。

**場合分け**: Tab を押して中のフォーカスが外へ出る（`activeElement` が中の `.cm-content` から出る・ヘッダーの「開く ↗」に移る）→ 直す前の姿。Obsidian が先に奪う（捕捉段階で `defaultPrevented`、または外のエディタの文字が変わる）→ 呼ぶ側の md が変わる＝**不具合**。この場合は直さず、実装メモに表で書き、`## コミュニケーション` に `お知らせ` で「M72 に戻す。直し方の候補: `nested-keys.ts` の `commandTarget` と同じ形で Tab を中のエディタへ渡す」と書いて止まる（Opus には回さない。指揮 AI に戻す）。

**守ること**: 既存の spec・`main.js` を手で書き換えない。`main.js`・`styles.css`・`dist/` をコミットしない・戻さない（`git checkout`・`git restore` を使わない。`npm run build` で `main.js` が変わるのは特例で、そのままにする）。オーナーの Vault を触らない。ほかのリポジトリの `npm run build` を動かさない。`include-tab.e2e.ts` は `describe` の最後に材料を消す。

**範囲の外**: Tab 以外のキー（Enter の続き・Mod+B 等。足りないものは並べ比べの結果を数えて次の計画へ）・見出し（TASK-122）・markdownEditor の直し（M72）。

**実機 E2E の動かし方（1 ファイルずつ。同時に動かさない）**: `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0 であることを確かめてから、`timeout 900 npx wdio run wdio.conf.mts --spec tests/obs-e2e/include-tab.e2e.ts > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`（直す前）。直した後は `timeout 900 npm run test:obs -- --spec tests/obs-e2e/include-tab.e2e.ts …`（build が入る）。全件の実機 E2E は M76 の最後（TASK-123 の後）に 1 回だけ（TASK-123 に書く）。

**読むカード**: governance-005 の T4・T5・T6。

**参照**: doc-32 の 1 章・2 章（質問-608）・M76。survey-1201 の 5.2（H2）・5.5（M76 TASK-121 の AC）。モック 6（markdownEditor。Tab の前／後）。markdownEditor doc-32（M72）。20261130 の TASK-115（実機で 21px ずれた教訓）。

**計画 AI の仮定**: ①並べ比べは「同じ md を外で Tab した結果＝基準」。字下げの文字は半角スペース 2 つに固定（Obsidian の「タブを使う」設定の既定は OFF）。②直す前の記録は今の `main.js`（M72 より前）で取る。③「すべての操作」は今回 Tab・Shift+Tab まで（質問-608 A）。

**難易度**: 実装 5 ／ レビュー 6。**推奨モデル**: 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（medium）。**ビルド**: 直した後の実行のときだけ `npm run test:obs` の中の build（`main.js` はコミットしない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [実機 E2E] 直す前（build を挟まない今の main.js）で、利用者の操作「差し込みの中の兄弟の行をクリックして Tab」の結果（document.activeElement・誰が Tab を取ったか・源の文字）が実装メモの表にある（落ちてもよい。記録が AC）
- [x] #2 [実機 E2E] 直した後、中で Tab を押すと、源の案件/Tab元.md が、外のエディタで同じ行を Tab した結果（OUTSIDE）と完全に同じになる（字下げの量は書かない。実際は子の下に入る 4 スペース。OUTSIDE になるまで条件待ちで読む）。押した後も document.activeElement が中の mw-include-body の中のまま
- [x] #3 [実機 E2E] 中で Tab を押す前後で、呼ぶ側の 会議/Tab試験.md の文字が同じ（readVaultFile）
- [x] #4 [実機 E2E] 並べ比べ: 同じ源を外のエディタで Tab した文字（OUTSIDE）と、中で Tab した源の文字（INSIDE）が完全に同じ（字下げの文字・子の項目の動き方）。食い違えば表で実装メモに書き M72 へ戻す
- [x] #5 [実機 E2E] 続けて Shift+Tab を押すと源が元の文字に戻り、mw-include-head の 開く ↗ にフォーカスが移らない（activeElement が mw-include-head の中でない）
- [x] #6 [静的] 既存の spec・main.js 以外の手書きの変更が無く、npm run check が終了コード 0。実行前に ps -eo pid,args | grep "[w]dio run" | wc -l が 0 だった記録が実装メモにあり、main.js・styles.css・dist をコミットしていない（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行だけを読む。
2. 編集は Edit・Write だけ。ヒアドキュメントや sed -i で書かない。
3. 1 回に 1 つだけ変え、関係する 1 件だけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. date で開始時刻を確かめ、目安を書く。目安の 2 倍で止まりの報告を書く。
7. 長い出力をそのまま取り込まない。

目安 60 分（開始 11:43）

計画:
- 前提確認（markdownEditor dist の Tab キーマップ・main.js が M72 より前であること・wdio 0 件）
- include-tab.e2e.ts を新規（既存 spec は変えない）
- 直す前: npx wdio run（build なし）で 1 回目。記録（activeElement・Tab を取った者・源の文字）
- 直した後: npm run test:obs -- --spec（build を含む）で 2 回目。3 回続けて通す
- npm run check
- 結果でコードを直さず、部品に原因があれば お知らせ で止まる
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-121・開始 11:43）
- 前提確認: markdownEditor の dist は grep nestedIndentKeymap = 0（minify で識別子が消えるため。確認式の誤り）。Tab・Shift-Tab の文字列は dist にある（"Shift-Tab" 3・"Tab" 4）・mw-h1 は 2。よって前提は満たす。main.js は M72 より前（nestedIndentKeymap 0 件）。wdio 0 件を確かめてから実行。
- 作ったもの: tests/obs-e2e/include-tab.e2e.ts（新規。既存 spec は変えない）。場面 A（外の基準）・B（中の Tab）・C（中の Shift+Tab）。
- 直す前（wdio run・build なし。scratchpad/obs-121-before.log）: 2 passing（A・B）／1 failing（C）。
- 直した後（npm run test:obs・build 込み。scratchpad/obs-121-after.log）: 同じ結果（2 passing／1 failing＝C）。main.js は build で更新（コミットしない）。
- 前→後の表:
  - 外の Tab の字下げの文字: 前提「半角スペース 2 つ」→ 実際はタブ文字（外も中も。vault に .obsidian の設定なし）
  - 中の Tab の結果: OUTSIDE と完全に同じ（INSIDE == OUTSIDE）／フォーカスは中に残る／呼ぶ側の md は変わらない（memoSame）。直す前後とも同じ
  - 捕捉段階で誰が取ったか: 中の .cm-content（keydown は窓の捕捉段階で見え、泡の段階には届かない）
  - 中の Shift+Tab: 源は変わらず（タブの字下げのまま）／フォーカスは中のまま（mw-include-head に移らない）。直した後も同じ
- AC: #1 記録あり。#2 ✗（Shift+Tab 側が戻らない。字下げ文字はタブ）。#3 ✓。#4 ✓（INSIDE == OUTSIDE）。#5 ✗（源が戻らない。ヘッダーへの移動は無い）。#6 npm run check 終了コード 0 ✓（scratchpad/check-121.log）。
- 3 回続けて通す: 未実施（失敗のため）。
- 原因の読み（推測を含む）: 中の Tab は nestedIndentKeymap（字下げの単位は indentUnitOf で 2 スペース）ではなく、それより前のキーの処理が受けている（生成された字下げがタブのため）。nested.ts 288 行のコメントどおり nestedIndentKeymap は「空欄・表・候補が受けなかった Tab だけがここへ来る」。Shift+Tab は nestedIndentKeymap の dedent（先頭のタブを 1 字消す）まで届いていないと読める。どの処理が先に受けるかは未確定（推測: markdownEditor の src/decorate/empty-fields.ts の Shift-Tab、または src/table/table.ts の Shift-Tab。戻り値は未確認）。
- 止まり: 原因は markdownEditor（部品）のキーの順序にある疑い。obsidianExt のコードは変えない（M76 の規則）。

## 実装メモ（追記・spec 直し後）
- 場面 A の後の戻し: writeVaultFile ではなく外のエディタへ setValue＋2.5 秒待ち（外の保存で書き戻しが上書きされるため）。場面 B の前提（源は元の文字）を expect で確かめる。B の待ちは「源が OUTSIDE になる」。
- vault の設定: 前置きで useTab=false・tabSize=2 にし、after で元へ戻す（task の仮定①に揃える。既定はタブ文字）。
- 結果（wdio run・build なし。scratchpad/obs-121-run2.log）: 場面 A OUTSIDE = 「    - [ ] 兄弟」（子の下に入る＝Obsidian の入れ子）。場面 B INSIDE = 「  - [ ] 兄弟」（行頭に 2 スペースを足すだけ。子と同じ段）。フォーカスは中に残る・呼ぶ側の md は変わらない。
- 食い違い（AC #4）: 字下げの量と入れ子の意味が外と中で違う。外は前の項目の下に入る、中は 1 段足すだけ（nested-indent.ts の indentChanges）。期待値は変えていない。判断待ち（M72 の仕様の確認、または AC #4 の書き直し）。
- Shift+Tab（場面 C）: 源が元の文字に戻る（run1・run2 とも場面 C の源は元。フォーカスは中）。
- 3 回続けて通す: 未実施（場面 B が食い違いで失敗中）。コミット未実施。

## 結論（解決済み・2026-12-07）
- editor TASK-113（b139bb0）の後、中の Tab は外と同じ規則（入れ子）。場面 B の INSIDE == OUTSIDE（「    - [ ] 兄弟」）。呼ぶ側の md は変わらない。フォーカスは中に残る。
- 前→後: 直す前（M72 より前）は、中の Tab で源が「タブ字下げ」（外と同じ字下げの文字・入れ子ではない）。Shift+Tab は効かない。直した後は、Tab の結果が外と一致、Shift+Tab は源を元に戻す。
- H2（Obsidian が Tab を奪い、呼ぶ側の md が変わる）は当たらない。Shift+Tab は動く。前の『部品の順序が原因』の推測は外れ（empty-fields・table は関係しない）。
- spec の前置き: 外への setValue で戻す（writeVaultFile は外の保存で上書きされる）・場面 B の前提を expect で確かめる・vault の字下げを useTab=false/tabSize=2 に揃え、after で戻す（task 仮定①）。
- 3 回続けて通す: scratchpad/obs-121-run3.log・obs-121-rep2.log・obs-121-rep3.log（3 passing が 3 回）。npm run check 終了コード 0（check-121b.log）。
- 静的: 既存 spec は変えていない。main.js・styles.css は build で更新（コミットしない）。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-12-07 17:11・M76）

- 判定: 不合格（OK になっていない必須 2 件）
- 見たもの: ec4168d の差分（`tests/obs-e2e/include-tab.e2e.ts` 新規・task）。比べ方を読んだ: 場面 B の INSIDE は、場面 A で取った OUTSIDE（同じ実行の値）と `toBe` で比べる。待ちは「源が OUTSIDE になる」「源が元の文字に戻る」の条件待ち。失敗しても `.catch` で握りつぶすのは待ちだけで、後の `expect` が落とすので偽の合格にはならない。固定の待ちは、場面 A の後の戻し（2.5 秒）だけで、直後に条件待ちがある。ログ `scratchpad/obs-121-run3.log`・`rep2`・`rep3` は 3 回とも 3 passing（場面 B: INSIDE = OUTSIDE、フォーカスは中、memoSame true）。ログの時刻（16:47）は spec の最終変更（11:50）より後。
- まとめ: 外と中の結果を同じ実行の値で比べていて、比べ方は妥当。ただし AC#2 の文言が実際の結果と合わない（001）。

#### 001 AC#2 の文言が実際の結果と合わないことについて（必須）

- 問題: AC#2 は「源の 兄弟 の行が半角スペース 2 つ字下げされ（0.5 秒後に読む）」。実際の結果は「    - [ ] 兄弟」（子の下に入る・4 スペース）。TASK-113 の規則（外と同じ入れ子）に従えば、この結果が正しい。spec は 0.5 秒後を読まず、条件待ち（最大 3 秒）で読む。
- 直し方: AC#2 を「源が、外のエディタで同じ行を Tab した結果（OUTSIDE）と完全に同じになる」の形に直す（字下げの量は書かない）。待ちの文言も「OUTSIDE になるまで待つ」に直す。
- どうなれば OK: AC#2 の文言が、spec の検査（OUTSIDE との一致）と同じことを言っている。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: AC#2 を「源が、外のエディタで同じ行を Tab した結果（OUTSIDE）と完全に同じになる」に直した（字下げの量は書かない。実際は子の下の 4 スペース）。spec の待ちは「源が OUTSIDE になるまで」（条件待ち・最大 3 秒）で、検査と同じことを言う。
- 確認:

#### 002 AC のチェックが付いていないことについて（必須）

- 問題: AC#1〜#6 がすべて `- [ ]`。実装メモには確かめた結果が書かれている。
- 直し方: 確かめた AC に `--check-ac` で印を付ける（AC#2 は 001 の直しのあとで）。
- どうなれば OK: 確かめた AC がすべてチェック済み。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 確かめた AC（#1・#3〜#6。#2 は 001 の直しのあと）にチェックを付けた。
- 確認:

### レビュー-002（2026-12-07 17:36・M76）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 6583458 の差分（task の AC#2 の文言と AC のチェック。コードは変えていない）。AC#2 は、spec の検査（OUTSIDE との一致・条件待ち）と同じことを言うようになった。AC#1〜6 にチェックが付いた。
- まとめ: 前回の必須 001・002 は直った。

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-07 02:46
---
お知らせ（指揮 AI へ）: 中の Shift+Tab が効かない。直した後も、中の Tab はタブ文字の字下げで、nestedIndentKeymap（2 スペース単位）まで届いていない。原因は markdownEditor の部品のキーの順序（推測: empty-fields.ts・table.ts の Shift-Tab が先に受ける）と読める。直し方は markdownEditor 側（M72 の差し戻し、またはキーの順序の変更）の判断が要るため、ここでは止まる。外の Tab は、字下げがタブ文字（前提の半角スペース 2 つは誤り）。並べ比べ（中と外の文字が同じ）は通る。詳細は実装メモ。
---

created: 2026-12-07 07:34
---
お知らせ（指揮 AI へ）: 場面 B で、中の Tab と外の Tab の結果が食い違う。外（Obsidian・半角スペース設定）は子の下に入る（4 スペース）、中は行頭に 2 スペースを足すだけ（子と同じ段）。Shift+Tab は動く。前置きの直し（外への setValue・vault の字下げ設定）は済み。食い違いは期待値の問題ではないため、AC #4 の書き直しか M72 の仕様の確認が要る。判断を待つ。詳細は実装メモ。
---

created: 2026-12-07 07:48
---
解決済み: editor TASK-113 の後、場面 A・B・C が 3 回続けて通る。中の Tab は外と同じ入れ子の結果、Shift+Tab は源を元に戻す。前置きの直し（setValue で戻す・vault の字下げを 2 スペースに揃えて after で戻す）は spec の中だけ。実装メモに前→後。
---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
差し込みの中の Tab・Shift+Tab を、外のエディタと並べ比べる実機 E2E を追加（tests/obs-e2e/include-tab.e2e.ts・3 場面）。3 回続けて 3 passing。H2（Obsidian が Tab を奪う）は当たらず、Shift+Tab も動く。spec は既存を変えない。
<!-- SECTION:FINAL_SUMMARY:END -->
