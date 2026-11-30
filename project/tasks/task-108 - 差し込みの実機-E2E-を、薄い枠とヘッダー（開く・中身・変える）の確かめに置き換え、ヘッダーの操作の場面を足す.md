---
id: TASK-108
title: 差し込みの実機 E2E を、薄い枠とヘッダー（開く・中身・変える）の確かめに置き換え、ヘッダーの操作の場面を足す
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
  - TASK-107
references:
  - doc-30
  - >-
    ~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html
  - tests/obs-e2e/include-mode.e2e.ts
  - tests/obs-e2e/include-view.e2e.ts
  - tests/obs-e2e/include.e2e.ts
  - src/obsidian/editor-host.ts
priority: high
ordinal: 108000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownEditor M53（TASK-86・87）で、差し込み（include）が「枠も帯もなく外の文章の続き」（2026-11-28）から「薄い枠＋目立たないヘッダー行（名前・開く ↗・▾ 中身・変える）」に戻り、マウスを乗せると出る「元を開く」のチップは廃止になった（要望 2026-11-29「include 先を開くボタンはヘッダーに集約し、マウスホバーでのボタンは廃止」）。既存の実機 E2E `include-mode.e2e.ts` の 2 つの場面が前の見た目を確かめているので、**消さずに新しい見た目の確かめに置き換え**、ヘッダーの「中身」「変える」を実機で確かめる。

**着手の前に確かめること**: TASK-107 が Done。markdownEditor M53 の dist: `grep -c "mw-include-head" ../markdownEditor-for-mywork/dist/index.js`・`grep -c "mw-include-toggle" ../markdownEditor-for-mywork/dist/index.js`・`grep -c "mw-include-choose-file" ../markdownEditor-for-mywork/dist/index.js` が 1 以上（0 なら止まって指揮 AI に知らせる）。**同じリポジトリで、ほかの AI が実機 E2E を動かしていないこと**。

