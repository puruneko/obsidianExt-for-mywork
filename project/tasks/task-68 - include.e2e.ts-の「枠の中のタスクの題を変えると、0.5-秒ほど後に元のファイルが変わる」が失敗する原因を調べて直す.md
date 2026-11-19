---
id: TASK-68
title: include.e2e.ts の「枠の中のタスクの題を変えると、0.5 秒ほど後に元のファイルが変わる」が失敗する原因を調べて直す
status: To Do
assignee: []
created_date: '2026-11-19 14:43'
labels:
  - test
  - 'review:unreviewed'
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
