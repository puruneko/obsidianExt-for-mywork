---
id: TASK-143
title: >-
  埋め込みエディタのソースモードの切り替え（setSourceMode）と、readSourceMode が埋め込みの編集欄でも
  editorLivePreviewField を読むようにする
status: To Do
assignee: []
created_date: '2026-12-07 16:07'
labels:
  - 'implementationDifficulty:3'
  - 'reviewDifficulty:3'
  - 'model:sonnet-low'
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
- [ ] #1 単体: `setSourceMode(true)` で `editMode.sourceMode` が true になり空の dispatch が 1 回行われ、`setSourceMode(false)` で false に戻る
- [ ] #2 単体: `readSourceMode` が、持ち主が MarkdownView でない埋め込みの編集欄（`editorInfoField` が埋め込みのもの）でも `editorLivePreviewField` の値で答える（ライブプレビュー false → true、true → false）。外のエディタ（MarkdownView）の答えは今と同じ
- [ ] #3 単体: 口が作った直後に `req.sourceMode` が true なら、作った編集欄がソースモードになっている
- [ ] #4 静的: `npm run check`・`npm run test:unit`（全件）が終了コード 0（件数は着手のときより減らない）
<!-- AC:END -->
