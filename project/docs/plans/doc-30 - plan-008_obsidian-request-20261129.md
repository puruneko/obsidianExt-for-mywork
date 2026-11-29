---
id: doc-30
title: plan-008_obsidian-request-20261129
type: other
created_date: '2026-11-29 15:09'
updated_date: '2026-11-29 15:09'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（要望 2026-11-29）

- メタ情報: 状態 active ／ 版 1（2026-11-29）／ 全体の計画 `~/workspace/for-mywork/__workspace/project/docs/plans/doc-33 - plan-006_all-request-20261129.md`（実装の順・ビルドの順の一覧はそちら。この計画を書いた時点ではまだ無い）／ レポート `~/workspace/for-mywork/__workspace/project/docs/specs/20261129/改修プランレポート_20261129.html`（**モック 20 がこのリポジトリ**。設定タブ）／ 前の計画 doc-29 `plan-007_obsidian-request-20261128`

## 0. この計画で直すこと

要望の原文 `__workspace/project/docs/specs/20261129/追加要望.txt` の「# 全体」はこのリポジトリが作る。ほかの要望（editor・calendar・ganttchart・dashboard）は、それぞれのリポジトリが部品を作り、このリポジトリは **設定・データの受け渡し・Obsidian の実機（E2E）での確かめ・全部を取り込んだ main.js と確認手順** を受け持つ。R の番号は横断調査（survey-1129）の 0 章の通し番号。

| 要望（R） | このリポジトリでの中身 | マイルストーン |
|---|---|---|
| R1 calendar・gantt と md の反映が遅い。待ちを早め、設定で変えられるように | 索引がエディタの変更（`workspace.on('editor-change')`）も見張り、保存（`vault.on('modify')`）を待たない。待ちを設定 `refreshDelayMs`（既定 150ms）に | M48（TASK-96・97・99） |
| R2 現在時刻の位置を 1 分に 1 回更新（内部で変数化） | カレンダー・ガントのビューが、分の境目にそろえて 1 分ごと（`NOW_TICK_MS = 60_000`）に `now` を部品へ渡す。日付が変わったら描き直す | M48（TASK-98・99） |
| R15〜R17 持ち越しの欄・日数の印・欄の表示非表示 | 設定 `calendar.showTodo`・`showCarry`・`showAllday`（設定タブ・歯車の小窓）を calendar の props へ。実機で欄と日数の印を確かめる | M52（TASK-100・101） |
| R18・R23 `_その他.md` でガントが出ない・特殊 md の案件の表示非表示 | 特別なファイル（`_その他.md`・`_calendar.md`）でも、開いている・カーソルがあるときはガントに出す。Vault 全体などでは設定 `gantt.showSpecialProjects`（既定 OFF）のときだけ | M54（TASK-102・104・105） |
| R22 ツリーの最上部に md ファイルの階層・設定で表示非表示 | ファイルの行（id `<パス>#file`）を作り、設定 `gantt.showFileRows`（既定 ON） | M54（TASK-103・105） |
| R19〜R21・R24・R25 ガントの操作と見た目 | 実機で Alt＋ホイール（Obsidian でしか分からない）・ハイライトを確かめる | M54（TASK-105） |
| R26〜R29 ダッシュボードの案件タブ | `toProjectVM` で `priority`・`counts`・`props`・`preview` を作る。実機 E2E の置き換え | M56（TASK-106・109） |
| R3〜R14 エディタ | 実機 E2E: 自動ボタンがない・ビューモードでカーソルを置いても位置が動かない・raw の「・」とコピー・差し込みのヘッダー（開く・中身・変える） | M56（TASK-107・108） |
| 全部 | 8 つのライブラリの dist を順に作り直し、`main.js` と確認手順（前回までの未確認の分を含む） | M57（TASK-110） |

## 1. 推奨案で決めたこと（オーナーには聞かず推奨で進める。会話の指示 2026-11-29）

横断調査の推奨をそのまま使う: 質問-401 B（`editor-change` も見張る＋待ちを設定に）・402（既定 150ms、選べる値 50・100・150・200・300・500・1000）・403 B（ビューが 1 分ごとに `update({ now })`）・405（出さない欄へは落とせない）・406 B（parser の opt-in `includeSpecial`・`specialProjects()`）・407（特別なファイルの非表示は Vault 全体・フォルダ・条件にだけ効かせる）・408（見出し 1 より前のタスクはファイルの行の直下）・410（Alt＋ホイール = 横、Shift＋ホイール = 縦）・413 C（dashboard の VM を構造で作る）。

この計画で決めたこと（各 task の「計画 AI の仮定」にも書いた）:

