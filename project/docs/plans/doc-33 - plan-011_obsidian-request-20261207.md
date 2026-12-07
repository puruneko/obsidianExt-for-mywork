---
id: doc-33
title: plan-011_obsidian-request-20261207
type: other
created_date: '2026-12-07 01:45'
updated_date: '2026-12-07 02:30'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（要望 2026-12-07）

- メタ情報: 状態 active ／ 版 1（2026-12-07）／ 前の計画 doc-32 `plan-010_obsidian-request-20261201`（M75〜M78）／ markdownEditor の計画 doc-33 `plan-011_editor-request-20261207`（M79〜M81）／ モック: markdownEditor のモック断片の **モック 14〜17**（モック 17 が DnD）

## 0. この計画で直すこと

| 要望 | 直す中身 | task |
|---|---|---|
| エディタからカレンダー・ガントへタスクを DnD したとき、自動で日時ヘルパーが出る仕様を廃止 | **実装の場所は、このリポジトリの `src/obsidian/external-drop.ts` の `handleExternalDrop`**（確定。`grep -n "openDatePicker" src/obsidian/external-drop.ts` が 67 行あたり。calendar・ganttchart・markdownEditor は `onExternalDrop` の位置を渡す・日時ヘルパーの部品を持つだけで、「落としたら開く」はここだけ）。廃止するのは「落としたあとの日時ヘルパーの自動の起動」と、それに付く**取消（Esc で書いた値を戻す）・「落とした日時を戻せませんでした」の知らせ・続けて落とすときの先のヘルパーの取消**。**残す**のは、落とした位置の日時を持ち主の `@実施日時` に 1 回の変更で書くこと（値の決め方 `dropValueOf`・`decideDrop` の 3 つの知らせは同じ）。日時を直す入口は今ある Ctrl+Space（日時を変える）・Ctrl+Shift+Space・日時のクリック。書いた値の取り消しは通常の Ctrl+Z 1 回（1 回の変更のため） | TASK-130 |
| （editor の M79〜M81 の実機の確かめ） | ソースモードの差し込み・「参照先変更」・Ctrl+Space の「差し込み」は、Obsidian の実機でしか分からないもの（左端の揃い・入力欄の CSS・キーの奪い合い）があるので、実機 E2E の層を足す | TASK-132・133・134 |
| （落としの実機 E2E の置き換え） | `external-drop.e2e.ts` のヘルパー前提の場面を、置き換えの表どおりに書き換える（消して弱めない） | TASK-131 |
| （確認手順） | オーナーが実機で確かめる確認手順を 1 つ足す | TASK-135 |

**今までの決まりを変える所**: spec doc-20 の 1.14「落とすと日時ヘルパーを開き、取消で戻す」（M23 の TASK-78。2026-11-25）→ 廃止（TASK-130）。

## 1. 推奨案で決めたこと（計画 AI の仮定）

1. DnD で**書く**ことは続ける（要望は「日時ヘルパーが出る」の廃止。落とした位置の日時を書くのが DnD の目的）。ヘルパーがなくなるので、取り消しは通常の Ctrl+Z。
2. 落としたあと、エディタのタブを前に出し（今のまま `openAtLine`）、カーソルを持ち主の行の終わりに置いてフォーカスする（今のヘルパー起動の前の動きのまま。変えない）。
3. 実機の確かめ（TASK-132〜134）は、editor の dist（TASK-112 の build 後）と、このリポジトリの main.js の**ビルド 1 回**（TASK-131 の最初。特例。コミットしない）を使う。
4. wdio の実機 E2E は同時に 1 つだけ（`ps -eo pid,args | grep "[w]dio run" | wc -l` が 0）。

## 2. 前提・依存

- editor の M79〜M81（特に **TASK-112 の dist**。`ls ../markdownEditor-for-mywork/dist/include/placement.d.ts ../markdownEditor-for-mywork/dist/include/retarget.d.ts`・`grep -c "mw-include-retarget" ../markdownEditor-for-mywork/dist/index.js` が 1 以上）が済んでから M83。M82 は editor に依存しない。
- 前の計画（doc-32）の M76（TASK-121〜123。差し込みのヘッダーの「開く ↗」だけの実機の場面）・M78（TASK-128。確認手順と main.js）が済んでいる前提。M76 が済んでいないと、`include-head.e2e.ts` の場面 1 が古い（「▾ 中身」「変える」を期待）。その場合 TASK-132 は TASK-122 の後に動かす。
- `main.js`・`styles.css`・`dist/`・`scripts/deploy-obsidian-ext.sh` はコミットしない（オーナーの未コミット。触らない）。

## 3. 仕様の対応表（governance-005 の T1）

