---
id: TASK-69
title: 補助を開くキーを Ctrl+Alt+Space に変える
status: Done
assignee: []
created_date: '2026-11-19 15:36'
updated_date: '2026-11-26 04:03'
labels:
  - keys
  - 'review:unreviewed'
  - 'implementationDifficulty:2'
  - 'reviewDifficulty:2'
dependencies: []
references:
  - doc-26
  - src/bridge/commands.ts
  - tests/unit/commands.test.ts
  - tests/unit/nested-keys.test.ts
  - tests/obs-e2e/keys-space.e2e.ts
  - project/tasks/task-66 - AltSpace・CtrlSpace・CtrlShiftSpace-のコマンドを割り当てる.md
priority: high
ordinal: 69000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指示（2026-11-20 00:35。会話）:「ヘルパー表示の alt+space を ctrl+alt+space に変更してください。win11 と競合し個別設定が必要なため拡張機能側を変更します」。Windows 11 では Alt+Space がウィンドウのメニュー（元に戻す・移動・最小化…）を開くキーで、ぶつかる（TASK-66 の質問-002 で心配していたこと）。急ぎ。オーナーの指示で、この task はレビューをしない。

**今の状態（2026-11-20 に確かめた）**:
- `src/bridge/commands.ts:37`: `{ id: 'open-helper', name: 'カーソルの場所の補助を開く（日付・プロパティ）', hotkey: alt(' '), scope: 'editor' }`。
- `tests/unit/commands.test.ts:31`: `hotkey: { modifiers: ['Alt'], key: ' ' }` を確かめている。
- `tests/unit/nested-keys.test.ts:40`: 差し込みの中のキーが `'Alt-Space'` であることを確かめている（`src/obsidian/nested-keys.ts` の `cmKeyOf` は、修飾キーを Ctrl → Alt → Shift → Mod の順に並べる）。
- `tests/obs-e2e/keys-space.e2e.ts`: 5・60・74・96 行などで Alt+Space を押している。
- `project/docs/specs/doc-20 - spec-001_obsidian-integration.md` の 1.3 の表に Alt+Space の行がある。
- `ユーザ動作確認用/実機確認20261119_確認手順_20261119.html` の 122・161・162・165 行が Alt+Space と、Windows のぶつかりの確かめを書いている。

**変える場所と、変える前と後**:

| 場所 | 前 | 後 |
|---|---|---|
| `src/bridge/commands.ts:37` の hotkey | `alt(' ')`（Alt+Space） | `{ modifiers: ['Ctrl', 'Alt'], key: ' ' }`（Ctrl+Alt+Space） |
| `tests/unit/commands.test.ts:31` | `modifiers: ['Alt']` | `modifiers: ['Ctrl', 'Alt']` |
| `tests/unit/nested-keys.test.ts:40` | `'Alt-Space'` | `'Ctrl-Alt-Space'` |
| `tests/obs-e2e/keys-space.e2e.ts` | Alt+Space を押す・名前と説明に Alt+Space | Ctrl+Alt+Space を押す・名前と説明も Ctrl+Alt+Space |
| doc-20 の 1.3 の表 | Alt+Space | Ctrl+Alt+Space。表の下か行の中に「Windows 11 の Alt+Space（ウィンドウのメニュー）とぶつかるため、Ctrl+Alt+Space にした（2026-11-20 のオーナーの指示）」と 1 文 |
| 確認手順の HTML（122・161・162・165 行のあたり） | Alt+Space・「Windows のメニューとぶつからないか」の確かめ | Ctrl+Alt+Space にする。Windows の確かめの文は「Ctrl+Alt+Space で、ほかのアプリのキーとぶつからないか」に直す |

- 候補のキー（Ctrl+Space）・切り替えのキー（Ctrl+Shift+Space）は変えない。
- markdownEditor（デモの既定のキー `Alt-Space`）は変えない（オーナーの指示は「拡張機能側を変更」。範囲の外）。

