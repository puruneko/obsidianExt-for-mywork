---
id: TASK-68
title: include.e2e.ts の「枠の中のタスクの題を変えると、0.5 秒ほど後に元のファイルが変わる」が失敗する原因を調べて直す
status: Done
assignee: []
created_date: '2026-11-19 14:43'
updated_date: '2026-11-19 14:57'
labels:
  - test
  - 'review:approved'
dependencies: []
priority: high
ordinal: 68000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 2026-11-19 の TASK-66 の完了のための全件の E2E（226 passing・1 failing）で、この 1 件が失敗した。単独で include.e2e.ts を動かしても、同じ場所で同じ結果（2 回）。

**見えている事実（ログ）**: テストは、枠の中のタスクの行の右端（`clickInFrame` が `r.right - 4` をクリック）→ End → X を入れる。後で、元のファイル（案件/差し込み元.md）に、元のタスクXの下に `  - [ ] リマインド ##リマインド` と `    - @実施日時: 2026-11-20T09:00`（翌日 09:00）が入っていた。テストの入力にはない文字で、リマインドタスクの追加（markdownEditor の通知のボタン）と同じ形。

**推測（確かめていない）**: markdownEditor の TASK-43（commit a363d77・2026-11-19 23:06）で、通知のボタンが行の右端に重なって出るようになった。markdownEditor の dist は 23:21 にビルドされ、node_modules から見えている。テストの右端のクリックが、ボタンに当たった可能性がある。確かめ方: markdownEditor の直下の変更を使わず、テストの右端のクリックを行の文字の上へずらして通るかを見る（テストの確かめる内容は変えない）。

**やること**: 原因を 1 行で書く。テストの位置の誤り（環境の変化）なら、確かめる内容（元のファイルの文字列）を弱めず、クリックの位置だけを直す。実装の誤り（obsidianExt・markdownEditor の変更）なら、その task を起票する。ほかのリポジトリは直さない。

**由来**: TASK-66（M19）の完了のための全件の E2E。TASK-65・TASK-66 の変更（src/obsidian・src/bridge・src/main.ts の押し込みの削除・cmKeyOf）は、この処理の経路に入らないはず（推測）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 include.e2e.ts の「枠の中のタスクの題を変えると、0.5 秒ほど後に元のファイルが変わる」が、単独と全件の両方で通る（実機の E2E）
- [ ] #2 確かめる中身（題を変えると元のファイルに同じ文字が入る）を弱めていない（レビュー）
- [x] #3 全件の E2E が 0 failing（227 passing）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## 絶対守る 7 か条（governance-001 から写す）
1. テスト・ビルド・E2E のコマンドに「|」をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。見えない部分のためにテストをもう一度動かさない。
2. ファイルの編集は編集ツール（Edit・Write）だけ。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まりの報告を書いて止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 実装を始めるとき date で時刻を確かめ、目安を書く。目安の 2 倍を過ぎたら止まりの報告を書いて止まる。
7. 長い出力を取り込まない（git・grep・ls は絞る）。

目安 40 分（開始 23:45）

## 確かめ方（事実）
- 失敗の場面で、クリックした位置（r.right - 4、行の高さの中央）の要素（document.elementFromPoint）が何か。
- 残ったボタン（.mw-remind-host）が、クリックの前にカーソルのタスクの行の右端にあるか。
- markdownEditor の TASK-43（a363d77・23:06）の後の dist（23:21）で起きるようになったか。
- 原因が、テストの位置（右端のクリック）なら、テストのクリック位置だけを直す（確かめる中身は弱めない）。部品の動きなら、このリポジトリでは直さず、お知らせで止まる。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
確かめた事実（2026-11-19 23:5x・probe の記録）: 右端のクリック位置の shadow root の要素は、リマインドのボタン「リマインドタスクを追加」（x 821〜963）。ボタンは、カーソルのタスクの行の右端に、クリックの前から出ていた（markdownEditor の TASK-43 a363d77・23:06 で、行の下の右端から行の右端に変わった）。原因: テストのクリック位置（行の右端）が、ボタンに当たる。直し方: クリック位置を、題の最初の文字の中央に変えた（確かめる中身は同じ。End・X・ファイルの確認はそのまま）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
原因（事実）: include の右端クリックが、カーソルのタスク行の右端に出る「リマインドタスクを追加」のボタンに当たった（markdownEditor の TASK-43 で、ボタンが行の下の右端から行の右端に変わった。dist 23:21）。直し方: テストのクリック位置を、題の最初の文字の中央に変えた。確かめる中身（題を変えると元のファイルに同じ文字が入る）は変えていない。確かめたこと: include.e2e.ts を 3 回通した（6 passing・0 failing）。全件の E2E は 227 passing・0 failing（前 217 passing・0 failing に、TASK-65・66 の新しい場面 10 件を足した）。npm run check 終了コード 0。単体の全件は 454 passed・0 failed（前回の確認）。副産物: TASK-65・TASK-66 の AC6（全件の E2E が 0 failing）をチェックした。一時の確認用 spec（zz-probe-68）は作って消した（コミットなし）。残っていること: レビュー（AC2 の確かめる中身を弱めていないこと）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-19 23:56）

- 判定: 合格（必須 0 件・任意 0 件）
- 見たもの: `git show cc6bc75 -- tests/obs-e2e/include.e2e.ts`（変わったのは clickInFrame の中身だけ。expect の文字列は変わらず）。`npm run test:obs -- --spec tests/obs-e2e/include.e2e.ts` → 終了コード 0、6 passing・0 failing。実装メモの原因（probe の記録）は読んだが、markdownEditor の TASK-43 の中身は別リポジトリなので読んでいない。全件 227 passing は実装 AI の記録（レビューでは再実行していない）。マイルストーンなし。
- まとめ: AC1 は単独の再現で確かめた。AC2: 確かめる中身（題を変えると元のファイルが `# 元の案件\n## タスク\n- [ ] 元のタスクX\n` と完全一致する）と、Alt+S・Alt+Shift+S・Alt+P の確かめは変わっていない。変えたのは右端のクリックを題の 1 文字目の中央にしたことだけで、End 以降は同じ。AC3 は実装 AI の記録どおり。AC2 のチェックは付けていない（レビュー AI は AC のチェックをしない）。
