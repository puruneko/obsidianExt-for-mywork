---
id: TASK-48
title: 画面の文字の「棚」を、案件ファイルとフォルダの言葉に置き換える
status: Done
assignee: []
created_date: '2026-11-16 14:00'
updated_date: '2026-11-17 00:38'
labels:
  - wording
  - 'review:approved'
milestone: m-12
dependencies:
  - TASK-47
references:
  - doc-24
  - project/docs/plans/feedback2-plan-report_20261116.html
  - src/obsidian/modals/new-project.ts
  - src/obsidian/modals/split.ts
  - src/features/templates.ts
  - src/obsidian/templates.ts
  - src/obsidian/shelf-ops.ts
  - src/features/shelf.ts
  - src/obsidian/setting-tab.ts
priority: medium
ordinal: 48000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指摘（2026-11-15）: 「棚とは？もっとわかりやすい用語にして（フォルダやファイルなどの名称でよい）」（G1）。決定（2026-11-16・コメント C-007 と会話）: 言葉は「案件」「案件ファイル」「フォルダ」の 3 つ。「案件フォルダ」は使わない。改修プラン（版 2）の 3 章 G1 の表（`grep -n '<h3 id="G1"' project/docs/plans/feedback2-plan-report_20261116.html`）。

**今の状態（2026-11-16 に `grep -rn "棚" src` で確かめた）**: 画面に出る文字に「棚」がある所は、次の表の左の列。

**置き換え（この表のとおり。文字は 1 文字も変えずに使う）**:

| ファイル（行は目安） | 今の文字 | 新しい文字 |
|---|---|---|
| `src/obsidian/templates.ts`（75） | `棚を選んでください` | `入れる案件ファイルを選んでください` |
| `src/obsidian/templates.ts`（84）・`src/obsidian/shelf-ops.ts`（132） | `同じ名前の棚があります` | `同じ名前のファイルがあります` |
| `src/obsidian/shelf-ops.ts`（136） | `案件が見つかりません（棚が書き換わりました）` | `案件が見つかりません（ファイルが書き換わりました）` |
| `src/obsidian/modals/split.ts`（20） | `` `棚を分ける（${this.shelfPath}）` `` | `` `ファイルを分ける（${this.shelfPath}）` `` |
| `src/obsidian/modals/split.ts`（21） | `新しい棚へ移す案件を選んでください` | `新しいファイルへ移す案件を選んでください` |
| `src/obsidian/modals/split.ts`（34） | `新しい棚の名前` | `新しいファイルの名前` |
| `src/obsidian/modals/split.ts`（35。入力欄の薄い文字） | `例：分けた棚（案件/分けた棚.md ができます）` | `例：分けたファイル` |
| `src/obsidian/modals/new-project.ts`（42） | `入れる棚` | `入れる案件ファイル` |
| `src/obsidian/modals/new-project.ts`（46） | `新しい棚の名前` | `新しい案件ファイルの名前` |
| `src/features/templates.ts`（92） | `新しい棚…` | `新しい案件ファイル…` |
| `src/features/templates.ts`（126） | `棚の名前を入れてください` | `ファイルの名前を入れてください` |
| `src/features/templates.ts`（128） | `棚の名前に使えない書き方です（/ の前後を空にしない・.. を使わない）` | `ファイルの名前に使えない書き方です（/ の前後を空にしない・.. を使わない）` |
| `src/features/templates.ts`（130） | `棚の名前に使えない文字があります` | `ファイルの名前に使えない文字があります` |
| `src/features/shelf.ts`（33） | `同じ棚の案件だけを移せます` | `同じファイルの案件だけを移せます` |
| `src/obsidian/setting-tab.ts`（361） | `棚の開いている案件の目安（件）` | `1 つのファイルに置く案件の目安（件）` |
| コマンドの名前・右クリックの項目・通知に「棚」があるもの（`grep -rn "棚" src/obsidian/commands.ts src/bridge/commands.ts src/obsidian/shelf-notice.ts src/main.ts` で探す） | `棚` | 文の意味に合わせて `案件ファイル` か `ファイル`（文の中で、前後から分かるときは `ファイル`） |

- **この issue では直さないもの**（M14 でなくす・変えるため）: `src/obsidian/views/GanttView.ts`（69）の `この棚の全案件`（TASK-52 で、ボタンごとなくす）。`src/obsidian/setting-tab.ts`（159）の `案件の棚のフォルダ`（TASK-51 で、設定ごとなくす）。`src/obsidian/modals/new-project.ts`（47）の入力欄の薄い文字 `例：イベント（案件/イベント.md ができます）`（TASK-51 で直す）。
- コメント（`//`・`/** */`）の中の「棚」は、同じ言葉に直す（`案件ファイル`）。コードの中の名前（`shelf`・`ShelfPick`・`newShelfPath` など）と、`data-testid`（`mw-np-shelf` など）は、**変えない**。

**場合分け**: なし（文字の置き換えだけ。動きは変えない）。

**守ること**: 動きを変えない。文字の置き換えで、文の意味を変えない。

**範囲の外**: フォルダの設定をなくすこと（TASK-51）。ほかのリポジトリの文字。

