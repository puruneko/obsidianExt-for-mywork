---
id: doc-1
title: governance-001_start-here
type: guide
created_date: '2026-10-24 00:00'
updated_date: '2026-10-24 00:00'
tags:
  - governance
  - 'governance:active'
---
# governance の入口（最初にこれだけ読む）

## 絶対守る 7 か条（これだけは守る）

1. **テスト・ビルド・E2E のコマンドに、`|`（パイプ）をつながない。** `| tail`・`| head`・`| grep` を付けない。ログのファイルに出し、終了コードを見て、ログの要約の行だけを読む。**見えなかった部分を見るために、テストをもう一度動かさない**（ログのファイルを読む）。
   - pytest・vitest・ビルド: `timeout 300 <コマンド> > /tmp/ai-<名前>.log 2>&1; echo "終了コード $?"; grep -E "^(FAILED|ERROR)|passed|failed" /tmp/ai-<名前>.log | tail -20`
   - E2E: `project/tools/e2e.sh <spec>` だけ。外側の `timeout`・パイプ・環境変数・生の `npx playwright test` を使わない。
2. **ファイルの編集は、編集ツール（edit / write）だけ。** `python3 - <<…`・`sed -i`・`cat > ファイル` で書き換えない。編集と検証（ビルド・テスト）を 1 つのコマンドにしない。
3. **1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。** 全件は完了の前に 1 回。変えずに同じコマンドをもう一度動かさない。
4. **同じ失敗が 2 回続いたら、再実行をやめる。** ログの最初のエラー行を読み、原因を 1 行で書いてから直す。3 周で直らなければ、止まりの報告を書いて止まる（governance-104 の 8.3）。
5. **別のプログラム（実行器・CLI・API）が絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。** 動いたものが狙いのものか、名前・ID・パスで確かめる。
6. **実装を始めるとき `date '+%H:%M'` を確かめ、`--plan` の先頭に「目安 <n> 分（開始 HH:MM）」を書く。** 目安の 2 倍を過ぎたら、止まりの報告を書いて止まる。
7. **長い出力を、そのまま取り込まない**（git・grep・ls など。テスト・ビルドは 1 のとおり）。`git status --short | head -20`・`git diff --stat`・`grep -l`・`grep -c` を使う。会話には「したこと → 次にすること」の 1 行だけを書く。

```text
悪い例: uv run pytest -q 2>&1 | grep -E "passed|failed" | tail -3     （失敗の名前が切れる。終了コードが隠れる。固まっても気づかない）
良い例: timeout 300 uv run pytest -q > /tmp/ai-pytest.log 2>&1; echo "終了コード $?"; grep -E "^(FAILED|ERROR)|passed|failed" /tmp/ai-pytest.log | tail -20
```

**作業を始めるとき、この 7 か条を、最初に着手する issue の `--plan` の先頭にそのまま写す。** テストのコマンド・編集・再実行の前に、もう一度ここを見る。

governance は、基本ルール（作業ごと）と詳細ルール（必要な章だけ）に分かれる。**全部を読まない。** 今の作業の基本ルールだけを読み、詳細は基本ルールに指された章だけを読む。

ファイルは `project/docs/governance/doc-<n> - governance-<NNN>_<内容>.md`。下の表のタイトルで探す。タグが `governance:dropped` のものは古いので読まない。

## 今のあなたが読むもの

| 今の作業 | 読む |
|---|---|
| どの作業でも（最初に 1 回） | `002_common-rules` |
| 方針・plan・issue を作る | `003_planning-rules` |
| issue を実装する | `004_implementation-rules` |
| テストを計画する・書く・動かす・直す・レビューする | `005_testing-rules` の「使い方」の表で選んだカード（T0 と、今の作業のカード 1 つ）だけ |
| レビューする・指摘に対応する | `006_review-rules` |
| オーナーへの質問・依頼を書く | `007_communication-rules` |
| Backlog.md の操作・doc を作る | `008_backlog-md-rules` |
| 指揮 AI として、別の AI に実装とレビューを任せて進める | `901_orchestration`（起動された実装 AI・レビュー AI は読まない） |
| 使用量上限超過（時間枠 90% / 週 95%） | `102_common-details` の 3 章 |
| コミットする（AGENTS.md が許可しているとき） | `102_common-details` の 13 章 |
| 作業を再開する | issue の実装メモの「引き継ぎ」か `handover/` |

- 作業が変わったときに、その基本ルールを読む。先回りして読まない。
- 基本ルールの「（104 の 8 章）」は、その場面になったときだけ読む詳細の章（`governance-104_…-details`）。詳細ルールを通して読まない。

## 最低限のルール

- 許可なく外部に送らない。リポジトリの外を扱わない。
- issue がない変更をしない。governance を指示なしに直さない。
- オーナーへの依頼・お知らせは、すべて `## コミュニケーション` に書く。文書（issue・マイルストーン・doc）は AI が管理し、オーナーに AC のチェックを依頼しない（governance-107 の 1 章）。
- 事実から書く。推測には `推測:` を付ける。
- ターミナルには短い進捗だけを出す。コードや長いログを貼らない。
- 食い違ったら、詳細ルールに従い、オーナーに報告する。
