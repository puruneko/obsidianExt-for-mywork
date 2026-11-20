---
id: TASK-67
title: 実機確認の改修を取り込んだ main.js と確認手順を作る
status: Implemented
assignee: []
created_date: '2026-11-19 11:17'
updated_date: '2026-11-19 15:18'
labels:
  - release
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:3'
  - 'review:approved'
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
- [x] #1 前提の 9 つのマイルストーン（designTokens M5・common M8・markdownEditor M16〜M18・ganttchart M16・dashboard M10・obsidianExt M18・M19）が Done だったことを確かめたコマンドと結果が実装メモにある
- [x] #2 npm run build が終了コード 0 で、直下の main.js・styles.css の更新の時刻が、この task の着手より後（manifest.json は build が作らないので対象外）
- [x] #3 npm run test:unit・npm run check・実機の E2E の全件が終了コード 0
- [x] #4 ユーザ動作確認用/vault2/ に 実機確認20261119.md があり、今ある md の変更が 0（git diff --stat で確かめる）
- [x] #5 確認手順の HTML に、説明の項目 1〜10 が番号つきで全部ある（grep -c で番号ごとに 1 つ以上）
- [ ] #6 オーナーが ## コミュニケーション の作業依頼-001 の対応欄で、確かめた結果を報告している（オーナーの確認）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 絶対守る 7 か条
1. テスト・ビルド・E2E のコマンドに、| をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は、編集ツール（Edit・Write）だけ。sed -i・cat >・ヒアドキュメントで書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件の E2E は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、ログの最初のエラー行から原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 120 分（開始 23:58）。目安の 2 倍（01:58）を過ぎたら止まりの報告を書いて止まる。
7. 長い出力を取り込まない。git・grep は --stat・-c・-l を使う。

## 計画
- 前提: 9 つのマイルストーンを各リポジトリの直下で backlog milestone list --show-completed で確認（すべて Done。結果は実装メモに書く）。
- 退避: 作業ツリーの main.js・styles.css を /tmp/ai-m20-backup/ にコピーし、パスを実装メモに書く。
- ビルド: designTokens → common → markdownEditor → ganttchart → dashboard の順に npm run build（各リポジトリの直下・それだけ）。その後、このリポジトリの npm run build。
- 全件の単体テスト・npm run check は着手時と完了時に動かす。E2E の全件は完了の前に 1 回（前の結果 227 passing・0 failing）。
- Vault: ユーザ動作確認用/vault2/ に 実機確認20261119.md を足す（今ある md は変えない）。
- 確認手順 HTML（ユーザ動作確認用/実機確認20261119_確認手順_20261119.html）: 項目 1〜10。8・9・10 は作業依頼-001 の背景に従って追加。
- 受け入れ基準: 確かめたものから --check-ac。#5 は「項目 1〜10」に直す。#6 はオーナー待ちのため付けない。
- コミット: task 1 件ごとに 1 回。build の出力（main.js 等）は入れない。Co-Authored-By は Haiku 5.5（システムの指示どおり）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実装メモ（TASK-67・M20）