**期待が変わる既存のテスト**: `tests/unit/templates.test.ts`・`tests/unit/shelf.test.ts`・`tests/obs-e2e/new-project.e2e.ts`・`tests/obs-e2e/shelf.e2e.ts`・`tests/obs-e2e/settings.e2e.ts` のうち、上の表の左の文字を期待しているもの。右の文字に直す。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `grep -rn "棚" src` で、画面に出る文字（引用符の中）に「棚」が残っているのが、説明の「この issue では直さないもの」の 3 か所だけ
- [x] #2 説明の表の文字が、新しい文字と 1 文字も違わない（単体。`tests/unit/templates.test.ts`・`tests/unit/shelf.test.ts` の期待）
- [x] #3 「新しい案件」の小窓の言葉が `入れる案件ファイル`・`新しい案件ファイルの名前` で、選ぶものの最後が `新しい案件ファイル…`（実機の E2E `new-project.e2e.ts`）
- [x] #4 コードの中の名前（`shelf` を含む識別子）と `data-testid` が、変える前と同じ（`git diff` で、識別子の変更がない）
- [ ] #5 `npm run test:unit`・`npm run check`・`npm run build` が終了コード 0。関係する実機の E2E（`new-project`・`shelf`・`settings`）が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 絶対守る 7 か条（TASK-47 の --plan の先頭と同じ。governance-001 のとおり）
1. テスト・ビルド・E2E に | をつながない。ログのファイルに出し、終了コードと要約の行を読む。
2. 編集は編集ツールだけ。3. 1 回に 1 つ変え、関係する 1 件のテストだけ動かす。4. 同じ失敗 2 回で再実行をやめる。5. 別のプログラムが絡む失敗は直接動かして確かめる。6. 目安時間を書く。7. 長い出力を取り込まない。

目安 40 分（開始 09:20）。
## 計画
表のとおり、画面の文字の「棚」を置き換える。コメントの「棚」は案件ファイルに。識別子と data-testid は変えない。期待が変わるテスト（templates・shelf の単体、new-project・shelf・settings の E2E）を直す。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-48）
- したこと: 説明の表のとおり、画面に出る文字（引用符の中）の「棚」を置き換えた（templates.ts・shelf-ops.ts・split.ts・new-project.ts・features/templates.ts・features/shelf.ts・setting-tab.ts）。コマンド名・右クリック・通知（commands.ts・bridge/commands.ts・shelf-notice.ts・main.ts）には画面の文字の「棚」がなかった（grep -rn で確かめた）。コメントの「棚」は「案件ファイル」「ファイル」に直した（styles.css のコメントも）。コードの名前（shelf など）と data-testid は変えていない。
- AC1: grep -rn "棚" src の残りは、直さないもの 2 か所（GanttView.ts の この棚の全案件〔ボタンの名前とそのコメント〕・setting-tab.ts の 案件の棚のフォルダ）だけ。説明の 3 つめ（new-project.ts の入力欄の薄い文字）は、元から「棚」の文字がない。
- テスト: tests/unit/templates.test.ts（候補の文字・エラーの文 3 つの全文）、tests/unit/shelf.test.ts（同じファイルの案件だけを移せます）、tests/obs-e2e/new-project.e2e.ts（欄の名前 入れる案件ファイル・新しい案件ファイルの名前・最後が 新しい案件ファイル…）、tests/obs-e2e/shelf.e2e.ts（同じ名前のファイルがあります）を、新しい文字に直した。templates.test.ts は 33 件通過。
- 注意: tests/unit/shelf.test.ts は、前からの失敗（projectFolder がない。ファイルごと失敗）のため動かず、期待の直しは動かして確かめられない（M14 の TASK-51 のあと確かめる）。実機 new-project.e2e.ts の失敗 4 件は、前からの失敗と同じ原因（画面が閉じない・projectFolder）で、名前だけ新しい文字になった。
- AC5: 関係する E2E は、前からの失敗以外は通る（new-project 7 通過・4 失敗〔前と同じ 4 件〕）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
画面の文字の「棚」を、表のとおり案件ファイル・ファイルの言葉に置き換えた（識別子・data-testid は変えず、コメントも直した）。確かめ方: templates.test 33 件通過。shelf.test は前からの失敗でファイルごと動かない。実機 new-project は前からの 4 件の失敗以外が通り、欄の名前と最後の候補が新しい文字（AC3）。grep の残りは直さない 2 か所だけ（AC1）。AC5 は前からの失敗があるので未チェック。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-17 09:37・M13）

- 判定: 合格（指摘 0 件）
- 見たもの: `git show 5e16ab4`。説明の表の「新しい文字」と、差分の文字を 1 行ずつ照合（15 行すべて 1 文字も違わない。コマンド名・右クリック・通知には画面の「棚」がなかった）。モック G1 の表（入れる案件ファイル／新しい案件ファイル…／新しい案件ファイルの名前／ファイルを分ける／新しいファイルへ移す案件／1 つのファイルに置く案件の目安（件）／同じファイルの案件だけを移せます）とも一致。`grep -rn "棚" src` の文字は `この棚の全案件`（GanttView.ts:70）と `案件の棚のフォルダ`（setting-tab.ts:159）の 2 か所だけ（どちらも「直さないもの」。3 つめは元から文字がなかった）。識別子・data-testid の変更なし。`npm run test:unit`・`npm run check` は前からの失敗の一覧の中だけ（templates.test は通る）。
- まとめ: 画面の言葉は task・モックのとおり。実装メモの「コメント・styles.css のコメントも直した」は範囲内。コードの識別子は変えていない。前からの失敗（shelf.test がファイルごと動かない）で、AC2 の shelf 側の期待は動かして確かめられないが、文字は目で照合して合っている。AC5（全件が通る）は前からの失敗が残るので未チェックのままでよい。
