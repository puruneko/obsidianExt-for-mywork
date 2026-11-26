---
id: doc-27
title: plan-005_obsidian-request-20261125
type: other
created_date: '2026-11-26 01:20'
updated_date: '2026-11-26 01:42'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（版 5）：要望（2026-11-25）の改修

- メタ情報: 状態 active ／ 版 1（2026-11-26）／ 前の計画 doc-22〜doc-26 ／ 全体の計画 `~/workspace/for-mywork/__workspace/project/docs/plans/` の `plan-003_all-request-20261125`（全リポジトリの順番・依存・難易度の表。読むだけ）／ 元の調査と改修プラン `project/docs/plans/request-plan-report_20261125.html`（全体のレポートの写し。**見た目の正はモック 1〜7**）／ 元の要望 `~/workspace/for-mywork/__workspace/project/docs/specs/20261125/ユーザからの要望.markdown`

## 目的と範囲

オーナーの要望（2026-11-25）のうち、Obsidian につなぐ側（このリポジトリ）の分と、全部を取り込んだ `main.js` と確認手順。オーナーは会話（2026-11-26）で、レポートの質問-101〜111・確認-101 を「すべて推奨案で決めてよい」と指示した。

- **過去の予定の移動・案件タブの既定**（M21。レポート 5・6 章）: 持ち越しの元（`#ghost`）を動かすと、元の行の `@実施日時` を書く。案件タブの並びの既定を「優先度」にし、今の設定を 1 回だけ移す（質問-109 A）。フォルダでまとめているとき、まとめの中の並べ替えを優先度に書く（質問-110 A）。
- **キーと右クリック**（M22。レポート 2 章）: Ctrl+Space＝サジェスト、Ctrl+Shift+Space＝ヘルパーを直接開く、Ctrl+Q＝ライブプレビュー⇄ソースモード。Ctrl+Alt+Space・Alt+K を外す。右クリックのメニューに「候補を開く」を足す（質問-103 A）。自動の日時の候補の設定を外す。
- **Esc の取り消しと、エディタの文字のドロップ**（M23。レポート 3.2・4 章）: 日時ヘルパーを、どこにフォーカスがあっても Esc で取り消せるようにする（Obsidian の Scope）。エディタで選んだ文字をカレンダー・ガントへドラッグして落とすと、落とした位置の日時を `@実施日時`（30 分）で書き、その行で日時ヘルパーを開く。
- **確認手順**（M24。governance-901 の 8 章・governance-107 の 10 章）: 全部を取り込んだ `main.js` と、オーナーが実機で確かめる手順の文書。
- 範囲の外: ほかのリポジトリの変更（markdownEditor・calendar・ganttchart・dashboard の各計画）。オーナーの Vault。

## ほかのリポジトリ（着手の前に Done であること）

| このリポジトリのマイルストーン | ほかのリポジトリで Done であること（読むのはどれも `dist/`） |
|---|---|
| M21 | calendar の M15・dashboard の M11 |
| M22 | markdownEditor の M20（`openSuggestAtCursor`・`openHelperAtCursor` の新しい動き。`openKeywordSuggest` が公開から消える）。このリポジトリの M21 |
| M23 | markdownEditor の M22（`cancelOverlays`・`isOverlayOpen`・`openDatePicker` の `onCancel`）・calendar の M16・ganttchart の M17（`onExternalDrop`）。このリポジトリの M22 |
| M24 | 上のすべて |

- 確かめ方: そのリポジトリの直下で `backlog milestone list`（読むだけ）。読まれる側が Done でも、`dist/` が古ければ、**そのリポジトリの直下で `npm run build` だけ**を動かしてよい（作り直す順: designTokens → common → markdownParser → markdownEditor → calendar → ganttchart → dashboard）。ほかのファイルは直さない。
- 同時に進めるとき、読まれる側の AI は `npm run build` を動かさない（指揮 AI が伝える）。

