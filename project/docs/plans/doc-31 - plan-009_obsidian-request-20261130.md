---
id: doc-31
title: plan-009_obsidian-request-20261130
type: other
created_date: '2026-11-30 09:51'
updated_date: '2026-11-30 10:32'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（要望 2026-11-30）

- メタ情報: 状態 active ／ 版 1（2026-11-30）／ 全体の計画 `~/workspace/for-mywork/__workspace/project/docs/plans/doc-35 - plan-007_all-request-20261130.md`（全体の計画 AI が作る。読むだけ。実装の順・ビルドの順の一覧はそちら）／ レポート `~/workspace/for-mywork/__workspace/project/docs/specs/20261130/改修プランレポート_20261130.html`（**モック 2・7 がこのリポジトリ**。設定の小窓と設定タブ。レポートができるまでは同じ中身の断片 `/tmp/claude-1000/-home-progp-workspace-for-mywork/d033222d-d977-4cfb-a497-8147bfa14dbc/scratchpad/mocks-1130/obsidianExt.html`）／ 前の計画 doc-30 `plan-008_obsidian-request-20261129`／ 元の要望 `~/workspace/for-mywork/__workspace/project/docs/specs/20261130/要望.txt`

## 0. この計画で直すこと

要望（2026-11-30）の 4 つのリポジトリの 5 件のうち、部品の中身はそれぞれのリポジトリが作る（calendar M58・markdownEditor M59〜M61・ganttchart M62）。このリポジトリは **設定・コマンドの受け渡し・Obsidian の実機（E2E）での確かめ・全部を取り込んだ main.js と確認手順** を受け持つ。R の番号は横断調査（survey-1130）の 0 章の通し番号。

| 要望（R） | このリポジトリでの中身 | マイルストーン |
|---|---|---|
| R1 calendar 予定が重なったら＋N は既定で OFF（設定で変えられる） | 設定 `calendar.overlapMore`（既定 false）・設定タブの行 `calOverlapMore`・歯車の小窓の 9 行目（key `overlapMore`）・カレンダーのビューへ props `overlapMore`。実機で「既定は＋n なし・ON で出る」を確かめる | M63（TASK-111・112） |
| R5 ganttchart ツリーでセクションとタスクが見分けられない | このリポジトリのコードは変えない（セクションの行は今も `kind: 'group'` で渡している。`src/bridge/gantt.ts` 96〜103 行の見出しの行・108〜123 行の区切りの項目）。実機でセクションの帯と太さを確かめる | M63（TASK-112） |
| R2 editor タスク箱のクリックは完了の切り替え・Ctrl＋クリックで順に | コマンド `cycle-check`（Alt+Q）の名前と中身を `toggleDoneCommand()` に（id は変えない）。実機で箱のクリック・Ctrl＋クリック・Alt+Q を確かめる | M64（TASK-113・114） |
| R3 editor include を囲まず、ヘッダーと左の縦線だけ・横スクロールをなくす | このリポジトリのコードは変えない。実機で枠なし・線 3px・折り返しを確かめ、前の「薄い枠」の実機 E2E を置き換える | M64（TASK-115） |
| R4 editor 会議メモのテンプレの縦線がずれる（特に @関係者） | このリポジトリのコードは変えない（テンプレ `src/features/meeting.ts` は今のまま）。テンプレが書く 4 通りを実機で測る | M64（TASK-115） |
| 全部 | 8 つのライブラリの dist を順に作り直し、`main.js` と確認手順（項目 114〜。前回までの未確認の分を含む） | M65（TASK-116） |

## 1. 横断の決めごと（survey-1130 の 1 章。変えない）

