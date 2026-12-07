---
id: doc-34
title: plan-012_obsidian-pickup-request-20261207
type: other
created_date: '2026-12-07 15:20'
updated_date: '2026-12-07 15:34'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（要望 2026-12-07 ピックアップ・会議のコマンドの削除）

- メタ情報: 状態 active ／ 版 1（2026-12-08）／ 前の計画 doc-33（plan-011_obsidian-request-20261207） ／ 全体の計画 `~/workspace/for-mywork/__workspace/project/docs/plans/doc-39 - plan-009_all-request-20261207.md`（読むだけ）／ 要望 `~/workspace/for-mywork/__workspace/project/docs/specs/20261207/要望.txt` の「## editor」2 つ目（会議のコマンドパレット）・4 つ目（ピックアップ）／ モック `~/workspace/for-mywork/__workspace/project/docs/specs/20261207/mock-dashboard-20261207.html`（21〜24）／ 関連 parser doc-29（M89）・dashboard doc-30（M90）・editor doc-35（M91）

## 0. この計画で直すこと

| 要望 | 直す中身 | マイルストーン・task |
|---|---|---|
| ピックアップ（エディタ → ダッシュボードのタブへ DnD。案件タブと同じカード。並べ替え・削除・クリックで md へ） | parser の `listPickups` を VM にしてダッシュボードへ渡す・コマンド「ピックアップの一覧を開く」 | M92・TASK-136 |
| 〃（並べ替え・削除） | `onPickupReorder` → `renumberPickups`、`onPickupRemove` → `@pickup` の行を消す | M92・TASK-137 |
| 〃（落とし先） | `onPickupDrop` → 覚えたドラッグの行の持ち主に `@pickup: 最大＋1` を 1 回の変更で書く | M92・TASK-138 |
| 会議開始のプリセットを、新規ファイルでなく・コマンドパレットに出さない | コマンド「会議を始める」（Alt+M）を消す（会議の行の右クリック「会議メモを作る」は残す） | M93・TASK-139 |
| 実機の確かめ | ピックアップの全部の道の実機 E2E（1 spec） | M93・TASK-140 |
| 確認手順 | 項目 170〜178 と確かめ用の md | M93・TASK-141 |

エディタ側（##raw・会議プリセットの挿入・include・Ctrl+Space の推奨プロパティ）は別の計画 AI の分（markdownEditor の M84〜M88。ext 側に必要な配線があれば、その計画 AI が別に書く）。**ピックアップの「エディタの取り出し側」には、エディタに新しいコードを足さない**（既存の `registerDragMemory` が選んだ文字のドラッグを覚えている。仮定-X7）。

## 1. 決まっていること（この計画で決めた。変えない）

| 何 | 決め |
|---|---|
| id | ダッシュボードのカードの id は `taskKey(path, line)`（`<パス>#<行>`。既存。`parseTaskKey` で戻す） |
| 一覧 | `toPickupVM(index)` ＝ `listPickups` の順（order → path → line）。題が空なら `（題なし）`。`buildProps` で `pickup` を渡す。「対象」の絞り込みは掛けない（仮定-X1） |
| コマンド | `open-pickup`「ピックアップの一覧を開く」（scope app・キーなし）→ `openDashboard('pickup')` |
| 並べ替え | `onPickupReorder(ids)` → `renumberPickups(index, pickupRefsOf(ids))` → パスごとに `applyToFile`。書いたあと必ず `refresh()` |
| 削除 | `onPickupRemove(id)` → 現在の文字を読み → `pickupOwnerAt(doc, line)` → `setProperty(doc, owner, 'pickup', null)`。番号は詰めない（仮定-X3） |
| 落とし先 | `onPickupDrop()` → `plugin.dragMemory`（既存）→ `decidePickupDrop` → `applyToFile`（1 回の変更。Ctrl+Z 1 回で戻る）。持ち主はタスク・リスト・見出し（全レベル）。すでに有効な `@pickup` があれば知らせて何も書かない。日時ヘルパーは開かない |
| 知らせの文 | 「ピックアップに足しました」「すでにピックアップに入っています」「タスク・リスト・見出しの行を選んでください」「エディタで文字を選んで、そのままドラッグしてください」 |
| 会議 | `start-meeting`（Alt+M）を `COMMAND_DEFS`・`APP_COMMANDS`・`startMeeting` から消す。会議の行の右クリック「会議メモを作る」（`createMeetingNote`）・コマンド「会議メモを置くフォルダを変える」は残す |

