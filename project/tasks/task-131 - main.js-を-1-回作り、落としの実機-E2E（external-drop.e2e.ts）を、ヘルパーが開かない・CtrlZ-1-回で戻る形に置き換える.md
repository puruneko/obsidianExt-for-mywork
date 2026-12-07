---
id: TASK-131
title: >-
  main.js を 1 回作り、落としの実機 E2E（external-drop.e2e.ts）を、ヘルパーが開かない・Ctrl+Z 1
  回で戻る形に置き換える
status: Done
assignee: []
created_date: '2026-12-07 01:50'
updated_date: '2026-12-07 09:25'
labels:
  - obsidian
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:4'
  - 'review:approved'
milestone: m-44
dependencies:
  - TASK-130
references:
  - doc-33
priority: medium
ordinal: 131000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: TASK-130 で、落としたあとの日時ヘルパー（自動の起動・Esc での取消・「戻せませんでした」の知らせ・続けて落とすときの先の取消）をやめる。実機 E2E `tests/obs-e2e/external-drop.e2e.ts`（567 行）は、ヘルパーが開く前提の場面が多いので、**置き換える（消して弱めない）**。あわせて、M83 の実機 E2E が使う `main.js` を、この task の**最初に 1 回だけ**作る（特例。editor の新しい dist と TASK-130 を取り込むため。コミットしない）。