1. **二重の処理を避ける**: エディタの変更で索引に入れた文字を、パスごとに 1 つだけ控える（`fromEditor`）。あとから来た保存（`modify`）で読んだ文字が控えと同じなら、索引に入れず、知らせもしない（TASK-97）。
2. 待ちの間に `modify` が来ても、待ちの表にエディタの文字があれば、それを残す（エディタの方が新しい）。`remove` は上書きする。
3. 1 分ごとの更新は、**索引を読み直さない**（`handle.update({ now })` だけ）。日付が変わったときだけ `refresh()`。カレンダーは、表示の日（`anchorDate`）が古い今日だったときだけ新しい今日に動かす（TASK-98）。
4. ファイルの行は、ガントのどのモード（いまの案件・いま開いているファイル・Vault 全体・フォルダ・条件）でも、`gantt.showFileRows` が ON なら出す（TASK-103）。
5. 特別なファイルの「見出し 1 より前の行」は、`groupsOf` に渡す仮の案件（`line: -1`・`endLine: firstH1Line ?? 行の数`）で、ふつうの案件と同じ関数で作る（TASK-102）。
6. ダッシュボードの `props` は、dashboard の申し送り（doc-28 の「obsidianExt の M56 への申し送り」）のとおり、見出し 1 のメタ行の md の順 → `次の区切り` → `ファイル`。`優先度` は入れない。`preview` の `meta` の `title` は `名前: 値`（`@` なし）（TASK-106）。
7. 実機 E2E の「消して弱めない」置き換え: 既存の場面の期待が新しい既定で変わるもの（ガントの行の数・ダッシュボードの置き場所）は、(a) 設定を前の値にして前の期待のまま残すか、(b) 新しい形の期待に置き換えて対応を実装メモに書く。どちらを使うかは各 task に書いた。
8. survey の M48・M54・M56 の task を分けた（M48 3 → 4・M54 3 → 4・M56 3 → 4）。1 task を Haiku 5.5 が迷わず作れる大きさにするため。マイルストーンの番号・設定キー・型・既定値は変えていない。

## 2. 前提・依存（どの dist を読むか）

| マイルストーン | 前提（合格とビルドが要るもの） | 着手の前の確かめ（`grep -c` が 1 以上） |
|---|---|---|
| M48 | なし（今の dist のまま） | – |
| M52 | calendar M45（TASK-49〜51）の合格と dist | `grep -c "showCarry" ../calendar-for-mywork/dist/types.d.ts` |
| M54 | markdownParser M43（TASK-34・35）の dist、ganttchart M50（TASK-44〜46。M46 の分も含む）の dist、このリポジトリの M52 の合格 | `grep -c "specialProjects" ../markdownParser-for-mywork/dist/index/vault.d.ts`・`grep -c "isFile" ../ganttchart-for-mywork/dist/types.d.ts`・`grep -c "gantt-hl-toggle" ../ganttchart-for-mywork/dist/index.js` |
| M56 | dashboard M55（TASK-30）の dist、markdownEditor M53（TASK-87）の dist、このリポジトリの M54 の合格 | `grep -c "PreviewLineVM" ../dashboard-for-mywork/dist/types.d.ts`・`grep -c "mw-include-head" ../markdownEditor-for-mywork/dist/index.js`・`grep -c "mw-raw-copy" ../markdownEditor-for-mywork/dist/index.js` |
| M57 | 上の全部と、ほかのリポジトリの全マイルストーンの合格 | 上の全部 |

- **同じリポジトリのマイルストーンは並べない**: M48 → M52 → M54 → M56 → M57 の順に 1 つずつ。
- 実機 E2E は 1 ファイルずつ動かし、全件は各マイルストーンの完了の前に 1 回。同じリポジトリで別の AI が実機 E2E を動かさない（ロックで落ちた前例）。
- `npm run test:obs` は中で `npm run build` を動かす（`package.json`）。作られる `main.js`・`styles.css` はコミットしない。**ほかのリポジトリの `npm run build` は M57 だけが動かす**。
- 読むカード（governance-005）: 単体 T2・実機 E2E T4・実施 T5・失敗 T6。

## 3. 仕様の対応表（governance-005 の T1）

