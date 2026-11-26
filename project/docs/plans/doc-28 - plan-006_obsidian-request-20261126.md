---
id: doc-28
title: plan-006_obsidian-request-20261126
type: other
created_date: '2026-11-26 15:21'
updated_date: '2026-11-26 15:39'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（要望 2026-11-26）

- メタ情報: 状態 active ／ 版 1（2026-11-27）／ 全体の計画 `~/workspace/for-mywork/__workspace/project/docs/plans/doc-28 - plan-004_all-request-20261126.md`（実装の順の一覧はそちら）／ HTML 版 なし（モックは `project/docs/plans/request-plan-report_20261126.html`。レポートの写し。管理の外）／ 前の計画 `doc-27 - plan-005_obsidian-request-20261125.md`

## 0. この計画で直すこと

| 要望（2026-11-26） | 直す中身 | マイルストーン |
|---|---|---|
| include の中も、差し込んだ側のモードに合わせる。サジェストなども同じに使える | markdownEditor M26 の `dist/` を取り込み、Obsidian 実機の E2E で、ソースモードの枠・モードの追いかけ・中の Ctrl+Space などを確かめる | M31 |
| チェックで done を追加する機能を設定で ON/OFF（既定 OFF） | 設定画面「状態」のスイッチ（説明に週報への影響を書く）。カレンダー・ダッシュボード・かんばんの `setState` にも設定を渡す | M32 |
| 箱のクリックで WIP → DONE → TODO。Alt+Q | コマンド `cycle-check`（Alt+Q）。差し込みの中のキーにも入る。実機の E2E | M32・M33 |
| 日時ヘルパー（時刻の最小単位 15 分を設定で変更） | 設定「日時ヘルパーの時刻の刻み」（5・10・15・30・60）。新しい画面の実機の E2E（Esc・Enter・ドラッグ・クイック選択） | M32・M33 |
| 前回までの未確認の分 | 全部を取り込んだ `main.js` と、前回までの分を再掲した確認手順（置き換わった項目を明記） | M34 |

## 1. オーナーの答え

会話の指示（2026-11-27）で、レポートの質問-201〜209・確認-201 は推奨案 A に決まった。実装に関わるもの: 質問-206 A（@DONE の設定は全経路）・質問-207 A（OFF でも完了から戻すと @DONE を消す）・質問-208 A（刻みは 5・10・15・30・60）・質問-209 A（週報はそのまま。設定の説明で知らせる）。

## 2. 前提・依存（dist を読む順）

- M31 は markdownEditor M26 の `dist/`、M32 は markdownParser M25 と markdownEditor M27 の `dist/`、M33 は M31・M32 と markdownEditor M30 の `dist/`、M34 は 7 つのリポジトリの `dist/` を読む。読まれる側が合格してビルドしたあとに始める。同時に動かすときは、読まれる側の AI に「ビルドしない」と伝える（指揮 AI）。
- 実機の E2E は時間がかかる。1 ファイルずつ（`timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1`）。全件は完了の前に 1 回。同じ失敗が 2 回続いたら再実行をやめる。

## マイルストーン

### M31 差し込み（include）の中を、Obsidian でも外のモード・キー・候補に合わせる

- 目的: markdownEditor M26 の改修を取り込み、差し込みの中のキーが Obsidian のコマンドと対応していることを単体で固定し、実機の E2E で、ソースモードの枠・モードの追いかけ・中のサジェストとヘルパーを確かめる。
- issue（この順に実装する）: TASK-81 → TASK-82
- 難易度: 実装 5 ／ レビュー 6
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Sonnet 5.5（low）
- 難易度の根拠: コードの変更は小さい（コメントと単体のテスト）が、実機の E2E（Ctrl+Q・Ctrl+Space・差し込みの中）は環境に左右され、原因の切り分けが要る。
- 前提: markdownEditor M26 が合格し、`dist/` が M26 の最後のビルドのもの。
- 実装の注意: 落ちた原因が markdownEditor にあるときは、直さず `お知らせ` で書いて止める（指揮 AI が markdownEditor の AI に渡す）。
- 完了の条件: 2 件の受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: 場面 1（ソースモードの切り替えで中のエディタの `mw-source` が外に合う）が、Obsidian の実際のキー（Ctrl+Q）で確かめられていること。

