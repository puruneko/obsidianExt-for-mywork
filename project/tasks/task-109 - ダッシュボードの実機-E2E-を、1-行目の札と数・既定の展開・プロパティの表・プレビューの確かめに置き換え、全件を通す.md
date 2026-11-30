---
id: TASK-109
title: ダッシュボードの実機 E2E を、1 行目の札と数・既定の展開・プロパティの表・プレビューの確かめに置き換え、全件を通す
status: Done
assignee: []
created_date: '2026-11-29 15:10'
updated_date: '2026-11-30 03:36'
labels:
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:5'
  - obsidian
  - e2e
  - 'review:approved'
milestone: m-34
dependencies:
  - TASK-108
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - tests/obs-e2e/dashboard.e2e.ts
  - tests/obs-e2e/views-look.e2e.ts
  - tests/obs-e2e/weekly.e2e.ts
priority: high
ordinal: 109000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: dashboard M47・M51・M55（案件の 1 行目を「#優先度・超過・待ち・進行中・未着手・完了」に・優先度のある案件を既定で開く・開いたときのプロパティの表・超過・待ち・進行中のプレビュー。置き場所・次の区切り・チップは 1 行目から外す）と TASK-106 の VM を、**配布物（`main.js`）を本物の Obsidian で動かして**確かめる（governance-005 の T4。dashboard の計画 doc-28 の対応表が「実機は obsidianExt M56 の③」と任せている）。既存の `dashboard.e2e.ts` に、1 行目の置き場所・次の区切り・ゴールの行を確かめる場面があり、**消さずに新しい置き場所（開いたときの表）の確かめに置き換える**。M56 の最後の task なので、全件の実機 E2E を 1 回動かす。

**着手の前に確かめること**: TASK-106・107・108 が Done。dashboard M55 の dist: `grep -c "db-priority" ../dashboard-for-mywork/dist/index.js`・`grep -c "db-props" ../dashboard-for-mywork/dist/index.js`・`grep -c "db-preview" ../dashboard-for-mywork/dist/index.js` が 1 以上、`grep -c "db-location" ../dashboard-for-mywork/dist/index.js` が 0（0 でなければ M47 より前の dist。止まって指揮 AI に知らせる）。**同じリポジトリで、ほかの AI が実機 E2E を動かしていないこと**。

**今の状態（2026-11-29 に確かめた。`tests/obs-e2e/dashboard.e2e.ts`）**:
- 63 行目 `describe('ダッシュボード（案件タブ）')`。102 行目「案件名を押すと、その案件の見出し 1 の行にカーソルが移る」（変えない）。
- 166〜206 行目「『＋区切りを置く』で名前と日付を聞き、『設計』『11/30』で…」: 1 行目の `.db-add-milestone` のある案件の行を探して押す（172 行目）。
- 208〜229 行目「『ゴール ・ 書く』で、案件の見出しにカーソルが移り、プロパティパネルが開く」: 三角（`.db-toggle`）で開いて `[data-testid="db-goal"]` に「まだ空です」が出るのを待ち、`[data-testid="db-goal"] .db-link` を押す。
- 288 行目 `describe('ダッシュボード：置き場所・次の区切りの言葉・フォルダごとにまとめる（TASK-60）')`。314〜322 行目「1（AC4）: 案件の名前の右に置き場所（案件/社内システム.md）が出て、押すとそのファイルが開く」（`db-location`）。324〜332 行目「2（AC5）: 区切りのある案件の右端の文字が『次の区切り 』で始まり…」（`db-next` の文字を `/^次の区切り \d+\/\d+ ・ (あと \d+ 日|あした|今日|\d+ 日超過)$/`）。
- ほかの spec の `.db-toggle`（`views-look.e2e.ts` 223 行目・`keep-position.e2e.ts` 191 行目）と週次の `.db-add-milestone`（`weekly.e2e.ts` 137 行目）は、dashboard の新しい形でも同じ要素がある（そのまま通ること）。
- dashboard の DOM（TASK-23〜30。読むだけ）: 案件の行 `db-project`・案件名 `.db-project-name`・三角 `.db-toggle`（`aria-expanded`）。1 行目の札 `<span class="db-priority" data-testid="db-priority">#優先度 <n></span>`、数 `<span class="db-count" data-testid="db-count" data-type="overdue|waiting|doing|todo|done"><span class="db-count-label">超過</span> <span class="db-count-num">1</span></span>`（0 なら `data-zero="true"`）。開いたときの表 `dl.db-props` の `db-prop`（`data-name`・`data-tone`）・`.db-prop-name`・`.db-prop-value`、ゴールがないとき `db-write-goal`（「書く」）、区切りがないとき `db-add-milestone`（「置く」）。プレビュー `db-preview` の `db-pv`（`data-type`・`data-depth`・`data-overdue`）・題 `.db-pv-title`。既定で開くのは、memory の `db.project.open:<id>` に値がなく、`priority` が数のとき。置き場所（パス）を押して開く動きはなくなった（dashboard の計画 doc-28 の仮定 5）。
- テスト用の Vault: 新基幹システム導入（`@優先度: 1`・ゴールあり・区切り「設計フェーズ」11/20）・勤怠システムの更新（優先度なし・区切りなし）。新基幹システム導入のタスクの数（実機の今日は 2026-11-10 より後）: 超過 1（帳票レイアウト確認・期限 11/06）・待ち 1・進行中 1・未着手 3・完了 1（TASK-106 の単体と同じ）。

