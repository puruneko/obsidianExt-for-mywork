---
id: doc-32
title: plan-010_obsidian-request-20261201
type: other
created_date: '2026-12-01 06:03'
updated_date: '2026-12-01 07:10'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（要望 2026-12-01）

- メタ情報: 状態 active ／ 版 1（2026-12-01）／ 全体の計画 `~/workspace/for-mywork/__workspace/project/docs/plans/doc-37 - plan-008_all-request-20261201.md`（全体の計画 AI が作る。読むだけ）／ 横断調査 survey-1201 の 1 章（横断の決めごと）・2 章（質問-601〜620）・3 章（M75〜M78）・4 章（ビルド順）・5.5（このリポジトリの申し送り）／ モック **12**（通知の Notice。断片 `/tmp/claude-1000/-home-progp-workspace-for-mywork/d033222d-d977-4cfb-a497-8147bfa14dbc/scratchpad/mocks-1201/obsidianExt.html`。通知タブの一覧は dashboard のモック 11）／ 前の計画 doc-31 `plan-009_obsidian-request-20261130` ／ 元の要望 `~/workspace/for-mywork/__workspace/project/docs/specs/20261201/要望.txt`

## 0. この計画で直すこと

要望（2026-12-01）の 5 リポジトリのうち、部品の中身は各リポジトリが作る（parser M66・dashboard M67〜M69・calendar M70・ganttchart M71・markdownEditor M72〜M74）。このリポジトリは **通知（クリックでジャンプ・既読・未読の計算）・緊急度と通知タブの配線・Obsidian の実機 E2E・全部を取り込んだ main.js と確認手順** を受け持つ。R の番号は survey-1201 の 0 章の通し番号。

| 要望（R） | このリポジトリでの中身 | マイルストーン |
|---|---|---|
| R11 通知クリックで該当 md の該当行へ | `DueReminder` に `path`・`line`・Notice と OS 通知のクリックで `openAtLine`＋既読 | M75（TASK-117・120） |
| R12 通知の未読一覧（今日は既読でも出す） | `PluginData.notifyRead`・`inboxOf`（索引から計算）・通知タブへの配線・1 分ごとの描き直し・コマンド `open-inbox` | M75（TASK-118・119）・M77（TASK-125） |
| R4・R5・R6・R7・R8 editor（差し込みの Tab・ヘッダー・md の文字で先を変える・見出し） | このリポジトリのコードは変えない。実機で確かめ、前の実機 E2E を置き換える | M76（TASK-121・122） |
| R10 ganttchart セクションの帯 | コードは変えない。実機で確かめ、前の場面を置き換える | M76（TASK-123） |
| R9 calendar の ON が効かない | 受け渡しの欠陥は見つかっていない（survey 5.3）。実機で件数 × 日の幅の表を作る。説明の 1 文は結果しだい | M76（TASK-123） |
| R3 dashboard のカード・リスト・カンバン・緊急度 | `ProjectVM.urgency`・`onUrgencyChange` → `setProperty`・表から次の区切りを出さない・実機でドラッグ | M77（TASK-124・126） |
| R1 dashboard の文字の大きさ・R2 次の区切り | コードは変えない（dashboard が直す）。実機で `.db-root` と `.cm-content` の文字を比べ、前の場面 3 つを置き換える | M77（TASK-126） |
| 全部 | 9 つのライブラリの dist を順に作り直し、`main.js` と確認手順（項目 128〜143。前回までの未確認の分を含む） | M78（TASK-128） |

## 1. 横断の決めごと（survey-1201 の 1 章。変えない）