## 2. 計画 AI の仮定（オーナーに聞かずに推奨で決めた）

| 番号 | 仮定 | 理由 |
|---|---|---|
| 仮定-X1 | ピックアップの一覧は「対象」（スコープ）で絞らない | 通知タブと同じ。置いておいた物を見失わないための面 |
| 仮定-X2 | 落としたときにロック（`@EVENT_LOCK`）を見ない | `@pickup` は予定の日時を書かない。ロックは日時を守るもの |
| 仮定-X3 | ✕（削除）で他の持ち主の番号を詰めない。並べ替えのときだけ 1 から詰め直す | 他の持ち主の md を書き換えない（1 か所の変更）。表示は昇順なので穴があっても並びは正しい |
| 仮定-X4 | 落としたあと、ダッシュボードのタブは切り替えない（知らせだけ出す） | 落とし先は「タブ」なので、利用者はタブを押して見る。勝手に画面を切り替えない |
| 仮定-X5 | 会議の行の右クリック「会議メモを作る」は残す | 要望は「会議開始用のプリセット」（Alt+M）。md の会議の行からメモのファイルを作る別の機能は対象外 |
| 仮定-X6 | `open-pickup` にホットキーを付けない | 通知（`open-inbox`）と同じ。キーはオーナーが Obsidian の設定で付けられる |
| 仮定-X7 | ドラッグ元は既存の `registerDragMemory`（選んだ文字のドラッグ）のまま。エディタに専用の取っ手を作らない | カレンダー・ガントと同じ操作。見出し・タスク・リストのどの行も「その行の文字を選んでドラッグ」で足りる |
| 仮定-X8 | 同じ持ち主を重ねて落としたときは、知らせだけ（番号は変えない） | 重複を作らない。並べ替えは取っ手 |

## 3. 前提・依存・順番

- **M92 の前提**: parser M89（`listPickups`・`nextPickupOrder`・`renumberPickups`・`pickup` プロパティの `dist`）・dashboard M90（`Tab` の `'pickup'`・`onPickup*` の `dist`）。各 task の「着手の前に確かめること」で `grep -c` で確かめる（0 なら止める）。
- **M93 の TASK-140 の前提**: editor TASK-116（`dist`。M84〜M88 の後）。ビルドは TASK-140 の最初の 1 回だけ（`npm run build`）。
- 順番: M89（parser）→ M90（dashboard。parser と並行してよい）→ M91 の TASK-115（parser のビルドの直後）→ M92（TASK-136 → 137 → 138）→ M93（TASK-139 → 140 → 141）。TASK-139 は他と独立（M92 の前でもよい）。
- `main.js`・`styles.css`・`dist/` はコミットしない（オーナーの未コミットがある）。`git add` は名前で。
- 読むカード（governance-005）: T0・T2（単体）・T4・T6（実機 E2E）。

## 4. 仕様の対応表（T1）

| 要件 | 層 | テスト（予定） | 対象外の理由 |
|---|---|---|---|
| `toPickupVM`（種類・題・id・並び・空） | 単体 | `bridge-dashboard.test.ts`（TASK-136） | |
| `open-pickup` | 単体 | `commands.test.ts`（TASK-136） | |
| `pickupRefsOf`・`pickupOwnerAt`・並べ替えと削除の書き込み | 単体 | `pickup.test.ts`（TASK-137） | |
| `decidePickupDrop`（持ち主・すでに有り・無効・raw・記憶なし） | 単体 | `pickup-drop.test.ts`（TASK-138） | |
| 落とす・並べ替える・クリック・✕・Ctrl+Z | 実機 E2E | `pickup.e2e.ts`（TASK-140） | |
| `start-meeting` が消えた | 単体・実機 E2E | `commands.test.ts`・`meeting.e2e.ts`・`folders.e2e.ts`（TASK-139） | |
| 本物のマウスでのエディタ → ダッシュボードのドラッグ | オーナーの確認 | 確認手順 170〜176（TASK-141） | WebDriver で OS のドラッグを再現できない（`dispatchEvent` で代用） |
| 見た目（カード・枠・ライト／ダーク） | dashboard のデモ E2E・オーナーの確認 | doc-30・確認手順 172 | このリポジトリの責任でない |