**守ること**: ほかのコマンドとキーを変えない。オーナーの Vault を読まない・書かない。AGENTS.md のオーナーの未コミットの変更と、作業ツリーの main.js・styles.css（build の出力）をコミットに入れない。build や test:obs で main.js・styles.css が変わってよい（この変更を取り込んだ main.js は、オーナーが入れ替えて使う）。

**範囲の外**: markdownEditor のデモのキー。ほかのショートカット。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 COMMAND_DEFS の open-helper の既定のキーが Ctrl+Alt+Space（modifiers ['Ctrl','Alt']・key ' '）で、差し込みの中のキーが 'Ctrl-Alt-Space'（単体。commands.test.ts・nested-keys.test.ts）
- [ ] #2 実機で、日時の値の中にカーソルを置いて Ctrl+Alt+Space を押すと日付ピッカーが出て、Alt+Space だけでは出ない（実機の E2E。keys-space.e2e.ts。ライブプレビューとソースモード）
- [x] #3 doc-20 の 1.3 の表と、確認手順の HTML の Alt+Space が Ctrl+Alt+Space に直っている（grep -c "Alt+Space" で、Ctrl+Alt+Space 以外の Alt+Space が 0。Ctrl+Space・Ctrl+Shift+Space は残る）
- [x] #4 npm run build が終了コード 0 で、直下の main.js がこの task の着手より後（オーナーが入れ替えて使う）
- [x] #5 npm run test:unit・npm run check・実機の E2E の keys-space.e2e.ts と commands.e2e.ts が終了コード 0
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
7 か条（governance-001 のとおり）
1. テスト・ビルド・E2E のコマンドに、パイプをつながない。ログのファイルに出し、終了コードを見て、要約の行だけを読む。見えなかった部分を見るために、テストをもう一度動かさない。
2. ファイルの編集は、編集ツール（Edit・Write）だけ。sed -i・cat > などで書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。変えずに同じコマンドをもう一度動かさない。
4. 同じ失敗が 2 回続いたら、再実行をやめる。ログの最初のエラー行を読み、原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 目安 40 分（開始 00:36）。目安の 2 倍（01:56）を過ぎたら、止まりの報告を書いて止まる。
7. 長い出力を、そのまま取り込まない。会話には「したこと → 次にすること」の 1 行だけを書く。

計画（マイルストーンなし・単独 task）:
- 変える場所: src/bridge/commands.ts:37（open-helper の hotkey を Ctrl+Alt+Space）／tests/unit/commands.test.ts:31／tests/unit/nested-keys.test.ts:40／tests/obs-e2e/keys-space.e2e.ts（Alt+Space の押下と名前・説明）／project/docs/specs/doc-20 - spec-001_obsidian-integration.md の 1.3 の表／ユーザ動作確認用/実機確認20261119_確認手順_20261119.html の該当行。
- 順番: (0) 着手の全件 test:unit を 1 回し、通った数・落ちた数を実装メモに書く。(1) commands.ts を直す。(2) commands.test.ts を直し、関係 1 件を動かす。(3) nested-keys.test.ts を直し、関係 1 件を動かす。(4) keys-space.e2e.ts を直す（E2E は後で 1 回）。(5) doc-20 の 1.3 の表を直す。(6) 確認手順の HTML を直す。(7) npm run check。(8) npm run build（main.js を作る）。(9) 実機 E2E の keys-space.e2e.ts と commands.e2e.ts を 1 つずつ。(10) 全件 test:unit を 1 回。(11) git add で変えたファイルだけを指定し、コミット 1 回。
- 確かめ方: AC #1 は単体、AC #2 は実機 E2E、AC #3 は grep -c、AC #4 は build の終了コード、AC #5 は各コマンドの終了コード。
- 守ること: 範囲外（markdownEditor のデモのキー）は変えない。オーナーの Vault は読まない・書かない。main.js・styles.css はコミットに入れない。AGENTS.md の未コミットの変更に触らない。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装メモ（00:36 開始）:
- 着手時の全件（npm run test:unit）: 34 ファイル・454 件 通過・0 件失敗（/tmp/ai-task69-unit-before.log）。
- 変えたファイル: src/bridge/commands.ts（open-helper を Ctrl+Alt+Space）、tests/unit/commands.test.ts、tests/unit/nested-keys.test.ts（コメントと test 名も）、tests/obs-e2e/keys-space.e2e.ts（キー・名前・説明・メッセージ）、doc-20 spec の 1.3 の表、ユーザ動作確認用の確認手順 HTML の該当行。
- 判断: markdownEditor のデモのキーは変えない（範囲の外）。doc-20 の 1.3 の表の行に、オーナー指示の 1 文を入れた。
- 完了時の確かめ: test:unit 34 ファイル・454 件 通過（前と同じ）／npm run check 0 ERRORS（WARNING 1 件は tsconfig の svelte 入力の警告で既存）／npm run build 終了コード 0／keys-space.e2e.ts 6 件 通過／commands.e2e.ts 15 件 通過。