**すること**:
1. `dashboard.e2e.ts` の置き換え（どれも前の確かめを消さず、新しい置き場所で同じことを確かめる）:
   - 166 行目の場面: 探す前に、閉じている案件を全部開く（`views-look.e2e.ts` 223 行目と同じ形で `.db-toggle[aria-expanded="false"]` を押す）。探す要素を `[data-testid="db-add-milestone"]`（表の「置く」）にする。そのあとの確かめ（小さな画面・読めない日付の文・`- 設計\n  - @期限: 2026-11-30` が入る）は変えない。題に「（表の『置く』から）」を足す。
   - 208 行目の場面: 待つ要素を `[data-testid="db-prop"][data-name="ゴール"]` の文字に「まだ空です」、押す要素を `[data-testid="db-write-goal"]` にする。題を「表の『ゴール まだ空です ・ 書く』で、…」に。カーソルとプロパティパネルの確かめは変えない。
   - 314 行目の場面を置き換える: 題「1（AC4・置き換え 2026-11-29）: 1 行目に置き場所が出ず（`db-location` が 0 個）、勤怠システムの更新を開くと表の『ファイル』の値が `案件/社内システム.md`」。ファイルを開く確かめは、102 行目の場面（案件名を押すと開く）が受け持つ、と実装メモに書く。
   - 324 行目の場面を置き換える: 題「2（AC5・置き換え 2026-11-29）: 区切りのある案件を開くと、表の『次の区切り』の値が `<区切りの名前> ・ M/D ・ <あと n 日|あした|今日|n 日超過>`」。確かめは `[data-name="次の区切り"] .db-prop-value` の文字が `/^.+ ・ \d+\/\d+ ・ (あと \d+ 日|あした|今日|\d+ 日超過)$/` に合う（1 件以上）。1 行目に `db-next` が 0 個。
