---
id: TASK-67
title: 実機確認の改修を取り込んだ main.js と確認手順を作る
status: To Do
assignee: []
created_date: '2026-11-19 11:17'
labels:
  - release
  - 'review:unreviewed'
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:3'
milestone: m-19
dependencies:
  - TASK-64
  - TASK-65
  - TASK-66
references:
  - doc-26
  - project/docs/plans/obsidian-check-plan-report_20261119.html
  - >-
    project/tasks/task-61 -
    指摘-2-の改修を全部取り込んだ-main.js-を作り、実機確認用の-Vault-と確認手順を更新する.md
priority: high
ordinal: 67000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 実機確認（2026-11-19）の改修（改修プラン `project/docs/plans/obsidian-check-plan-report_20261119.html`。6 リポジトリの 10 のマイルストーン）を全部取り込んだ `main.js` を作り、オーナーが Windows 11 の Obsidian で確かめられる形にする。改修プランの段階 6「確認手順に『main.js を入れ替えたら Obsidian を開き直す』『ノートを開いたまま有効にする』『1 行に箱が 1 個か』『開発者ツールで app.workspace.editorExtensions.length を見る』を足す。Windows 11 でも同じ手順で見られるようにする」。

**今の状態（2026-11-19 に確かめた）**: 前の取り込みは TASK-61（指摘 2）。確認手順は `ユーザ動作確認用/指摘2_確認手順_<日付>.html`、実機確認用の Vault は `ユーザ動作確認用/vault2/`（TASK-46）。作り方の見本は TASK-61 の説明の 1〜4。

**すること**:
1. **前提を確かめる**: 次のマイルストーンが、どれも Done（各リポジトリの直下で `backlog milestone list`。読むだけ）: designTokens M5・common M8・markdownEditor M16・M17・M18・ganttchart M16・dashboard M10・このリポジトリの M18・M19。Done でないものがあれば、止まって `お知らせ` を書く。
2. **使うライブラリの `dist/` を作り直す**: 上のリポジトリの直下で `npm run build` だけを動かす（designTokens → common → markdownEditor → ganttchart → dashboard の順）。ほかのファイルは直さない。
3. **ビルドする**: `npm run build`。全件の単体テスト・`npm run check`・実機の E2E の全件を通す。
4. **実機確認用の Vault**（`ユーザ動作確認用/vault2/`。今ある md は消さない・書き換えない。足すだけ）に、確かめ用の md `実機確認20261119.md` を足す。中身は、改修プランのモック 1 の md（`# 社員旅行の準備` ／ `- @期限: 2026-12-18` ／ `## 準備` ／ `- [>] 幹事への依頼文を書く` ／ `- [ ] 候補地を 3 つ集める`）に、モック 4 の 2 つのタスク（短い題 `- [!] 幹事の A さんへ可否を確認 ##依頼` とその `  - @期限: 2026-11-20`、長い題 `- [ ] 題がとても長いタスクの例。会場の候補を三つ挙げて、それぞれの費用と移動の時間を比べる` とその `  - @期限: 2026-11-27`）を足したもの。
5. **確認手順のレポート**（HTML。`ユーザ動作確認用/実機確認20261119_確認手順_<日付>.html`。前の確認手順と同じ作り）。項目（番号つき。1 つずつ「操作 → 見えればよいもの」）:
   - 1 入れ替え: `main.js`・`manifest.json`・`styles.css` を入れ替えたら、Obsidian を完全に閉じて開き直す。
   - 2 6 個ずつ出ない: `実機確認20261119.md` を開いたまま、設定のコミュニティプラグインで mywork を無効→有効。箱が 1 行に 1 個・表示フィルタ（レンズの行）が 1 本・「あと N 日」が 1 個。3 回くり返しても同じ。
   - 3 部品の数: 開発者ツール（Ctrl+Shift+I）の Console で `app.workspace.editorExtensions.length` を見る。無効→有効をくり返しても、数が増えない（数の値は TASK-64 の実装メモの `base` を書く）。
   - 4 ソースモード: ソースモードで、箱が出ない・`- @DONE:` などの行が本文と同じ大きさ。新しいタブ・分割で開いても同じ。
   - 5 ボタン: 短い題のタスクの行で、「通知を追加」「リマインドタスクを追加」が同じ行の右端に出る。長い題では行の下に出る。どちらも面が透けて、後ろの文字がうっすら見える。
   - 6 ショートカット: Alt+Space（日時の値で日付ピッカー・タスクの題でプロパティパネル）・Ctrl+Space（`##` の候補）・Ctrl+Shift+Space（ライブプレビュー⇄ソースモード）。ライブプレビューとソースモードの両方で。**Windows で Alt+Space がウィンドウのメニュー（元に戻す・移動・最小化…）を開かないか**。
   - 7 見た目の差: ラベルの表の縦の線が薄い・MTGメモのラベルが 11px 太字・メタ行の名前が少し小さい・ガントの目盛りの切り替え（28px・選んだものが濃い色）・ガントの案件のバーが行の上寄り・ダッシュボードの「コピーしました」が一覧の下。