| 何 | 名前 | 型・値 | 既定 |
|---|---|---|---|
| 設定 | `calendar.overlapMore` | `boolean` | `false` |
| 歯車の小窓の行 | key `overlapMore` | `{ key: 'overlapMore', type: 'switch', label: '重なりを＋nにまとめる', value }` | 一覧の最後（9 行目。`showAllday` の後） |
| 設定タブの行 | id `calOverlapMore`（testid `mw-set-calOverlapMore`・`mw-onoff-calOverlapMore`） | 名前「重なった予定を「＋n」にまとめる」・説明「OFF（既定）は、時間の欄で重なった予定を全部並べます。ON にすると、並べきれない予定を右上の「＋n」にまとめます」 | `calendarLook` の最後（`calShowAllday` の後） |
| カレンダーの props | `overlapMore?: boolean`（calendar の `CalendarProps`） | ビューが `settings.calendar.overlapMore` を渡す | false |
| エディタのコマンド | `toggleDoneCommand()`（markdownEditor の export） | `(view) => boolean`。完了なら まだ、ほかは 完了 | — |
| コマンド id | `cycle-check`（変えない） | 名前「完了を切り替える（完了 ↔ まだ）」・中身 `toggleDoneCommand()`・キー Alt+Q のまま | — |
| ガントのセクション | class `gantt-section`（ツリーの `gantt-tree-row` だけ） | 背景 `var(--mw-surface-2)`・題 `font-weight: 700` | タスクの行は 400・帯なし |
| テストの目印 | 今のまま | 時間の欄の「＋n」は **testid `cal-overflow`**（`.cal-more` は class で testid ではない）。終日欄の帯の「＋n」も同じ testid `cal-overflow`（calendar `src/components/AllDay.svelte` 431 行）なので、**時間の欄だけを数えるときは必ず `[data-testid="cal-day"] [data-testid="cal-overflow"]`**。ほかは `mw-state`・`mw-state-flash`・`mw-include`・`mw-include-head`・`mw-include-body`・`mw-lt-sep`・`gantt-tree-row`・`gantt-tree-title` | — |

- survey の 1 章に **ガントの設定（`gantt.showSectionBand` など）は無い**。セクションの帯は設定なしで常に出す（ganttchart の計画 doc-30 の仮定-G9〜G13）。この計画でもガントの設定は足さない。

## 2. 推奨案で決めたこと（オーナーには聞かず推奨で進める。会話の指示 2026-11-30。最後にまとめて確かめてもらう）

全体の計画の質問-501〜510 のうち、このリポジトリに関わる分:

| 質問 | 推奨（このリポジトリでの扱い） |
|---|---|
| 質問-501 | OFF は列の上限をなくして全部並べる（calendar 側）。このリポジトリは既定 false を渡すだけ |
| 質問-502 | 終日欄の帯の「＋n」・月の「ほか n 件」は変えない。設定タブの説明にも「時間の欄で」と書く。実機 E2E は時間の欄だけを数える（上の testid の書き方） |
| 質問-503 | **Alt+Q も「完了 ↔ まだ」に合わせる（B）**。**要望に無い変更**なので、M65 の確認手順の 0 章「先に決めてほしいこと」に入れる（**仮定**） |
| 質問-504 | 完了以外（待ち・中止・後回し・計画中・作業中）を押すと完了へ。カレンダーのチェック（`src/obsidian/views/CalendarView.ts` の `toggleDone`）と同じ決まり |
| 質問-505 | Ctrl（Mac は ⌘）＋クリックは状態の名前を 1 秒（`mw-state-flash`）。ふつうのクリックは出さない |
| 質問-506 | ガントはツリーのセクションの行に薄い帯と太さ 700（ganttchart 側）。このリポジトリは実機で確かめるだけ |
| 質問-509・510 | 会議メモの縦線は、**テンプレが書く 4 通り（関係者なし・あり ×（見出し 1 の下に @EVENT なし・あり）とカーソルの位置）を実機で測る**（TASK-115）。markdownEditor TASK-93 の下書き（`/tmp/ai-t93/editor-20261130-draft.e2e.ts`）を元に、正式な spec にする |

この計画で決めたこと（各 task の「計画 AI の仮定」にも書いた）:

1. 設定タブと歯車の小窓は、同じ `plugin.settings.calendar` の 1 か所を読み書きする（今の `showTodo` と同じ形）。新しい仕組みは作らない（TASK-111）。
2. ガントの実機 E2E は、新しい md を書いて新しい spec（`gantt-section.e2e.ts`）で確かめる。既存の `gantt.e2e.ts`・`gantt-special.e2e.ts` は変えない（帯は足されるだけで、既存の期待は変わらない見込み。M63 の全件で確かめる）（TASK-112）。
3. 実機の Ctrl＋クリックで作業中に入ると、既定の設定 `askGoalOnStart`（ON）ではゴールを聞く窓が出る。TASK-114 は before で `askGoalOnStart` を false にし、after で戻す（ゴールを聞く動きは Alt+S と同じ部品の中で、この計画の範囲の外。確認手順の項目 119 の既知の制限に書く）。
4. 既存の実機 E2E のうち、新しい部品で期待が変わるものは「消して弱めない」で置き換える: `check-cycle.e2e.ts` の AC1〜5（循環 → 完了の切り替え。TASK-114）、`include-mode.e2e.ts` の場面 1（薄い枠 1px → 枠 0・左の線 3px。TASK-115）。前 → 後の対応を実装メモに表で書く。
5. 会議メモの 4 通りは、spec の中で `meetingNoteText`（`src/features/meeting.ts`）を import して作る（`tests/obs-e2e/commands.e2e.ts` が `../../src/bridge/commands` を import している前例がある）。テンプレが変われば E2E も同じ文字を追う（TASK-115）。
6. 確認手順の項目は 114 から（前回 `実機確認20261129_確認手順_20261129.html` の最後が `{ id:'113'`）。前回の HTML の「前回までの分」と、前回の今回分（59〜113）は、オーナーがまだ確かめていないので、全部「前回までの分」に再掲する（オーナーの指示「20261129 と 20261130 の確認事項は、すべて完了後にまとめて見る」）（TASK-116）。