## マイルストーン

### M92 ピックアップをダッシュボードと md に配線する

- **目的**: `@pickup` を VM にしてダッシュボードへ渡し、並べ替え・削除・エディタからの落とし先を md に書く。
- **issue と順**: TASK-136（VM・コマンド）→ TASK-137（並べ替え・削除）→ TASK-138（落とし先）。
- **難易度**: 実装 3・3・4（平均 3.3）／ レビュー 3・4・4。
- **推奨モデル**: TASK-136 は Haiku 5.5（medium）か Nemotron（`--auto`・30 分以内・同時 1 つ。git の checkout/restore/stash/reset/clean 禁止を依頼文に書く）／ TASK-137 は Haiku 5.5（medium）／ TASK-138 は Sonnet 5.5（low）。レビューは Haiku 5.5（medium・high）〜Sonnet 5.5（low）。
- **難易度の根拠**: 通知タブの配線（M75・M77）と `changeUrgency`・`decideDrop` が見本。TASK-138 は持ち主の決め方の場合分けに判断が要る。
- **前提**: parser M89・dashboard M90 の `dist`。
- **実装の注意**: 書き込みは `applyToFile` だけ（Ctrl+Z で戻る）。`finally` で `refresh()`（部品は並びを受けた側が差し替えるまで戻さない）。カレンダー・ガントの `handleExternalDrop`・`decideDrop` を変えない。
- **完了の条件**: 3 つの task が Done。`npm run check`・`npm run test:unit` が 0。実機 E2E は M93。
- **レビューで見ること**: 表の期待値と単体テストの対応・書き込みが `applyToFile` 経由・`ownerOfLine`（日時用）と `pickupOwnerOfLine`（ピックアップ用）が別・既存の外部ドロップのテストが置き換えなし・署名。

### M93 会議のコマンドを消し、ピックアップの実機 E2E と確認手順を作る

- **目的**: 「会議を始める」を消す。ピックアップの全部の道を実機で確かめ、オーナーの確認手順を足す。
- **issue と順**: TASK-139（会議のコマンド）→ TASK-140（実機 E2E。M92 の後）→ TASK-141（確認手順）。TASK-139 は M92 の前でもよい。
- **難易度**: 実装 4・5・2（平均 3.7）／ レビュー 4・5・3。
- **推奨モデル**: TASK-139 は Sonnet 5.5（low）／ TASK-140 は Sonnet 5.5（medium）／ TASK-141 は Haiku 5.5（medium）か Nemotron。レビューは Haiku 5.5（high）／ Sonnet 5.5（low）／ Haiku 5.5（medium）。
- **難易度の根拠**: TASK-139 は実機 E2E 2 つの置き換え。TASK-140 は実機のドラッグ・Notice・Ctrl+Z をまたぐ長い spec。TASK-141 は文の写し。
- **前提**: M92 が Done。editor TASK-116（`dist`）。
- **実装の注意**: 実機 E2E は 1 ファイルずつ・同時に動かさない・`main.js` は TASK-140 の最初の 1 回だけ作り直す。E2E で見つけた製品の不具合は、直さず `## コミュニケーション` に書く。確認手順は 170 番台（別の計画 AI の 161〜169 と重ねない）。
- **完了の条件**: 3 つの task が Done。`pickup.e2e.ts` が単独で 0 failing。全件の実機 E2E を最後に 1 回（落ちた既知の spec は理由つき）。確認手順に項目 170〜178。
- **レビューで見ること**: E2E が本当に `@pickup` の文字を見ている・`meeting.e2e.ts`・`folders.e2e.ts` の置き換えで主張が弱まっていない（対応表）・確認手順の既存の項目が変わっていない・署名。
