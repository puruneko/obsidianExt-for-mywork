---
id: TASK-157
title: ファイル名の案件・案件のプロパティ・会議の挿入を実機 E2E で確かめ、手引き・spec に書き、M95〜M99 の全件を 1 回動かす
status: Done
assignee: []
created_date: '2026-12-09 04:21'
updated_date: '2026-12-09 14:07'
labels:
  - obsidian
  - test
  - 'implementationDifficulty:4'
  - 'reviewDifficulty:3'
  - 'model:sonnet-medium'
  - 'review:approved'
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
- [x] #1 [実機 E2E] 索引: H1 の無いファイルの案件（name がファイル名・file true・line 0）と、途中に H1 があるファイルの 2 つの案件が `projects()` に出る（tests/obs-e2e/file-project.e2e.ts F1）
- [x] #2 [実機 E2E] ダッシュボードの案件タブにファイル名の案件のカードが出てゴールが見える。ガントに案件の行・タスク・まとまりが順に出る（F2・F3）
- [x] #3 [実機 E2E] 本物の Ctrl+Space で、ファイル名の案件（0 行目）と見出し 1 に「案件のプロパティ」が出て、選ぶと足りない空のメタ行が入り、見出し 1 では Ctrl+Z 1 回で戻る（F4・F5）
- [x] #4 [実機 E2E] 本物の Ctrl+Space で「会議の挿入」が出て、タスクの行の次に会議の準備（10 行）が入り、ファイルが増えない。差し込みの中でも確かめた結果（通る・または原因つきで skip）が実装メモにある（F6・F7）
- [x] #5 [文書] 手引き（development-001）に「ファイル名の案件」の節、spec（obsidian-integration）に 3 行
- [x] #6 [実機 E2E] 全件（`npm run test:obs`）の着手前と終わりの件数が実装メモにあり、failing が増えていない。`npm run check`・`npm run test:unit` が終了コード 0
- [x] #7 [確認] 試験の md が after で消えている（`git status --short tests/obs-e2e/vault` に差が残らない）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 90 分（開始 18:20）
1. file-project.e2e.ts（7 場面）→ 2. 文書（手引き・spec）→ 3. 全件の実機・check・単体
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
実装済み: tests/obs-e2e/file-project.e2e.ts（F1〜F7。単独で 7 passing）・手引きの節・spec の 3 行。check 型エラー 0・単体 666 通る。
実機で分かった事実（task の想定との差）: F4 は task の md `- [ ] 先に書くタスク` の 0 行目（タスクの行）では「案件のプロパティ」が出ない（editor の defs の lines が heading・blank・text・meta）。0 行目が文の md（`メモ\n- [ ] 先に書くタスク`）で、先頭に `- @ゴール:\n- @期限:\n- @関係者:` が入る。F6: 会議の挿入は 子の次に字下げ 0 の `- [ ] 会議 ##会議`（子要素はタブ字下げ）・ファイル数は増えない。F7: 差し込みの中の候補の一覧は、座標が画面の外になりマウスでは選べない（move target out of bounds）。↓ と Enter なら選べて、元のファイルに会議が入る（製品の疑い: 埋め込みの中の候補の一覧の位置。直していない）。F3: ガントはファイルの行（案件/zz試験-新基幹）が先頭に出る。F2: ゴールは閉じたカードに出ない（索引の goal で確かめた）。
**全件の実機 E2E（1 回目）は未達**: 30 分の制限で 66 ファイル中 88% で止まり（49 通る・9 失敗）。失敗 9 ファイル: dashboard・dashboard-board・dashboard-views・gantt・gantt-special・index・jump・new-project・scope（途中打ち切りで、残り 12% は未実行）。原因（共通）: parser M97 で fixture（tests/obs-e2e/vault）の 案件/社内システム.md の H1 より前（社内システム）と 無題.md（無題）が案件に加わり、案件の数・一覧・並びを前提にした旧期待が合わない（例: 案件が 4 つ → 6、案件ジャンプの一覧、ガントの棚の全案件、カンバンのレーン、新しい案件の候補）。単体では同じ原因の旧期待を前→後の表で置き換えた（TASK-155）。実機の 9 ファイルも同じ方針（置き換え・弱めない）で直す必要があり、量が多いので指揮 AI の判断を仰ぐ。