| 要件 | 層 | テスト（予定） | 対象外の理由 |
|---|---|---|---|
| 落としても日時ヘルパーが開かない・書く値は同じ・Ctrl+Z 1 回で戻る | 実機 E2E | `external-drop.e2e.ts`（置き換え。TASK-131） | |
| 書く値・持ち主・3 つの知らせ | 単体 | `external-drop.test.ts`（変えない。TASK-130 で通ることを確かめる） | |
| ソースモードで差し込みの部品が出る・左端の揃い・矢印キー | 実機 E2E | `include-mode.e2e.ts`（置き換え）・`include-source.e2e.ts`（新。TASK-132） | |
| 参照先変更（ボタン・入力欄の CSS・Enter・Ctrl+Z・IME 以外のキー） | 実機 E2E | `include-reference.e2e.ts`（新。TASK-133）・`include-head.e2e.ts`（置き換え） | IME の変換は WebDriver で再現できない → 確認手順 |
| Ctrl+Space の「差し込み」 | 実機 E2E | `keys-space.e2e.ts`（追記。TASK-134） | Obsidian 自身の `[[` 候補は記録だけ（AC にしない） |
| オーナーの目視 | 確認手順 | TASK-135 | |

## マイルストーン

### M82 エディタからカレンダー・ガントへ落としたとき、日時ヘルパーを自動で開かない

- 目的: `handleExternalDrop` から日時ヘルパーの起動・取消・知らせ・続けて落とす処理を外し、spec を直す。
- issue: TASK-130
- 難易度: 実装 3／レビュー 4
- 推奨モデル: 実装 Haiku 5.5（high）／レビュー Sonnet 5.5（medium）
- 難易度の根拠: 消す処理が中心で、残す動き（書く・タブを前に・カーソル）が決まっている。E2E の置き換えは TASK-131。
- 前提: なし（editor に依存しない）。ビルドしない。
- 完了の条件: 受け入れ基準を満たしレビュー合格。単体・型が通る。
- レビューで見ること: モック 17 との差。`openDatePicker`・`cancelOverlays`・`lastRevert`・`openedBy`・`MSG_CANNOT_REVERT` の使い残しがない（型で確かめ、E2E で「ヘルパーが開かない」を確かめるのは TASK-131）。書く動き（1 回の変更・3 つの知らせ）が変わっていない。

### M83 実機 E2E: ソースモードの差し込み・参照先変更・Ctrl+Space の差し込み・落としの置き換え

- 目的: editor の M79〜M81 と M82 を、Obsidian 実機で確かめ、確認手順を足す。
- issue（この順）: TASK-131 → TASK-132 → TASK-133 → TASK-134 → TASK-135
- 難易度: 実装 4.6（131 は 5・132 は 5・133 は 5・134 は 4・135 は 3）／レビュー 4.4
- 推奨モデル: 131 Sonnet 5.5（low）・132 Sonnet 5.5（medium）・133 Sonnet 5.5（medium）・134 Sonnet 5.5（low）・135 Haiku 5.5（medium）／レビュー 131 Sonnet 5.5（low）・132・133 Sonnet 5.5（medium）・134 Sonnet 5.5（low）・135 Sonnet 5.5（low）
- 難易度の根拠: 実機の DOM・キー・CSS の揃いが主で、デモで通っても実機で外れた前例（20261129 の縦線 12px・`box-sizing`）があるため、数値で測って記録する場面を AC にしている。131 は 15 場面ほどの置き換えだが機械的。
- 前提: editor TASK-112 の dist・M82・前の計画の M76・M78。ビルド（main.js）は TASK-131 の最初に 1 回だけ（特例。コミットしない）。実機 E2E は同時に 1 つだけ。
- 完了の条件: 各 spec が単独で通り、最後に全件 1 回（TASK-135）。確認手順が実在する md・ボタンを指す。
- レビューで見ること: 置き換えの表（消して弱めていないか）。実機の測定値（左端の差・入力欄の計算値）が実装メモにあるか。確認手順の手順が実在する名前を指すか。

## どのマイルストーンでも

- 7 か条・署名（`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`）。`git checkout`・`restore`・`stash`・`reset`・`clean` を使わない。`git add` は名前で。
- 既存の実機 E2E の書き換えは「消して弱めない」。置き換えの対応を実装メモに表で書く。
- 試験用の md は spec だけの名前で書いて after で消す（`tests/obs-e2e/vault/` の既存の md を変えない）。固定の待ちをしない。

## 気になること（指揮 AI へ）

1. 落としたあと、ヘルパーなしでもエディタのタブを前に出してカーソルを動かすのが良いか（仮定 2）。オーナーの確認項目。
2. M83 は editor TASK-112 と M78 の後でないと動かせない（依存が長い）。M82 だけ先に進められる。
3. 前の計画の M76（TASK-122）が未完だと `include-head.e2e.ts` が二重に書き換わる恐れ。TASK-132 の着手の前に確かめる。