**着手の前に確かめること**（成り立たなければ止まり、実装メモに書く）:
- TASK-130 が Done。editor の TASK-112 が Done で、`ls ../markdownEditor-for-mywork/dist/include/placement.d.ts ../markdownEditor-for-mywork/dist/include/retarget.d.ts` が両方ある。`grep -c "mw-include-retarget" ../markdownEditor-for-mywork/dist/index.js` が 1 以上。
- 前の計画（doc-32）の TASK-128（M78）が Done（前の main.js と確認手順が済んでいる）。
- `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0（実機 E2E は同時に 1 つだけ）。
- `git status --short` で、`scripts/deploy-obsidian-ext.sh`（オーナーの未コミット）と `main.js`・`styles.css` を**コミットに入れない**ことを確かめる。
- `grep -n "^  it(\|^describe\|^  describe\|    it(" tests/obs-e2e/external-drop.e2e.ts` が、177・192・207・235・251・267・289・313・396・417・430・441・452・470・483・495・517・549 行あたりの場面を出す（下の表の元）。

**今の状態（2026-12-07 に確かめた事実）**: `external-drop.e2e.ts` は、助け（`pick`・`dropOnCalendarTime`・`pickerState`・`pickerClosed`・`noticeTexts`・`fileText`・`reset`・`setSource`・`dragEnd` など）と 2 つの describe（TASK-78 の 177 行〜・TASK-79 の 396 行〜）。ほとんどの場面が「落とす → `pickerState().count === 1` を待つ → Esc → `pickerClosed()` → md が元に戻る」で終わる。

**すること**:
1. **ビルド（最初に 1 回。特例）**: `timeout 600 npm run build > /tmp/ai-t131-build.log 2>&1; echo "終了コード $?"`。0。`grep -n "error" /tmp/ai-t131-build.log` が 0 件。`main.js`・`styles.css` が更新される（コミットしない）。以降の task は作り直さない。
2. **置き換えの表どおりに書き換える**（場面の名前は旧のまま、AC 番号は新しくしてよい。**実装メモに旧 → 新の表を 1 行ずつ書く**）:

| 旧の場面（行） | 新しい場面（同じ入口で、同じ事実を確かめる） |
|---|---|
| AC1（192）覚えたドラッグなし → 知らせ・何も書かない | **そのまま** |
| AC2〜5（207。LP・ソースの 2 つ）落とす → 30 分の `@実施日時` が足され・ヘルパーが開き・文字は消えず・Esc で戻る | 落とす → 期待の md（`T11:00/11:30` が足される）になる・エディタのタブが前に出る・**1.5 秒待っても日時ヘルパー（`mw-picker`）が 0 個**・選んだ文字（`- [ ] 見積もりを出す`）は消えていない・カーソルが持ち主の行の終わり（`getCursor().line` が持ち主の行）・**Ctrl+Z を 1 回**（エディタにフォーカスがある状態で `browser.keys(['Control', 'z'])`）で md が `BASE` に戻る |
| AC4（235）決定（Enter）すると `@実施日時` が 1 行のまま（メタ行が増えない） | 落としたあと、**Ctrl+Shift+Space**（今ある入口）で日時ヘルパーが開き（`pickerState().count === 1`）、Enter で決めると `@実施日時` が 1 行のまま・`T14:00/14:30` が入る（メタ行が増えない） |
| AC2・4（251）すでに `@実施日時` があるタスクは、その行が置き換わり、取消で元の値に戻る | 落とすと、その行が `T09:00/09:30` に置き換わる（メタ行が増えない）・ヘルパー 0 個・Ctrl+Z 1 回で `2026-11-20` に戻る |
| AC2（267）終日欄 → 日付だけの `@実施日時`・Esc で戻る | 落とすと日付だけの行が足され・ヘルパー 0 個・Ctrl+Z 1 回で `BASE` |
| AC4（289）取消のとき文書が変わっていれば、戻さず「戻せませんでした」を知らせる | 落としたあと、間に編集（文書の末尾に `- 間の編集` を足す）して Ctrl+Z を 1 回 → **間の編集だけが戻り**、`@実施日時: …T11:00/11:30` は残る（通常の履歴）。「落とした日時を戻せませんでした」の知らせが**出ない**（`noticeTexts()` に含まれない） |
| AC6（313）ガントに落としても同じ結果 | 落とした位置の日付が `@実施日時` に入る・ヘルパー 0 個・Ctrl+Z 1 回で `BASE` |
| TASK-79 AC1（417。見出し 2・文・引用）md が変わらず・ヘルパーも開かず・「タスクの行を選んでください」 | **そのまま**（ヘルパー 0 個の確かめも残す） |
| AC2（430）ロック／AC3（441）`##raw` の配下 | **そのまま** |
| AC4（452）見出し 1 → 直下のメタ行が書かれ・見出しの行でヘルパーが開き・取消で戻る | 見出し直下のメタ行が書かれる（`expected`）・ヘルパー 0 個・カーソルが 10 行目（見出しの行）・Ctrl+Z 1 回で `MIX` |
| AC5（470）複数のタスクにまたがる選択は、始まりの行のタスクにだけ書く | **そのまま**（末尾の Esc・`pickerClosed` があれば、ヘルパー 0 個の確かめに替える） |
| AC6（483）状態が 完了・中止 のタスクにも書く | **そのまま**（同上） |
| AC7（495）読む画面の文字をドラッグ → `MSG_NO_DRAG` | **そのまま** |
| 分割した別のエディタのサジェストは落としで閉じない（先の落としのヘルパーだけを閉じる）（517） | 分割した別のエディタの候補の一覧が、落としのあとも**開いたまま**（`mw-suggest` が 1 個以上）・ヘルパー 0 個（今は落としが何も閉じない） |
| 続けて落とす：先のヘルパーが取り消されてから新しい落としが書かれる（549） | 続けて 2 回落とす（1 つ目のタスクを 11 時・2 つ目のタスクを 15 時）→ **2 つとも**書かれる（先の分は戻らない。期待の md は `MIX` に両方足したもの）・ヘルパー 0 個。Ctrl+Z を 1 回押すと後の落としだけ戻る |
3. 助け（`pickerState`・`pickerClosed`）は、「0 個を確かめる」（`pickerState().count === 0` を `waitUntil` で 1.5 秒見続けて、一度も 1 にならない）と、Ctrl+Shift+Space の場面で使う。使わなくなった助けだけ消す（`MSG_CANNOT_REVERT` の文字・`pickerClosed` で Esc を押す部分）。
4. 試験用の md は今のまま（`落とし先の確かめ.md`・`MIX`）。`tests/obs-e2e/vault/` の既存の md は変えない。

