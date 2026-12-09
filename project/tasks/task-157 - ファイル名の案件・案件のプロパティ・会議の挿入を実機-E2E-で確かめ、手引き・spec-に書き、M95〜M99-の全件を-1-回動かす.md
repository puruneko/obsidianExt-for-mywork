---
id: TASK-157
title: ファイル名の案件・案件のプロパティ・会議の挿入を実機 E2E で確かめ、手引き・spec に書き、M95〜M99 の全件を 1 回動かす
status: To Do
assignee: []
created_date: '2026-12-09 04:21'
labels:
  - obsidian
  - test
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:3'
  - 'model:sonnet-medium'
milestone: m-52
dependencies:
  - TASK-156
references:
  - doc-36
priority: medium
ordinal: 157000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: M95〜M99 の**実機の確かめ**（本物の Obsidian・本物のキー）。M99 は、parser の M97 とエディタの M98 の `dist/` を使うので、ここで初めて **「ファイル名の案件」「会議の挿入」「案件のプロパティ」** が Obsidian の中でつながる。**推奨モデル**: Sonnet 5.5（medium）。**ビルド**: する（`npm run test:obs` の先頭）。

**前提**: M97・M98 が Done で、parser・editor の `dist/` が作り直されている（`grep -c "meta-project" ../markdownEditor-for-mywork/dist/index.js` が 1 以上・`grep -c "file: boolean" ../markdownParser-for-mywork/dist/project/projects.d.ts` が 1 以上）。前の 2 つの task（橋渡し・案件の操作）が Done。ほかの AI が実機 E2E を動かしていない（`ps -eo args | awk '/[w]dio run/'` が空）。

**着手の前に確かめること**:
- 見本: `tests/obs-e2e/dashboard.e2e.ts`（案件タブの確かめ方）・`gantt.e2e.ts`（行の読み方）・`keys-space.e2e.ts`（Ctrl+Space の一覧の読み方。`.mw-suggest` の test id は `grep -n "mw-suggest" tests/obs-e2e/keys-space.e2e.ts | head -5`）・`include-embedded.e2e.ts`（md を作って開く）。`tests/obs-e2e/helpers/`（`writeVaultFile`・`readVaultFile`・`openFile`）。
- 試験の md は spec だけの名前（`案件/zz試験-ファイル案件.md` など）で作り、after で消す。**索引が読むまで待つ**（`app.plugins.plugins['mywork'].index.index.doc(path)` に入る）。

**新しい spec `tests/obs-e2e/file-project.e2e.ts`（場面。1 場面 1 つの事実）**:
- md A（`案件/zz試験-新基幹.md`）＝`- @ゴール: 年内に切り替える\n- @期限: 2026-12-31\n- [ ] 画面を決める\n## 設計\n- [ ] 構成を描く\n`（H1 なし）。md B（`案件/zz試験-社内.md`）＝`- @ゴール: 全体\n- [ ] 月次を回す\n# zz試験の別件\n- @ゴール: 別\n- [ ] 作業する\n`。
- **F1（索引）**: `index.projects()` に A の案件（name `zz試験-新基幹`・`file` true・`line` 0）が 1 つ、B の案件が 2 つ（`zz試験-社内` の file true と `zz試験の別件` の file false）。
- **F2（ダッシュボード）**: ダッシュボードの案件タブ（`openDashboard()`）に、`zz試験-新基幹` のカードが出る（カードの題の文字）。ゴール「年内に切り替える」が見える。B の 2 つのカードも出る。
- **F3（ガント）**: ガント（`openViewType('mywork-gantt')` か、既存の spec の開き方）の行に `zz試験-新基幹`（案件の行）・`画面を決める`・`設計`・`構成を描く` が順に出る。
- **F4（案件のプロパティ・ファイル名の案件）**: md A とは別に、`案件/zz試験-空.md` を `- [ ] 先に書くタスク\n` で作って開き、**0 行目にカーソル**（`editor.setCursor({line:0,ch:0})`）→ 本物の `Control+Space` →「案件のプロパティ」（`data-value` が `meta-project`）→ Enter → ファイルが `- @ゴール:\n- @期限:\n- @関係者:\n- [ ] 先に書くタスク\n`（実際の文字は実行して確かめて書く）。続けて索引が読み直して、`projects()` にこのファイルの案件が出る（タスクがあるので元から案件。`goal` は null）。
- **F5（案件のプロパティ・見出し 1）**: `# zz試験案件\n- [ ] a\n` の 1 行目で Ctrl+Space → `meta-project` → 3 行が入る。Ctrl+Z 1 回で戻る。
- **F6（会議の挿入）**: `- [ ] 設計\n  - [ ] 子\n- [ ] 実装\n` の 1 行目（`設計`）で Ctrl+Space →「会議の挿入」（`meeting-insert`）→ 子の次に字下げ 0 の `- [ ] 会議 ##会議` と 9 行が入る。**新しいファイルは作られない**（`app.vault.getMarkdownFiles().length` が前と同じ）。
- **F7（会議の挿入・差し込みの中）**: 差し込みの中の（M94 の埋め込みの）タスクの行で Ctrl+Space →「会議の挿入」→ 元のファイルの該当の位置に入る（`include-embedded.e2e.ts` の `SOURCE`・`MEMO` の作り方を写す）。入らない・Ctrl+Space が外に作用するなら、**事実を実装メモに書いて、場面は `it.skip` にし、原因を 1 行**（M98 の仮定外の問題として報告）。
- **F8（キー）**: M95 の確かめの再掲は不要（M95 の spec が確かめる）。