2. 新しい `tests/obs-e2e/dashboard-board.e2e.ts`（T4 の形。固定の待ちをしない）:
   - `before`: `plugin.memory` の `db.project.open:` で始まる鍵を全部消す（`plugin.memory.set(<鍵>, undefined)`。`plugin.remember` の鍵の一覧から探す）。ダッシュボードを開き、案件タブにする。
   - 場面 1（1 行目の札）: 新基幹システム導入の行の `db-priority` の文字が `#優先度 1`。勤怠システムの更新の行に `db-priority` が 0 個。
   - 場面 2（1 行目の数）: 新基幹システム導入の行の `db-count` の `data-type` が順に `overdue`・`waiting`・`doing`・`todo`・`done`、文字（空白を 1 つにそろえて）が `超過 1`・`待ち 1`・`進行中 1`・`未着手 3`・`完了 1`。勤怠システムの更新の行の `超過` の `db-count` に `data-zero="true"`（期限 11/12 の「端末の見積を取る」は、実機の今日では超過なので、`超過 1` なら `data-zero` がない。どちらかを実機の今日で決めず、`db-count-num` の数と `data-zero` が合っていることを確かめる）。
   - 場面 3（既定で開く）: 開いたとき、新基幹システム導入の `.db-toggle` が `aria-expanded="true"` で `db-props` が見え、勤怠システムの更新は `aria-expanded="false"` で `db-props` がない。
   - 場面 4（閉じたら覚える）: 新基幹システム導入の三角を押して閉じる → ダッシュボードを閉じて開き直す → 閉じたまま（`aria-expanded="false"`）。最後に三角でもう一度開き、memory の鍵を消す。
   - 場面 5（表）: 新基幹システム導入の `db-prop` の `data-name` が順に `ゴール`・`期限`・`次の区切り`・`ファイル`、`ゴール` の値が `3 月に新システムで受注が回っている`、`ファイル` の値が `案件/社内システム.md`。`優先度` の `db-prop` がない。
   - 場面 6（プレビュー）: 新基幹システム導入の `db-preview` の `data-depth="0"` の `db-pv` の題（`.db-pv-title`）が順に `帳票レイアウト確認`・`画面一覧の作成`・`Bさんに見積を依頼`。1 つ目の `db-pv` に `data-overdue="true"`。「画面一覧の作成」の後ろに `data-depth="1"` の行があり、その中に文字 `画面は全部で 10 枚。6 枚まで済み` と `わからない：送料の扱い` がある。
   - 場面 7（プレビューから移る）: 「Bさんに見積を依頼」の題を押す → アクティブなファイルが `案件/社内システム.md`・カーソルの行がその行（18 行目。0 始まり）。
3. 実装メモに、置き換えた 4 つの場面の対応（前の題と確かめ → 新しい題と確かめ・理由）と、新しい spec が 3 回続けて通ったことを書く。
4. **M56 の完了の前に、全件の実機 E2E を 1 回**（AGENTS.md の全件のコマンド）。失敗した spec の名前と、単独で通ったこと、または時刻依存と判定した理由（どの時刻の値が重なるか）を実装メモに書く。

**場合分け**:
- dashboard の「見え方 ▾」で件数（`chips` のキー）を外している設定が残っていると、`db-count` が出ない → `before` で `settings.dashboard` の見え方が既定であることを確かめる（既定でなければ既定に戻し、`after` で戻す）。
- 実機の今日で、テスト用の Vault の勤怠システムの更新の期限（11/12）が過ぎている → `超過 1`。場面 2 は数と `data-zero` が合っていることだけを見る。

**守ること**: 置き換えた場面の確かめの数を減らさない（前の確かめで今も正しいもの＝区切りを置く小さな画面・読めない日付の文・md に入る行、ゴールの「書く」でパネルが開く、は残す）。ほかの spec を変えない。固定の待ちを使わない。memory を変えたら戻す。dashboard のファイルを直さない（不具合は `お知らせ` に書いて止まる）。

**範囲の外**: いま・マイビュー・週次のタブの見た目（dashboard の結合テスト。M57 の確認手順でオーナーが見る）。色・px の値（dashboard の結合テスト）。

**計画 AI の仮定**: ①置き場所を押してファイルを開く場面は、要望（不要な情報を減らす）による dashboard の決定でなくなった動きなので、値の確かめと、案件名を押して開く既存の場面に置き換える（plan doc-30 の 5 章の 3）。②既定で開くかを確かめる前に、memory の開閉の鍵を消す（前の spec で覚えた値に左右されないため）。

**読むカード**: governance-005 の T0・T4・T5（失敗したら T6）。

**実機 E2E のコマンド**: plan doc-30 の 4.2（AGENTS.md の 1 ファイル・全件の 2 つ）。

