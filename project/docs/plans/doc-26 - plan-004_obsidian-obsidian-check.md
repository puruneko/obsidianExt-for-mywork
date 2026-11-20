---
id: doc-26
title: plan-004_obsidian-obsidian-check
type: other
created_date: '2026-11-19 11:15'
updated_date: '2026-11-19 11:21'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（版 4）：実機確認（2026-11-19）の改修

- メタ情報: 状態 active ／ 版 1（2026-11-19）／ 前の計画 doc-22・doc-23・doc-24 ／ 全体の計画 `~/workspace/for-mywork/__workspace/project/docs/plans/doc-24 - plan-002_all-obsidian-check-20261119.md` ／ モック `project/docs/plans/obsidian-check-plan-report_20261119.html`（全体の計画の HTML 版の写し。**見た目の正はこのモック**）

## 目的と範囲

オーナーの Windows 11 の実機確認（2026-11-19）の改修のうち、このリポジトリの分。

- **読み込みを安全にする**（M18。改修プランの 2 章）: タスクの箱・縦線・あと N 日・案件情報の空欄・表示フィルタが 6 個ずつ出たのは、`onload` の途中で失敗した回のエディタの部品を、Obsidian が片付けなかったため。開き直すと 1 個に戻り、`app.workspace.editorExtensions.length` は 5 だった（オーナーの確認 C-001）。拡張が、失敗しても自分で全部を片付ける作りにし、実機の E2E で数えて確かめる。
- **ソースモードの読み方**（M19。3 章）: 押し込み（`src/obsidian/source-mode.ts`）をやめ、Obsidian の公開の API `editorLivePreviewField` を、ホストの `readSourceMode` で答える。
- **ショートカット**（M19。6 章。2026-11-19 の追加の要望 C-009）: Alt+Space（補助）・Ctrl+Space（候補）・Ctrl+Shift+Space（ライブプレビュー⇄ソースモード）。
- **取り込みと確認手順**（M20。改修プランの段階 6）。
- 範囲の外: 各ライブラリの中身（それぞれの計画）。

## ほかのリポジトリ（着手の前に Done であること）

| このリポジトリのマイルストーン | ほかのリポジトリで Done であること |
|---|---|
| M18 | なし |
| M19 | markdownEditor の M16・M17・M18（`dist/` を読む。`readSourceMode`・`openHelperAtCursor`・`openSuggestAtCursor`） |
| M20 | 全体の順番の表の、上の 9 つのマイルストーンすべて |

- 確かめ方: そのリポジトリの直下で `backlog milestone list`（読むだけ）。Done でなければ着手しない（`お知らせ` を書いて止まる）。

## マイルストーン

### M18 読み込みに失敗してもエディタの部品を残さない

- 目的: エディタの部品を「空の配列を先に登録 → 中身を入れる」にし、`onload` の失敗で全部を片付ける。実機の E2E で、ノートを開いたままの有効・無効・失敗を数えて確かめる。
- issue（この順に実装する）: TASK-63 → TASK-64
- 難易度: 実装 5 ／ レビュー 6（Claude Haiku 5.5 の effort: medium を 3 とした目安。issue ごとは 5・4）
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Sonnet 5.5（medium）
- 難易度の根拠: Obsidian の本体の動き（登録・片付け・失敗）に頼る変更。本体の動きは確かめて task に写したが、実機の E2E（WebdriverIO）は時間がかかり、待ちの書き方を誤りやすい。読み込みの失敗の扱いを見るので、レビューを 1 段上げた。
- 前提: なし（markdownEditor の M16 を待たない。`isActive()` は余分なメソッドとして先に足す）。
- 実装の注意: TASK-63 の `catch` の順（配列を空に → deactivate → unload → console.error → 投げ直す）を守る。TASK-64 の `__myworkFailLoad` は、テストの最後に必ず false に戻す。実機の E2E が 2 回続けて同じ所で落ちたら、E2E を繰り返さず、Obsidian の中で `browser.execute` の部分だけを直接動かして確かめる（7 か条の 5）。手戻りが 2 回続いたら、実装を Sonnet 5.5（low）に上げる。
- 完了の条件: 2 件の受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: 失敗させたあとに、エディタの部品・ビュー・コマンド・イベントが 1 つも残らないか（場面 3 の数）。

### M19 ソースモードを Obsidian の値で読み、ショートカットを割り当てる

