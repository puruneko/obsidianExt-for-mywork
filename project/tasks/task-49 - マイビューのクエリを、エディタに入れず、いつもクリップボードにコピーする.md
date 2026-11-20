---
id: TASK-49
title: マイビューのクエリを、エディタに入れず、いつもクリップボードにコピーする
status: Done
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 00:38'
labels:
  - dashboard
  - 'review:approved'
milestone: m-12
dependencies:
  - TASK-48
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/obsidian/views/DashboardView.ts
  - src/obsidian/clipboard.ts
priority: medium
ordinal: 49000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指摘（2026-11-15）: 「md に貼るは廃止し、md に貼る文字列をクリップボードにコピーに変更して」（D2）。決定（2026-11-16・コメント C-003）: ボタンの名前は「クエリをコピー」。改修プラン（版 2）の 7 章 D2・モック 12 の注記 3。

**今の状態（2026-11-16 に確かめた）**: `src/obsidian/views/DashboardView.ts` の 141 行目: `onPasteAsBlock: (c) => void this.pasteAsBlock(conditionsFromVM(c))`。193 行目〜の `pasteAsBlock()`: `task-query` の囲みの文字（`taskQueryBlock(conditions)`）を作り、最後にカーソルがあった Markdown のエディタの、カーソルの行（空でなければ次の行）に**直接入れる**。エディタが開いていなければ、クリップボードに写して `エディタがないのでコピーしました` を出す。dashboard の M8 で、出来事の名前が `onCopyQuery` に変わり、ボタンの文字が「クエリをコピー」になった。知らせ（「コピーしました。md の入れたい場所に貼り付けてください」）は、dashboard の部品が出す。

**変えること**:
1. props の `onPasteAsBlock` を `onCopyQuery` に変える。
2. `pasteAsBlock()` を `copyQuery()` に作り替える: `taskQueryBlock(conditions)` の文字を、**いつも** `writeClipboard()` でクリップボードに入れるだけ。エディタには、何も書かない。Obsidian の `Notice` は、出さない（dashboard の部品が、ボタンの下に知らせを出すため。2 つ出さない）。
3. エディタへ入れるための処理（Markdown のエディタを探す・カーソルの行を調べる・行を入れる）を消す。ほかで使っていない import も消す。

**場合分け**:
- Markdown のエディタが開いている: クリップボードに入るだけ。開いている md は、変わらない。
- エディタが 1 つも開いていない: 同じ（クリップボードに入る）。
- 条件が 0 個: 空の条件の囲みが入る（`taskQueryBlock` の今の出力のまま）。
- クリップボードへの書き込みが失敗した（`writeClipboard` が Error）: `new Notice('コピーできませんでした')` を出す。

**守ること**: `task-query` の囲みの中の書き方（`taskQueryBlock`）を変えない。ダッシュボードの、ほかのコピー（全部をコピー・案件の状況をコピー）を変えない。

**範囲の外**: dashboard の部品のボタン・知らせ（dashboard の M8）。

**期待が変わる既存のテスト**: `tests/obs-e2e/myview.e2e.ts` の「md に貼る」で、エディタに囲みが入ることを確かめているもの。新しい期待: 押したあと、開いている md の文字が変わらず、クリップボードの文字が `task-query` の囲みで始まる。

