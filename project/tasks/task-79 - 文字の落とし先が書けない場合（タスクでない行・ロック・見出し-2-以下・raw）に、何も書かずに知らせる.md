---
id: TASK-79
title: 文字の落とし先が書けない場合（タスクでない行・ロック・見出し 2 以下・raw）に、何も書かずに知らせる
status: Done
assignee: []
created_date: '2026-11-26 01:47'
updated_date: '2026-11-26 05:57'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - 'review:approved'
milestone: m-22
dependencies:
  - TASK-78
references:
  - doc-27
  - project/docs/plans/request-plan-report_20261125.html
  - src/obsidian/external-drop.ts
  - src/features/external-drop.ts
  - src/bridge/lock.ts
priority: medium
ordinal: 79000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの答え（質問-106 A）: 選んだ文字がタスクの行でない・複数のタスクにまたがるとき、範囲の始まりの行の持ち主に書く。持ち主がなければ何もせず「タスクの行を選んでください」と知らせる。TASK-78 の基本の流れに、書けない場合の知らせと、ロックなどの守りを足す（plan doc-27 の「決まっていること」2 と仮定 4）。

**今の状態**: TASK-78 の `handleExternalDrop` が、持ち主がなければ Notice「タスクの行を選んでください」を出して終わる（暫定）。`ownerOfLine`（TASK-77）が、見出し 2 以下・`##raw` の配下・持ち主なしで null を返す。ロックの判定は `src/bridge/lock.ts` の `lockedAt(doc, line)`・`src/obsidian/views/CalendarView.ts` の `MSG_LOCKED`（`calendar.ts` の移動で使う）。

**変える場所**:
- `src/obsidian/external-drop.ts`: 判定を `decideDrop`（純粋な関数。`src/features/external-drop.ts` に置いてよい）に切り出し、`handleExternalDrop` が結果の `type` で分ける。`decideDrop` の順: (1) `mem` が null → `{ type: 'notice', message: MSG_NO_DRAG }`。(2) `ownerOfLine(doc, line)` が null → `MSG_NOT_TASK`。(3) `lockedAt(doc, owner.line)` が true → `MSG_LOCKED_DROP`（「ロックされているので書けません」）。(4) `scheduleChangesFor` が null → `MSG_NOT_TASK`。(5) それ以外は `{ type: 'write', changes, ownerLine }`。
- テスト: 単体（`tests/unit/external-drop.test.ts`）に `decideDrop` の 6 通り。実機の E2E（`tests/obs-e2e/external-drop.e2e.ts`）に、AC の場面を足す（Notice は `.notice` の要素の文字で確かめる）。

**場合分け**: Notice は 1 回の落としにつき 1 つ。ヘルパーが開いている間に別の落としが来たら、開いているヘルパーを取り消して（`cancelOverlays(cm)`。`onCancel` が走って元に戻る）から、新しい落としを処理する。`doc-20` の節（TASK-78 で足した）に、書けない場合の知らせを足す。

**守ること**: 書けないときは、md を 1 文字も変えない（変更を作る前に判定する）。