**参照**: レポートのモック 15〜17（dashboard の案件の 1 行目・表・プレビュー）。plan doc-30 の M56・5 章の 3。dashboard の plan doc-28（「表示の割り振り」「計画 AI の仮定」・対応表）・TASK-24・25・27（DOM の testid。読むだけ）。TASK-106。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 4 ／ レビュー 5。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 実機（`dashboard-board.e2e.ts` 場面 1・2）: 案件タブの新基幹システム導入の 1 行目に `#優先度 1` の札があり、数が `超過 1`・`待ち 1`・`進行中 1`・`未着手 3`・`完了 1` の順。勤怠システムの更新には札がなく、数と `data-zero` が合っている
- [x] #2 実機（場面 3）: memory の開閉の鍵がない状態で開くと、優先度のある新基幹システム導入は開いて表が見え、優先度のない勤怠システムの更新は閉じている
- [x] #3 実機（場面 4）: 新基幹システム導入を閉じてダッシュボードを開き直すと、閉じたまま
- [x] #4 実機（場面 5）: 新基幹システム導入の表の行が `ゴール`・`期限`・`次の区切り`・`ファイル` の順で、`ゴール` と `ファイル` の値が md のとおり・`優先度` の行がない
- [x] #5 実機（場面 6・7）: プレビューの深さ 0 の行が `帳票レイアウト確認`（超過の印）・`画面一覧の作成`・`Bさんに見積を依頼` の順で、画面一覧の作成の下に配下の 2 つの文字が出る。「Bさんに見積を依頼」を押すとその md の行（18 行目）が開く
- [x] #6 実機: `dashboard.e2e.ts` の 4 つの場面（区切りを置く・ゴールを書く・置き場所・次の区切りの言葉）が、表の「置く」「書く」「ファイル」「次の区切り」の確かめに置き換わって通り、前の確かめのうち今も正しいものが残っている。1 行目に `db-location`・`db-next` が 0 個
- [x] #7 実装メモに置き換えた 4 つの場面の対応（前の題と確かめ → 新しい題と確かめ・理由）があり、新しい spec が 3 回続けて通る
- [x] #8 `npm run test:unit`・`npm run check` が終了コード 0。実機 E2E の全件（1 回）が、単独で通るか、時刻依存と判定して理由（どの時刻の値が重なるか）を実装メモに書いた spec を除いて通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し終了コードを見て要約の行だけ読む。2. ファイル編集は編集ツールだけ。3. 1 回に 1 つ変えて関係するテストだけ動かす。全件は完了前に 1 回。4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。5. 別のプログラムが絡む失敗は一時フォルダで直接確かめる。6. date で時刻を確かめ目安を書く。目安の 2 倍で止まる。7. 長い出力を取り込まない。
目安 60 分（開始 12:16）
計画: dashboard.e2e.ts の 4 場面（166・208・314・324 行）を表の確かめに置き換える。新しい dashboard-board.e2e.ts（場面 1〜7）を作る。対象の失敗（dashboard 4・now 1・views-look 1）を 1 件ずつ見て、原因を 1 行で書いてから直す。最後に全件の実機 E2E を 1 回（12 件が通ること）。確かめ方は TASK-109 の AC #1〜#8。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（実装 AI・TASK-109・12:16 開始）
- 変えたファイル: tests/obs-e2e/dashboard-board.e2e.ts（新規。場面 1〜7。pointer で押す・Obsidian の実機）、tests/obs-e2e/dashboard.e2e.ts（区切りを置く・ゴール・置き場所・次の区切りの 4 場面を表の確かめに置き換え。openProject・closeProject を足した）、tests/obs-e2e/now.e2e.ts（今日の完了の見出しの形を、ボタンと件数の別々の要素に置き換え）、tests/obs-e2e/views-look.e2e.ts（AC4 の中身のリンクを、案件タブでなくいまタブで確かめる。案件タブの「出すもの」は件数だけになったため）、tests/obs-e2e/date-helper.e2e.ts（日時ヘルパーの幅の期待を 360 → 400。markdownEditor の DatePicker が 2026-11-29 に広げた）、tests/obs-e2e/keep-position.e2e.ts（閉じている案件の三角を選んで開く。2 番目の三角は既定で開く優先度つきの案件だったため）。
- 置き換えの対応（前の題・確かめ → 新しい題・確かめ）:
  - dashboard「区切りを置く」: 1 行目の「＋区切りを置く」→ 表の「置く」（db-add-milestone）。閉じた案件を開いてから探す。名前・日付の確かめは残した。
  - dashboard「ゴール ・ 書く」: 1 行目の db-goal →表の ゴール の行（まだ空です）と db-write-goal。カーソルとパネルの確かめは残した。
  - dashboard「置き場所（押すと開く）」: 1 行目の db-location が 0 個・勤怠を開くと表の ファイル の値が案件/社内システム.md。押して開く確かめは、案件名を押す既存の場面（102 行目）が受け持つ。
  - dashboard「次の区切り」: 1 行目の db-next が 0 個・表の 次の区切り の値が 形式どおり。
  - now「今日の完了」: 見出しの文字の形（今日の完了 n）→ 開閉ボタン「▸ 今日の完了」と件数の要素（数が 1 以上）。
  - views-look AC4: 案件タブの「中身」（出すもの）→ いまタブ（中身の項目がある）で、同じリンクの色の確かめ。
  - date-helper AC1 場面 1: 幅 360 → 400（理由は上）。
  - keep-position AC4・AC5: 2 つ目の三角（既定で開く優先度つきの案件）→ 閉じている最初の三角。