### M32 完了の @DONE の設定・時刻の刻みの設定・チェックの循環のコマンド（Alt+Q）を取り込む

- 目的: 設定 2 つ（`parser.addDoneOnCheck`・`timeStepMinutes`）とコマンド `cycle-check`（Alt+Q）を、設定画面・コマンド・差し込みの中のキーに取り込む。
- issue（この順に実装する）: TASK-83 → TASK-84 → TASK-85
- 難易度: 実装 3 ／ レビュー 4
- 推奨モデル: 実装 nemotron（2 回続けて落ちたら Haiku 5.5（high）） ／ レビュー Claude Sonnet 5.5（low）
- 難易度の根拠: 設定項目の追加（既存の `switchRow`・`addDropdown` の形）・コマンドの登録（既存の表に 1 行）・単体のテスト。仕様が明確で UI の作り込みがない。
- 前提: markdownParser M25 と markdownEditor M27 の `dist/`（M27 のあと、指揮 AI が頼んだビルド）を読む。
- 実装の注意: `setState` の呼び出し 3 か所（`KanbanView.ts`・`CalendarView.ts`・`DashboardView.ts`）に設定を渡す。`nested-keys.test.ts` の期待の一覧に `cycle-check`（`Alt-q`）を足す（前から失敗している 1 件があれば、その件を直す）。
- 完了の条件: 3 件の受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: 設定の説明の文（週報・今日の完了に出ないこと）があること。既定が OFF・15 分であること。

### M33 チェックの循環と新しい日時ヘルパーを Obsidian 実機の E2E で確かめる

- 目的: チェックの循環・Alt+Q・@DONE の設定と、新しい日時ヘルパーを、Obsidian 実機の E2E で固定する。
- issue（この順に実装する）: TASK-86 → TASK-87
- 難易度: 実装 5 ／ レビュー 6
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Sonnet 5.5（medium）
- 難易度の根拠: E2E のみ。ドラッグ（`browser.action('pointer')`）と shadow root の中の探し方（`mwq`）が難しい。画面の確かめなので、レビューを 1 段上げた。
- 前提: obsidianExt M31・M32 が合格。markdownEditor M30 が合格し、`dist/` が M30 の最後のビルドのもの。
- 実装の注意: 固定の日付（`2099-12-31T13:00/2100-01-01T15:00`）だけを使い、今日に依存する値を期待にしない。
- 完了の条件: 2 件の受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: 場面 4（ドラッグ）が、実際のポインター操作で確かめられていること。

### M34 要望（2026-11-26）の改修を全部取り込んだ main.js と、実機の確認手順を作る

- 目的: 全部を取り込んだ `main.js` と、前回までの未確認の分を再掲した確認手順（`ユーザ動作確認用/実機確認20261126_確認手順_<日付>.html`・確かめ用の md）を作る。
- issue: TASK-88
- 難易度: 実装 3 ／ レビュー 4
- 推奨モデル: 実装 Claude Haiku 5.5（medium） ／ レビュー Claude Haiku 5.5（high）（確認手順の突き合わせ）
- 難易度の根拠: ビルドと文書の作成が中心。前回（TASK-80）が見本。前々回・前回の差し戻しの原因（日で変わる値・手順が指す行がない）に注意が要る。
- 前提: 上の全部が合格している。7 つのリポジトリを、designTokens → common → markdownParser → markdownEditor → calendar → ganttchart → dashboard の順にビルドしてから、このリポジトリをビルドする。
- 実装の注意: オーナーの Vault（`/mnt/c/Users/progp/workspace/obsidian/` の下）を読まない・書かない。`vault2/` の今ある md は消さない・書き換えない。前回の確認手順の項目の番号と名前は、前回の文書を開いて確かめてから、置き換えを書く。
- 完了の条件: 受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: 確認手順が指す行・ボタン・値が、足した md・設定画面・画面に実在すること（レビューが 1 つずつ開いて突き合わせる）。「前回までの分」で、置き換わった項目が「置き換え済み」と書かれていること。

## どのマイルストーンでも

- 7 か条・署名（`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。実行しているモデルの名前に変えない）・`main.js`・`styles.css`・`dist/` をコミットに入れないこと、は AGENTS.md のとおり。
- 全件の Obsidian E2E で meeting・context-click・source-mode が環境・時刻で落ちることがある。単独で通れば既知の制限。