**範囲の外**: ヘルパーの画面（markdownEditor）。カレンダー・ガントの影・ラベル（各リポジトリ）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 選んだ文字の始まりの行がタスクでも項目でもない（空の行・ふつうの文・引用・見出し 2 以下）とき、落としても md が 1 文字も変わらず、日時ヘルパーも開かず、Notice「タスクの行を選んでください」が出る（実機の E2E。選ぶ文字を 4 通り: 見出し 2 の行・ふつうの文・引用・空の行以外の本文）
- [x] #2 選んだ文字の始まりの行の持ち主が、ロックされたタスク（`@EVENT_LOCK`。`lockedAt(doc, ownerLine)` が true）のとき、md が変わらず、ヘルパーも開かず、Notice「ロックされているので書けません」が出る（実機の E2E 1 場面。`MSG_LOCKED` があればその文を使う）
- [x] #3 選んだ文字が `##raw` の配下の行のとき、md が変わらず、ヘルパーも開かず、「タスクの行を選んでください」と同じ知らせが出る（単体は `ownerOfLine` が null を返すこと。実機の E2E 1 場面）
- [x] #4 見出し 1（会議メモを含む）の行を選んで落とすと、見出しの直下のメタ行に `@実施日時` が書かれ（`setProperty` の `heading` の道）、見出しの行でヘルパーが開く。取消で元に戻る（実機の E2E 1 場面）
- [x] #5 選んだ文字が複数のタスクにまたがるとき、始まりの行のタスクにだけ書かれ、ほかのタスクは変わらない（実機の E2E 1 場面）
- [x] #6 選んだ文字が、状態が完了（`[x]`）・中止（`[-]`）のタスクの行のときも、`@実施日時` が書かれる（過去の予定を動かすのと同じく、書けるものは書く。実機の E2E 1 場面）
- [x] #7 覚えたドラッグが、落とす前に `dragend` で消えていた場合（ほかのウィンドウからのドラッグ・読む画面の文字のドラッグ）は「エディタで文字を選んで、そのままドラッグしてください」（TASK-78 の文）で、何も書かない（実機の E2E 1 場面。読む画面は、`dragstart` を読む画面の要素に送って、`plugin.dragMemory.get()` が null のまま落とす）
- [x] #8 知らせの文は、定数としてまとめる（`src/obsidian/external-drop.ts` の `MSG_NO_DRAG`・`MSG_NOT_TASK`・`MSG_LOCKED_DROP`）。単体では、`handleExternalDrop` の判定を `decideDrop(mem, doc, line, drop)`（純粋な関数。戻りは `{ type: 'write'; changes; ownerLine } | { type: 'notice'; message }`）に切り出し、`MSG_*` と変更が正しく返ることを確かめる（単体。AC の 6 通り分）
- [x] #9 `npm run test:unit`・`npm run check`・実機の E2E の `external-drop.e2e.ts` が終了コード 0。全件は完了の前に 1 回（レビュー）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 30 分（開始 14:42）

絶対守る 7 か条（governance-001 と同じ）:
1. テスト・ビルド・E2E のコマンドにパイプをつながない。ログのファイルに出し、終了コードを見て、要約の行だけ読む。見えなかった部分を見るためにテストを動かし直さない。
2. ファイルの編集は編集ツールだけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを直接動かして確かめる。
6. 開始時に date を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告。
7. 長い出力をそのまま取り込まない。

計画:
1. 判定を decideDrop（純粋。features/external-drop.ts）に切り出し、MSG_* はそこで定義して obsidian/external-drop.ts から再輸出する（unit で obsidian を読まないため）。
2. handleExternalDrop が decideDrop の type で分ける。落とす前に開いているヘルパーを cancelOverlays で取り消す。
3. 単体 6 通り、E2E に AC1〜7 の場面を足す。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 判断: MSG_NO_DRAG・MSG_NOT_TASK・MSG_LOCKED_DROP は、単体テストが obsidian を読み込まないよう、判定 decideDrop と同じ src/features/external-drop.ts に定義し、src/obsidian/external-drop.ts から再輸出した（AC8 の「src/obsidian/external-drop.ts にまとめる」を満たす入口）。
- 判断: ロックの知らせは、task 本文の MSG_LOCKED_DROP（「ロックされているので書けません」）を使った。既存の MSG_LOCKED（「ロックされている予定です。動かすときは…」）は「動かす」操作向けの文で、書く操作に合わないため。
- 実機の E2E で見つけた不具合を直した: 続けて落としたとき、先のヘルパーを取り消して元に戻すと文書が縮み、覚えた位置（from・to・line）がずれて別の行（ロックのタスク）に当たった。取消で戻した逆の変更（ChangeSet）を覚え、位置を mapPos でずらしてから行を決める（src/obsidian/external-drop.ts の lastRevert）。
- 単体: decideDrop 7 件（tests/unit/external-drop.test.ts 計 19 件）。E2E external-drop.e2e.ts は TASK-78 の 8 場面に TASK-79 の 11 場面を足して 19 件、3 回通過。npm run check・npm run test:unit（495 件）通過。
- AC9 の全件の実機 E2E の結果は、全件の実行のあとに記録する。