- 目的: `readSourceMode` を `editorLivePreviewField` で答えて押し込みをなくす。3 つのショートカットをコマンドと既定のキーにする。
- issue（この順に実装する）: TASK-65 → TASK-66
- 難易度: 実装 4 ／ レビュー 5（Claude Haiku 5.5 の effort: medium を 3 とした目安）
- 推奨モデル: 実装 Claude Haiku 5.5（high） ／ レビュー Claude Haiku 5.5（high）
- 難易度の根拠: どちらも、markdownEditor の関数と Obsidian の公開の API をつなぐだけ。ホットキーの書き方（`' '` か `'Space'` か）だけが未確認で、確かめ方を task に書いた。
- 前提: M18 が合格している。markdownEditor の M16〜M18 が合格し、`node_modules/mywork-md-editor/dist/` に `readSourceMode`・`openHelperAtCursor`・`openSuggestAtCursor` がある。
- 実装の注意: `toggle-source-mode` は `EDITOR_COMMANDS` に入れない（差し込みの中のキーにしない）。TASK-66 の質問-001・002 は、答えがなければ A。
- 完了の条件: 2 件の受け入れ基準をすべて満たし、レビューで合格している。
- レビューで見ること: 新しいタブ・分割・既定のモードを変えたときにも、ソースモードの葉に箱が出ないか。

### M20 実機確認の改修を取り込み、確認手順を作る

- 目的: 全部を取り込んだ `main.js` と、Windows 11 で確かめる確認手順を作る。
- issue（この順に実装する）: TASK-67
- 難易度: 実装 3 ／ レビュー 3（Claude Haiku 5.5 の effort: medium を 3 とした目安）
- 推奨モデル: 実装 Claude Haiku 5.5（medium） ／ レビュー Claude Haiku 5.5（medium）
- 難易度の根拠: 前の取り込み（TASK-61）と同じ作り。項目は task に全部書いた。
- 前提: 全体の順番の表の、上の 9 つのマイルストーンが合格している。
- 実装の注意: オーナーの Vault に触らない。`ユーザ動作確認用/vault2/` の今ある md を変えない。
- 完了の条件: TASK-67 の受け入れ基準のうち #1〜#5 を満たしてレビューで合格し、#6（オーナーの確認）はオーナーの報告のあとに AI がチェックする。
- レビューで見ること: 確認手順が指す md・ファイル・数（`base`）が、実在するか（governance-106 の 3 章）。

## 全体の順番（6 つのリポジトリ・10 のマイルストーン。どの plan にも同じ表を写した）

- 原本は `~/workspace/for-mywork/__workspace/project/docs/plans/doc-24 - plan-002_all-obsidian-check-20261119.md`。モックは同じフォルダの同じ名前の `.html`（各リポジトリの `project/docs/plans/obsidian-check-plan-report_20261119.html` に写しがある）。
- 難易度は、Claude Haiku 5.5（effort: medium）を 3 とした目安（governance-103 の 11.5）。2026-11-17 のオーナーの指示（見積もりは低めに・Opus は使わない）に合わせた。画面の task があるマイルストーンは、レビューを 1 段上げてある（governance-901 の 2.1）。
- 同じ波の行は、同時に別々の AI に任せてよい。次の波は、前の波の全部ではなく、「依存」の列の行が合格してから始める。同じリポジトリのマイルストーンは並べない（同じ `work` ブランチを触るため）。
- 目安の使用量は、時間ごとの枠の何 % を使うかの見込み（推測。前回の指摘 2 の実績からの見当。実績で直す）。