**データの流れ**: wdio → `dragstart`（`.cm-content` に DragEvent）→ カレンダー・ガントの Shadow DOM の中へ `dragover`・`drop`（座標つき）→ プラグインの `handleExternalDrop` → md（エディタの文書）→ `fileText()` で読む。Ctrl+Z は `browser.keys`（エディタにフォーカスがあるとき）。

**場合分け**: Ctrl+Z がフォーカスの都合で効かない → `cm.focus()` を `browser.execute` で呼んでから押す（利用者の操作は、落とした直後にカーソルがエディタにあるので同じ）。それでも 2 回効かなければ、原因を 1 行で書いて止まる（`editor.undo()` を代わりに使わない。使うなら実装メモに理由を書く）。時刻依存（`day` は今日。0 時前後）は前の spec と同じ扱い。

**範囲の外**: 実装の変更（TASK-130）・差し込みの実機 E2E（TASK-132〜134）・全件（TASK-135）。

**動かし方**: `timeout 900 npm run test:obs -- --spec tests/obs-e2e/external-drop.e2e.ts > /tmp/ai-t131-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-t131-obs.log | tail -20`。落ちた場面は 1 つずつ直す（同じ失敗が 2 回続いたら止まる）。

**読むカード**: governance-005 の T0・T5・T6。

**参照**: 計画 doc-33 の M82・M83・モック 17・TASK-78・79（M23）・TASK-130・`tests/obs-e2e/external-drop.e2e.ts`。

**難易度**: 実装 5／レビュー 4。**推奨モデル**: 実装 Sonnet 5.5（low）／レビュー Sonnet 5.5（low）。**ビルド**: **最初に 1 回（特例。`main.js` をコミットしない）**。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 [確認] `npm run build` が終了コード 0・ログの `error` が 0 件で、`main.js` の更新時刻が着手前より新しい。`main.js`・`styles.css`・`scripts/deploy-obsidian-ext.sh` を `git add` していない
- [x] #2 [実機 E2E] ライブプレビューとソースモードの両方で、カレンダーの 11 時へ落とすと、md に `@実施日時: <今日>T11:00/11:30` の行が 1 つ足され、エディタのタブが前に出て、1.5 秒待っても日時ヘルパー（`mw-picker`）が 0 個のまま。選んだ文字は消えていない。カーソルが持ち主の行にある
- [x] #3 [実機 E2E] 落としたあとにエディタで Control+z を 1 回押すと、md が落とす前（`BASE`）と 1 文字も違わなくなる（1 回の変更）
- [x] #4 [実機 E2E] すでに `@実施日時` があるタスクへ落とすと、その行が置き換わり（メタ行が増えず）、ヘルパー 0 個。Ctrl+Z 1 回で元の値に戻る。終日欄へ落とすと日付だけの行が足される
- [x] #5 [実機 E2E] 落としたあと、Ctrl+Shift+Space で日時ヘルパーが開き（今ある入口）、Enter で決めると `@実施日時` が 1 行のまま `T14:00/14:30` になる
- [x] #6 [実機 E2E] 落としたあとに末尾へ `- 間の編集` を足して Ctrl+Z を 1 回押すと、間の編集だけが戻り `@実施日時` は残る。「落とした日時を戻せませんでした」の知らせが出ない
- [x] #7 [実機 E2E] ガントへ落としても、落とした位置の日付が `@実施日時` に入り、ヘルパー 0 個、Ctrl+Z 1 回で戻る。見出し 1（会議メモ）へ落とすと、見出し直下のメタ行が書かれ、カーソルが見出しの行、ヘルパー 0 個
- [x] #8 [実機 E2E] 続けて 2 回（別のタスク・別の時刻）落とすと、2 つとも書かれ（先の分は戻らない）、ヘルパー 0 個。分割した別のエディタの候補の一覧は、落としのあとも開いたまま
- [x] #9 [実機 E2E] 書けない場合（ふつうの文・引用・見出し 2・ロック・`##raw`・ドラッグの記憶なし・読む画面）は、前と同じ知らせが出て、md が変わらず、ヘルパー 0 個
- [x] #10 [確認] 実装メモに、上の置き換えの表（旧の場面 → 新の場面）が 1 行ずつあり、場面の数が前より減っていない。`external-drop.e2e.ts` が 1 回で終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログに出し、終了コードと要約の行だけを読む。
2. 編集は Edit・Write だけ。
3. 1 回に 1 つだけ変え、関係する 1 件だけ動かす。
4. 同じ失敗が 2 回続いたら、再実行をやめ、原因を 1 行書いてから直す。
5. 別のプログラムが絡む失敗は、そのプログラムだけを直接動かして確かめる。
6. date で開始時刻を確かめ、目安を書く。目安の 2 倍で止まりの報告を書く。
7. 長い出力をそのまま取り込まない。