| 要件 | 層 | テスト（予定） | 対象外の理由 |
|---|---|---|---|
| `refreshDelayMs` の既定 150・選べる値・範囲外は既定のまま | 単体 | `settings.test.ts`（TASK-96） | |
| 設定タブの「ビューの更新」の欄（ドロップダウン 7 つ） | 実機 E2E | `settings.e2e.ts`（TASK-99） | |
| エディタの変更で待ちのあと索引が変わる・保存を待たない | 単体 | `index-service.test.ts`（TASK-97） | |
| 保存（modify）が同じ文字なら知らせない（二重の処理なし） | 単体 | 同上 | 利用者に見える差がない（T1 の 5b） |
| 待ちが設定の値になる・毎回読む | 単体 | 同上 | |
| エディタで打った予定が 1 秒以内にカレンダー・ガントに出る | 実機 E2E | `refresh-speed.e2e.ts`（TASK-99） | |
| 次の分の境目までの時間・日付が変わったかの判定 | 単体 | `now-tick.test.ts`（TASK-98） | |
| 1 分ごとに時刻の線が動く（カレンダー・ガント） | 実機 E2E | `now-tick.e2e.ts`（TASK-99） | 日付が変わる瞬間は実機で作れない（単体で確かめる） |
| `calendar.showTodo/showCarry/showAllday` の既定・検証・小窓の 8 行・props | 単体 | `settings.test.ts`・`calendar-settings.test.ts`（TASK-100） | |
| 欄を出さない・持ち越しの欄・`n日` の印 | 実機 E2E | `calendar-sections.e2e.ts`（TASK-101） | 見た目の値（px・色）は calendar の結合テスト |
| 特別なファイルの shelf・project モードの行（見出し 1 より前を含む） | 単体 | `bridge-gantt.test.ts`（TASK-102） | |
| ファイルの行・`showFileRows` | 単体 | `bridge-gantt.test.ts`（TASK-103） | |
| Vault 全体・フォルダ・条件の特別なファイルの案件・`showSpecialProjects` | 単体 | `bridge-gantt.test.ts`（TASK-104） | |
| `_その他.md` を開くとガントが出る・ファイルの行・設定・Alt＋ホイール・Shift＋ホイール・ハイライト | 実機 E2E | `gantt-special.e2e.ts`・`gantt-wheel.e2e.ts`・`gantt.e2e.ts`（TASK-105） | |
| `toProjectVM` の `priority`・`counts`・`props`・`preview` | 単体 | `bridge-dashboard.test.ts`（TASK-106） | |
| 自動ボタンがない・ビューモードで位置が動かない・raw の「・」・raw のコピー | 実機 E2E | `editor-20261129.e2e.ts`（TASK-107） | クリップボードは実機でしか分からない |
| 差し込みの薄い枠・ヘッダー・開く・中身・変える | 実機 E2E | `include-mode.e2e.ts`（置き換え）・`include-head.e2e.ts`（TASK-108） | |
| 案件タブの 1 行目・既定の展開・表・プレビュー | 実機 E2E | `dashboard.e2e.ts`（置き換え）・`dashboard-board.e2e.ts`（TASK-109） | 見た目の値は dashboard の結合テスト |
| 全部を取り込んだ main.js・確認手順 | オーナーの確認 | 確認手順 HTML（TASK-110） | 実機の見た目・キーのぶつかりは人が見る |

## マイルストーン

### M48 反映を速くし、現在時刻を 1 分ごとに動かす

- 目的: エディタで書き換えた md が、保存を待たずに設定の待ち（既定 150ms）のあとでビューに出るようにし、カレンダー・ガントの現在時刻の線を 1 分ごとに動かす。
- issue（この順に実装する）: TASK-96 → TASK-97 → TASK-98 → TASK-99
- 難易度: 実装 3（96 は 2・97 は 4・98 は 3・99 は 4。合計 13）／ レビュー 4（97・99 は 5）
- 推奨モデル: TASK-96 実装 nemotron（30 分以内。設定のキー 1 つと単体だけ。2 回続けて落ちたら Haiku 5.5（high））／ TASK-97〜99 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）
- 難易度の根拠: 96 は定型（設定の表に 1 行）。97 は待ちの表と二重の処理の場合分け（単体で全部書ける）。98 はタイマーの純粋な関数と 2 つのビューの同じ形の変更。99 は実機の時間を待つ E2E（固定の待ちを使わない）。
- 前提: なし（今の dist のまま）。
- 実装の注意: 97 は `vault.on('modify')` の今の動きを残したまま足す（エディタで開いていないファイルの書き換えは今までどおり modify で入る）。98 の 1 分ごとの処理は索引を読み直さない。
- 完了の条件: 4 件の受け入れ基準をすべて満たし、レビューで合格。単体の全件・`npm run check`・実機 E2E の全件が通る（時刻に依存する spec は 4.3 のとおり）。
- レビューで見ること: エディタの変更と保存で `notify` が 1 回だけ（単体の「二重にしない」の場面）。1 分ごとの処理がビューを閉じたら止まる（`registerInterval`）。