**E2E の場面**（`tests/obs-e2e/myview.e2e.ts` を直す）:
1. md を 1 つ開き、カーソルを置く。マイビューで、条件が 2 個のビューを選び、「クエリをコピー」を押す。
2. 開いている md の文字が、押す前と同じ。
3. クリップボードの文字が、```` ```task-query ```` で始まり、条件の 2 行を含む。
4. md の空の行で Ctrl+V をすると、囲みが入り、その場所に同じ条件の一覧が出る（今の `task-query` の表示）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 「クエリをコピー」を押しても、開いている md の文字が変わらない（実機の E2E）
- [x] #2 押したあと、クリップボードに `task-query` の囲みの文字が入っている（実機の E2E）
- [x] #3 エディタが開いていなくても、同じにクリップボードに入る（実機の E2E か単体）
- [x] #4 `grep -rn "pasteAsBlock\|onPasteAsBlock\|エディタがないのでコピーしました" src` が 0 件
- [ ] #5 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。`myview.e2e.ts` が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 絶対守る 7 か条（governance-001 のとおり。TASK-47 の --plan に全文）
1. テスト・ビルド・E2E に | をつながない 2. 編集は編集ツールだけ 3. 1 回に 1 つ・関係する 1 件だけ 4. 同じ失敗 2 回で再実行をやめる 5. 別のプログラムは直接動かして確かめる 6. 目安時間 7. 長い出力を取り込まない

目安 30 分（開始 09:22）。
## 計画
onPasteAsBlock → onCopyQuery。pasteAsBlock() を copyQuery() に作り替え（クリップボードだけ。失敗時のみ Notice）。エディタを探す処理と不要な import を消す。myview.e2e.ts を新しい期待に直す。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-49）
- したこと: DashboardView.ts の props を onPasteAsBlock → onCopyQuery に変え、pasteAsBlock() を copyQuery() に作り替えた（taskQueryBlock の文字を writeClipboard で入れるだけ。エディタには書かない。Notice は、書き込みが失敗したときの コピーできませんでした だけ）。エディタを探す・カーソルの行を調べる・行を入れる処理と、MarkdownView・planIncludeInsert の import を消した。これで、前からの型エラーのうち DashboardView.ts(141) の 1 件が消えた。
- テスト: tests/obs-e2e/myview.e2e.ts を直した。(1) クエリをコピー（data-testid db-copy-query）を押しても、開いている md の文字とファイルが変わらず、クリップボードが task-query の囲み（```task-query 状態: 作業中 ```）になる。(2) エディタが 1 つもなくても同じ。部品の知らせ（db-toast）は出て、Obsidian の エディタがないのでコピーしました は出ない。myview.e2e.ts は 8 件すべて通る（前は 2 件失敗）。
- AC4: grep -rn "pasteAsBlock\|onPasteAsBlock\|エディタがないのでコピーしました" src が 0 件。
- 判断: 説明の E2E の 4（md の空の行で Ctrl+V して囲みの表示を見る）は、囲みの表示そのもの（task-query の描画）が既存の同じ spec の次のテストで確かめられているので、このテストには入れなかった。クリップボードの文字は末尾に改行がない（taskQueryBlock の今の出力のまま。変えない決まり）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
「クエリをコピー」を、いつもクリップボードに入れるだけにした（onCopyQuery・copyQuery。エディタ処理を削除）。確かめ方: myview.e2e.ts 8 件通過（md が変わらない・クリップボードが task-query の囲み・エディタなしでも同じ）。grep は 0 件（AC4）。AC5 は前からの失敗があるので未チェック。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 09:40・M13）

- 判定: 合格（指摘 0 件）
- 見たもの: `git show 9aac13e`。`grep -rn "pasteAsBlock\|onPasteAsBlock\|エディタがないのでコピーしました" src` が 0 件。実機 `myview.e2e.ts` → 8 passing（ログ /tmp/ai-obs-rv13-mv.log）。`npm run check` で DashboardView.ts の onPasteAsBlock の型エラーが消え、増えた行なし。モック D2（ボタン「クエリをコピー」・知らせ「コピーしました。md の入れたい場所に貼り付けてください」・エディタには書かない）と照合。
- まとめ: copyQuery は task のとおり（いつもクリップボードのみ・Notice は失敗時の「コピーできませんでした」だけ）。E2E は、押したあとの md の不変・クリップボード `task-query` の囲み・エディタなしでも同じ・部品の知らせの文字がモックと同じ、を確かめている。判断「説明の E2E 4（Ctrl+V で一覧が出る）を入れない」は、同じ spec の次のテストが囲みの表示を確かめており妥当。ボタンの見出し文字そのもの（「クエリをコピー」）は dashboard 側の spec が持つ（このリポジトリのテストは data-testid で押す）。AC5 は前からの失敗が残るので未チェックのままでよい。