**守ること**: オーナーの Vault（`/mnt/c/Users/progp/workspace/obsidian/` の下）を読まない・書かない。`ユーザ動作確認用/vault2/` の、今ある md を消さない・書き換えない。新しい機能を足さない（この task は、取り込みと、確かめの用意だけ）。

**範囲の外**: オーナーの Vault へのコピー。次の指摘への対応。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 前提の 9 つのマイルストーン（designTokens M5・common M8・markdownEditor M16〜M18・ganttchart M16・dashboard M10・obsidianExt M18・M19）が Done だったことを確かめたコマンドと結果が実装メモにある
- [ ] #2 npm run build が終了コード 0 で、直下の main.js・manifest.json・styles.css の更新の時刻が、この task の着手より後
- [ ] #3 npm run test:unit・npm run check・実機の E2E の全件が終了コード 0
- [ ] #4 ユーザ動作確認用/vault2/ に 実機確認20261119.md があり、今ある md の変更が 0（git diff --stat で確かめる）
- [ ] #5 確認手順の HTML に、説明の項目 1〜7 が番号つきで全部ある（grep -c で番号ごとに 1 つ以上）
- [ ] #6 オーナーが ## コミュニケーション の作業依頼-001 の対応欄で、確かめた結果を報告している（オーナーの確認）
<!-- AC:END -->

## コミュニケーション

### 作業依頼-001 実機確認（2026-11-19）の改修を、Windows 11 の Obsidian で確かめてください #important

- 問題: 6 個ずつ出る・ソースモード・ボタンの位置・見た目の差・ショートカットの直しは、オーナーの Windows 11 の Obsidian でしか最後の確かめができません。
- してほしいこと: この task で作る確認手順の HTML（`ユーザ動作確認用/実機確認20261119_確認手順_<日付>.html`）を開き、項目 1〜7 を確かめて、結果を対応欄に書いてください（気になった所がなければ `OK` だけでかまいません）。
- 背景: `main.js`・`manifest.json`・`styles.css` は、このリポジトリの直下に作ります。オーナーの Vault へのコピーは、オーナーが行ってください（AI はオーナーの Vault に触りません）。項目 6 では、Alt+Space が Windows のウィンドウのメニューを開かないかも見てください（TASK-66 の質問-002）。
- 仮定: 対応がないあいだ、AI はこの task の AC #6 だけを残して、ほかを終えます。
- 手順:
  1. 3 つのファイルをオーナーの Vault の `.obsidian/plugins/mywork/` に入れ替え、Obsidian を完全に閉じて開き直す。
  2. 確認手順の HTML の項目 1〜7 を、順に確かめる。
- [ ] 対応した

**対応:**