### M52 カレンダーの欄（今日やる・持ち越し・全日）を設定で出す・出さない

- 目的: calendar M45 の `showTodo`・`showCarry`・`showAllday` を、設定タブ・歯車の小窓から変えられるようにし、実機で持ち越しの欄と日数の印を確かめる。
- issue（この順に実装する）: TASK-100 → TASK-101
- 難易度: 実装 3（100 は 3・101 は 4）／ レビュー 4
- 推奨モデル: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）
- 難易度の根拠: 設定のキー 3 つと受け渡し（前例 `showLineTime` の写し）。E2E は持ち越しの写しを作る前例（`carry-dummy.e2e.ts`）がある。
- 前提: calendar M45 が合格し dist がある（`grep -c "showCarry" ../calendar-for-mywork/dist/types.d.ts` が 1 以上）。M48 が合格している。
- 実装の注意: 「出さない」（設定）と「隠す」（▾・memory `cal.hidden.*`）は別。小窓の行の順は既存の 5 行の後ろに 3 行。
- 完了の条件: 2 件の受け入れ基準をすべて満たし、レビューで合格。
- レビューで見ること: 既存の小窓の 5 行のテストを消さずに 8 行に広げたこと。`views.e2e.ts` の「今日やるに出る」を持ち越しの欄の確かめに強めて置き換えたこと。

### M54 ガントに特別なファイルとファイルの行を出し、実機で操作を確かめる

- 目的: `_その他.md` などでもガントを出し、ツリーの最上部にファイルの行を作り、2 つの設定（`gantt.showFileRows`・`gantt.showSpecialProjects`）を足す。ganttchart M46・M50 の Alt＋ホイール・ハイライトを実機で確かめる。
- issue（この順に実装する）: TASK-102 → TASK-103 → TASK-104 → TASK-105
- 難易度: 実装 4（102 は 4・103 は 4・104 は 3・105 は 5。合計 16）／ レビュー 5（105 は 6）
- 推奨モデル: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）
- 難易度の根拠: 純粋な関数（`bridge/gantt.ts`）の場合分けが中心で単体で書き切れる。ビュー（`GanttView.ts`）の変更は小さい。105 は実機のホイール・修飾キー（Obsidian で効かないことがある）と、既存の E2E の置き換え。
- 前提: markdownParser M43 の dist（`specialProjects`）、ganttchart M50 の dist（`isFile`・`gantt-hl-toggle`）。M52 が合格している。
- 実装の注意: 102〜104 は同じ `src/bridge/gantt.ts` を順に触る（順番を守る）。`toGanttRows` の引数に足す `opts`（`showFileRows`）は 103 で作る。104 の特別なファイルの案件は、行を作る前の案件の選び方（`GanttView.modeFor` と純粋な関数 `specialProjectsFor`）で効かせる。
- 完了の条件: 4 件の受け入れ基準をすべて満たし、レビューで合格。マイルストーンの終わりに「壊して確かめる」（T7 の 6。例: 102 の特別なファイルの分岐を外すと `gantt-special.e2e.ts` が落ちる）。
- レビューで見ること: `projects()` の結果を使うほかのビュー（ダッシュボード・かんばん・カレンダー）が変わっていないこと（`specialProjects()` はガントだけ）。`gantt.e2e.ts` の既存の場面が弱められていないこと。

### M56 ダッシュボードの橋渡しと、エディタ・ダッシュボードの実機 E2E の置き換え

- 目的: dashboard M47・M51・M55 の新しい VM（`priority`・`counts`・`props`・`preview`）を埋め、markdownEditor M44・M49・M53 と dashboard の見た目・操作を実機で確かめる。
- issue（この順に実装する）: TASK-106 → TASK-107 → TASK-108 → TASK-109
- 難易度: 実装 4（106 は 4・107 は 5・108 は 4・109 は 4。合計 17）／ レビュー 5（107 は 6）
- 推奨モデル: 実装 Haiku 5.5（high）／ レビュー Sonnet 5.5（low）
- 難易度の根拠: 106 は parser の結果から VM を作る純粋な関数（単体で書き切れる）。107 は Obsidian の CSS（`.list-bullet`）・クリップボード・カーソルの位置を実機で測る。108・109 は既存の場面の置き換えが中心。
- 前提: dashboard M55 の dist（`PreviewLineVM`）、markdownEditor M53 の dist（`mw-include-head`・`mw-raw-copy`）。M54 が合格している。
- 実装の注意: 落ちた原因が markdownEditor・dashboard にあるときは直さず、task の `## コミュニケーション` に `お知らせ` で書いて止まる（前回の M40 と同じ）。
- 完了の条件: 4 件の受け入れ基準をすべて満たし、レビューで合格。全件の実機 E2E が通る（4.3 の既知の制限を除く）。
- レビューで見ること: 置き換えた場面の対応表（前の場面 → 新しい場面）が実装メモにあり、確かめの数が減っていないこと。