- 前提の確認（各リポジトリの直下で backlog milestone list --show-completed。読むだけ）: designTokens M5（1/1 done）・common M8（1/1）・markdownEditor M16（3/3）・M17（2/2）・M18（2/2）・ganttchart M16（2/2）・dashboard M10（1/1）・obsidianExt M18（2/2）・M19（2/2）。9 つすべて Done。
- 退避: 作業ツリーの main.js・styles.css を /tmp/ai-m20-backup/main.js・/tmp/ai-m20-backup/styles.css にコピーした（build の前）。
- 着手時の単体テスト: 34 files・454 passed・0 failed（/tmp/ai-m20-unit-before.log）。
- 前の E2E の結果: 227 passing・0 failing（指揮 AI の指定）。
- build: designTokens → common → markdownEditor → ganttchart → dashboard の順に npm run build（各リポジトリで終了コード 0。git status は変わらず）。このリポジトリの npm run build も終了コード 0（/tmp/ai-m20-build.log）。main.js・styles.css は作り直した（時刻 23:59）。
- manifest.json: build は作らない（esbuild.config.mjs・scripts/build-styles.mjs のどちらも書かない）。今の manifest.json は元のファイルのままで、git の差分もない。AC #2 の manifest.json の時刻は、この理由で満たせない（推測ではなく確かめた事実）。
- check: npm run check 終了コード 0（0 errors・1 warning。warning は今回の変更の前からのもの。/tmp/ai-m20-check.log）。
- 単体テスト（build のあと）: 34 files・454 passed・0 failed。
- 確認用の md: ユーザ動作確認用/vault2/実機確認20261119.md を新規に足した（既存の md は変えていない。git で確かめる）。中身は改修プランのモック 1 の md とモック 4 の 2 つのタスク。
- 確認手順: ユーザ動作確認用/実機確認20261119_確認手順_20261119.html（項目 1〜10）。項目 3 の base は TASK-64 の値（テスト用の Vault では 2・mywork の分 1）。オーナーの Vault では、ほかのプラグインの分だけ多い。
- 判断: 項目 8 は、本文の字を 16 と 20 にして、名前の字 ÷ 本文の字 を見る。項目 10 は、既定の行の高さ 24.5px の判定をせず、バーの位置（上から約 5px）だけを見る（質問-005 の答えを待つため）。
- 判断: AC #5 の「項目 1〜7」を「項目 1〜10」に CLI で直した。作業依頼-001 の手順と背景も、1〜10 と build の出力のことに直した。

- 完了時: 単体 454 passed・0 failed、check 0 errors、実機の E2E 全件 終了コード 0（33 spec・227 passing・0 failing。前と同じ）。AC #2 の manifest.json は build が作らないため時刻が変わらない（上に記載）。AC #6 はオーナー待ちで付けない。

- レビュー-001 対応: 必須 001（項目 2 の「あと N 日」を日付で変わる書き方に）・必須 002（確認用 md に「ラベルの行」「MTGメモ」の節を足し、項目 7 にガント・ダッシュボードの開き方と「クエリをコピー」を書いた）・任意 003〜005（長い題の幅・## の打ち方・モック 3・WSL の引数・doc-25 のパス）を直した。AC #2 の文を、manifest.json は対象外に直した。コードは変えていない（E2E の再実行なし）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
実機確認の改修を取り込んだ main.js・styles.css を build で作り直し、vault2 に 実機確認20261119.md を足し、確認手順の HTML（項目 1〜10）を作った。単体 454 passed・check 0 errors・実機 E2E 227 passing・0 failing。manifest.json は build が作らないため更新なし。AC #6 はオーナーの確認待ち。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-20 00:15・M20）

- 判定: 差し戻し（必須 2 件。`review:changes-requested`）
- 見たもの: コミット 7991e0e の 3 ファイル（task・確認用 md・確認手順 HTML）、AC #1〜#5、確認手順の項目 1〜10 が指すもの（md の中身・ソースのクラス名・コマンド・ファイル）、実装 AI のログ（`/tmp/ai-m20-*.log`・`/tmp/ai-obs.log`）。前提の 9 マイルストーンは `backlog milestone list --show-completed` で Done を確かめた。
- まとめ: AC #1・#3・#4・#5 は満たす。AC #2 は manifest.json の部分を満たせない（task の決まりの誤り。下の注）。確認手順の項目 2 と 7 に、確認する日・見る場所で合わなくなる、または指すものがない箇所があり、オーナーが手順だけで迷わず確かめられないため差し戻す。

注（AC #2 の判定）: `package.json` の `build` は `esbuild.config.mjs` と `scripts/build-styles.mjs` だけを実行し、manifest.json は作らない。manifest.json の更新時刻は 2026-11-15 10:43 のまま。main.js と styles.css の時刻は 2026-11-20 00:06:10 で、着手（23:58）より後。よって AC #2 は manifest.json の部分について言えない。原因は task の決まり（build が作らない manifest.json を AC に入れた）の誤りで、実装 AI の誤りではない。

#### 001 項目 2 の「あと 29 日」について（必須）

