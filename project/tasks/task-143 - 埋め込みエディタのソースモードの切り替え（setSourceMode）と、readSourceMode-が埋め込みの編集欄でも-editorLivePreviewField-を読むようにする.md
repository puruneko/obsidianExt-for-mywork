---
id: TASK-143
title: >-
  埋め込みエディタのソースモードの切り替え（setSourceMode）と、readSourceMode が埋め込みの編集欄でも
  editorLivePreviewField を読むようにする
status: Done
assignee: []
created_date: '2026-12-07 16:07'
updated_date: '2026-12-07 18:38'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:3'
  - 'model:sonnet-low'
  - 'review:approved'
milestone: m-47
dependencies:
  - TASK-142
references:
  - doc-34
  - src/obsidian/editor-host.ts
  - src/obsidian/embedded-editor.ts
  - tests/unit/editor-host.test.ts
priority: high
ordinal: 143000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: 外のエディタがソースモードのとき、include の中も md の文字のままにする（要望 (c)・editor M85）。口の `setSourceMode(on)` は外のモードが変わるたび（と作った直後）に呼ばれる。また `ObsidianEditorHost.readSourceMode`（46 行付近）は持ち主が MarkdownView でない編集欄で false を返すため、埋め込みの編集欄では `editorLivePreviewField` を読むよう直す。設計は doc-34 の 4 章。

**着手の前に確かめること**（違っていたら止めて実装メモに書く）:
- TASK-142 が Implemented 以上（`grep -c createEmbeddedEditor src/obsidian/editor-host.ts` が 1 以上）。
- `grep -n "instanceof MarkdownView" src/obsidian/editor-host.ts` が 1 件（`readSourceMode` の中）。
- 埋め込みの編集欄の `editorInfoField` の持ち主が何か（MarkdownView でない・埋め込み側のオブジェクト）を、unit のスタブで再現できるか。できなければ、判定は「持ち主が MarkdownView なら今まで通り、そうでなければ `editorLivePreviewField` を読む」の形で書き、実機は TASK-144 で確かめる。

**実装メモ（設計）**:
- `setSourceMode(on)`: `embed.editMode.sourceMode = on` → `view.dispatch({})`（空の取引でプレビューの装飾が付け替わる。実機で測定済み。doc-34 の 2 章）。
- 作った直後に `req.sourceMode` を `setSourceMode` と同じ手順で 1 回反映する（markdownEditor も作った直後に呼ぶ。二重でも害はない）。
- `readSourceMode(state)`: 今の `if (!(owner instanceof MarkdownView)) return false` を、「持ち主が MarkdownView でも埋め込みの編集欄でもないとき false」に変える。埋め込みの印は `embedded-editor.ts` で作った `view` を `WeakSet` に覚え、state ではなく owner から引けないときは `editorLivePreviewField` の有無（値があれば読む）で判断する。具体は実装の判断でよい。**外のエディタの答えを変えない**。
- ライブプレビュー値を持たない state は今まで通りライブプレビュー扱い。

**場合分け**:

| 状況 | 結果 |
|---|---|
| 外のエディタ（MarkdownView）でライブプレビュー false | true（今まで通り） |
| 埋め込みの編集欄で \`editorLivePreviewField\` が false | true |
| 埋め込みの編集欄で true | false |
| 値のない state | false |

**守ること**: 外のエディタの経路・`nestedKeymap` を変えない。`main.js`・`styles.css`・`dist/` はコミットしない。この task では実機 E2E を動かさない・ビルドしない。

**範囲の外**: 口の本体（TASK-142）・実機 E2E（TASK-144）。

**読むカード**: governance-005 の T0・T2。
**難易度・モデル**: 実装 3 ／ レビュー 3。推奨 実装 Sonnet 5.5（low）／ レビュー Haiku 5.5（medium）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 単体: `setSourceMode(true)` で `editMode.sourceMode` が true になり空の dispatch が 1 回行われ、`setSourceMode(false)` で false に戻る
- [x] #2 単体: `readSourceMode` が、持ち主が MarkdownView でない埋め込みの編集欄（`editorInfoField` が埋め込みのもの）でも `editorLivePreviewField` の値で答える（ライブプレビュー false → true、true → false）。外のエディタ（MarkdownView）の答えは今と同じ
- [x] #3 単体: 口が作った直後に `req.sourceMode` が true なら、作った編集欄がソースモードになっている
- [x] #4 静的: `npm run check`・`npm run test:unit`（全件）が終了コード 0（件数は着手のときより減らない）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
絶対守る 7 か条（governance-001）: 1 パイプなし・ログに出して終了コードを見る／2 編集は Edit/Write のみ／3 1 回に 1 つ変え関係する 1 件だけ動かす／4 同じ失敗 2 回で再実行をやめる／5 別プログラム絡みは単体で確かめる／6 開始時に date と目安を書く／7 長い出力を取り込まない。
目安 30 分（開始 02:36）
1. 着手前の確認 → 2. embedded-editor.ts に印（Facet）・setSourceMode・初めのモード → 3. readSourceMode を直す → 4. 単体 → 5. check・全件
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手前の確認: TASK-142 は Implemented・instanceof MarkdownView は readSourceMode の 1 件。埋め込みの editorInfoField の持ち主は単体で再現できない（スタブ）ため、判定は「持ち主が MarkdownView、または埋め込みの印（Facet embeddedEditorMark）がある」とした。印は作った直後に view.dispatch({ effects: appendConfig }) で足す（実機 E2E は TASK-144）。
単体 628 → 633（+5）・check 0。
置き換えの対応: 既存の readSourceMode の 3 つの it（editor-host.test.ts の AC3）は変更なし・通る（外のエディタの答えは変えていない。facet を持たない偽の state は false に倒す）。
- 仮定: setSourceMode は disposed 後は何もしない・作った直後は req.sourceMode が true のときだけ反映する。
- 仮定: 印の Facet は state ごとに有効（appendConfig は破棄まで残る）。

- 実機で、sourceMode と空の取引だけでは付け替わらず、editMode.updateOptions() が必要だった（TASK-144 のコミットで直した）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
embedded-editor.ts に印の Facet（embeddedEditorMark）・isEmbeddedState・setSourceMode（editMode.sourceMode と空の dispatch）・作った直後の初めのモードを足し、ObsidianEditorHost.readSourceMode が埋め込みの編集欄でも editorLivePreviewField で答えるようにした（外のエディタの答えは不変）。単体 628 → 633・check 0。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-12-08 02:10・M94）

- 判定: 合格（OK になっていない必須 0 件）
- 見たもの: 956d423 の差分（`src/obsidian/embedded-editor.ts` の setSourceMode（`editMode.sourceMode`・`updateOptions`・空の dispatch）・`embeddedEditorMark`、`src/obsidian/editor-host.ts` の readSourceMode、単体 `editor-host.test.ts` 14 passed・`embedded-editor.test.ts` 8 passed（単独・終了コード 0））。`req.sourceMode` が true なら、作った直後にソースモードにする（AC#3）。readSourceMode は、埋め込みの編集欄の印（facet）があれば `editorLivePreviewField` の値で答える（AC#2）。外のエディタ（MarkdownView）の答えは今と同じ。
- まとめ: AC#1〜4 を満たす。合格。

- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 対象外（合格）
- 確認: 合格のため指摘なし。