## 決まっていること

### 1. キー（markdownEditor の計画 doc-27 の「決まっていること」2 と同じ。Obsidian のホットキーとして割り当てる）

| コマンド（`COMMAND_DEFS` の id） | 既定のキー | 動き |
|---|---|---|
| `open-suggest` | Ctrl+Space | サジェスト（`openSuggestAtCursor`） |
| `open-helper` | Ctrl+Shift+Space | ヘルパーを直接開く（`openHelperAtCursor`）。今は Ctrl+Alt+Space |
| `toggle-source-mode` | Ctrl+Q | ライブプレビュー⇄ソースモード。今は Ctrl+Shift+Space |
| `keyword-suggest` | （コマンドごとなくす） | 質問-102 A。中身はサジェストの「書き方」 |

- Ctrl+右クリック＝サジェスト、Ctrl+Shift+右クリック＝ヘルパーを直接開く。処理は markdownEditor の拡張（`myworkEditor()` に入っている）が持つ。Obsidian の右クリックのメニューは出さない。**Obsidian のメニューが出る場合**（markdownEditor の `preventDefault` より先に Obsidian が受けるとき）は、このリポジトリで `registerDomEvent(document, 'contextmenu', …, { capture: true })` を足し、Ctrl 付きの右クリックを先に受けて `stopPropagation()` する（計画 AI の仮定。M22 の TASK-74）。
- Ctrl+Q が Windows の Obsidian の既定のキーとぶつからないかは、確かめていない（レポートの 9 章）。確認手順で確かめる。

### 2. エディタの文字のドロップ（M23）

- **覚える**（TASK-77）: 文書全体の `dragstart`（捕捉）で、エディタ（CodeMirror の `.cm-content`。ライブプレビューとソースモード）の選んだ文字のドラッグなら、`{ path, from, to, line, text }` を覚える。`dragend` で消す。読む画面（プレビュー）は対象外。
- **受ける**（TASK-78）: カレンダー・ガントの `onExternalDrop({ date, start? })`（ほかのリポジトリの計画 doc-26・doc-28 の「決まっていること」1）。覚えた文字がなければ「エディタで文字を選んで、そのままドラッグしてください」と知らせる。
- **書く**: 選んだ範囲の**始まりの行**の持ち主（タスク・項目・見出し 1。`markdownEditor` の `ownerAt` と同じ決め方）に、`@実施日時` を 1 回の変更で書く。値は、`start` があれば `start` から 30 分（`timeRange`。23:30 以降で 0 時をまたぐときは `dateTimeRange`）、なければ日付だけ（`date`。質問-107 A）。すでに `@実施日時` があれば、その値を置き換える（計画 AI の仮定）。持ち主がなければ、何も書かず「タスクの行を選んでください」と知らせる（質問-106 A）。複数のタスクにまたがるときも、始まりの行の持ち主だけ。
- **開く**: そのファイルのエディタのタブを前に出し、持ち主の行で日時ヘルパー（`openDatePicker(view, 行, 'schedule', { onCancel })`）を開いてフォーカスを移す。ヘルパーで「取消」したら、書いた `@実施日時` も元に戻す（質問-105 A。書く前の変更の逆を、文書が書いた直後のままのときだけ当てる）。

### 3. 計画 AI の仮定（レポートが決めていない細部。コードを読んで選んだ）