**文書**: `project/docs/development/doc-21 - development-001_architecture.md` に「ファイル名の案件」の節（10 行以内）: parser の仕組み（`ProjectNode.file`・`projectHead`）・橋渡しの直し・断りの出る操作（閉じる・移す・分ける・区切りを足す）・ピックアップ対象外。`project/docs/specs/doc-20 - spec-001_obsidian-integration.md` の案件の節（`grep -n "案件" … | head -20`）に 3 行。

**最後に（M99・M95〜M99 の締め）**: `npm run check`・`npm run test:unit` を 1 回（全件）、`npm run test:obs`（全件）を 1 回（`timeout 1800 npm run test:obs > /tmp/ai-obs.log 2>&1`・パイプなし）。**着手前と終わりの件数**を実装メモに（失敗を増やさない）。

**範囲の外**: src の変更（前の 2 つの task）。確認手順の HTML（B の計画が、M95〜M99 の確認項目をまとめて書く）。B の M100 以降の機能の確かめ。

**推奨モデル**: 実装 Sonnet 5.5（medium）／レビュー Sonnet 5.5（medium）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 [実機 E2E] 索引: H1 の無いファイルの案件（name がファイル名・file true・line 0）と、途中に H1 があるファイルの 2 つの案件が `projects()` に出る（tests/obs-e2e/file-project.e2e.ts F1）
- [ ] #2 [実機 E2E] ダッシュボードの案件タブにファイル名の案件のカードが出てゴールが見える。ガントに案件の行・タスク・まとまりが順に出る（F2・F3）
- [ ] #3 [実機 E2E] 本物の Ctrl+Space で、ファイル名の案件（0 行目）と見出し 1 に「案件のプロパティ」が出て、選ぶと足りない空のメタ行が入り、見出し 1 では Ctrl+Z 1 回で戻る（F4・F5）
- [ ] #4 [実機 E2E] 本物の Ctrl+Space で「会議の挿入」が出て、タスクの行の次に会議の準備（10 行）が入り、ファイルが増えない。差し込みの中でも確かめた結果（通る・または原因つきで skip）が実装メモにある（F6・F7）
- [ ] #5 [文書] 手引き（development-001）に「ファイル名の案件」の節、spec（obsidian-integration）に 3 行
- [ ] #6 [実機 E2E] 全件（`npm run test:obs`）の着手前と終わりの件数が実装メモにあり、failing が増えていない。`npm run check`・`npm run test:unit` が終了コード 0
- [ ] #7 [確認] 試験の md が after で消えている（`git status --short tests/obs-e2e/vault` に差が残らない）
<!-- AC:END -->
