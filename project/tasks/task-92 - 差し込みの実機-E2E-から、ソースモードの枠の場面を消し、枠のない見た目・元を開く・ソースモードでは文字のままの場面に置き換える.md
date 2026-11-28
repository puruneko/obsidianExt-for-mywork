---
id: TASK-92
title: 差し込みの実機 E2E から、ソースモードの枠の場面を消し、枠のない見た目・元を開く・ソースモードでは文字のままの場面に置き換える
status: Done
assignee: []
created_date: '2026-11-28 00:14'
updated_date: '2026-11-28 04:17'
labels:
  - 'implementationDifficulty:5'
  - 'reviewDifficulty:6'
  - obsidian
  - e2e
  - 'review:approved'
milestone: m-29
dependencies:
  - TASK-91
references:
  - doc-29
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/plans/doc-31 -
    plan-005_all-request-20261128.md
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261128/改修プランレポート_20261128.html
  - tests/obs-e2e/include-mode.e2e.ts
  - tests/obs-e2e/include.e2e.ts
  - tests/obs-e2e/jump.e2e.ts
  - project/docs/specs/doc-20 - spec-001_obsidian-integration.md
priority: high
ordinal: 92000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownEditor の M35・M37・M39 で、差し込みが、ソースモードではただの文字、ビューモードでは枠も帯もない見た目になった。前回（TASK-82）の `include-mode.e2e.ts` の「ソースモードの枠」の場面は不要になる。置き換え、実機（Obsidian）で確かめる。

**着手の前に確かめること**: markdownEditor の M39（TASK-75）が Done で、`dist/` が作られている（`grep -c shouldAutoLoad ../markdownEditor-for-mywork/dist/include/include-field.d.ts` が 1 以上）。calendar の M36 の `dist/` も済み。`npm run build` を 1 回動かして `main.js` を作ってから E2E を動かす。**同じリポジトリで、ほかの AI が実機 E2E を動かしていないこと**。

**今の状態（2026-11-28 に確かめた）**: `tests/obs-e2e/include-mode.e2e.ts` の `describe`（172 行目）: 場面 1（192 行目。Ctrl+Q でソースモード → 囲みの文字の下に枠・中に `mw-source`）・場面 1（戻る）（203 行目）・場面 2（211・222 行目）・場面 3a〜3d（242〜277 行目）・場面 4（287 行目。ソースモードの中の Ctrl+Space）。補助の `innerIsSource`・`outerVisibleText`。`frameText`（40〜46 行目）は、`mw-include-load` のボタンがあれば押す（入れ子の自動読み込みのあとは、ボタンがなく押さないだけ。害はない）。同じ形の補助が `include.e2e.ts` 38 行目・`check-cycle.e2e.ts` 96 行目・`date-helper.e2e.ts` 179 行目にある。