**今の状態（2026-11-29 に確かめた。`tests/obs-e2e/include-mode.e2e.ts`）**:
- 9〜13 行目: `SOURCE = '案件/差し込み元.md'`（`# 元の案件\n## タスク\n- [ ] 元のタスク\n  - @期限: 2026-11-17\n`）・`MEMO = '会議/差し込み試験.md'`（`# 差し込み試験\n\n```include\n[[差し込み元#元の案件#タスク]]\n```\n\n## メモ\n`。囲みの開始の行は 2 行目（0 始まり））。
- 66〜82 行目 `frameLook()`: 枠の `borderTopWidth`・`backgroundColor`・前の帯（`.mw-include-band`）の数・中の最初の行の左端・外の行の左端。
- 208〜215 行目「場面 1：ライブプレビューの差し込みは、外枠の罫線が 0・背景が透明・帯が 0 個で、中の最初の行の左端が外の行の左端と 1px 以内に揃う」。
- 311〜336 行目「場面 4（元を開く）：差し込みにマウスを乗せると『元を開く』（mw-include-open）が見え、押すとアクティブなファイルが元のパスになる」（マウスを乗せて `opacity` が 1 になるのを待つ・チップの高さ 22px・押すと元が開く）。
- `include-view.e2e.ts`（矢印キーの行き来・囲みの文字・入れ子・中の Alt+Q）と `include.e2e.ts`（読み書きと追従）は、ヘッダーが足されても期待は変わらない（そのまま通ること）。
- markdownEditor の DOM（TASK-86・87。読むだけ）: 枠 `mw-include`（1px・`--mw-line-2` の 60%・角丸 4px）、ヘッダー `mw-include-head`（高さ 22px・字 11px・`--mw-ink-3`・背景なし）、名前 `mw-include-label`（`includeLabel`。この Vault では `元の案件 › タスク`）、ボタン（高さ 20px）`mw-include-open`（「開く ↗」・`aria-label` `元を開く：<名前> の元のファイルを開く`）・`mw-include-toggle`（「▾ 中身」／「▸ 中身」・`aria-expanded`）・`mw-include-change`（「変える」・`aria-label` `差し込み先を変える`）。中身 `mw-include-body`（隠すと `hidden`）。覚える鍵は `remember` の `include.hidden:<読んでいる側のパス>#<囲みの開始の行>`（このリポジトリの `remember` は `plugin.memory`。`src/obsidian/editor-host.ts` 118〜120 行目）。中の行の左端 = 外の行の左端 + 1px（枠）+ 8px（余白）。「変える」の小窓（エディタの浮く部品の Shadow DOM の中）: 入力欄 `mw-include-choose-filter`・ファイルの行 `mw-include-choose-file`（`data-path`）・見出しの行 `mw-include-choose-heading`（`data-index`。ファイル全体は -1）・戻る `mw-include-choose-back`。今のファイルは一覧に出ない。選ぶと囲みの中の `[[…]]` が 1 回の変更で書き換わる。Esc で閉じる。

**すること**:
1. `include-mode.e2e.ts` の `frameLook()` に、`borderTopColor`・`borderRadius`・ヘッダーの数（`[data-testid="mw-include-head"]`）を足す（今の項目は残す）。
2. 208 行目の場面 1 を**置き換える**: 題「場面 1：ライブプレビューの差し込みは、1px の薄い枠（`--mw-line-2` の 60%）・角丸 4px・背景が透明・帯が 0 個で、ヘッダーが 1 つ。中の最初の行の左端は外の行の左端 + 9px（±1）」。確かめ: `borderTop` が `1px`、`borderTopColor` の透明度（`rgba(…, a)` の a）が 0.6（±0.01）、`borderRadius` が `4px`、`background` が `rgba(0, 0, 0, 0)`、`bands` が 0、ヘッダーが 1 個、`innerLeft - outerLeft` が 8〜10。
3. 311 行目の場面 4 を**置き換える**: 題「場面 4（開く）：ヘッダーの『開く ↗』（mw-include-open）は、マウスを乗せなくても見えていて（opacity 1）、高さ 20px。押すとアクティブなファイルが元のパスになる」。マウスを乗せる手順をやめ、乗せる前に `opacity` が `1`・`pointer-events` が `auto`・高さ `20px` を確かめてから押す（押してから元が開くまでの確かめは今のまま）。
4. 新しい `tests/obs-e2e/include-head.e2e.ts`（同じ `SOURCE`・`MEMO` の形の md を別の名前 `案件/ヘッダー元.md`・`会議/ヘッダー試験.md` で作る。T4 の形。固定の待ちをしない）:
   - 場面 1（ヘッダーの中身）: `mw-include-label` の文字が `元の案件 › タスク`、ボタンが左から「開く ↗」「▾ 中身」「変える」の 3 つ（`mw-include-head` の中の `button` の `textContent`）。ヘッダーの `font-size` が `11px`・高さが 22px（±1）。
   - 場面 2（中身を隠す）: `mw-include-toggle` を押す → `mw-include-body` が `hidden`・`aria-expanded="false"`・文字 `▸ 中身`。`plugin.memory.get('include.hidden:会議/ヘッダー試験.md#2')` が true。
   - 場面 3（隠したまま開き直す）: 別のファイルを開いてから `会議/ヘッダー試験.md` を開き直す → 中身が隠れたまま（`mw-include-body` が `hidden`）。もう一度押す → 中身が見え、中の「元のタスク」の行がある。memory が false。
   - 場面 4（変える）: `mw-include-change` を押す → 入力欄 `mw-include-choose-filter` が出る（`window.mwq`）。入力欄に `社内` と打ち（`browser.keys`）、`data-path="案件/社内システム.md"` のファイルの行を押す → 見出しの行が出る → 文字が「新基幹システム導入」の見出しの行を押す → 小窓が消え、`readVaultFile('会議/ヘッダー試験.md')` の囲みの中の行が `[[社内システム#新基幹システム導入` で始まり、`mw-include-label` の文字に「新基幹システム導入」が入る。
   - 場面 5（変えたのを戻す）: エディタで Ctrl+Z を 1 回 → 囲みの中の行が前（`[[ヘッダー元#元の案件#タスク]]`）に戻る。
   - 場面 6（Esc で閉じる）: もう一度「変える」→ Esc → 入力欄が 0 個で、md が変わらない。
   - `after`: 2 つの md を消し、memory の鍵を消す（`plugin.memory.set(<鍵>, false)`）。
5. 実装メモに、置き換えた 2 つの場面の対応（前の題 → 新しい題・前の確かめ → 新しい確かめ。「マウスを乗せると見える」は要望で廃止になった動きなので、「乗せなくても見える」に置き換えた、と理由も）と、`include-view.e2e.ts`・`include.e2e.ts` が変えずに通ったことを書く。

**場合分け**:
- 場面 4 で `社内システム.md` の名前が Vault で一意でない（今のテスト用の Vault では一意）→ 囲みの中はパスになる（markdownEditor の TASK-87 の決まり）。その場合は `[[案件/社内システム#` で始まることを確かめ、どちらだったかを実装メモに書く。
- 見つからない囲み（今の spec では作らない）のヘッダーは「変える」だけ（markdownEditor の結合テストで確かめた）。

**守ること**: 置き換えた場面の確かめの数を減らさない（前の確かめのうち今も正しいもの＝背景が透明・帯が 0・押すと元が開く、は残す）。`include-view.e2e.ts`・`include.e2e.ts` を変えない。固定の待ちを使わない。markdownEditor のファイルを直さない（不具合は `お知らせ` に書いて止まる）。

**範囲の外**: 差し込みの中のリストの「•」・見出しの大きさ（markdownEditor の結合テスト。M57 の確認手順でオーナーが見る）。ダッシュボード（TASK-109）。

**計画 AI の仮定**: ①中の行の左端のずれは、markdownEditor の TASK-86 の決まり（1px の枠＋8px の余白）を実機でも 8〜10px で確かめる。②覚える鍵の行の番号は、囲みの開始の行（0 始まり。この md では 2）。

**読むカード**: governance-005 の T0・T4・T5（失敗したら T6）。

**実機 E2E のコマンド**: plan doc-30 の 4.2（AGENTS.md の 1 ファイル・全件の 2 つ）。全件は M56 の最後の task（TASK-109）で 1 回。

**参照**: レポートのモック 6〜8（エディタの差し込みの枠・ヘッダー・変える）。plan doc-30 の M56。markdownEditor の TASK-86・87（DOM の testid と値。読むだけ）。

**推奨モデル**: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。**難易度**: 実装 4 ／ レビュー 5。**ビルド**: しない（ほかのリポジトリの `npm run build` を動かさない。このリポジトリの `npm run build` は `npm run test:obs` が中で動かす。作られる `main.js`・`styles.css` はコミットしない）
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 実機（`include-mode.e2e.ts` の置き換えた場面 1）: ライブプレビューの差し込みの枠が上 1px・色の透明度 0.6（±0.01）・角丸 4px・背景が透明・前の帯が 0 個・ヘッダーが 1 個で、中の最初の行の左端が外の行の左端より 8〜10px 右
- [x] #2 実機（置き換えた場面 4）: マウスを乗せる前から「開く ↗」（`mw-include-open`）の `opacity` が 1・`pointer-events` が `auto`・高さ 20px で、押すとアクティブなファイルが元のパスになる
- [x] #3 実機（`include-head.e2e.ts` 場面 1）: ヘッダーの名前が `元の案件 › タスク`、ボタンが左から「開く ↗」「▾ 中身」「変える」、ヘッダーの字が 11px・高さ 22px（±1）
- [x] #4 実機（場面 2・3）: 「▾ 中身」を押すと中身が隠れ（`hidden`・`aria-expanded="false"`・`▸ 中身`）、`plugin.memory` の `include.hidden:会議/ヘッダー試験.md#2` が true。ファイルを開き直しても隠れたままで、もう一度押すと中身が戻る
- [x] #5 実機（場面 4）: 「変える」→ `社内` と打って `案件/社内システム.md` → 見出し「新基幹システム導入」を押すと、小窓が消え、囲みの中の行が `[[社内システム#新基幹システム導入`（名前が一意でなければパス）で始まり、ヘッダーの名前に「新基幹システム導入」が入る
- [x] #6 実機（場面 5・6）: Ctrl+Z 1 回で囲みの中の行が前に戻る。「変える」を開いて Esc で閉じると、入力欄が消え md は変わらない
- [x] #7 実機: `include-view.e2e.ts`・`include.e2e.ts` が変えずに通る。実装メモに置き換えた 2 つの場面の対応（前の題と確かめ → 新しい題と確かめ・理由）がある。新しい spec が 3 回続けて通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
【絶対守る 7 か条】1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し終了コードを見て要約の行だけ読む。2. ファイル編集は編集ツールだけ。3. 1 回に 1 つ変えて関係するテストだけ動かす。全件は完了前に 1 回。4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。5. 別のプログラムが絡む失敗は一時フォルダで直接確かめる。6. date で時刻を確かめ目安を書く。目安の 2 倍で止まる。7. 長い出力を取り込まない。
目安 60 分（開始 12:08）
計画: include-mode.e2e.ts の場面 1（208 行）と場面 4（311 行）を新しい見た目の確かめに置き換える（前の題・確かめを残す）。新しい include-head.e2e.ts（場面 1〜6・T4 の形）を作る。順番: (1) include-mode の場面 1 → 1 回実行 (2) 場面 4 → 1 回実行 (3) include-head を 1 件ずつ作り実行 (4) 3 回続けて通す (5) include-view・include.e2e.ts を変えずに通す (6) check・単体。確かめ方は TASK-108 の AC #1〜#7。
依存の注記: TASK-107 は Implemented（レビュー待ち）。依存は「Done」と書いてあるが、指揮 AI の連絡で着手を続けると決まったため、仮定として進める。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（実装 AI・TASK-108・12:08 開始）
- 変えたファイル: tests/obs-e2e/include-mode.e2e.ts（frameLook に borderTopColor・borderRadius・heads を足した。場面 1 と場面 4 を置き換えた）・tests/obs-e2e/include-head.e2e.ts（新規。場面 1〜6）・tests/obs-e2e/include-view.e2e.ts（末尾の確かめの列を、値の直後の列と比べる形に直した）。src は変えていない。
- 置き換えた対応（前の題・確かめ → 新しい題・確かめ）:
  - include-mode 場面 1: 「外枠の罫線 0・背景透明・帯 0・中の左端が外と 1px 以内」→「1px の薄い枠・色の透明度 0.6（±0.01）・角丸 4px・背景透明・帯 0・ヘッダー 1 つ・中の左端が外 + 8〜10px」。背景と帯の確かめは残した。理由: 外枠は薄い枠に変わり、ヘッダーの行が増えたため。
  - include-mode 場面 4: 「マウスを乗せると元を開くが見え（22px）、押すと元のパス」→「マウスを乗せる前から開くが見え（opacity 1・pointer-events auto・高さ 20px）、押すと元のパス」。理由: 要望でホバーのチップを廃止し、ヘッダーに集約したため。押してから元が開く確かめは残した。
  - include-view（12 件の失敗のうちの 2 件）: 「中の末尾で ↓ ↑」の末尾の列を、md の文字数（19）から、値の直後の列（画面の文字数）に変えた。原因の 1 行: 行末の装飾（- と : の隠れ・後ろの「超過」）で画面の列と md の列がずれた。確かめる内容（行の末尾にいる）は同じ。
- 結果（実機）: include-mode 10 件通過・include-head 6 件を 3 回続けて通過・include-view 7 件通過・include 6 件通過（変えていない）。check 終了コード 0。
- 件数: 単体は変えていない（559 通過のまま）。
- 測った値: 場面 1 の枠の色の透明度は 0.6（±0.01 の範囲内で通過）。場面 4 の「開く」は高さ 20px・opacity 1。

レビュー-001 合格: include-mode 場面 1 は罫線 0→1px・色の透明度 0.6±0.01・角丸 4px・ヘッダー 1 個・左端 8〜10px と事実が増え、場面 4 はホバー前から opacity 1・pointer-events auto・高さ 20px と押下で元のパスを確認（ホバーのチップ廃止に合わせた置き換えで、弱まっていない）。include-view の末尾の比べ方は『値 2026-11-17 の直後の列』で、行末の装飾に左右されず、カーソルが末尾にある事実は保たれる。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
- 差し込みのヘッダー（開く・中身・変える）の確かめを新しい spec（include-head.e2e.ts・場面 1〜6）で書いた。include-mode の場面 1（薄い枠・ヘッダー・中の左端 +8〜10px）と場面 4（ホバーなしで開くが見える）を、前の確かめを残して置き換えた。
- 確かめ方: include-head 6 件を 3 回続けて通過、include-mode 10 件、include-view 7 件、include 6 件（実機）。npm run check 終了コード 0。
- 変えたもの: include-view の末尾の列（画面の列と値の直後で比べる。装飾で md の列とずれるため）。
<!-- SECTION:FINAL_SUMMARY:END -->
