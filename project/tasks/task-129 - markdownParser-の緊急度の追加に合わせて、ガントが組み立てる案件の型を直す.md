---
id: TASK-129
title: markdownParser の緊急度の追加に合わせて、ガントが組み立てる案件の型を直す
status: Done
assignee: []
created_date: '2026-12-01 09:20'
updated_date: '2026-12-07 09:13'
labels:
  - 'review:approved'
milestone: m-41
dependencies: []
references:
  - src/bridge/gantt.ts
  - node_modules/mywork-md-parser/dist/project/projects.d.ts
ordinal: 129000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: markdownParser（mywork-md-parser）の ProjectNode に urgency: Urgency | null が増えた（node_modules/mywork-md-parser/dist/project/projects.d.ts:17）。そのため npm run check が型エラーで終了コード 2 になる。

**今の状態（確かめた事実）**: npm run check のエラーは 1 件。src/bridge/gantt.ts の 169 行目 looseRows 関数で、特別なファイル（_その他.md・_calendar.md）の見出し 1 より前の行を表す仮の案件（range: ProjectNode）を作っている。この仮の案件に urgency がない（TS2741）。

**変える場所**: src/bridge/gantt.ts の 169 行目の range の定義だけ。urgency: null を足す。仮の案件は外へ出さない行（endLine までの範囲だけを持つ）なので、緊急度を持たない行として null にする。

**変える前と後**: 前＝ urgency なし（型エラー）。後＝ urgency: null が入り、型が通る。ほかの処理の値は変えない。

**場合分け**: 同じ型のエラーが check に他にあれば、同じ task で同じ方法（null か、md から読んだ値）で直す。今は 1 件だけ。

**範囲の外**: main.js・styles.css・scripts/deploy-obsidian-ext.sh・governance は自分の変更ではないので、直さない・戻さない・消さない・add しない。コミットは src/bridge/gantt.ts と、この task のファイルだけ。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 npm run check が終了コード 0 で終わる（timeout 300 npm run check > /tmp/ai-check.log 2>&1 で確かめる）
- [x] #2 npm run test:unit の全件が通る（終了コード 0。失敗が 0 件）
- [x] #3 npm run build が終了コード 0 で終わる
- [x] #4 src/bridge/gantt.ts の looseRows の仮の案件に urgency: null が入っており、ほかの行の値を変えていない（git diff --stat で src/bridge/gantt.ts の 1 件の追加だけ）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
**governance-001 の絶対守る 7 か条（そのまま写す）**
1. テスト・ビルド・E2E のコマンドに、| （パイプ）をつながない。ログのファイルに出し、終了コードを見て、ログの要約の行だけを読む。見えなかった部分を見るために、テストをもう一度動かさない。
2. ファイルの編集は、編集ツール（edit / write）だけ。sed -i・cat > で書き換えない。編集と検証を 1 つのコマンドにしない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら、再実行をやめる。ログの最初のエラー行を読み、原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かして確かめる。
6. 実装を始めるとき date '+%H:%M' を確かめ、目安 15 分（開始 18:20）。目安の 2 倍を過ぎたら止まる。
7. 長い出力を、そのまま取り込まない。

**手順**
1. src/bridge/gantt.ts の 169 行目の range に urgency: null を足す（編集ツール 1 回）。
2. timeout 300 npm run check > /tmp/ai-check.log 2>&1; echo "終了コード $?"; grep -E "error|Error" /tmp/ai-check.log | tail -20
3. timeout 300 npm run test:unit > /tmp/ai-unit.log 2>&1; echo "終了コード $?"; grep -E "^(FAIL|ERROR)|Test Files|Tests" /tmp/ai-unit.log | tail -20
4. timeout 300 npm run build > /tmp/ai-build.log 2>&1; echo "終了コード $?"; tail -5 /tmp/ai-build.log
5. git diff --stat（main.js などの差分は触らない）。git add は src/bridge/gantt.ts と backlog の task ファイルだけ。git diff --cached --stat で確かめ、Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com> を付けてコミットする。
6. --final-summary を書き、状態を Implemented、ラベル review:unreviewed を付ける。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 確認（M77・coordinator 指示）
- npm run check: 終了コード 0（TASK-127 の確認時点。check-127.log）。
- npm run test:unit: 39 files・594 passed・終了コード 0（unit-129.log）。
- npm run build: 終了コード 0（build-129.log）。
- src/bridge/gantt.ts: e0e4d64 の差分は 1 行（looseRows の仮の案件に urgency: null の追加）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
src/bridge/gantt.ts の looseRows の仮の案件（ProjectNode）に urgency: null を足した。check 終了コード 0、test:unit 39 ファイル 594 件すべて通過（実測。unit-129.log）、build 終了コード 0。main.js・styles.css は build が生成し直したが、差分は直していない（コミットに含めない）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-07 17:39・M77）

- 判定: 不合格（OK になっていない必須 1 件）
- 見たもの: e0e4d64 の `src/bridge/gantt.ts`（1 行の置き換え: `urgency: null` を足した）と、a418f97 の差分（task の確認の記録のみ）。`unit-129.log` は 39 files・594 passed（終了コード 0）、`check-127.log` は 0 ERRORS、`build-129.log` は完了の行で終わる。main.js・styles.css・dist は、この 2 commit に入っていない。署名は Opus 5.5。
- まとめ: AC#1〜4 を満たす。Final Summary の件数が、実装メモ・単体のログと違う（001）。

#### 001 Final Summary の件数が、実装メモ・単体のログと違うことについて（必須）

- 問題: Final Summary は「test:unit 38 ファイル 562 件すべて通過」と書く。実装メモと `unit-129.log` は 39 ファイル・594 件。
- 直し方: Final Summary の件数を 39 ファイル・594 件に直す。
- どうなれば OK: Final Summary と実装メモ・ログの件数が一致する。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 4426bc1。Final Summary の件数を 39 ファイル・594 件に直した。
- 確認: 2026-12-07 18:13 に、Final Summary と実装メモ・単体のログ（39 ファイル・594 件）が一致することを読んで確かめた。

### レビュー-002（2026-12-07 18:13・M77）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 4426bc1 の差分（Final Summary の件数 1 行のみ）。
- まとめ: 前回の必須（件数）は直った。