1. 案件タブの並びの既定の移行（質問-109 A）: 保存された `dashboard.sortMode` が `standard`（今までの既定）のままだった人だけ、1 回だけ `priority` に移す。`nextMilestone` を自分で選んでいた人は保つ。移したことは `dashboard.sortModeMigrated: true` で覚える。
2. `dateHintEnabled`（設定画面の「日時らしい入力の候補」）は、自動の候補をやめたので、設定画面から外し、設定の項目も消す（保存された値は、`mergeSettings` が知らない項目として捨てる）。
3. Escape は、markdownEditor の `cancelOverlays` を、各 Markdown のビューの `Scope` の Escape で呼ぶ。実機の E2E で効かなければ、`document` の捕捉の `keydown` を足す（M23 の TASK-76）。
4. エディタの文字のドロップで、持ち主が見出し 1 のときは、見出しの直下のメタ行に書く（`setProperty` の `heading` の道。会議メモの移動と同じ）。見出し 2 以下・`##raw` の配下・ロックされたタスクは「持ち主なし」と同じ扱い（知らせて書かない）。
5. 確認手順の日付は、確かめる日で変わらない書き方にする（前回の指摘: 「あと 29 日」）。過去の予定は、遠い過去の日付（2020 年）の未完了の予定で用意する。

## マイルストーン

### M21 過去の予定の移動とダッシュボードの既定の並びを取り込む

- 目的: 持ち越しの元の予定を動かすと元の行の `@実施日時` を書く。案件タブの並びの既定を優先度にし、今の設定を 1 回だけ移す。フォルダでまとめているときの並べ替えを優先度に書く。
- issue（この順に実装する）: TASK-70 → TASK-71 → TASK-72
- 難易度: 実装 4 ／ レビュー 5（Claude Haiku 5.5 の effort: medium を 3 とした目安。issue ごとは 4・3・4）
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Sonnet 5.5（low）
- 難易度の根拠: 橋渡しの純粋な関数と設定の移行が中心で、単体テストの値を task に書いた。実機の E2E は 1 場面ずつ。
- 前提: calendar の M15・dashboard の M11 が合格し、`dist/` がある。
- 実装の注意: 今の `calendar-ops.e2e.ts` の期待を弱めない。実機の E2E で確かめる md は、テスト用の Vault に足さず、テストの中で `writeVaultFile` で作って消す（ほかの E2E の件数が変わらないように）。
- 完了の条件: 3 件の受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: `#ghost` の id を動かしたとき、元の行の `@実施日時` だけが変わること。設定の移行が、2 回目の読み込みで 2 度起きないこと。

### M22 サジェストとヘルパーのキーを割り当て、自動の設定を外す

- 目的: キーの割り当て（Ctrl+Space・Ctrl+Shift+Space・Ctrl+Q）を新しくし、Alt+K・Ctrl+Alt+Space を外す。右クリックのメニューに「候補を開く」を足す。Ctrl+右クリックで Obsidian のメニューが出ないようにする。自動の日時の候補の設定を外す。
- issue（この順に実装する）: TASK-73 → TASK-74 → TASK-75
- 難易度: 実装 4 ／ レビュー 5（Claude Haiku 5.5 の effort: medium を 3 とした目安。issue ごとは 3・4・2）
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Sonnet 5.5（medium）
- 難易度の根拠: キーの表の置き換えは小さい。右クリックは Obsidian の動き（実機）に依存するので、実機の E2E で確かめる。画面（メニュー・設定）があるのでレビューを 1 段上げた。
- 前提: markdownEditor の M20 が合格し、`dist/` がある。このリポジトリの M21 が合格している。
- 実装の注意: markdownEditor の `dist/` の `openKeywordSuggest` が消えるので、`src/obsidian/editor-commands.ts` の import を同じ task で直す（ビルドが通らなくなる）。
- 完了の条件: 3 件の受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: ホットキーの重なり（`hotkeyId` の重複）がないこと。Ctrl+右クリックで Obsidian のメニューが出ないこと（実機の E2E）。

### M23 Esc の取り消しと、エディタの文字のドロップを取り込む