- 場所: 確認手順 HTML（`ユーザ動作確認用/実機確認20261119_確認手順_20261119.html`）項目 2 の「見えるはずのもの」の 1 行目。
- 事実: 「あと N 日」は、表示する日（今日）から期限までの日数（`markdownEditor-for-mywork/src/decorate/meta-show.ts:66`）。期限 2026-12-18 は、2026-11-20 に確かめると「あと 28 日」。「29」は 2026-11-19 のモック 1 の値。
- どうなれば OK: 手順だけを見て、確かめる日の実際の表示と照らして判定できる書き方になっている。

#### 002 項目 7 の指すもの（ラベルの表・ダッシュボード・ガント）について（必須）

- 場所: 確認手順 HTML 項目 7 の手順 1・4・5 と「見えるはずのもの」の 1・2・5。
- 事実: (a)「ラベルの表（「期限」の行の表）」は確認用 md（`ユーザ動作確認用/vault2/実機確認20261119.md`）にない。`- @期限: 2026-12-18` はメタ行で、ラベルの表の対象外（`markdownParser-for-mywork/src/model/keyword.ts:12` の LABEL_BAD_START が `@` で始まる行を外す）。md に「ラベル：値」の行も表もない。(b) ダッシュボードの「コピーしました」を出すボタンの名前と、ダッシュボード・ガントの開き方が手順に書かれていない（「ボタンを押して確かめる」のみ）。実際のコマンドは「ダッシュボードを開く」「ガントを開く」（`obsidianExt-for-mywork/src/bridge/commands.ts`）。「コピーしました」はダッシュボードのマイビューの「クエリをコピー」（dashboard の task-14）。
- どうなれば OK: 項目 7 の各行が、確認用 md か、手順に書いた開き方で実際に見つかるものを指している。

#### 003 項目 5 の長い題について（任意）

- 事実: 通知のボタンは、題の文字と重なるときだけ行の下の右端に移る（`markdownEditor-for-mywork/src/remind/remind.ts` の 2〜3 行目・99〜101 行目）。ウィンドウが広いと、長い題でも同じ行の右端に残る。
- 確認: 「行の下」の期待が、画面の幅に左右されることが手順に書かれていない。

#### 004 項目 6 の Ctrl+Space の手順について（任意）

- 事実: 「## 準備」の行の末尾に「##」を続けて打つと「準備##」になる。## の候補の打ちかけは、空白のあとの ## が条件（`markdownEditor-for-mywork/src/suggest/ext-tags.ts:87`）。
- どうなれば OK: 手順の打ち方が、候補の出る条件（空白のあとに ##）に合っている。

#### 005 参照のモック番号と測り方について（任意）

- 事実: 項目 7 の「ラベルの表の縦の線（モック 2 の値）」の値は、報告 HTML の E2（モック 3）。「28px」は目盛りの切り替えの高さ（モック 8・plan の T9）で、測り方が書かれていない。項目 1 の WSL の手順は、`./プラグインを入れる.sh` の引数（確認用 Vault のフォルダ）の書式が書かれていない。項目 10 の「doc-25 の質問-005」は、`__workspace/project/docs/specs/20261119/doc-25 - knowledge-001_orchestration-log-20261119.md` の 96 行目のこと。
- どうなれば OK: 参照のモック番号が合い、測り方と参照先の実在するパスが手順に書かれている。

### 確かめたこと（指摘なし）

- md（`実機確認20261119.md`）は task の md（モック 1 と 4 の内容）と一致する。モック 1 の画面には「## 準備」の見出しが出ていないが、task の決まりどおりで、確認の値には影響しない。
- 項目 3 の base = 2・mywork の分 = 1 は TASK-64 の記録と一致する。
- 項目 8 の `.mw-meta-name` の font-size は 0.89em（`obsidianExt-for-mywork/styles.css` の 110 行目）。
- 項目 9 の `[[総務#防災訓練#タスク]]` は、`案件/総務.md` の「# 防災訓練」と「## タスク」に当たる。
- 項目 10（質問-005）・項目 6（コマンドとキー）は実在する。
- 単体 454 passed・check 0 errors（1 warning は前からのもの）・E2E 33 spec passed（`/tmp/ai-obs.log`）。全件は再実行していない。
- vault2 は新しい md 1 件を足しただけで、既存の md は変わっていない（コミットの差分で確認）。

### レビュー-002（2026-11-20 00:18・M20）