### M57 要望（2026-11-29）の改修を全部取り込んだ main.js と、前回までの未確認の分を含む確認手順

- 目的: 全部を取り込んだ `main.js` と、確認手順 HTML・確かめ用の md を作る（governance-901 の 8 章）。
- issue: TASK-110
- 難易度: 実装 3 ／ レビュー 4
- 推奨モデル: 実装 Sonnet 5.5（low。オーナーが読む手順の品質のため 1 段上げ。前回と同じ）／ レビュー Haiku 5.5（high。データの実在の突き合わせ）
- 難易度の根拠: ビルドと文書の作成が中心。前回 M41（TASK-94）は 3 回のレビューで合格した。差し戻しの原因（1 項目に 2 つの確かめ・手順が指すデータの実在・時刻依存の spec の扱い・置き換え表の番号の食い違い）を受け入れ基準に入れた。
- 前提: 上の全部。ほかのリポジトリの全マイルストーン（M42〜M47・M49〜M51・M53・M55）が合格している。
- 実装の注意: 8 つのライブラリの `dist/` を designTokens → common → markdownParser → markdownEditor → calendar → ganttchart → dashboard → kanban の順に作り直してから、このリポジトリを作る。`main.js`・`styles.css`・`dist/` はコミットしない。
- 完了の条件: 受け入れ基準をすべて満たし、レビューで合格。
- レビューで見ること: 手順が指すデータの実在（governance-106 の 3 章）。置き換え表の番号が、確認手順・レポート・作業依頼の 3 か所で同じ。1 項目 1 確かめ。

## 4. どのマイルストーンでも

### 4.1 決まり

- 7 か条・署名（`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。実行しているモデルの名前に変えない）・`main.js`・`styles.css` をコミットに入れないこと、は AGENTS.md のとおり。オーナーの Vault を読まない・書かない。実機で試すのは `tests/obs-e2e/vault/` だけ。
- 既存の E2E の書き換えは「消して弱めない」。置き換えた場面の対応（前のテスト名 → 新しいテスト名・理由）を実装メモに 1 行ずつ書く。
- ほかのリポジトリのファイルは直さない。

### 4.2 実機 E2E のコマンド（AGENTS.md。`project/tools/e2e.sh` はこのリポジトリでは使わない）

```bash
timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20
timeout 1800 npm run test:obs > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20
```

### 4.3 既知の制限と、時刻に依存する spec の扱い（前回 M41 のレビュー-003 の指摘を、ここで決める）

- 「単独で通った」と書けない時刻依存の spec がある（`meeting.e2e.ts`。Alt+M の既定の時刻と固定の 14:00 の会議メモが重なる時間帯に落ちる）。全件の E2E の受け入れ基準は「**単独で通る、または時刻依存と判定して、その理由（どの時刻の値とどの値が重なるか）を実装メモと確認手順の既知の制限に書く**」とする。
- `now-tick.e2e.ts`（TASK-99）は、1 分の境目を待つ（最長 70 秒）。23:59 に動かすと日付が変わり落ちることがある（時刻依存。上と同じ扱い）。
- 前回から残る既知の制限（doc-32 の「既知の制限」）は、M57 の確認手順の「範囲の外・既知の制限」にそのまま写す。

## 5. 気になること（指揮 AI へ）

1. Obsidian の自動保存の間隔（survey の推測: 約 2 秒）は確かめていない。TASK-99 の実装メモに、打ってからカレンダーに出るまでと、ファイルが保存されるまでの時間を記録させる（受け入れ基準にはしない。揺れるため）。
2. `editor-change` で、Obsidian が開いているエディタの差し込みの中（markdownEditor の自前のエディタ）は知らせない（survey 5.7）。差し込み元のファイルの変更は、今までどおり保存（modify）のあと。
3. ダッシュボードの置き場所（パス）を押してファイルを開く動きは、dashboard の計画（doc-28 の仮定 5・TASK-24）でなくなる。実機 E2E の該当の場面（`dashboard.e2e.ts` の「1（AC4）」）は、表の「ファイル」の行の値の確かめと、案件名を押して開く場面（既存）に置き換える（TASK-109）。
