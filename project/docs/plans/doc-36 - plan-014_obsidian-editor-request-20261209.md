---
id: doc-36
title: plan-014_obsidian-editor-request-20261209
type: other
created_date: '2026-12-09 04:20'
updated_date: '2026-12-09 04:23'
tags:
  - plan
  - 'plan:active'
---
# obsidianExt の計画（A の分: キー・埋め込みのコマンド・ファイル名の案件）（要望 2026-12-09）

- メタ情報: 状態 active ／ 版 1（2026-12-09）／ 全体（A）の計画 markdownEditor の doc-36（plan-014。調べた事実・仮定・順番・確認手順は、そちらが正）／ B の ext の計画 doc-35（plan-013_obsidian-request-20261209。M100 以降）／ 前の計画 doc-34（M92・M93）・M94（埋め込みエディタ） ／ 要望 `~/workspace/for-mywork/__workspace/project/docs/specs/20261209/要望.txt`

## 0. この doc の範囲
A の分の ext の task（M95・M96・M99）。B の分（ビルド日時・ガント・ダッシュボードの配線・確認手順・実機 E2E）は doc-35。**M95〜M99 と M100〜は同じ repo・同じブランチ**で、実機 E2E（wdio）は 1 つずつ。

## 1. 決めたこと
| 何 | 決め |
|---|---|
| キー | `state-next` Alt+C・`state-prev` Alt+Shift+C・`cycle-check` Alt+X・`toggle-source-mode` Alt+Q。旧キーはなくす（K1・K2） |
| 中の Ctrl+L | `app.commands.executeCommand` の差し替え（案 B。doc-36 の 1.1）。`mywork:` のコマンドは対象外。自前の中のエディタ・Ctrl+P は既知の制限（C1・C2） |
| ファイル名の案件の橋渡し | `projectOwnerOf`（`{file:true}`）・`projectHead`。ダッシュボード・ガントのリポジトリは変えない |
| 断る操作 | 閉じる・移す・分ける・区切りを足す（X4・X5）。ピックアップのドラッグ・パネルは対象外（X2・X3） |
| 会議メモの案件リンク | ファイル名の案件は `[[ファイル名]]`（X7）。差し込みの見出しの一覧は先頭に `[[ファイル名]]`（X6） |

## 2. 前提・順番
- M95: TASK-151 → TASK-153。M96: TASK-152 → TASK-154。M99: TASK-155 → 156 → 157。
- M99 の前提: parser の dist（M97）・editor の dist（M98 の TASK-139）。parser dist の作り直し後、ext の `npm run check` は M99 の TASK-155 まで落ちる（型）。
- M99 の task は、B の ext task と `DashboardView.ts`・`gantt.ts` が重なる。指揮 AI が順番を決める。

## 3. 仕様の対応表（T1）
doc-36 の 4 章の表のうち、ext の行（ホットキー・埋め込みのコマンド・橋渡し・実機）が、この doc の task。

## マイルストーン

### M95 キーを Alt+X（チェック）・Alt+C（状態）・Alt+Q（ソースの切り替え）に変える
- **目的**: Obsidian のホットキー・差し込みの中のキー・実機 E2E を新しいキーにする。
- **issue と順**: TASK-151（`COMMAND_DEFS`・単体・spec）→ TASK-153（実機 E2E の 10 個の spec）。editor の TASK-134 と独立。
- **難易度**: 実装 2・3／レビュー 2・2。**推奨モデル**: Haiku 5.5（medium）（Nemotron も可）。
- **根拠**: 表の 4 行を変え、単体・spec・E2E の文字を置き換える。実機で、Obsidian 本体との衝突が無いことを測った。
- **前提**: TASK-153 は TASK-151 が Done。wdio は 1 つだけ。
- **実装の注意**: Alt+Q の意味が変わる。`CTRL_Q`・`ALT_Q` の定数を取り違えない。`include-embedded.e2e.ts` の文字入力 `['z','z','q']` は変えない。
- **完了の条件**: 2 task が Done。`npm run check`・`test:unit`・変えた 10 spec が通り、場面の数が減っていない。
- **レビューで見ること**: 置き換えの表・旧キーが効かない場面・履歴の文を変えていない・署名。

### M96 差し込みの中の編集欄にも、Obsidian のコマンド（Ctrl+L など）が効くようにする
- **目的**: 要望 1。
- **issue と順**: TASK-152（`src/obsidian/embedded-commands.ts`・`main.ts`・単体）→ TASK-154（実機 E2E・手引き）。
- **難易度**: 実装 5・3／レビュー 4・3。**推奨モデル**: TASK-152 は Sonnet 5.5（medium）、TASK-154 は Sonnet 5.5（low）。
- **根拠**: 非公開の `app.commands` を触るが、実機で測った案 B（task に事実を書いた）で、1 つの小さなファイル。
- **前提**: M94 の埋め込みエディタ。
- **実装の注意**: 差し替えは 1 回・戻せる。中で使えないコマンドは外へ回さない。`mywork:` は対象外。
- **完了の条件**: 2 task が Done。単体・`include-embedded.e2e.ts`＋新しい spec が通る。
- **レビューで見ること**: 実機の表（doc-36 の 1.1）と一致・外のフォーカスの動きが変わっていない・既知の制限が手引きにある。

### M99 ext: ファイル名の案件を橋渡し・案件の操作・実機で確かめる
- **目的**: ファイル名の案件を、ダッシュボード・ガント・案件の操作・実機で扱えるようにする。
- **issue と順**: TASK-155（橋渡し）→ TASK-156（案件の操作の断り・差し込み・会議のリンク）→ TASK-157（実機 E2E・文書・全件）。
- **難易度**: 実装 4・4・4／レビュー 4・3・3。**推奨モデル**: Sonnet 5.5（medium）。
- **根拠**: 型エラーが場所の一覧になる。変える場所は task の表。
- **前提**: parser・editor の dist。B の task とのぶつかりに注意（doc-36 の 3 章）。
- **実装の注意**: 仮定 X2〜X7。H1 から始まる md の案件の識別子・順は変えない。
- **完了の条件**: 3 task が Done。`npm run check`・`test:unit`・`test:obs`（全件）が通り、件数が実装メモにある。
- **レビューで見ること**: 型エラー 0・`heading: -1` が残っていない・実機の場面と AC の対応・断りの文・試験の md が消えている。