- 目的: 日時ヘルパーを Esc で取り消せるようにし（Obsidian の Scope）、エディタの選んだ文字をカレンダー・ガントへ落としたとき `@実施日時` を書いて日時ヘルパーを開く。
- issue（この順に実装する）: TASK-76 → TASK-77 → TASK-78 → TASK-79
- 難易度: 実装 5 ／ レビュー 6（Claude Haiku 5.5 の effort: medium を 3 とした目安。issue ごとは 5・3・5・4）
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Sonnet 5.5（medium）
- 難易度の根拠: Esc は原因が推測で、実機の E2E で再現してから直す。ドロップは Obsidian のタブ・エディタ・2 つのビューをまたぎ、取消で元に戻す。画面があるのでレビューを 1 段上げた。手戻りが 2 回続いたら、実装を Sonnet 5.5（low）に上げる。
- 前提: markdownEditor の M22・calendar の M16・ganttchart の M17 が合格し、`dist/` がある。このリポジトリの M22 が合格している。
- 実装の注意: 実機の E2E は時間がかかる。1 ファイルずつ動かし、全件は完了の前に 1 回。2 回続けて落ちたら繰り返さず、原因を調べる（7 か条の 4・5）。
- 完了の条件: 4 件の受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: Esc が、日時ヘルパーのどこにフォーカスがあっても効くこと。ドロップで、エディタの選んだ文字が消えないこと（`dropEffect = 'copy'`）。取消で `@実施日時` が元に戻ること。

### M24 実機確認の手順を作る

- 目的: 全部を取り込んだ `main.js` と、オーナーが Windows 11 の Obsidian で確かめる手順の文書（前回までの未確認の分と、今回の要望の分）を作る。
- issue（この順に実装する）: TASK-80
- 難易度: 実装 3 ／ レビュー 4（Claude Haiku 5.5 の effort: medium を 3 とした目安）
- 推奨モデル: 実装 Claude Haiku 5.5（medium） ／ レビュー Claude Haiku 5.5（high）
- 難易度の根拠: 前回の TASK-67 と同じ作りの定型作業。レビューで、手順が指すデータの実在を突き合わせる（governance-106 の 3 章）ので 1 段上げた。
- 前提: 上のすべてが合格している。
- 実装の注意: 確認手順の日付は、確かめる日で変わらない書き方にする（仮定 5）。オーナーの Vault は読まない・書かない。
- 完了の条件: TASK-80 の受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: 手順が指すファイル・行・データ・ボタンの名前が、確認用の Vault に実在すること。要望の番号（11〜20）と前回の項目が、全部手順に入っていること。

## どのマイルストーンでも（実装する AI・レビューする AI へ）

- 最初に AGENTS.md と governance-001 を読む。テストのコマンドは AGENTS.md のとおり（実機の E2E は AGENTS.md の 2 つのコマンド）。
- **見た目の正はモック**。task の値がモックと違うと気づいたら、モックに合わせて直し、`## コミュニケーション` に `お知らせ` として書く。モックは `project/docs/plans/request-plan-report_20261125.html`。HTML は大きいので全部を読まない。
- 使うライブラリの `dist/` は、task の「着手の前に確かめること」のとおりに確かめる。
- ほかのリポジトリのファイルは読むだけ（直さない）。足りない・おかしいところを見つけたら、自分の task の `## コミュニケーション` に書き、仮定で進める。
- オーナーの Vault（`/mnt/c/Users/progp/workspace/obsidian/` の下）を読まない・書かない。実機で試すのは `tests/obs-e2e/vault/`（と、確認用の `ユーザ動作確認用/vault2/`）だけ。
- 質問に指揮 AI が代わりに答えたときの `**対応:**` は、オーナーの指示によるもの。合否に数えない・消さない。
- プロセスは自分が起動したものだけを、PID で止める（`pkill -f` を使わない）。コミットの署名は、決められた書き方のまま（実行しているモデルの名前に変えない）。
- `main.js`・`manifest.json`・`styles.css`（直下のビルドの出力）は、AGENTS.md に入れると書いていなければ、コミットに入れない。作業の前に `git status --short` で確かめ、オーナーの未コミットの変更（`main.js` の変更など）を入れない。