| 何 | 名前 | 型・値 |
|---|---|---|
| 緊急度の md | `@緊急度: 高／中／低` | 案件の見出し 1 の直下。ほかは「無し」 |
| 緊急度の VM | `ProjectVM.urgency` | `'high' \| 'mid' \| 'low' \| null`（parser の `URGENCY_MD` で md の文字へ） |
| 緊急度を動かす | `DashboardProps.onUrgencyChange(projectId, level)` | `level` が null で md の行を消す |
| タブ | `Tab` に `'inbox'`（文字「通知」） | 既存の 4 つの後ろ |
| 通知 1 件 | `InboxItemVM` | `{ id, kind, title, at, target: JumpTarget, project?, status: 'unread'\|'read'\|'upcoming' }` |
| 通知の一覧 | `InboxVM` | `{ today（既読・未読・これから全部）, older（昨日以前の未読だけ）, unreadCount }`。窓 14 日 |
| 既読の記録 | `PluginData.notifyRead` | `Record<id, at>`・14 日より前は捨てる |
| `DueReminder` の足し | `path: string`・`line: number` | 0 始まり・タスクの行 |
| コマンド | `open-inbox`「通知の一覧を開く」 | hotkey なし（`openDashboard('inbox')`） |

## 2. 推奨案で決めたこと（オーナーには聞かず推奨で進める。最後にまとめて確かめてもらう）

| 質問 | 推奨（このリポジトリでの扱い） |
|---|---|
| 質問-615 | Notice と OS 通知の両方でジャンプし、既読にする。行はタスクの行 |
| 質問-616 | 通知の置き場は dashboard の 5 つ目のタブ。入口はコマンド（ステータスバーは今のまま） |
| 質問-617・618 | 未読＝時刻が今以前・終わっていない・既読でない。窓 14 日。既読は `notifyRead`（索引から毎回計算。保存は id → at） |
| 質問-619 | ステータスバーに未読の数を足さない（タブの文字に出す） |
| 質問-608 | 差し込みの中のキーは今回 Tab・Shift+Tab まで。足りないキーは TASK-121 の並べ比べで数え、次の計画に回す |
| 質問-613（H1） | ON でも重なりが少ないと「＋n」が出ないのが本命。ext は表を作るところまで（直すのは calendar M70） |

この計画で決めたこと（各 task の「計画 AI の仮定」にも書いた）:

1. 通知タブは「対象」（スコープ）で絞らない（見落とさないための面）。1 分ごとの描き直しは、一覧の印（id:status）が変わったときだけ。
2. 繰り返しのリマインドは今日の回だけを一覧に出す（昨日以前の回は出さない。14 行並ぶのを避ける）。
3. ジャンプに失敗しても（ファイルが無くても）既読にする。OS 通知を何分もあとに押すと、行がずれていれば最後の行までに丸める（既知の制限）。
4. 既存の実機 E2E のうち、新しい部品で期待が変わるものは「消して弱めない」で置き換え、前 → 後の表を実装メモに書く: `editor-20261130.e2e.ts` 場面 ⑦・`include-head.e2e.ts` 場面 1〜4・6・`gantt-section.e2e.ts` 場面 3（TASK-122・123）、`dashboard-board.e2e.ts` 場面 5・`dashboard.e2e.ts` 194 行・360 行（TASK-126。dashboard M67 で表から「次の区切り」「置く」が消えるため）。
5. 実機 E2E のための main.js は `npm run test:obs` の build で作る（コミットしない）。直す前の記録（TASK-121）は build を挟まない `wdio run` で、今の main.js（M72 より前）を使う。
6. 確認手順の項目は 128〜143（前回 `実機確認20261130_確認手順_20261130.html` の最後が `{ id:'127'`）。前回までの未確認の分・前回の 114〜127 は全部再掲（オーナーの指示）。

## 3. 前提・依存（どの dist を読むか）

| マイルストーン | 前提（合格とビルドが要るもの） | 着手の前の確かめ（`grep -c` が 1 以上） |
|---|---|---|
| M75 | なし（このリポジトリの中だけ。ビルドしない） | `grep -n "kind: 'remind' \| 'notify'" src/features/reminders.ts` |
| M76 | M75・markdownEditor M74（TASK-103。editor の dist）・ganttchart M71（TASK-50）・calendar M70（TASK-55 または変更なし） | `grep -c "nestedIndentKeymap\|mw-h1" ../markdownEditor-for-mywork/dist/index.js`・`grep -c "gantt-name-left" ../ganttchart-for-mywork/dist/index.js`・`grep -c "overlapMore" ../calendar-for-mywork/dist/types.d.ts` |
| M77 | M76・dashboard M69（TASK-40）・parser M66（TASK-37） | `grep -c "onUrgencyChange\|onMarkRead" ../dashboard-for-mywork/dist/types.d.ts`（2 以上）・`grep -c "URGENCY_MD" ../markdownParser-for-mywork/dist/index.d.ts` |
| M78 | 上の全部と、ほかのリポジトリの全マイルストーンの合格 | 上の全部 |