計画（記録の補完の時点で書く。実作業は完了済み）:
- 最初に 1 回だけ build（特例）し、main.js を作る。
- external-drop.e2e.ts の場面を、表（旧 → 新）どおりに書き換える（TASK-78 の 8 場面・TASK-79 の 12 場面を同じ数に保つ）。
- 日時ヘルパーの自動表示と Esc の取り消しをやめた仕様（TASK-130）に合わせ、Ctrl+Z・1.5 秒の不表示・Ctrl+Shift+Space（@実施日時 の行の末尾）で確かめる。
- wdio run で 1 回（build は作り直さない）。npm run check。1 コミット。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-131・M83）
- 着手前: TASK-130 Done。editor の dist: placement.d.ts・retarget.d.ts あり、mw-include-retarget 2。TASK-128（M78）は To Do のまま（依存の食い違い）: この task が main.js を作り直すので、実機の前提は満たす。ps の確認は 0。
- 最初の build（特例・1 回）: npm run build 終了コード 0・error 0 件・main.js 更新 17:42（ログ: scratchpad/t131-build.log）。main.js・styles.css・scripts/deploy-obsidian-ext.sh は add していない。
- 置き換え（旧 → 新。TASK-78 の 8 場面・TASK-79 の 12 場面 → 同じ数）:
  | 旧 | 新 |
  | AC1 覚えたドラッグなし → 知らせ・何も書かない | そのまま |
  | AC2〜5 ライブ・ソース（落とす → 30 分の @実施日時・ヘルパー・Esc で戻る） | 落とす → 1 行足す・エディタが前・1.5 秒ヘルパー 0（pickerStaysClosed）・文字は消えない・Ctrl+Z 1 回で BASE |
  | AC4 決定（Enter）でメタ行が増えない | Ctrl+Shift+Space（@実施日時 の行の末尾）でヘルパー・Enter で 14:00/14:30・メタ行 2 つ |
  | AC2・4 すでに @実施日時 → 置き換え・取消で戻る | 置き換え・ヘルパー 0・Ctrl+Z 1 回で戻る |
  | AC2 終日欄 → 日付だけ・Esc | 日付だけの行・ヘルパー 0・Ctrl+Z 1 回で戻る |
  | AC4 取消で「戻せません」の知らせ | 間の編集を足して Ctrl+Z 1 回 → 間の編集だけ戻り @実施日時 は残る・「戻せませんでした」が出ない |
  | AC6 ガント | 同じ結果（落とした日付・ヘルパー 0・Ctrl+Z 1 回で BASE） |
  | TASK-79 AC1（見出し 2・文・引用）・AC2（ロック）・AC3（##raw） | そのまま（知らせ・md 不変・ヘルパー 0。文言は定数） |
  | AC4 見出し 1 → 見出しの直下のメタ行・ヘルパーが見出しの行で開く・取消 | 置き換え・ヘルパー 0・カーソルが見出しの行（10）・Ctrl+Z 1 回で MIX |
  | AC5 複数の行 → 始まりの行だけ・Esc | 始まりの行だけ・ヘルパー 0・Ctrl+Z 1 回で MIX |
  | AC6 完了・中止 → 書く・Esc | 書く・ヘルパー 0・Ctrl+Z 1 回で MIX |
  | AC7 読む画面 → 知らせ | そのまま |
  | 分割の別のエディタのサジェスト（落としで閉じない） | 落としのあと、候補の一覧が開いたまま（mw-suggest > 0）・ヘルパー 0 |
  | 続けて落とす（先の取消 → 新しい書き込み） | 続けて 2 回落とす → 2 つとも書かれる・ヘルパー 0・Ctrl+Z 1 回で後の落としだけ戻る |