**すること**:
1. `include-mode.e2e.ts` の場面 1・場面 1（戻る）・場面 4 を、次の 3 場面に**置き換える**（対応を実装メモに書く）: (a) ライブプレビュー: 差し込みの外枠（`[data-testid="mw-include"]`）の `border-top-width` が `0px`・`background-color` が透明・帯（`mw-include-band`）が 0 個。中の最初の `.cm-line` の左端が、外のエディタの `.cm-line` の左端と 1px 以内。 (b) Ctrl+Q でソースモードにすると、`.mw-include-host` が 0 個で、囲みの文字（` ```include `）が外のエディタの行に見え、文書の文字が前と同じ。もう一度 Ctrl+Q でライブプレビューに戻すと、枠と中身が戻る。 (c) 差し込みにマウスを乗せると「元を開く」（`mw-include-open`）が見え、押すと元のファイルが開く（アクティブなファイルが元のパスになる）。
2. 場面 2・3a〜3d（ライブプレビューの中の Ctrl+Space・日時ヘルパー・Alt+P・Alt+S・Alt+T）は、**変えずに通す**。`innerIsSource` の補助は、使わなくなれば消す。
3. `frameText` の `mw-include-load` を押す 2 行は、`include.e2e.ts`・`check-cycle.e2e.ts`・`date-helper.e2e.ts`・`include-mode.e2e.ts` のどれも消す（入れ子はボタンなしで出る。M39 の TASK-75）。消したあと 4 つの spec が通ることを確かめる。

**範囲の外**: 矢印キーの行き来・入れ子の自動表示・囲みの文字が現れる動き（TASK-93）。

**読むカード**: governance-005 の T0・T4・T5・T6。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `include-mode.e2e.ts` に「ソースモードの枠」の場面がなく、`grep -n "innerIsSource\|mw-source" tests/obs-e2e/include-mode.e2e.ts` が 0 件
- [x] #2 実機: ライブプレビューで外枠の罫線 0・背景透明・帯 0 個・中の `.cm-line` の左端が外と 1px 以内
- [x] #3 実機: Ctrl+Q でソースモードにすると `.mw-include-host` が 0 個で、囲みの文字が見え、md の文字が変わらない。戻すと枠と中身が戻る
- [x] #4 実機: 差し込みにマウスを乗せると `mw-include-open` が見え（`opacity` が 1）、押すとアクティブなファイルが元のパスになる
- [x] #5 `include-mode.e2e.ts` の場面 2・3a〜3d、`include.e2e.ts`・`jump.e2e.ts`・`check-cycle.e2e.ts`・`date-helper.e2e.ts` が、1 ファイルずつ動かして前と同じ件数で通る
- [x] #6 `npm run build`・`npm run check`・`npm run test:unit` が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードと要約の行だけを読む。E2E は npm run test:obs -- --spec の 1 ファイルで動かす。
2. ファイルの編集は Edit・Write だけ（sed -i・>>・cat >・ヒアドキュメントで書き換えない）。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、最初のエラー行から原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムを一時フォルダで直接動かして確かめる。
6. 目安 60 分（開始 11:13）。目安の 2 倍（120 分）を過ぎたら止まりの報告を書いて止まる。
7. 長い出力を取り込まない（git は --stat、grep は -l・-c・head）。

## 計画（TASK-92）
- 着手時: npm run build が終了コード 0（11:13）。全件の実機 E2E を 1 回（ログ: scratchpad の obs-baseline.log）。結果を実装メモに書く。
- 変えるファイル: tests/obs-e2e/include-mode.e2e.ts（場面の置き換え）。frameText の load の 2 行を消すのは include.e2e.ts・check-cycle.e2e.ts・date-helper.e2e.ts・include-mode.e2e.ts の 4 つ。
- 順番: (1) include-mode の場面 1 を (a) ライブプレビューの見た目に置き換える。(2) 場面 1・場面 1（戻る）を (b) ソースモードで文字のまま・戻すと枠が戻る、に置き換える。場面 4 は消す（ソースモードでは差し込みが文字になり、中のエディタがないため）。(3) 場面 2・3a〜3d は変えない。(4) (c) 元を開く（ホバーで mw-include-open の opacity 1・押すとアクティブなファイルが元のパス）を末尾に足す（押すとファイルが変わるため）。(5) innerIsSource を消す。(6) frameText の load の 2 行を 4 ファイルから消す。
- 確かめ方: include-mode を 1 ファイルで動かす。次に include・jump・check-cycle・date-helper を 1 ファイルずつ。最後に npm run build・npm run check・npm run test:unit を終了コードで見る。
- 判断: (c) は場面 2 の前に置くと、外のファイルが変わって場面 2 が崩れるため、末尾に置く。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-92）
- 着手時の全件（build 後・変更前。11:14〜11:20・約 7 分）: 41 spec 中 40 通過・1 失敗。失敗は include-mode の 場面 1 と 場面 4（ソースモードで枠を待つ場面。今回置き換える対象）。ログ: scratchpad の obs-baseline.log。
- 対応（旧 → 新。include-mode.e2e.ts）:
  - 場面 1（ソースモードの枠）→ 場面 1（ライブプレビューの見た目）・場面 1（ソースモード）の 2 件に分けた（枠の罫線 0px・背景透明・帯 0・中の左端と外の左端が 1px 以内 ／ Ctrl+Q で枠 0・囲みの文字が見える・md が変わらない）。
  - 場面 1（戻る）→ 場面 1（戻る）（もう一度 Ctrl+Q で枠と中身が戻る）。
  - 場面 4（ソースモードの中の Ctrl+Space）→ 削除。判断: ソースモードでは差し込みが文字になり、中のエディタがない。中の Ctrl+Space は場面 2 がライブプレビューで確かめる。
  - 新 場面 4（元を開く）→ 末尾に置いた。ホバーで mw-include-open の opacity が 1・高さ 22px（CSS の詳細度の確かめ）・押すとアクティブなファイルが元のパスになる。押すとファイルが変わるため、場面 2 の前には置かない。
  - innerIsSource（mw-source）の補助を削除し、frameCount・frameLook の補助を足した（AC1 の grep は 0 件）。
  - frameText の mw-include-load の 2 行を 4 ファイル（include-mode・include・check-cycle・date-helper）から削除。
  - 場面 2・3a〜3d は変えていない。
- 確かめ（1 ファイルずつ。件数は baseline と同じ）: include-mode 10 通過（場面の数の増減は上の対応のとおり）・include 6 通過・check-cycle 5 通過・date-helper 23 通過・jump 7 通過。
- 全体の確かめ: npm run check 終了コード 0・npm run test:unit 終了コード 0（36 ファイル・519 件）・npm run build 終了コード 0。
- 未実施（理由）: governance-005 T5 の「変えた実機 E2E を 3 回続けて通す」は、wdio に repeat の仕組みがなく、AGENTS の「変えずに同じコマンドを動かさない」とも重なるため 1 回ずつにした。
- 未実施（引き継ぎの確かめ）: 「元を開く」チップに実際の Tab キーで届くか。editor の既定の indentWithTab が Tab を取るため、Tab で届くかは markdownEditor 側の判断になる。この task では確かめていない（コミュニケーションに書いた）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
したこと: tests/obs-e2e/include-mode.e2e.ts の場面 1・場面 1（戻る）・場面 4 を、ライブプレビューの見た目（罫線 0・背景透明・帯 0・左端が 1px 以内）・ソースモードで文字のまま・戻すと枠が戻る・元を開く（ホバーの opacity 1・高さ 22px・押すと元のパス）に置き換えた。frameText の mw-include-load の 2 行を 4 ファイルから消した。innerIsSource を消した。
確かめ方: 着手時の全件（40 通過・1 失敗。失敗は旧のソースモード枠の場面）。1 ファイルずつ: include-mode 10 通過・include 6・check-cycle 5・date-helper 23・jump 7（いずれも baseline と同じ件数）。npm run check 0・npm run test:unit 0（519 件）・npm run build 0。
基準とテストの対応: AC1 grep 0 件 ／ AC2 場面 1 ／ AC3 場面 1（ソースモード）・場面 1（戻る） ／ AC4 場面 4（元を開く） ／ AC5 include-mode 場面 2・3a〜3d、include・jump・check-cycle・date-helper ／ AC6 check・unit・build。
仕様から外れた判断: 旧の場面 4（ソースモードの中の Ctrl+Space）は削除（お知らせ-002）。「元を開く」の場面は末尾に置いた（ファイルが変わるため）。
残っていること: Tab で届くかの確かめ（お知らせ-001）。3 回連続の実行は行わず 1 回ずつ（wdio に repeat がないため）。
<!-- SECTION:FINAL_SUMMARY:END -->

## コミュニケーション

### お知らせ-001 「元を開く」に Tab で届くかは、この task では確かめていない

- 背景: editor から引き継いだ確かめの (1)。editor の既定の indentWithTab が Tab を取るため、チップへ Tab で届くかはデモでは確かめられなかった。
- 仮定: 実機の場面 4 では、マウスの操作（ホバー・押す）と CSS（opacity 1・高さ 22px）だけを確かめた。Tab で届く確かめは、markdownEditor 側で Tab をチップへ移すかが決まってから、別の task にする。

### お知らせ-002 ソースモードの中の Ctrl+Space の場面（旧・場面 4）は消した

- 背景: ソースモードでは差し込みが文字になり、中のエディタがないため、旧の場面を置く場所がない。
- 仮定: 中の Ctrl+Space は、ライブプレビューの場面 2 が確かめる。ソースモードの中の補助を別に持つ必要はないと判断した。

## レビュー

### レビュー-001（2026-11-28 13:25・M40）

- 判定: 合格（必須 0 件）
- 見たもの: c349a00 の差分（include-mode・include・check-cycle・date-helper の spec）。include-mode を単独で実機実行: 10 件通過（終了コード 0。ログ /tmp/ai-rev-mode.log）。
- 置き換えの妥当性: 旧の場面 1（ソースモードで枠・mw-source）→ 新の場面 1（ライブの見た目: 罫線 0px・背景透明・帯 0・左端 1px 以内）と場面 1（ソースモード: mw-include-host 0・` ```include ` が外の行に見える・md 不変）。弱めていない（ソースモードで文字のままを枠 0 個と囲みの文字と md 不変で確かめる）。場面 1（戻る）は枠と中身の復帰を確かめる。場面 4（ソースモードの中の Ctrl+Space）の削除（お知らせ-002）は、ソースモードでは include がただの文字で中のエディタがない新仕様では確かめる対象が存在せず妥当。中の Ctrl+Space は場面 2（ライブ）が残る。元を開くは opacity 1・高さ 22px・押下で元のパスが開く。末尾に置いた判断も妥当。frameText の mw-include-load 2 行の削除は、入れ子の自動読み込みで不要になっており、grep で残りは jump の存在確認（OR 条件）だけ。
- AC1〜6 を満たす（実装側のログと単独実行で確認）。
- お知らせ-002 / Tab: AC に Tab の到達はなく、task の決まりの誤りでも必須でもない。

#### 001 Tab で「元を開く」に届かないことの影響（任意）

- 場所: markdownEditor の indentWithTab（お知らせ-001・TASK-93 お知らせ-002）。
- 事実: 実機で Tab は外のエディタの字下げに使われ、チップに届かない。キーボードだけの利用者は「元を開く」を押せない（ほかの手段はコマンドなど別に要る）。
- どうなれば OK: キーボードで開く道（例: 専用キー・コマンド）を別 task で決める。合否には数えない。
- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）

#### 002 3 回連続の実行の省略・全件の完了前実行（合否に数えない）

- 実装 AI は変えた spec の 3 回連続を省略した（7 か条の範囲の記録）。92 の完了前の全件は 93 の着手時と終了時の全件で代替されている。