- dist の時刻も見る: `ls -l --time-style=+'%m-%d %H:%M' <dist のファイル>` が、そのリポジトリの最後の task（TASK-37・40・50・55・103）のコミットより後。
- **同じリポジトリのマイルストーンは並べない**: M75 → M76 → M77 → M78 の順に 1 つずつ。
- 実機 E2E は 1 ファイルずつ・同時に動かさない（着手前に `ps -eo pid,args | grep "[w]dio run" | wc -l` が 0。`pgrep -fa` は使わない）。全件は M76・M77・M78 の最後に各 1 回。
- **ビルド**: `npm run test:obs` は中で `npm run build` を動かす。作られる `main.js`・`styles.css` はコミットしない・戻さない。**ほかのリポジトリの `npm run build` は M78 の TASK-128 だけ**（順は designTokens → common → markdownParser → markdownEditor → calendar → ganttchart → dashboard → kanban → obsidianExt）。
- 読むカード（governance-005）: 単体 T2・実機 E2E T4・実施 T5・失敗 T6。マイルストーンの終わりに T7 の 6（壊して確かめる）。

## 4. 仕様の対応表（governance-005 の T1）

| 要件 | 層 | テスト | 対象外の理由 |
|---|---|---|---|
| `DueReminder` の path・line（タスクの行） | 単体 | `reminders.test.ts`（TASK-117） | |
| `notifyRead` の読み書き・14 日で捨てる・壊れた値 | 単体 | `inbox.test.ts`（TASK-118） | |
| `inboxOf`（今日は既読・これからも出す・昨日以前は未読だけ・14 日・`#2`・繰り返し・日跨ぎ） | 単体 | `inbox.test.ts`（TASK-119） | |
| `noticeText`・クリックの配線 | 単体＋レビュー | `reminders.test.ts`（TASK-120） | クリックの実際は実機 |
| 差し込みの中の Tab・Shift+Tab（外のエディタと同じ結果・フォーカスが中に残る・呼ぶ側の md が変わらない） | 実機 E2E | `include-tab.e2e.ts`（TASK-121） | Tab 以外のキーは範囲の外 |
| 見出しの `#` が出ない・題が動かない・H1 の見た目・ヘッダーは「開く ↗」だけ・md の文字で先を変える | 実機 E2E | `editor-20261201.e2e.ts`・`include-head.e2e.ts` の置き換え（TASK-122） | |
| ガントの帯が名前の位置から | 実機 E2E | `gantt-section.e2e.ts` 場面 3a〜3e（TASK-123） | 色の明暗は ganttchart の結合テスト |
| カレンダーの ON の件数 × 日の幅 | 実機 E2E | `calendar-overlap-matrix.e2e.ts`（TASK-123） | 直しは calendar M70 |
| `urgency` の VM・`urgencyRaw`・次の区切りを表に出さない | 単体 | `bridge-dashboard.test.ts`（TASK-124） | |
| `toInboxVM`・`inboxSignature`・コマンド `open-inbox` | 単体 | `bridge-dashboard.test.ts`・`commands.test.ts`（TASK-125） | |
| ビューの切替・リストの DnD・カンバンの DnD・文字の大きさ | 実機 E2E | `dashboard-views.e2e.ts`＋置き換え 3 場面（TASK-126） | ピクセルの見た目は dashboard のデモ E2E |
| 通知の Notice のクリック・通知タブ・既読・保存・1 分ごとの描き直し | 実機 E2E | `inbox.e2e.ts`（TASK-127） | OS 通知は押せない（確認手順 142） |
| 全部を取り込んだ main.js・確認手順 | オーナーの確認 | 確認手順 HTML（TASK-128） | 実機の見た目の受け取り方・OS 通知は人が見る |

## マイルストーン

### M75 通知のクリックで該当の行へ移り、既読を記録し、未読の一覧を計算する