| 波 | マイルストーン | task | 依存（レビューで合格していること） | 難易度（実装／レビュー） | モデルとエフォート（実装／レビュー） | 目安の使用量 | 止まったときの影響 |
|---|---|---|---|---|---|---|---|
| 1 | designTokens M5 薄い線とボタンの面の透かしの変数を足す | TASK-10 | なし | 2 ／ 2 | Haiku 5.5（low）／ Haiku 5.5（low） | 3% | common M8・markdownEditor M18 を始められない（dashboard M10 は仮の値で進められる） |
| 1 | markdownEditor M16 部品があとから足されても外されても落ちないようにする | TASK-38 → 39 → 40 | なし | 5 ／ 5 | Haiku 5.5（high）／ Sonnet 5.5（low） | 12% | markdownEditor M17・M18、obsidianExt M19・M20 |
| 1 | obsidianExt M18 読み込みに失敗してもエディタの部品を残さない | TASK-63 → 64 | なし | 5 ／ 6 | Haiku 5.5（high）／ Sonnet 5.5（medium） | 15% | obsidianExt M19・M20 |
| 1 | dashboard M10 「コピーしました」の知らせを一覧の下に出す | TASK-19 | なし（designTokens M5 の `dist/` があれば使う。なければ仮の値） | 3 ／ 4 | Haiku 5.5（medium）／ Haiku 5.5（high） | 5% | obsidianExt M20 |
| 2 | common M8 目盛りの切り替えをモック 8 の形と大きさにする | TASK-17 | designTokens M5（**`dist/` を読む**） | 3 ／ 4 | Haiku 5.5（medium）／ Haiku 5.5（high） | 5% | ganttchart M16 |
| 2 | markdownEditor M17 ソースモードをホストの値で読み、補助と候補をキーで開く | TASK-41 → 42 | markdownEditor M16 | 4 ／ 5 | Haiku 5.5（high）／ Haiku 5.5（high） | 10% | markdownEditor M18、obsidianExt M19・M20 |
| 3 | markdownEditor M18 通知のボタンを同じ行の右端に出し、見た目をモックにそろえる | TASK-43 → 44 | markdownEditor M17・designTokens M5（**`dist/` を読む**） | 5 ／ 6 | Haiku 5.5（high）／ Sonnet 5.5（medium） | 12% | obsidianExt M19・M20 |
| 3 | ganttchart M16 案件のバーの位置と目盛りの切り替えをモックにそろえる | TASK-37 → 38 | common M8（**`dist/` を読む**） | 3 ／ 3 | Haiku 5.5（medium）／ Haiku 5.5（medium） | 5% | obsidianExt M20 |
| 4 | obsidianExt M19 ソースモードを Obsidian の値で読み、ショートカットを割り当てる | TASK-65 → 66 | obsidianExt M18・markdownEditor M18（**markdownEditor の `dist/` を読む**） | 4 ／ 5 | Haiku 5.5（high）／ Haiku 5.5（high） | 12% | obsidianExt M20 |
| 5 | obsidianExt M20 実機確認の改修を取り込み、確認手順を作る | TASK-67 | 上の 9 つの全部 | 3 ／ 3 | Haiku 5.5（medium）／ Haiku 5.5（medium） | 8% | （最後。オーナーの実機の確認へ） |

```text
波1  dT M5 ─────┬──────────────┐        editor M16        ext M18        dash M10
               │              │            │                 │
波2        common M8          │        editor M17            │
               │              │            │                 │
波3        gantt M16          └──────→ editor M18            │
               │                           │                 │
波4            │                           └────→ ext M19 ←──┘
               │                                    │
波5            └──────────────────────────────→ ext M20 ←（dash M10 も）
```

- いちばん長い道は editor M16 → M17 → M18 → ext M19 → ext M20（5 つ）。markdownEditor を先に進めると、待ちが減る。
- 1 つずつ順に進めるときは、表の上から順でよい（どの行の依存も、先の行にある）。
- 使う側が `dist/` を読む行（太字）は、読まれる側が合格してから、読まれる側の直下で `npm run build` を 1 回だけ動かしてから始める。同時に動かすときは、読まれる側の AI に「ビルドしない」と伝える。

## どのマイルストーンでも（実装する AI・レビューする AI へ）

- 最初に AGENTS.md と governance-001 を読む。テストのコマンドは AGENTS.md のとおり。
- **見た目の正はモック**（2026-11-19 のオーナーの答え。改修プランの質問-001 は A）。task の値がモックと違うと気づいたら、モックに合わせて直し、`## コミュニケーション` に `お知らせ` として書く。レビューは、モックの値と実装の値の差を**必須**の指摘にする（「task のとおりなので任意」にしない）。
- モックは `project/docs/plans/obsidian-check-plan-report_20261119.html`（モック 1〜5）と、指摘 2 のモック `project/docs/plans/feedback2-plan-report_20261116.html`（ないリポジトリは `~/workspace/for-mywork/__workspace/project/docs/specs/20261115/ユーザからの指摘2_レポート_20261115.html`）。HTML は大きいので全部を読まない。`grep -n 'モック 4 ｜' <ファイル>` のように行を探し、その行から 60 行ほどを読む。task に写した値がある所は、task の値を使ってよい（写した元の行番号を task に書いてある）。
- 使うライブラリの `dist/` は、task の「着手の前に確かめること」のとおりに確かめる。古ければ、そのリポジトリの直下で `npm run build` だけを動かしてよい。ほかのファイルは直さない。
- ほかのリポジトリのファイルは読むだけ（直さない）。足りない・おかしいところを見つけたら、自分の task の `## コミュニケーション` に書き、仮定で進める。
- 質問に指揮 AI が代わりに答えたときは、その答えは `**対応:**` に「（指揮 AI が代わりに回答 YYYY-MM-DD HH:MM）」と書かれ、ワークスペースの代理回答一覧（全体の計画 doc-24 の「代理回答一覧」の節）にも載る。合否に数えない・消さない。
- プロセスは自分が起動したものだけを、PID で止める（`pkill -f` を使わない）。コミットの署名は、決められた書き方のまま（実行しているモデルの名前に変えない）。