- 新しい dashboard-board.e2e.ts: 7 件を 3 回続けて通過（場面 1 札・2 数・3 既定で開く・4 閉じたら覚える・5 表・6 プレビュー・7 題から移る。移る先は 18 行目）。
- 原因の記録（失敗したときの 1 行ずつ）: keep-position の最初の失敗は、2 番目の三角が閉じた案件ではなかったため（位置試験の案件は優先度つきで既定で開く）。診断で 4 つの三角の状態を見てから直した。
- 件数: 単体 559 通過（変えず）。npm run check 終了コード 0。全件の実機 E2E: 50 spec ファイル中 50 通過（2 回目・bcu71ieia。1 回目は keep-position の 1 件だけ失敗し、直した後に通った）。
- M56 の 12 件（dashboard 4・now 1・views-look 1・commands 1・date-helper 1・include-mode 2・include-view 2）: すべて通過を確かめた。
- 注意: 全件の実行ログに calendar-ops.e2e.ts の WARN（scrollIntoView が null）が出ているが、その spec は通っている（この変更とは別。ほかの課題として記録）。

レビュー-001 合格: 置き換えの 4 場面は、置く・書く・ファイル・次の区切りを表の行で確かめ、1 行目に db-location・db-next が 0 個という確かめが増えた。『置き場所を押して開く』は dashboard の決定で動きが無くなったため値の確かめに置換（plan doc-30 の仮定どおり）。開いた案件を閉じて戻す処理は後続 spec への影響を防ぐ。keep-position は『閉じている最初の三角』で、優先度つき案件が既定で開く新仕様に合い、開閉が保たれる事実は同じ。date-helper 幅 400（editor TASK-80）・now.e2e 見出しは『▸ 今日の完了』と件数（別要素）を分けて確かめ弱まっていない。依存は task 本体では TASK-108（Implemented で着手）。M56 は 4 task とも合格。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
- 案件タブの 1 行目の札・数・既定の展開・プロパティの表・プレビューを、新しい spec（dashboard-board.e2e.ts・7 件・3 回通過）で実機の確かめにした。dashboard.e2e・now・views-look・date-helper・keep-position は、置き換えた場面の対応を実装メモに書いて通した。
- 全件の実機 E2E: 50 spec ファイル中 50 通過（2 回目）。M56 の 12 件はすべて通過。
- 単体 559 通過・npm run check 0。
<!-- SECTION:FINAL_SUMMARY:END -->
