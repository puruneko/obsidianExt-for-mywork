---
id: doc-35
title: plan-013_obsidian-request-20261209
type: other
created_date: '2026-12-09 04:08'
updated_date: '2026-12-09 04:22'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（要望 2026-12-09 ビルド日時・ガント・ダッシュボードの配線）

- メタ情報: 状態 active ／ 版 1（2026-12-09）／ 前の計画 doc-34（plan-012_obsidian-pickup-request-20261207）／ 全体の計画 `~/workspace/for-mywork/__workspace/project/docs/plans/doc-41 - plan-010_all-request-20261209.md`（読むだけ）／ 要望 `~/workspace/for-mywork/__workspace/project/docs/specs/20261209/要望.txt` の「その他」と「ganttchart」「dashboard」／ モック `~/workspace/for-mywork/__workspace/project/docs/specs/20261209/mock-gantt-20261209.html`・`mock-dashboard-20261209.html`

## 0. この計画で直すこと

| 要望 | 直す中身 | マイルストーン・task |
|---|---|---|
| obsidianExt のビルドのとき、マニフェストの説明文にビルドの日時を入れる（バージョン番号でも可） | `npm run build` の最後に `scripts/stamp-manifest.mjs` が `manifest.json` の `description` の末尾に「（ビルド YYYY-MM-DD HH:MM）」を入れる。`version` は変えない | M103・TASK-145 |
| dashboard: 案件タブの案件情報のファイル表示は不要 | `projectProps` が「ファイル」の行を作らない | M104・TASK-146 |
| dashboard: 案件のカンバンは優先度でレーン分け | `onPriorityChange` を受けて md の `@優先度` に書く（落とした 1 件だけ） | M104・TASK-147 |
| ganttchart: sticky・今日ボタン・スクロールバー・週月の目盛り | ガントの `dist`（M100・M101）を読む。ext のコードの変更はなし。実機 E2E で確かめる | M104・TASK-148 |
| dashboard の実機 E2E | 緊急度のレーン・「ファイル」の行を前提にした実機 E2E を置き換える | M104・TASK-149 |
| 確認手順 | 項目 200〜208 と確かめ用の md | M104・TASK-150 |

**A の計画 AI（markdownEditor・markdownParser。マイルストーン M95〜M99）が ext にも task を作る場合がある**（include 内の Ctrl+L・キーの変更 Alt+X/C/Q の ext 側）。その task とこの計画の task は、同じ `main.js` を作り直す・同じ実機の Obsidian を使うので、**実機 E2E は同時に動かさない**（`ps -eo args | awk '/[w]dio run/'` が空のとき）。確認手順の項目は、A は 184〜199、この計画は 200〜208。

## 1. 決まっていること（この計画で決めた。変えない）

| 何 | 決め |
|---|---|
| ビルド日時 | `manifest.json` の `description` の末尾に `（ビルド 2026-12-09 15:30）`（実行した計算機の地方時・分まで）。`npm run build` の最後（`build-styles.mjs` の後）に `node scripts/stamp-manifest.mjs`。付け直しは古い印を消して 1 つだけ。`version`・`id`・ほかのキーと順は変えない。環境変数 `MYWORK_BUILD_TIME`（ISO の日時）で日時を決められる（確かめ用）。不正な値は書かず終了コード 1 |
| コミット | **`manifest.json` はコミットに入れない**（`main.js`・`styles.css`・`dist/` と同じ。オーナーの `scripts/deploy-obsidian-ext.sh` が `git add main.js styles.css manifest.json` して「user commit」を作る。そのスクリプトは触らない） |
| 案件の表 | `projectProps` は「ファイル」の行を作らない（`location` は変えない） |
| 優先度の書き込み | `onPriorityChange(id, priority \| null)` → 案件を引き直し → `setProperty(doc, { heading }, 'priority', priorityRaw(priority))`（null は行を消す）→ `applyToFile` → `refresh()`。**ほかの案件は振り直さない**。不正な値（0・負・小数・NaN）は書かず描き直す。`urgencyRaw`・`changeUrgency` は削除 |
| ガント | ext のコードは変えない（`createGantt` の props は同じ）。`dist` の再ビルドと実機 E2E のみ |
| 実機 E2E | `gantt-sticky.e2e.ts`（新規 1 本）・`manifest.e2e.ts`（新規）・`dashboard-views.e2e.ts` ⑤〜⑨ と `dashboard-board.e2e.ts` 場面 5 の置き換え |
| 確認手順 | 既存の `ユーザ動作確認用/実機確認20261201_確認手順_20261201.html` に項目 200〜208 を足す（新しい HTML を作らない）。確かめ用の md は `ユーザ動作確認用/vault2/` |