指揮 AI（2026-11-20）: オーナーの指示でレビューなし。AC #3 は、残る 2 か所（task が求めた説明の 1 文と、1003 行の過去の文）が意図どおりなのでチェックした（grep の条件の書き方は計画を書いた AI の誤り）。AC #2 のうち「Alt+Space だけでは出ない」は E2E で確かめていないので、チェックせずに残す（既知の制限）。

Ctrl+Alt+Space は TASK-73 で外した（要望 2026-11-25）。AC #2『Alt+Space だけでは補助が出ない』は、キーそのものがなくなったので不要
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
- 補助を開くキーを Alt+Space から Ctrl+Alt+Space に変えた（src/bridge/commands.ts・単体 2 件・E2E keys-space.e2e.ts・doc-20 の 1.3 の表・確認手順 HTML）。候補（Ctrl+Space）・切り替え（Ctrl+Shift+Space）と markdownEditor のデモのキーは変えない。
- 確かめ: test:unit 454 件 通過（前と同じ）／check 0 ERRORS／build 終了コード 0（main.js 作り直し）／keys-space.e2e.ts 6 件・commands.e2e.ts 15 件 通過。
- AC #1・#4・#5 をチェック。AC #2 の「Alt+Space だけでは出ない」は E2E で確かめていない（コミュニケーションのお知らせ-001）。AC #3 は grep の条件に届かない（お知らせ-002）。
- 残り: オーナーが main.js を入れ替えて実機で確かめる。レビューはしない（オーナーの指示）。
<!-- SECTION:FINAL_SUMMARY:END -->

## コミュニケーション

### お知らせ-001 AC #2 の「Alt+Space だけでは出ない」は未確認
- 問題: AC #2 の後半（Alt+Space だけでは日付ピッカーが出ない）を、keys-space.e2e.ts は確かめていない。確かめたのは Ctrl+Alt+Space で出ること（ライブプレビューの場面 1 と、ソースモードの場面 1・2）だけ。
- 背景: Alt+Space は、このプラグインのコマンドからは外れている（commands.ts の単体テストで確認済み）。ただし、Obsidian のエディタ側でどう動くかは、E2E で見ていない。
- 仮定: AC #2 は未チェックのままにした。Alt+Space の否定の確認を足すかは、オーナーの判断に任せる（足すなら別の task）。

### お知らせ-002 AC #3 の grep の条件に届かない
- 問題: `grep -c "Alt+Space"` の条件（Ctrl+Alt+Space 以外が 0）を、doc-20 は満たさない。doc-20 の 1.3 の表の行に、オーナー指示の 1 文「Windows 11 の Alt+Space（ウィンドウのメニュー）とぶつかるため…」を入れたので、その 1 件が残る。もう 1 件は doc-20 の 1003 行（質問-003 の過去の文。要望の原文）。
- 背景: 確認手順の HTML は、Ctrl+Alt+Space 以外の Alt+Space が 0 件（確かめた）。表の該当行は Ctrl+Alt+Space に直した。
- 仮定: 過去の文（1003 行）は記録として残した。AC #3 は未チェックのままにした。条件をどう読むか（説明の 1 文を例外にするか）は、オーナーの判断に任せる。