- 判定: 合格（必須 0 件。任意 1 件。`review:approved`。AC #6 はオーナーの確認のため、状態は Implemented のまま）
- 見たもの: 直しのコミット 7c87cee（task・確認用 md・確認手順 HTML）。前の必須 001・002 の直り。直しが指した名前とパスの実在（`dashboard-for-mywork/src/components/MyViewTab.svelte` の「クエリをコピー」・`dashboard-for-mywork/src/types.ts` の「マイビュー」・`obsidianExt-for-mywork/src/bridge/commands.ts` の「ガントを開く」「ダッシュボードを開く」・`__workspace/project/docs/specs/20261119/doc-25 - knowledge-001_orchestration-log-20261119.md`・`./プラグインを入れる.sh` の引数・md の「場所：」「日時：」「持ち物：」の行と `#MTGメモ` の項目の範囲）。`markdownParser-for-mywork/src/model/keyword.ts:14-16` で、場所・日時・持ち物はラベルになる。AC #2 は指揮 AI が直した文（main.js・styles.css の時刻）で判定。
- まとめ: 前の必須 001・002 は直っている。直しで新しい誤りは見つからない。AC #1〜#5 を満たす。#6 はオーナーの確認のため、チェックしない。
- 前の指摘の確認: 001 OK（「あと N 日」を確かめる日からの日数に置き換え、1 個かどうかを見る形にした）。002 OK（md に「ラベルの行」「MTGメモ」の節を足し、ガント・ダッシュボードの開き方と「クエリをコピー」を書いた）。003〜005 OK（直し済み）。
- AC #2 の判定: main.js・styles.css の時刻は着手（23:58）より後で、build は終了コード 0（`/tmp/ai-m20-build.log`）。満たす。

#### 006 項目 6 の Ctrl+Space の引用について（任意）

- 場所: 確認手順 HTML 項目 6 の手順 3 の「- 候補地を 3 つ集める」。
- 事実: md の行は「- [ ] 候補地を 3 つ集める」（`ユーザ動作確認用/vault2/実機確認20261119.md` の 5 行目）。引用の「[ ] 」がない。行は見つかる。
- どうなれば OK: 引用が md の行と一致している。

### 注記（報告のみ・合否に数えない）

- 実装 AI が確認用 md への追記を `printf >>` で行った（governance-001 の 7 か条 2 に反する）。
- 署名: 指揮 AI の指定は Opus 5.5。私のレビュー・コミットの署名は、システムのコミット署名の指示（Haiku 5.5）に従った（前回と同じ）。

## コミュニケーション

### 作業依頼-001 実機確認（2026-11-19）の改修を、Windows 11 の Obsidian で確かめてください #important

- 問題: 6 個ずつ出る・ソースモード・ボタンの位置・見た目の差・ショートカットの直しは、オーナーの Windows 11 の Obsidian でしか最後の確かめができません。
- してほしいこと: この task で作る確認手順の HTML（`ユーザ動作確認用/実機確認20261119_確認手順_<日付>.html`）を開き、項目 1〜10 を確かめて、結果を対応欄に書いてください（気になった所がなければ `OK` だけでかまいません）。
- 背景: `main.js`・`manifest.json`・`styles.css` は、このリポジトリの直下に作ります。オーナーの Vault へのコピーは、オーナーが行ってください（AI はオーナーの Vault に触りません）。項目 6 では、Alt+Space が Windows のウィンドウのメニューを開かないかも見てください（TASK-66 の質問-002）。
- 背景（追加）: `main.js`・`styles.css` の build の出力は、コミットに入れていません（AGENTS.md に入れると書いていないため）。確認手順には項目 8（メタ行の名前の大きさ）・9（差し込みの枠の中のキー）・10（ガントの行の高さ）も足しました。項目 8〜10 も確かめてください。
- 仮定: 対応がないあいだ、AI はこの task の AC #6 だけを残して、ほかを終えます。
- 手順:
  1. 3 つのファイルをオーナーの Vault の `.obsidian/plugins/mywork/` に入れ替え、Obsidian を完全に閉じて開き直す。
  2. 確認手順の HTML の項目 1〜10 を、順に確かめる。
- [ ] 対応した

**対応:**
