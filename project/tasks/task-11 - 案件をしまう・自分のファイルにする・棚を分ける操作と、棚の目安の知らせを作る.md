---
id: TASK-11
title: 案件をしまう・自分のファイルにする・棚を分ける操作と、棚の目安の知らせを作る
status: To Do
assignee: []
created_date: '2026-11-09 12:26'
labels:
  - 'review:unreviewed'
  - shelf
milestone: m-3
dependencies:
  - TASK-10
references:
  - doc-20
  - doc-21
priority: medium
type: task
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 棚が膨らむ・探す・迷うの 3 つの困りを、決まりではなくボタンで補う（元の spec の 5.1.1）。しまうのは手動（勝手に動かさない。P5）。

**今の状態**: TASK-10 まで。markdownParser の `extractSection`・`rewriteLinks` がある。

**変える場所**:
- `src/features/shelf.ts`（新規）・`src/obsidian/shelf-ops.ts`（新規。右クリックの「しまう」「自分のファイルにする」。棚の目安の知らせは、obsidianExt の小さな CodeMirror の拡張（棚のファイルのとき、1 行目の前にブロックのウィジェット））・`src/obsidian/modals/split.ts`（新規）。
- テスト（新規）：`tests/unit/shelf.test.ts`・`tests/obs-e2e/shelf.e2e.ts`。

**範囲の外**: 見出しの名前の変更に追従すること（作らない）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `planArchive(index, project)`（純粋。`src/features/shelf.ts`）が、閉じた案件の範囲を元の棚から消す変更・`案件/完了/<棚>.md` の末尾に足す文字・Vault のほかのファイルのリンクを書き直す変更（ファイルごと）を返す（単体 `tests/unit/shelf.test.ts`。fixture の「古い案件」と、それへのリンクを書いたテストの md）
- [ ] #2 `planSplitOut(index, project)` が、案件を `案件/<案件名>.md` へ移す変更と、元の場所に残す include の囲みの文字を返す（単体）
- [ ] #3 Obsidian で、閉じた案件の見出し 1 の右クリック「しまう」で、案件が `案件/完了/社内システム.md` に移り、ほかのファイルのリンクが `[[案件/完了/社内システム#古い案件]]` になる（Obsidian 実機 `tests/obs-e2e/shelf.e2e.ts`）
- [ ] #4 開いている案件が 11 ある棚を開くと、棚の最初の行の上に灰色で「開いている案件 11 件 ・ 分ける」が出る。押すと案件の一覧が出て、2 つ選んで「新しい棚」に「分けた棚」と打つと、`案件/分けた棚.md` に 2 つが移る（Obsidian 実機）
<!-- AC:END -->