- 目的: 通知 1 件にファイルと行を持たせ、既読の記録・未読の一覧の計算・Notice／OS 通知のクリックを作る（R11・R12 の ext 側の核）。
- issue（この順）: TASK-117 → TASK-118 → TASK-119 → TASK-120
- 難易度: 実装 平均 3.5（117 は 2・118 は 3・119 は 5・120 は 4）／ レビュー 平均 3.75（2・3・5・5）
- 推奨モデル: 117 実装 nemotron（2 回続けて落ちたら Haiku 5.5（medium））／ レビュー Sonnet 5.5（low）。118 実装 Haiku 5.5（medium）／ レビュー Sonnet 5.5（low）。119 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）。120 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（medium）
- 難易度の根拠: 117 は型 2 項目と 3 か所と既存の期待 5 か所。118 は `notified` と同じ作りの保存。119 は `dueReminders` の組み替え（既存 20 件ほどの期待で守る）と 14 件の表。120 は Notice の `noticeEl` と OS 通知の `onclick`（実機は TASK-127）。
- 前提: 3 章の M75 の行。**ビルドしない**。
- 実装の注意: `dueReminders` の戻り・id の規則・並びを変えない（`notifier.ts`・`toNowVM` が使う）。
- 完了の条件: 4 件の受け入れ基準をすべて満たし、レビューで合格。`npm run test:unit`・`npm run check` が通る。
- レビューで見ること: reminders.test.ts の既存の期待が弱められていない（足されただけ）。`inboxOf` の表 14 行が全部ある。クリックが `openAtLine` と `markRead` の両方を呼ぶ。

### M76 実機 E2E: 差し込みの Tab・見出し・ヘッダー・ガントの帯・カレンダーの ON

- 目的: markdownEditor M72〜M74・ganttchart M71・calendar M70 の結果を Obsidian の実機で確かめ、前の実機 E2E を置き換える。Obsidian が Tab を先に奪うか（H2）を確かめる。
- issue（この順）: TASK-121 → TASK-122 → TASK-123
- 難易度: 実装 平均 4.7（121 は 5・122 は 5・123 は 4）／ レビュー 平均 5.3（6・5・5）
- 推奨モデル: 121 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（medium）。122 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）。123 実装 Haiku 5.5（high）（詰まったら Sonnet 5.5（low））／ レビュー Sonnet 5.5（low）
- 難易度の根拠: 121 は外と中の並べ比べ・「直す前」を build なしで取る手順・誰が Tab を取ったかの記録。122 は実機の DOM の測りと既存場面 6 つの置き換えの表。123 は前例のある spec の書き換えと、幅を変える手段の見つけ方。
- 前提: 3 章の M76 の行。
- 実装の注意: 原因が部品（editor・gantt・calendar）にあるときは直さず、task の `## コミュニケーション` に `お知らせ` で書いて止まる。実機 E2E は 1 ファイルずつ。
- 完了の条件: 3 件の AC をすべて満たし、レビューで合格。M76 の最後に実機 E2E の全件が通る（落ちたものは単独で通るか、時刻依存の理由）。
- レビューで見ること: 置き換えの表（前 → 後・理由）が実装メモにあり、確かめの数が減っていない。「直す前」の記録がある。ON の表が calendar M70 の表と同じ。

### M77 緊急度・3 つのビュー・通知タブの配線と実機 E2E

- 目的: `urgency`・`onUrgencyChange`・通知タブを dashboard に配線し、実機で 3 つのビューと通知の流れを確かめる。
- issue（この順）: TASK-124 → TASK-125 → TASK-126 → TASK-127
- 難易度: 実装 平均 5.25（5・5・6・5）／ レビュー 平均 5.25（5・5・6・5）
- 推奨モデル: 124・125・127 実装 Sonnet 5.5（low）／ レビュー Sonnet 5.5（medium）。126 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（medium）
- 難易度の根拠: 124・125 は dashboard・parser の dist の型に合わせる配線（4 ファイル）。126 は本物のマウスのドラッグ 3 通りと既存の場面の置き換え 3 つ。127 は 1 分待ち・Notice の本物のクリック・時刻依存。
- 前提: 3 章の M77 の行（dashboard M69 の dist・parser M66 の dist）。
- 実装の注意: 124・125 はビルドしない。126・127 の main.js は `test:obs` の build（コミットしない）。`SHELF`（`案件/社内システム.md`）は `after` で元に戻す。
- 完了の条件: 4 件の AC をすべて満たし、レビューで合格。M77 の最後に実機 E2E の全件が通る。
- レビューで見ること: 着手前の dist の確かめ（`grep -c`・時刻）の記録。通知が「対象」で絞られていない。置き換えた 3 場面の対応表。`SHELF` が戻っている。