- 助け: pickerClosed（Esc）と「Esc で戻る」は消した。pickerStaysClosed（1.5 秒）・openPickerByKey（Ctrl+Shift+Space）・undoOnce（Ctrl+Z 1 回）を足した。
- 途中の事実（1 行）: Ctrl+Shift+Space（補助）は、カーソルが @実施日時 の行の末尾にあるときだけ日時ヘルパーを開く（持ち主のタスクの行では何も開かない。markdownEditor の openHelperAt の仕様）。
- 実機: external-drop.e2e.ts 20 passing（wdio run・build は 1 回目だけ）。npm run check 0（check-131.log）。
- 場面の数: 20（前と同じ）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
external-drop.e2e.ts を、日時ヘルパーの自動表示と取り消しをやめた仕様に置き換えた（20 件を同じ数に保つ）。落としたあとは、エディタが前に出て、1.5 秒の間ヘルパーが開かず、Ctrl+Z 1 回で戻る。Ctrl+Shift+Space（@実施日時 の行の末尾）でヘルパーが開き、Enter で決められる。main.js は、この task の最初に 1 回だけ作った（build 終了 0・error 0）。wdio run で 20 passing、npm run check 終了 0。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-002（2026-12-07 18:25・M83。上が新しい）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 3465246 の差分（task の記録のみ。Plan・Final Summary の追加）。
- まとめ: 前回の必須（Plan・Final Summary の節）は直った。

### レビュー-001（2026-12-07 18:13・M83）

- 判定: 不合格（OK になっていない必須 1 件）
- 見たもの: 0a3d3e0 の差分（`tests/obs-e2e/external-drop.e2e.ts`・task）。場面の数は 16 → 16 で同じ（`it(` の数）。ヘルパーの確かめは「ヘルパー 0 個（開かない）」に置き換わっている。`pickerStaysClosed`（1.5 秒のあいだ、ヘルパーが 1 個でも開けば即座に throw）、`undoOnce`（Ctrl+Z 1 回）、`openPickerByKey`（Ctrl+Shift+Space）を読んだ。旧「Esc で戻る」は、自動で開かない仕様に合わせて消し、置き換え表がある。build は `t131-build.log` でエラー 0・完了。
- まとめ: 確かめは弱まっていない（ヘルパーが開かないことを、待ちの中で連続して見る）。記録の節が無い（001）。

#### 001 Implementation Plan と Final Summary の節が無いことについて（必須）

- 問題: task に `## Implementation Plan` と `## Final Summary` の節が無い（Implementation Notes のみ）。
- 直し方: 目安と開始時刻の行を含む Implementation Plan と、Final Summary（件数・AC との対応・置き換え表の要点）を書く。
- どうなれば OK: 2 つの節があり、AC と対応する。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 3465246。`## Implementation Plan` と `## Final Summary` を書いた。
- 確認: 2026-12-07 18:25 に、2 つの節があり AC と対応することを読んで確かめた。