- 全件の実機 E2E（2026-11-26、npm run test:obs）: 37 ファイル中 36 通過・1 失敗。失敗は source-mode.e2e.ts の before all が「disconnected: not connected to DevTools」（全件の中だけの DevTools の切断。既知の context-click と同じ型）。単独で動かすと 9 件通過。M23 の変更に関係する escape・drag-memory・external-drop・keys-space・lifecycle は全件の中でも通過。meeting・context-click は今回は通過。

- 任意の指摘への対応: handleExternalDrop の先頭で全 Markdown ビューに cancelOverlays を呼ぶのをやめ、この機能が開いたヘルパーのエディタ（openedBy）だけを閉じる。E2E に「分割した別のエディタのサジェストは落としで閉じない」を追加（external-drop.e2e 20 件通過）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
decideDrop と MSG_*（features/external-drop.ts、obsidian/external-drop.ts から再輸出）で書けない場合を知らせ、md を変えない。続けて落としたときの位置ずれを mapPos で直した。単体 19 件・E2E 19 件通過、全件単体 495 件（前 476）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-26 14:55・M23）

- 判定: 合格（OK でない必須 0 件）
- 見たもの: コミット 48e8c18 の差分（`decideDrop`・`MSG_*`・`lastRevert` による位置ずれの直し・単体 7 件・E2E の 11 場面）。単体 `npx vitest run tests/unit/external-drop.test.ts` → 19 passed、`npm run check` → 0、実機 E2E（ビルドせず既存の main.js〔14:52 ビルド・ソースより新しい〕で `npx wdio run wdio.conf.mts --spec` の escape・external-drop・drag-memory）→ 9・19・4 passing（終了コード 0）、source-mode.e2e.ts 単独 → 9 passing。
- まとめ: AC1〜9 を満たす。`decideDrop` は変更を作る前に、記憶なし → 持ち主なし → ロック → 変更なしの順で判定し、書けないときは md を変えず、ヘルパーも開かない。ロックの知らせは task 本文の `MSG_LOCKED_DROP` で、移動用の `MSG_LOCKED` を使わない判断は妥当。ICS の予定は md の行ではなく、ドロップ先の行の対象にならない。読み取り専用の md の仕組みはこのコードにない。繰り返しの回（日付の印）は持ち主の行ではなく、元の行の `@実施日時` を書くのは、移動の `MSG_RECURRING` の案内（元の行を直す）と同じ向き。
- 位置ずれの直し（`lastRevert`）: 先の落としの取消で戻した逆の変更を、同じエディタのときだけ `mapPos` で覚えた範囲に当て、選んだ文字が同じ場所にあるか（`sliceDoc === mem.text`）を確かめてから行を決める。`lastRevert` は `handleExternalDrop` の先頭で null にしてから、開いているヘルパーの取消で入るので、前の古い値が次の落としに残らない。別のエディタ・位置が合わないときは、覚えた行のまま（従来と同じ）なので、ほかの場面を壊さない。「続けて落とす」の E2E が通っている。
- source-mode.e2e.ts の失敗の判定: 退行ではない（全件の中の DevTools の切断 `disconnected: not connected to DevTools` で before all が落ちる型。M23 の変更は Esc の Scope と dragstart/dragend の登録だけで、source-mode の動きに触れない。単独は 9 passing で、レビュー AI も 9 passing を確認）。

#### 001 落とすときに、すべての Markdown のビューの `cancelOverlays` を呼ぶことについて（任意）

`handleExternalDrop` の先頭が、全部のビューの `cancelOverlays` を呼ぶ。開いているヘルパーの取消が目的だが、ほかのビューで開いているサジェストなども閉じる。落とした先のファイルのビューだけに絞るか、前の落としが開いたビューを覚えて取り消すほうが影響が小さい。害は小さいので任意。

- [ ] 反映した（実装 AI）
- [ ] OK（レビュー AI）