### M78 要望（2026-12-01）の改修を全部取り込んだ main.js と、前回までの未確認の分を含む確認手順

- 目的: 全部取り込んだ `main.js`・確認手順 HTML（項目 128〜143）・確かめ用の md を作る（governance-901 の 8 章）。
- issue: TASK-128
- 難易度: 実装 3 ／ レビュー 4
- 推奨モデル: 実装 Sonnet 5.5（low。オーナーが読む手順のため 1 段上げ）／ レビュー Haiku 5.5（high。データの実在の突き合わせ）
- 難易度の根拠: ビルド 9 回と文書の作成が中心。前回 M65（TASK-116）の差し戻しの原因（1 項目に 2 つの確かめ・手順が指すデータの実在・時刻依存・置き換え表の番号）を AC に入れた。
- 前提: 上の全部。
- 実装の注意: `dist/`・`main.js`・`styles.css`・`scripts/deploy-obsidian-ext.sh` をコミットしない。
- 完了の条件: AC をすべて満たし、レビューで合格。
- レビューで見ること: 手順が指すデータの実在。置き換え表の番号が 3 か所で同じ。1 項目 1 確かめ。0 章が 3 つ以下で質問-601・608・613 を含む。

## 5. どのマイルストーンでも

- 7 か条・署名（`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`）・`main.js`・`styles.css`・`dist/` をコミットに入れないことは AGENTS.md のとおり。`git status --short | head -20` で自分以外の変更（`scripts/deploy-obsidian-ext.sh` など）を触らない。`git add` は名前で。
- オーナーの Vault を読まない・書かない。実機で試すのは `tests/obs-e2e/vault/` だけ。
- 既存の E2E の書き換えは「消して弱めない」。前 → 後の対応を実装メモに 1 行ずつ。
- 実機 E2E のコマンドは AGENTS.md のとおり（`timeout 900 npm run test:obs -- --spec …`）。例外: TASK-121 の「直す前」は build を挟まない `npx wdio run wdio.conf.mts --spec …`。
- 時刻依存の spec（`inbox.e2e.ts` は 0:00〜0:01 と 23:59 に動かさない）の扱いは doc-31 の 5.3 と同じ（単独で通る、または理由を書く）。
- ほかのリポジトリのファイルは直さない。

## 6. 気になること（指揮 AI へ）

1. **task 番号の割り当て**: 依頼文は TASK-118 をクリック・119・120 を既読としたが、横断調査の表（survey 3 章）に従い 117 path/line・118 既読の記録・119 `inboxOf`・120 クリックとした（クリックは既読の記録に依存するため、この順が自然）。
2. **markdownEditor の計画（doc-32）は作成中**（題だけ。M72〜M74 の中身が読めなかった）。名前（`nestedIndentKeymap`・`mw-h1`・`mw-include-fence-line`・`mw-include-label`）は survey に従い、TASK-121・122 の「着手の前に確かめること」で dist を `grep -c` する。食い違えば task の表に実名を書く。
3. **既存の実機 E2E が M67 で落ちる**: `dashboard-board.e2e.ts` 場面 5・`dashboard.e2e.ts` 194・360 行（survey に無かった）。TASK-126 の置き換えに入れたため、TASK-126 の難易度は survey の 5 から 6 に上げた。
4. **緊急度のパネルの行**（markdownEditor TASK-102）は確認手順では項目 133 に含め、別の項目にしない。
5. モックの番号は survey の 12（通知の Notice）を使った（依頼文の「20・21」ではない。parser が 13 を使っているため）。