## 3. 前提・依存（どの dist を読むか）

| マイルストーン | 前提（合格とビルドが要るもの） | 着手の前の確かめ（`grep -c` が 1 以上） |
|---|---|---|
| M63 | calendar M58（TASK-52・53。TASK-53 でビルド）の合格と dist、ganttchart M62（TASK-47・48。TASK-48 でビルド）の合格と dist | `grep -c "overlapMore" ../calendar-for-mywork/dist/types.d.ts`・`grep -c "isSectionRow" ../ganttchart-for-mywork/dist/index.d.ts`・`grep -c "gantt-section" ../ganttchart-for-mywork/dist/index.js` |
| M64 | markdownEditor M61（TASK-92・93。TASK-93 でビルド。M59・M60 の分も同じ dist に入る）の合格と dist、このリポジトリの M63 の合格 | `grep -c "toggleDoneCommand" ../markdownEditor-for-mywork/dist/index.d.ts`・`grep -c "lineWrapping" ../markdownEditor-for-mywork/dist/index.js` |
| M65 | 上の全部と、ほかのリポジトリの全マイルストーン（M58〜M62）の合格 | 上の全部 |

- dist の時刻も見る: `ls -l --time-style=+'%m-%d %H:%M' <dist のファイル>` が、そのリポジトリの src の最後の変更（`git -C <リポジトリ> log -1 --format=%cd --date=format:'%m-%d %H:%M' -- src`）より後。
- **同じリポジトリのマイルストーンは並べない**: M63 → M64 → M65 の順に 1 つずつ。
- 実機 E2E は 1 ファイルずつ動かし、全件は各マイルストーンの完了の前に 1 回。**同じ時間にほかの AI が実機 E2E を動かしていないこと**（`ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。`pgrep -fa` は自分のシェルに一致するので使わない。markdownEditor の TASK-93 がこのリポジトリで下書きの spec を動かす特例があり、M63 と時間が重なりうる）。
- **ビルド**: `npm run test:obs` は中で `npm run build` を動かす（`package.json` 11 行）。作られる `main.js`・`styles.css` はコミットしない・戻さない（`git checkout`・`git restore` は使わない）。**ほかのリポジトリの `npm run build` は M65 の TASK-116 だけが動かす**。M63・M64 は dist を読むだけ。
- 読むカード（governance-005）: 単体 T2・実機 E2E T4・実施 T5・失敗 T6。マイルストーンの終わりに T7 の 6（壊して確かめる）。

## 4. 仕様の対応表（governance-005 の T1）

| 要件 | 層 | テスト（予定） | 対象外の理由 |
|---|---|---|---|
| `calendar.overlapMore` の既定 false・真偽でない値は既定のまま | 単体 | `settings.test.ts`（TASK-111） | |
| 歯車の小窓が 9 行・9 行目が `overlapMore`・`applyCalendarSetting` | 単体 | `calendar-settings.test.ts`（TASK-111） | |
| 既定で時間の欄の「＋n」が 0 個・重なった予定が全部出る | 実機 E2E | `calendar-overlap.e2e.ts`（TASK-112） | 列の数・幅の値は calendar の結合テスト |
| 設定タブで ON → 時間の欄に「＋n」が出る・OFF で消える | 実機 E2E | 同上 | |
| 歯車の小窓の 9 行目で ON → 設定タブの表示も ON | 実機 E2E | 同上 | |
| ガントのセクションの行に帯と 700・タスクの行は 400 で帯なし・題の左端が同じ | 実機 E2E | `gantt-section.e2e.ts`（TASK-112） | 色の値の明暗は ganttchart の結合テスト |
| コマンド `cycle-check` の名前・中身・キー | 単体 | `commands.test.ts`・`nested-keys.test.ts`（TASK-113） | |
| 箱のクリック（完了 ↔ まだ・待ち → 完了）・@DONE の設定 | 実機 E2E | `check-cycle.e2e.ts`（置き換え。TASK-114） | |
| Ctrl＋クリック（設定の順に 1 つ・名前・カーソル 1 つ・タブが増えない） | 実機 E2E | 同上 | ゴールを聞く窓は範囲の外（仮定 3） |
| Alt+Q（ライブプレビュー・ソースモード・差し込みの中） | 実機 E2E | 同上 | |
| 差し込みの枠 0・左の線 3px・字下げ・横スクロールなし | 実機 E2E | `include-mode.e2e.ts` 場面 1 の置き換え・`editor-20261130.e2e.ts`（TASK-115） | |
| 会議メモのテンプレ 4 通りの縦線（left の差 ≤ 1px・記号が見えない） | 実機 E2E | `editor-20261130.e2e.ts`（TASK-115） | |
| 全部を取り込んだ main.js・確認手順 | オーナーの確認 | 確認手順 HTML（TASK-116） | 実機の見た目の受け取り方・Windows のキーのぶつかりは人が見る |

## マイルストーン

### M63 カレンダーの重なりの設定とガントの実機 E2E

- 目的: 設定 `calendar.overlapMore`（既定 false）を足し、設定タブ・歯車の小窓・カレンダーのビューへ通す。calendar M58 と ganttchart M62 の結果を、Obsidian の実機で確かめる。
- issue（この順に実装する）: TASK-111 → TASK-112
- 難易度: 実装 平均 3.5（111 は 3・112 は 4）／ レビュー 平均 4.5（111 は 4・112 は 5）
- 推奨モデル: TASK-111 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）。TASK-112 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）（画面の実機 E2E なので Sonnet 寄り）
- 難易度の根拠: 111 は前例（`showAllday`。TASK-100）の写しで、4 ファイルに 1 行ずつと単体の期待の 8 → 9 行の置き換え。112 は Shadow DOM の中を数える実機 E2E 2 つ（前例 `calendar-sections.e2e.ts`・`gantt-special.e2e.ts`）。
- 前提: 3 章の M63 の行。
- 実装の注意: 時間の欄の「＋n」を数えるときは `[data-testid="cal-day"] [data-testid="cal-overflow"]`（`cal-more` は class・終日欄も `cal-overflow`）。このリポジトリのビルドは `test:obs` の中の分だけ（コミットしない）。
- 完了の条件: 2 件の受け入れ基準をすべて満たし、レビューで合格。単体の全件・`npm run check`・実機 E2E の全件が通る（5.3 の扱い）。
- レビューで見ること: 9 行の単体の期待が前の 8 行の期待を弱めていないこと。E2E が時間の欄だけを数えていること（終日欄の「＋n」を数えていない）。ガントの E2E がセクションとタスクの題の左端を比べていること。

### M64 エディタの操作と見た目を実機で確かめる

- 目的: Alt+Q（コマンド `cycle-check`）を「完了の切り替え」にし、markdownEditor M59〜M61 の結果（箱のクリック・Ctrl＋クリック・差し込みの線と折り返し・会議メモの縦線）を Obsidian の実機で確かめ、前の実機 E2E を置き換える。
- issue（この順に実装する）: TASK-113 → TASK-114 → TASK-115
- 難易度: 実装 平均 3.7（113 は 2・114 は 4・115 は 5。合計 11）／ レビュー 平均 4.7（113 は 3・114 は 5・115 は 6）
- 推奨モデル: TASK-113 実装 nemotron（30 分以内。2 回続けて落ちたら Haiku 5.5（medium））／ レビュー Sonnet 5.5（low）。TASK-114 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）。TASK-115 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（medium）
- 難易度の根拠: 113 は 2 行の置き換えと単体の mock の名前。114 は実機のマウス（修飾キーつき）・ファイルの中身の待ちで、前例（`check-cycle.e2e.ts`）の置き換え。115 は前回「デモで通って実機で 21px ずれた」所の測り直しで、4 通りの md・left の配列・2 秒後の測り直しと、差し込みの置き換えがある（survey の Sonnet 5.5（low）から 1 段上げた）。
- 前提: 3 章の M64 の行。
- 実装の注意: 実機で落ちた原因が markdownEditor にあるときは直さず、task の `## コミュニケーション` に `お知らせ` で書いて止まる（前回の M56 と同じ）。
- 完了の条件: 3 件の受け入れ基準をすべて満たし、レビューで合格。全件の実機 E2E が通る（5.3）。
- レビューで見ること: 置き換えの表（前の場面 → 新しい場面）が実装メモにあり、確かめの数が減っていないこと。会議メモの 4 通りの left の配列が実装メモにあること。