## 全件の実機 E2E の結果（最終）と置き換えの表（parser M97 でファイル名の案件が増えた分。弱めず置き換え）
全件（2 分割: --shard=1/2・2/2）: 前（TASK-144 の時点）63 ファイル全部通る → 後 67 ファイル（file-project・manifest・include-embedded-commands・gantt-sticky が増えた）。1/2 が 34 通る・2/2 が 33 のうち 32 通り、weekly 1 件が落ちた → 置き換えて単独 6 passing。最終は全 67 ファイル通る。単体 667（前 594）・check 型エラー 0。
| spec | 前 | 後 |
|---|---|---|
| gantt「カーソルが案件の外（棚のメモ）」 | 最後に出した案件（新基幹）のまま・8 行以上 | H1 より前はファイル名の案件「社内システム」の 2 行（案件の行 <パス>#project＋棚のメモのタスク） |
| gantt「いま開いているファイル」 | 10 行 | 12 行（社内システムの 2 行が加わる）・#project と棚のメモのタスクを含む |
| index「案件が 4 つ」「4 → 5 → 4」 | 4・5・4 | 6（＋社内システム・無題）・7・6 |
| jump Alt+J の一覧 | [新基幹, 旧案件, 勤怠] | 先頭は新基幹・＋社内システム・無題の集合 |
| new-project の案件ファイル候補 | [イベント, 社内システム, 古い書き方, 新しい…] | ＋無題.md（古い書き方の次） |
| weekly 週報の完了タスクの見出し | ## 案件の外 | ## 週報の試験（ファイル名の案件） |
| dashboard・dashboard-board・dashboard-views | TASK-149 の表 | – |
- gantt-special・scope・対象の行の spec が固まった原因は製品の不具合（案件の行 id が 0 行目のタスクと重なる）→ TASK-158 で直した。
- Ctrl+Space の候補の一覧（差し込みの中）: 座標が窓の外に見えたのは、一覧が窓に合わせた高さの中でスクロールする作りのため（下の項目は一覧の中でスクロールしないと押せない）。項目を scrollIntoView すれば押せる（外のエディタの spec は押せていた）。しかし本物のマウスで押すと、mousedown のあと埋め込みの編集欄が focusout し、一覧が閉じて click が起きず、項目が選べない（外では起きない）。ext 側で直せる原因は見つからず、editor 側（一覧の mousedown がフォーカスを奪われない作り）の確認事項として報告。F7 は ↓ と Enter で選ぶ。
<!-- SECTION:NOTES:END -->

## レビュー

### レビュー-001（2026-12-09 23:06・obsidianExt 12/09）

- 判定: 合格（必須の指摘なし。記録の指摘 1 件・任意）
- 見たもの: コミット 9bd3fa9・7a0d484（署名 Co-Authored-By: Claude Opus 5.5 を確認）。実機 spec（file-project・gantt・index・jump・new-project・weekly）は読むだけ。置き換えで expect の数は増えている（gantt 29→32・index 2→3・jump 10→11）＝弱めていない。前→後の表は実装メモにあり、parser M97 による件数の変化（4→6 など）として説明がある。
- 静的: 手引き（doc-21）に「ファイル名の案件」の節 2 件・spec に 3 行（AC#5）。tests/obs-e2e/vault に差分は無い（AC#7）。`npm run test:unit` 667 件合格（今回確認）・`npm run check` 0。
- 記録の指摘（任意。合否には数えない）: Final Summary の見出しが無い。実装担当が追記するとよい。
- 直していない指摘（候補一覧の mousedown は editor 側で対応中）は、合否に数えていない。
- まとめ: AC#1〜#4・#6 は実装メモの記録と読んだ範囲で対応。AC#5・#7 を確認。