## 2. 計画 AI の仮定（オーナーに聞かずに推奨で決めた）

| 番号 | 仮定 | 理由 |
|---|---|---|
| 仮定-X-M1 | ビルド日時は `description` に入れる（`version` でなく） | `version` は Obsidian・BRAT などが更新の判定に使う。ビルドごとに変えると「更新あり」の判定や、前の版との比べが乱れる。`description` は表示だけ |
| 仮定-X-M2 | 日時は実行した計算機の地方時・分まで。書式は `（ビルド YYYY-MM-DD HH:MM）` | 日本語の説明文の末尾に自然に付く。秒まで入れると、同じ分の 2 回のビルドで差分が出ないことの利点（git の差分が減る）がなくなる |
| 仮定-X-M3 | `manifest.json` はコミットしない（ビルドのたびに変わるため）。リポジトリに入る値は、オーナーのスクリプトが決める | 元からオーナーのスクリプトが `main.js` などと一緒にコミットしている。AI のコミットに入れると、作業ごとに 1 行の差分が混ざる |
| 仮定-X-P1 | カンバンで落とした案件だけ `@優先度` を書き、ほかの案件を振り直さない | dashboard 仮定-D-P3 のとおり。振り直しはカード・リストの並べ替え（`onReorder`）の仕事 |
| 仮定-X-P2 | 同じ番号が複数の案件に付いてよい（`@優先度` の lint が重複を警告しないことを TASK-147 で確かめる。警告するなら、そのまま進めて実装メモに書く） | カンバンのレーンは値ごとなので、同じ値が並ぶのが普通 |
| 仮定-X-G1 | ガントの Ctrl＋ホイールが Obsidian に奪われて実機 E2E で再現できないときは、実機 E2E から外し、確認手順 204 に回す | 実機 E2E で見つけた製品側の問題は直さず記録する決まり。確認手順が代用する |

## 3. 前提・依存

- ganttchart M100・M101（`dist`。TASK-58 の後）・dashboard M102（`dist`。TASK-49 の後）が前提なのは、**TASK-147（型）・TASK-148・TASK-149**。TASK-145（ビルド日時）・TASK-146（`projectProps`）は独立で先に行ってよい。
- 各 task の「着手の前に確かめること」で `dist` の新しさ（`[ dist/index.js -nt src/styles.css ]`・`grep -c <新しい名前> dist/…`）を確かめる。
- ビルド（`npm run build`）は TASK-145（確かめ）と TASK-148（最初の 1 回）。`main.js`・`styles.css`・`manifest.json`・`dist/` はコミットしない。
- 実機 E2E は 1 本ずつ（`timeout 900 npm run test:obs -- --spec tests/obs-e2e/<ファイル> > /tmp/ai-obs.log 2>&1; echo "終了コード $?"; grep -E "passing|failing|Error" /tmp/ai-obs.log | tail -20`）。全件は M104 の最後に 1 回。**動かす前に `ps -eo args | awk '/[w]dio run/'` が空**。
- 読むカード（governance-005）: T0・T2・T4（実機）・T5・T6。

## 4. 仕様の対応表（T1）

| 要件 | 層 | テスト（予定） | 対象外の理由 |
|---|---|---|---|
| 印の付け方・付け直し・場合分け | 単体 | `tests/unit/stamp-manifest.test.ts`（TASK-145） | |
| build の出力の `manifest.json` に印・`version` 不変 | 単体 | `tests/unit/build.test.ts`（TASK-145） | |
| Obsidian が読む説明に印 | 実機 | `manifest.e2e.ts`（TASK-145） | |
| 「ファイル」の行を作らない | 単体 | `bridge-dashboard.test.ts`（TASK-146） | |
| `priorityRaw`・`isPriorityValue` | 単体 | `bridge-dashboard.test.ts`（TASK-147） | |
| カンバンから md の `@優先度` への書き込み | 実機 | `dashboard-views.e2e.ts` ⑤〜⑨・⑨b（TASK-149） | `DashboardView` は Obsidian が要る |
| 案件の表の行 | 実機 | `dashboard-board.e2e.ts` 場面 5（TASK-149） | |
| sticky・今日・週月・つまみの保持 | 実機 | `gantt-sticky.e2e.ts`（TASK-148） | 本物のマウスでのつまみ・Ctrl＋ホイールが奪われる場合は確認手順 203・204 |
| 見た目・感触 | オーナーの確認 | 確認手順 200〜208（TASK-150） | |