### M65 要望（2026-11-30）の改修を全部取り込んだ main.js と、前回までの未確認の分を含む確認手順

- 目的: 全部を取り込んだ `main.js` と、確認手順 HTML（項目 114〜）・確かめ用の md を作る（governance-901 の 8 章）。
- issue: TASK-116
- 難易度: 実装 3 ／ レビュー 4
- 推奨モデル: 実装 Sonnet 5.5（low。オーナーが読む手順の品質のため 1 段上げ。前回と同じ）／ レビュー Haiku 5.5（high。データの実在の突き合わせ）
- 難易度の根拠: ビルドと文書の作成が中心。前回 M57（TASK-110）は 1 回の差し戻しで合格。差し戻しの原因（推測の書き方・dist の時刻の記録）と、前々回 M41 の原因（1 項目に 2 つの確かめ・手順が指すデータの実在・時刻依存・置き換え表の番号）を受け入れ基準に入れた。
- 前提: 上の全部。
- 実装の注意: 8 つのライブラリの `dist/` を designTokens → common → markdownParser → markdownEditor → calendar → ganttchart → dashboard → kanban の順に作り直してから、このリポジトリを作る。`main.js`・`styles.css`・`dist/` はコミットしない。
- 完了の条件: 受け入れ基準をすべて満たし、レビューで合格。
- レビューで見ること: 手順が指すデータの実在（governance-106 の 3 章）。置き換え表の番号が確認手順・レポート・作業依頼の 3 か所で同じ。1 項目 1 確かめ。0 章に質問-503（Alt+Q）があること。

## 5. どのマイルストーンでも

### 5.1 決まり

- 7 か条・署名（`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。実行しているモデルの名前に変えない）・`main.js`・`styles.css`・`dist/` をコミットに入れないこと、は AGENTS.md のとおり。オーナーの未コミットの変更（`git status --short | head -20` で見る）を触らない・コミットに入れない（`git add -A`・`git add .`・`commit -a` を使わない。名前で `git add`）。
- オーナーの Vault を読まない・書かない。実機で試すのは `tests/obs-e2e/vault/` だけ。
- 既存の E2E の書き換えは「消して弱めない」。置き換えた場面の対応（前のテスト名 → 新しいテスト名・理由）を実装メモに 1 行ずつ書く。
- ほかのリポジトリのファイルは直さない。

### 5.2 実機 E2E のコマンド（AGENTS.md。`project/tools/e2e.sh` はこのリポジトリでは使わない）

```bash
timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20
timeout 1800 npm run test:obs > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20
```

### 5.3 既知の制限と、時刻に依存する spec の扱い（doc-30 の 4.3 と同じ）

- 全件の E2E の受け入れ基準は「**単独で通る、または時刻依存と判定して、その理由（どの時刻の値とどの値が重なるか）を実装メモと確認手順の既知の制限に書く**」。時刻依存の前例: `meeting.e2e.ts`・`now-tick.e2e.ts`・`refresh-speed.e2e.ts` の場面 4（TASK-110 の実装メモ）。
- M63 の全件の時点で、markdownEditor の dist が M61 の後（`grep -c "toggleDoneCommand" ../markdownEditor-for-mywork/dist/index.d.ts` が 1 以上）なら、`check-cycle.e2e.ts`（循環の期待）と `include-mode.e2e.ts` の場面 1（薄い枠の期待）は落ちる。M64 の置き換えの対象なので、M63 の合否に数えず、実装メモに書く。

## 6. 気になること（指揮 AI へ）

1. 要望に「ガントの設定」は無く、survey の 1 章にも `gantt.showSectionBand` のような設定は無い。この計画では足さない（帯は常に出る）。オーナーが帯を好まない場合（2026-11-29 の要望で案件の行の塗りをやめた経緯。ganttchart doc-30 の気になること）は、次の要望で設定を足す。
2. 会議メモの縦線: markdownEditor TASK-93 の下書きは `/tmp/ai-t93/` に残す決まりだが、`/tmp` は消えることがある。TASK-115 は下書きが無くても、task に書いた場面から作れるようにした。
3. Ctrl＋クリックで作業中に入ると、既定ではゴールを聞く窓が出る（`askGoalOnStart`）。実機 E2E では OFF にして確かめ、窓が出ることは確認手順（項目 119 の既知の制限）でオーナーに見てもらう。
4. 計画の名前は `plan-009`（doc-30 が plan-008 のため。survey-1130 の 6 章の番号どおり）。