## マイルストーン

### M103 ビルド日時を manifest の description に入れる（m-48）

- 目的: ビルドのたびに `manifest.json` の `description` に日時の印を入れ、どのビルドが Obsidian に入っているか見分けられるようにする。
- issue: TASK-145。
- 難易度: 実装 2／ レビュー 3。推奨モデル: 実装 Haiku 5.5（medium）／ レビュー Haiku 5.5（high）。
- 難易度の根拠: 小さなスクリプト 1 つ（コードを本文に書いた）・単体テスト・実機 1 本。判断は仮定-X-M1〜M3 で済んでいる。
- 前提: なし（独立。M104 の前でも後でもよい）。
- 実装の注意: `manifest.json`・`main.js`・`styles.css` をコミットに入れない。`scripts/deploy-obsidian-ext.sh`（オーナーの未コミット）を触らない。`npm run build` は task の確かめで使ってよい。
- 完了の条件: 受け入れ基準を満たし、レビューで合格。`npm run check` が 0 error。
- レビューで見ること: 付け直しで印が 1 つ・`version` が変わらない・`manifest.json` がコミットに入っていない・オーナーのスクリプトが変わっていない・実機の確かめが本当に `app.plugins.manifests` を読んでいる。

### M104 ガント・ダッシュボードの配線・実機 E2E・確認手順（2026-12-09）（m-49）

- 目的: 案件の表の「ファイル」の行を作らない・カンバンの落とし先を `@優先度` に書く。ガントの sticky・今日ボタン・スクロールバー・週月の目盛りと、ダッシュボードの変更を、実機 E2E と確認手順で確かめる。
- issue（この順）: TASK-146 → TASK-147 → TASK-148 → TASK-149 → TASK-150（148 と 149 は入れ替えてよい。実機は同時に動かさない）。
- 難易度: 実装 2・3・5・4・2（平均 3.2）／ レビュー 2・3・5・4・2（平均 3.2）。
- 推奨モデル: TASK-146 実装 Nemotron か Haiku 5.5（low）／ レビュー Haiku 5.5（medium）。TASK-147 実装 Haiku 5.5（medium）／ レビュー Haiku 5.5（high）。TASK-148 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（medium）。TASK-149 実装 Sonnet 5.5（medium）／ レビュー Sonnet 5.5（low）。TASK-150 実装 Nemotron か Haiku 5.5（medium）／ レビュー Haiku 5.5（medium）。
- 難易度の根拠: 146 は 1 行の削除。147 は 1 メソッドの置き換え。148 は実機でスクロール・ホイール・位置を読む長い spec。149 は既存の実機 E2E の置き換え。150 は文の写し。
- 前提: ganttchart M100・M101・dashboard M102 が Done で `dist` がある（TASK-147・148・149）。TASK-146 は独立。
- 実装の注意: 実機 E2E は 1 本ずつ・同時に動かさない・`main.js` は TASK-148 の最初の 1 回だけ作り直す。既存の spec は「消して弱めない」（置き換えの前 → 後を実装メモに）。E2E で見つけた製品の不具合は、直さず `## コミュニケーション` に書く。確認手順は 200 番台（A の 184〜199 と重ねない）。
- 完了の条件: 5 件の受け入れ基準を満たし、レビューで合格。各 E2E が単独で 0 failing。全件の実機 E2E を最後に 1 回（落ちた既知の spec は理由つき）。`npm run check`・`npm run test:unit` が 0。確認手順に項目 200〜208。
- レビューで見ること: E2E が本当に md の文字（`@優先度`）を読んでいる・置き換えで確かめが弱まっていない（対応表）・ほかの案件の `@優先度` が変わらない・確認手順の既存の項目（128〜183）が変わっていない・`manifest.json`・`main.js`・`styles.css` がコミットに入っていない・署名。

## どのマイルストーンでも

- 7 か条・署名（`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`）は AGENTS.md のとおり。`main.js`・`styles.css`・`manifest.json`・`dist/` はコミットに入れない。push しない。
- オーナーの未コミットの変更（`scripts/deploy-obsidian-ext.sh`）は触らない・戻さない。`git add -A`・`git add .`・`commit -a`・`git checkout`・`git restore`・`git stash`・`git reset` を使わない。
- Opus は使わない。Nemotron を使う task は依頼文に git の checkout/restore/stash/reset/clean 禁止を書く。
